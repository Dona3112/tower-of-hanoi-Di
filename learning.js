/**
 * learning.js — Step-by-Step Learning Mode
 *
 * Has its OWN set of three stacks, separate from the player's game, so the
 * walkthrough can never corrupt the player's puzzle. It never touches the
 * challenge timer, so Pause / Previous / Next do not freeze the 20-minute clock.
 */
class LearningMode {
  constructor(root) {
    this.root = root;
    this.n = 3;
    this.index = 0;          // number of moves already applied (0 .. moves.length)
    this.playing = false;
    this.speedMs = 1200;
    this.locked = false;
    this.$ = (sel) => root.querySelector(sel);
    this.bind();
    this.setDisks(3);
  }

  bind() {
    this.$('#learn-prev').addEventListener('click', () => { this.pause(); this.prev(); });
    this.$('#learn-next').addEventListener('click', () => { this.pause(); this.next(); });
    this.$('#learn-play').addEventListener('click', () => this.play());
    this.$('#learn-pause').addEventListener('click', () => this.pause());
    this.$('#learn-reset').addEventListener('click', () => { this.pause(); this.goTo(0); });
    this.$('#learn-disks').addEventListener('change', (e) => this.setDisks(Number(e.target.value)));
    this.$('#learn-speed').addEventListener('change', (e) => {
      this.speedMs = Number(e.target.value);
      if (this.playing) { this.pause(); this.play(); }
    });
  }

  setDisks(n) {
    this.pause();
    this.n = n;
    const { moves, tree } = solveHanoi(n, 0, 2, 1);
    this.moves = moves;
    this.tree = tree;
    this.$('#learn-total').textContent = `${moves.length} moves = 2^${n} − 1`;
    this.renderStepList();
    this.goTo(0);
  }

  /** Rebuild the board by replaying moves 0..k-1 with real push/pop calls. */
  stateAt(k) {
    const pegs = [new Stack('Peg A'), new Stack('Peg B'), new Stack('Peg C')];
    for (let d = this.n; d >= 1; d--) pegs[0].push(d);
    for (let i = 0; i < k; i++) {
      const m = this.moves[i];
      pegs[m.to].push(pegs[m.from].pop());
    }
    return pegs;
  }

  goTo(k) {
    this.index = Math.max(0, Math.min(this.moves.length, k));
    this.render();
  }
  next() { if (this.index < this.moves.length) this.goTo(this.index + 1); else this.pause(); }
  prev() { this.goTo(this.index - 1); }

  play() {
    if (this.locked || this.playing) return;
    if (this.index >= this.moves.length) this.goTo(0);
    this.playing = true;
    this.updateButtons();
    this._handle = setInterval(() => {
      this.next();
      if (this.index >= this.moves.length) this.pause();
    }, this.speedMs);
  }

  pause() {
    clearInterval(this._handle);
    this.playing = false;
    this.updateButtons();
  }

  /** Called when the challenge time is up: playback must stop immediately. */
  lock() {
    this.pause();
    this.locked = true;
    this.root.querySelectorAll('button, select').forEach((b) => { b.disabled = true; });
  }

  /** Used by "New Challenge": enable the walkthrough again. */
  unlock() {
    this.locked = false;
    this.root.querySelectorAll('button, select').forEach((b) => { b.disabled = false; });
    this.goTo(0);
  }

  updateButtons() {
    if (this.locked || !this.moves) return;
    this.$('#learn-play').disabled = this.playing;
    this.$('#learn-pause').disabled = !this.playing;
    this.$('#learn-prev').disabled = this.index === 0;
    this.$('#learn-next').disabled = this.index >= this.moves.length;
  }

  renderStepList() {
    const list = this.$('#learn-steps');
    list.innerHTML = '';
    this.moves.forEach((m, i) => {
      const li = document.createElement('li');
      li.textContent = describeMove(m);
      li.addEventListener('click', () => { this.pause(); this.goTo(i + 1); });
      list.appendChild(li);
    });
  }

  render() {
    const k = this.index;
    const pegs = this.stateAt(k);

    // Mini board
    const board = this.$('#learn-board');
    board.innerHTML = '';
    const current = k > 0 ? this.moves[k - 1] : null;
    pegs.forEach((stack, p) => {
      const col = document.createElement('div');
      col.className = 'mini-peg';
      if (current && current.from === p) col.classList.add('was-from');
      if (current && current.to === p) col.classList.add('was-to');
      const rod = document.createElement('div');
      rod.className = 'mini-rod';
      col.appendChild(rod);
      const disks = document.createElement('div');
      disks.className = 'mini-disks';
      stack.toArray().forEach((d) => {
        const el = document.createElement('div');
        el.className = `disk disk-${d}`;
        el.style.width = diskWidth(d, this.n);
        el.textContent = d;
        disks.appendChild(el);
      });
      col.appendChild(disks);
      const label = document.createElement('div');
      label.className = 'mini-label';
      label.textContent = `${PEG_LETTERS[p]} · [${stack.toArray().join(', ')}]`;
      col.appendChild(label);
      board.appendChild(col);
    });

    // Step list highlight
    this.$('#learn-steps').querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('done', i < k - 1);
      li.classList.toggle('current', i === k - 1);
    });
    // keep the current step visible INSIDE the list only (do not scroll the whole panel)
    const list = this.$('#learn-steps');
    const cur = list.querySelector('li.current');
    if (cur && list.scrollHeight > list.clientHeight) {
      list.scrollTop = Math.max(0, cur.offsetTop - list.offsetTop - list.clientHeight / 2);
    }

    this.$('#learn-counter').textContent = `Step ${k} of ${this.moves.length}`;
    this.$('#learn-progress').style.width = `${(k / this.moves.length) * 100}%`;

    // Explanation, stack operations and call stack
    const L = PEG_LETTERS;
    if (!current) {
      this.$('#learn-title').textContent = 'Ready: nothing has moved yet';
      this.$('#learn-ops').textContent =
        `// start: pegA = [${pegs[0].toArray().join(', ')}], peek() = ${pegs[0].peek()}`;
      this.$('#learn-explain').textContent =
        `hanoi(${this.n}, A → C, via B) splits the job into three parts: ` +
        `(1) move ${this.n - 1} disk${this.n - 1 > 1 ? 's' : ''} A → B, (2) move Disk ${this.n} A → C, ` +
        `(3) move ${this.n - 1} disk${this.n - 1 > 1 ? 's' : ''} B → C. Press Next or Autoplay.`;
      this.renderCallStack([]);
    } else {
      this.$('#learn-title').textContent = `Step ${k}: ${describeMove(current)}`;
      this.$('#learn-ops').textContent =
        `const d = peg${L[current.from]}.pop(); // d = ${current.disk} (top only)\n` +
        `peg${L[current.to]}.push(d);        // new top of ${L[current.to]}`;
      const top = current.frames[current.frames.length - 1];
      let text;
      if (top.n === 1) {
        text = `Base case: hanoi(1, ${L[top.from]} → ${L[top.to]}) moves one disk directly. ` +
               'No more recursive calls are needed, so this call returns.';
      } else {
        const k = top.n - 1;
        const small = k === 1 ? 'Disk 1' : `the ${k} smaller disks`;
        text = `Middle step of hanoi(${top.n}, ${L[top.from]} → ${L[top.to]}, via ${L[top.via]}). ` +
               `The first recursive call already moved ${small} to Peg ${L[top.via]}, so Disk ${top.n} is free ` +
               `to move. Then a second recursive call moves ${small} from Peg ${L[top.via]} onto Disk ${top.n}.`;
      }
      this.$('#learn-explain').textContent = text;
      this.renderCallStack(current.frames);
    }
    this.renderTree(current);
    this.updateButtons();
  }

  renderCallStack(frames) {
    const box = this.$('#learn-callstack');
    box.innerHTML = '';
    if (frames.length === 0) {
      box.innerHTML = '<li class="muted">(empty — no call is running)</li>';
      return;
    }
    // Show the top of the call stack first, like a debugger.
    frames.slice().reverse().forEach((f, i) => {
      const li = document.createElement('li');
      li.textContent = `hanoi(${f.n}, ${PEG_LETTERS[f.from]} → ${PEG_LETTERS[f.to]}, via ${PEG_LETTERS[f.via]})`;
      if (i === 0) li.classList.add('top');
      box.appendChild(li);
    });
  }

  renderTree(current) {
    const box = this.$('#learn-tree');
    box.innerHTML = '';
    const active = new Set(current ? current.frames.map((f) => f.nodeId) : []);
    this.tree.forEach((node) => {
      const li = document.createElement('li');
      li.style.paddingLeft = `${node.depth * 1.1}em`;
      li.textContent = `${node.depth ? '└ ' : ''}hanoi(${node.n}, ${PEG_LETTERS[node.from]}→${PEG_LETTERS[node.to]})`;
      if (node.lastMove < this.index) li.classList.add('done');
      if (active.has(node.id)) li.classList.add('active');
      box.appendChild(li);
    });
  }
}
