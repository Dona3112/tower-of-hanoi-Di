/**
 * app.js — View + Controller
 *
 * Model-View flow (one direction):
 *   user input (click / drag / keyboard)
 *     -> controller calls the model (game.move, game.undo, game.reset)
 *     -> model returns a result object { ok, ... }
 *     -> render() redraws the view from the model's stacks
 * The view never changes disks directly; the stacks are the single source of truth.
 */

/* ---------- shared helpers ---------- */
function diskWidth(disk, n) {
  // smallest disk = 30 % of the peg column, largest = 94 %
  const step = n > 1 ? 64 / (n - 1) : 0;
  return `${30 + (disk - 1) * step}%`;
}
const $ = (id) => document.getElementById(id);

/* ---------- configuration ---------- */
// ?seconds=N lets the presenter shorten the challenge to demonstrate the
// 05:00 / 01:00 alerts and the timeout in the video. Default is 20 minutes.
const params = new URLSearchParams(location.search);
const DEMO_SECONDS = Number(params.get('seconds'));
const DURATION_MS = DEMO_SECONDS > 0 ? DEMO_SECONDS * 1000 : 20 * 60 * 1000;

/* ---------- state ---------- */
const game = new HanoiGame(3);
let timer = null;
let selected = null;   // index of the selected source peg, or null
let hintMove = null;   // { from, to } currently highlighted
let pointer = null;    // drag-and-drop tracking
let messageTimeout = null;
const session = {
  started: false,
  over: false,
  puzzlesCompleted: 0,
  levelsCleared: new Set(),
  totalMoves: 0,
  hintsUsed: 0,
  undos: 0,
  blockedMoves: 0,
  results: [],
};
let learning;

/* ---------- rendering ---------- */
function render(animateDisk = null, fromRects = null) {
  const board = $('board');
  board.style.setProperty('--n', game.n);
  board.innerHTML = '';

  game.pegs.forEach((stack, p) => {
    const peg = document.createElement('div');
    peg.className = 'peg';
    peg.dataset.peg = p;
    peg.tabIndex = 0;
    peg.setAttribute('role', 'button');
    const top = stack.peek();
    peg.setAttribute('aria-label',
      `Peg ${PEG_LETTERS[p]}, ${PEG_ROLES[p]}, ${stack.size()} disk(s)` + (top ? `, top disk ${top}` : ', empty'));
    if (selected === p) peg.classList.add('selected');
    if (hintMove && hintMove.from === p) peg.classList.add('hint-from');
    if (hintMove && hintMove.to === p) peg.classList.add('hint-to');

    const area = document.createElement('div');
    area.className = 'peg-area';
    const rod = document.createElement('div');
    rod.className = 'rod';
    area.appendChild(rod);

    const disks = document.createElement('div');
    disks.className = 'disks';
    stack.toArray().forEach((d, i, arr) => {
      const el = document.createElement('div');
      el.className = `disk disk-${d}`;
      el.dataset.disk = d;
      el.style.width = diskWidth(d, game.n);
      el.textContent = d;
      if (i === arr.length - 1) el.classList.add('top');
      if (selected === p && i === arr.length - 1) el.classList.add('lifted');
      disks.appendChild(el);
    });
    area.appendChild(disks);
    peg.appendChild(area);

    const base = document.createElement('div');
    base.className = 'peg-base';
    peg.appendChild(base);

    const label = document.createElement('div');
    label.className = 'peg-label';
    label.innerHTML = `<strong>Peg ${PEG_LETTERS[p]}</strong> — ${PEG_ROLES[p]}`;
    peg.appendChild(label);

    const info = document.createElement('div');
    info.className = 'peg-info';
    info.textContent = `size()=${stack.size()} · peek()=${top === null ? 'null' : top}`;
    peg.appendChild(info);

    board.appendChild(peg);
  });

  board.classList.toggle('locked', !canPlay());
  renderMetrics();
  renderControls();
  if (animateDisk !== null && fromRects) animateFLIP(animateDisk, fromRects);
}

function renderMetrics() {
  $('move-count').textContent = game.moveCount;
  $('min-moves').textContent = minMoves(game.n);
  $('min-formula').textContent = `2^${game.n} − 1`;
  $('disk-count').textContent = game.n;
  $('session-solved').textContent = session.puzzlesCompleted;
  const opt = minMoves(game.n);
  const pct = Math.min(100, (game.moveCount / opt) * 100);
  $('move-bar').style.width = `${pct}%`;
  $('move-bar').classList.toggle('over', game.moveCount > opt);
}

function renderControls() {
  const playing = canPlay();
  $('btn-hint').disabled = !playing;
  $('btn-undo').disabled = !playing || game.history.length === 0;
  $('btn-restart').disabled = !session.started || session.over;
  document.querySelectorAll('.diff-btn').forEach((b) => {
    b.disabled = session.over;
    b.classList.toggle('active', Number(b.dataset.n) === game.n);
    b.setAttribute('aria-pressed', Number(b.dataset.n) === game.n);
    b.classList.toggle('cleared', session.levelsCleared.has(Number(b.dataset.n)));
  });
}

function canPlay() {
  return session.started && !session.over && !game.solved;
}

/* ---------- animation (FLIP: First, Last, Invert, Play) ---------- */
function diskRects() {
  const rects = {};
  document.querySelectorAll('#board .disk').forEach((el) => { rects[el.dataset.disk] = el.getBoundingClientRect(); });
  return rects;
}

function animateFLIP(disk, before) {
  const el = document.querySelector(`#board .disk[data-disk="${disk}"]`);
  if (!el || !before[disk] || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const after = el.getBoundingClientRect();
  const dx = before[disk].left - after.left;
  const dy = before[disk].top - after.top;
  const lift = Math.min(dy, 0) - el.offsetHeight * 1.6;
  el.animate([
    { transform: `translate(${dx}px, ${dy}px)` },
    { transform: `translate(${dx}px, ${lift}px)`, offset: 0.3 },
    { transform: `translate(0px, ${lift}px)`, offset: 0.7 },
    { transform: 'translate(0, 0)' },
  ], { duration: 420, easing: 'ease-in-out' });
}

/* ---------- messages ---------- */
function showMessage(text, type = 'info', sticky = false) {
  const box = $('message');
  box.textContent = text;
  box.className = `message ${type}`;
  box.setAttribute('role', type === 'error' ? 'alert' : 'status');
  clearTimeout(messageTimeout);
  if (type === 'error') {
    box.classList.remove('shake');
    void box.offsetWidth; // restart the animation
    box.classList.add('shake');
  }
  if (!sticky && type !== 'info') {
    messageTimeout = setTimeout(() => {
      if (canPlay()) showMessage('Select a source peg, then a target peg (or drag the top disk).', 'info');
    }, 6000);
  }
}

function addLog(text, kind = 'move') {
  const log = $('log');
  const empty = log.querySelector('.empty');
  if (empty) empty.remove();
  const li = document.createElement('li');
  li.className = `log-${kind}`;
  li.textContent = text;
  log.appendChild(li);
  log.scrollTop = log.scrollHeight;
}

function clearLog(note) {
  $('log').innerHTML = '';
  addLog(note, 'note');
}

/* ---------- player actions ---------- */
function handlePegClick(p) {
  if (!session.started) { showMessage('Press "Start Challenge" first — the 20-minute clock starts then.', 'warn'); return; }
  if (session.over) return;
  if (game.solved) { showMessage('This puzzle is solved. Choose Next Level, Restart, or another difficulty.', 'success'); return; }

  if (selected === null) {
    const check = game.validateSource(p);
    if (!check.ok) {
      session.blockedMoves++;
      showMessage(check.message, 'error');
      addLog(`✗ Blocked: Peg ${PEG_LETTERS[p]} is empty — nothing to pop()`, 'invalid');
      return;
    }
    selected = p;
    showMessage(`Disk ${check.disk} selected on Peg ${PEG_LETTERS[p]} (peek() = ${check.disk}). Now choose a target peg.`, 'info');
    render();
    return;
  }
  if (selected === p) {
    selected = null;
    showMessage('Selection cancelled.', 'info');
    render();
    return;
  }
  tryMove(selected, p);
}

function tryMove(from, to) {
  const before = diskRects();
  const result = game.move(from, to);
  selected = null;

  if (!result.ok) {
    session.blockedMoves++;
    showMessage(result.message, 'error');
    addLog(`✗ Blocked: Peg ${PEG_LETTERS[from]} → Peg ${PEG_LETTERS[to]} (${result.code === 'LARGER_ON_SMALLER'
      ? 'larger disk on smaller disk' : 'same peg'}) — counter unchanged`, 'invalid');
    render();
    return;
  }

  hintMove = null;
  session.totalMoves++;
  addLog(`Move ${result.move.number}: Disk ${result.move.disk} from Peg ${PEG_LETTERS[from]} to Peg ${PEG_LETTERS[to]}`);
  showMessage(`Moved Disk ${result.move.disk}: peg${PEG_LETTERS[from]}.pop() → peg${PEG_LETTERS[to]}.push(${result.move.disk})`, 'success');
  render(result.move.disk, before);
  if (result.solved) setTimeout(onSolved, 450);
}

function doHint() {
  if (!canPlay()) return;
  const m = game.hint();
  if (!m) return;
  session.hintsUsed++;
  hintMove = m;
  selected = null;
  $('hint-count').textContent = session.hintsUsed;
  showMessage(`Hint: ${describeMove(m)}. (Optimal next move from your current position.)`, 'hint');
  addLog(`💡 Hint: ${describeMove(m)}`, 'note');
  render();
}

function doUndo() {
  if (!canPlay()) return;
  const before = diskRects();
  const last = game.undo();
  if (!last) return;
  session.undos++;
  selected = null;
  hintMove = null;
  // remove the last move line from the log and record the undo
  const lines = [...$('log').querySelectorAll('.log-move')];
  if (lines.length) lines[lines.length - 1].classList.add('undone');
  addLog(`↶ Undo: Move ${last.number} reverted (Disk ${last.disk} back to Peg ${PEG_LETTERS[last.from]})`, 'note');
  showMessage(`Undo: Move ${last.number} reverted. Move counter is now ${game.moveCount}.`, 'info');
  render(last.disk, before);
}

function newPuzzle(n, reason) {
  game.reset(n);
  selected = null;
  hintMove = null;
  closeModal('victory');
  clearLog(`${reason}: ${n} disks — minimum ${minMoves(n)} moves (2^${n} − 1)`);
  showMessage(`${n}-disk puzzle ready. Move all disks from Peg A to Peg C. The challenge clock keeps running.`, 'info');
  render();
}

function onSolved() {
  const n = game.n;
  const opt = minMoves(n);
  const moves = game.moveCount;
  session.puzzlesCompleted++;
  session.levelsCleared.add(n);
  session.results.push({ n, moves, optimal: opt });
  addLog(`🏆 Solved ${n} disks in ${moves} moves (optimal ${opt})`, 'note');
  render();

  const eff = Math.round((opt / moves) * 100);
  $('v-title').textContent = moves === opt ? 'Perfect solution! 🏆' : 'Puzzle solved! 🎉';
  $('v-moves').textContent = moves;
  $('v-optimal').textContent = `${opt}  (2^${n} − 1)`;
  $('v-extra').textContent = moves - opt;
  $('v-eff').textContent = `${eff}%`;
  $('v-bar-you').style.width = '100%';
  $('v-bar-opt').style.width = `${(opt / moves) * 100}%`;
  $('v-note').textContent = moves === opt
    ? `You matched the mathematical minimum. No sequence for ${n} disks can be shorter than ${opt} moves.`
    : `You used ${moves - opt} extra move${moves - opt === 1 ? '' : 's'}. Try the Step-by-Step mode to see the recursive pattern.`;
  const next = $('v-next');
  if (n < 5) {
    next.hidden = false;
    next.textContent = `Next level: ${n + 1} disks →`;
    next.dataset.n = n + 1;
  } else {
    next.hidden = true;
  }
  openModal('victory');
  showMessage(`Solved in ${moves} moves (optimal ${opt}). ${n < 5 ? 'Advance to the next level with your remaining time!' : 'You cleared the hardest level!'}`, 'success', true);
}

/* ---------- timer ---------- */
function startChallenge() {
  if (session.started) return;
  session.started = true;
  timer = new ChallengeTimer({
    durationMs: DURATION_MS,
    onTick: (ms) => {
      $('timer').textContent = ChallengeTimer.format(ms);
      $('timer-box').classList.toggle('warn', ms <= 5 * 60000 && ms > 60000);
      $('timer-box').classList.toggle('danger', ms <= 60000);
      $('timer-bar').style.width = `${(ms / DURATION_MS) * 100}%`;
    },
    onAlert: (id) => {
      if (id === 'five') showAlert('⚠️ 5 minutes remaining!', 'Finish your current puzzle soon.', 'warn');
      if (id === 'one') showAlert('⏰ 1 MINUTE LEFT!', 'Final minute — gameplay stops at 00:00.', 'danger');
    },
    onTimeout: endChallenge,
  });
  timer.start();
  $('btn-start').disabled = true;
  $('btn-start').textContent = 'Challenge running';
  $('timer-box').classList.add('running');
  newPuzzle(game.n, 'Challenge started');
}

function showAlert(title, text, level) {
  const a = $('alert');
  a.className = `alert ${level} show`;
  a.querySelector('.alert-title').textContent = title;
  a.querySelector('.alert-text').textContent = text;
  a.setAttribute('role', 'alert');
  clearTimeout(a._t);
  a._t = setTimeout(() => a.classList.remove('show'), level === 'danger' ? 9000 : 6000);
}

function endChallenge() {
  session.over = true;
  selected = null;
  hintMove = null;
  learning.lock();                 // autoplay halts immediately
  cancelDrag();
  closeModal('victory');
  $('alert').classList.remove('show');
  render();
  ['btn-hint', 'btn-undo', 'btn-restart'].forEach((id) => { $(id).disabled = true; });
  showMessage("Time's up! Gameplay has stopped.", 'error', true);
  addLog("⏱ Time's up — gameplay locked", 'invalid');

  const levels = [...session.levelsCleared].sort().map((n) => `${n} disks`);
  $('s-puzzles').textContent = session.puzzlesCompleted;
  $('s-levels').textContent = levels.length ? levels.join(', ') : 'None yet';
  $('s-moves').textContent = session.totalMoves;
  $('s-hints').textContent = session.hintsUsed;
  $('s-undos').textContent = session.undos;
  $('s-blocked').textContent = session.blockedMoves;
  const list = $('s-results');
  list.innerHTML = '';
  if (session.results.length === 0) {
    list.innerHTML = '<li>No puzzle completed in this challenge.</li>';
  } else {
    session.results.forEach((r, i) => {
      const li = document.createElement('li');
      li.textContent = `Puzzle ${i + 1}: ${r.n} disks — ${r.moves} moves (optimal ${r.optimal})${r.moves === r.optimal ? ' ★ perfect' : ''}`;
      list.appendChild(li);
    });
  }
  $('timeup').classList.add('show');
  setTimeout(() => { $('timeup').classList.add('mini'); openModal('summary'); }, 1800);
}

/* ---------- modals ---------- */
function openModal(id) {
  const m = $(id);
  m.classList.add('show');
  m.setAttribute('aria-hidden', 'false');
  const btn = m.querySelector('button');
  if (btn) btn.focus();
}
function closeModal(id) {
  $(id).classList.remove('show');
  $(id).setAttribute('aria-hidden', 'true');
}

/* ---------- drag and drop (mouse + touch via Pointer Events) ---------- */
function pegFromPoint(x, y) {
  const el = document.elementFromPoint(x, y);
  const peg = el && el.closest('#board .peg');
  return peg ? Number(peg.dataset.peg) : null;
}

function cancelDrag() {
  if (pointer && pointer.ghost) pointer.ghost.remove();
  document.querySelectorAll('#board .disk.dragging').forEach((d) => d.classList.remove('dragging'));
  pointer = null;
}

function onPointerDown(e) {
  const peg = e.target.closest('.peg');
  if (!peg || e.button > 0) return;
  pointer = { peg: Number(peg.dataset.peg), x: e.clientX, y: e.clientY, dragging: false };
}

function onPointerMove(e) {
  if (!pointer) return;
  if (!pointer.dragging) {
    const dist = Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y);
    if (dist < 10 || !canPlay() || game.pegs[pointer.peg].isEmpty()) return;
    // start dragging the TOP disk only (LIFO)
    const src = document.querySelector(`#board .peg[data-peg="${pointer.peg}"] .disk.top`);
    if (!src) return;
    const r = src.getBoundingClientRect();
    const ghost = src.cloneNode(true);
    ghost.classList.add('ghost');
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    document.body.appendChild(ghost);
    src.classList.add('dragging');
    pointer.dragging = true;
    pointer.ghost = ghost;
    pointer.offX = e.clientX - r.left;
    pointer.offY = e.clientY - r.top;
    selected = pointer.peg;
  }
  pointer.ghost.style.left = `${e.clientX - pointer.offX}px`;
  pointer.ghost.style.top = `${e.clientY - pointer.offY}px`;
  document.querySelectorAll('#board .peg').forEach((p) => p.classList.remove('drop-over'));
  const over = pegFromPoint(e.clientX, e.clientY);
  if (over !== null) document.querySelector(`#board .peg[data-peg="${over}"]`).classList.add('drop-over');
  e.preventDefault();
}

function onPointerUp(e) {
  if (!pointer) return;
  const p = pointer;
  if (p.dragging) {
    const target = pegFromPoint(e.clientX, e.clientY);
    cancelDrag();
    document.querySelectorAll('#board .peg').forEach((el) => el.classList.remove('drop-over'));
    if (target === null || target === p.peg) {
      selected = null;
      render();
    } else {
      tryMove(p.peg, target);
    }
  } else {
    pointer = null;
    handlePegClick(p.peg);
  }
}

/* ---------- wiring ---------- */
function init() {
  $('timer').textContent = ChallengeTimer.format(DURATION_MS);
  if (DEMO_SECONDS > 0) $('demo-badge').hidden = false;

  $('btn-start').addEventListener('click', startChallenge);
  $('btn-hint').addEventListener('click', doHint);
  $('btn-undo').addEventListener('click', doUndo);
  $('btn-restart').addEventListener('click', () => newPuzzle(game.n, 'Puzzle restarted'));
  document.querySelectorAll('.diff-btn').forEach((b) =>
    b.addEventListener('click', () => newPuzzle(Number(b.dataset.n), 'Difficulty changed')));

  $('v-next').addEventListener('click', (e) => newPuzzle(Number(e.target.dataset.n), 'Level up'));
  $('v-again').addEventListener('click', () => newPuzzle(game.n, 'Puzzle restarted'));
  $('v-close').addEventListener('click', () => closeModal('victory'));
  $('s-new').addEventListener('click', () => location.reload());
  $('s-close').addEventListener('click', () => { closeModal('summary'); $('timeup').classList.add('mini'); });
  $('timeup').addEventListener('click', () => { if ($('timeup').classList.contains('mini')) openModal('summary'); });

  $('btn-projector').addEventListener('click', () => {
    const on = document.documentElement.classList.toggle('projector');
    $('btn-projector').setAttribute('aria-pressed', on);
  });

  const board = $('board');
  board.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', cancelDrag);
  board.addEventListener('keydown', (e) => {
    const peg = e.target.closest('.peg');
    if (peg && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handlePegClick(Number(peg.dataset.peg)); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    const map = { a: 0, b: 1, c: 2, 1: 0, 2: 1, 3: 2 };
    if (k in map && !e.ctrlKey && !e.metaKey) handlePegClick(map[k]);
    else if (k === 'h') doHint();
    else if (k === 'u' || (k === 'z' && (e.ctrlKey || e.metaKey))) doUndo();
    else if (k === 'escape') {
      if (selected !== null) { selected = null; render(); }
      closeModal('victory');
    }
  });

  // tabs in the side panel
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => { x.classList.remove('active'); x.setAttribute('aria-selected', 'false'); });
    document.querySelectorAll('.tab-panel').forEach((x) => { x.hidden = true; });
    t.classList.add('active');
    t.setAttribute('aria-selected', 'true');
    $(t.dataset.panel).hidden = false;
  }));

  learning = new LearningMode($('panel-learn'));
  clearLog('Press "Start Challenge" to begin. Valid moves will be listed here.');
  showMessage('Press "Start Challenge" to begin. The 20-minute clock starts immediately.', 'info');
  render();
}

document.addEventListener('DOMContentLoaded', init);
