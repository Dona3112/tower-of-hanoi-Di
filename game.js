/**
 * game.js — Game model (no DOM code here)
 *
 * The model owns three Stack objects (Peg A, Peg B, Peg C), the move counter,
 * and the undo history. The view (app.js) only reads the model and calls
 * move() / undo() / reset(). This keeps the rules in one place and makes the
 * model easy to unit-test in Node.js.
 */
if (typeof module !== 'undefined' && module.exports) {
  // Node.js: load dependencies (in the browser they are global <script>s)
  globalThis.Stack = require('./stack.js').Stack;
  globalThis.nextOptimalMove = require('./solver.js').nextOptimalMove;
  globalThis.PEG_LETTERS = require('./solver.js').PEG_LETTERS;
}

const PEG_ROLES = ['Source', 'Spare', 'Target'];

class HanoiGame {
  constructor(n = 3) {
    this.reset(n);
  }

  /** Start a fresh puzzle with n disks on Peg A (largest at the bottom). */
  reset(n = this.n) {
    this.n = n;
    this.pegs = PEG_LETTERS.map((letter) => new Stack(`Peg ${letter}`));
    for (let disk = n; disk >= 1; disk--) this.pegs[0].push(disk); // n ... 1
    this.moveCount = 0;
    this.history = []; // stack of completed moves, used by undo()
    this.solved = false;
  }

  /** Can a source peg be selected? (TC-01: empty source is rejected) */
  validateSource(from) {
    if (this.pegs[from].isEmpty()) {
      return { ok: false, code: 'EMPTY_SOURCE',
        message: `Source peg contains no disks. Peg ${PEG_LETTERS[from]} is empty, so there is nothing to pop.` };
    }
    return { ok: true, disk: this.pegs[from].peek() };
  }

  /** Check every rule WITHOUT changing anything. */
  validateMove(from, to) {
    const src = this.validateSource(from);
    if (!src.ok) return src;
    if (from === to) {
      return { ok: false, code: 'SAME_PEG',
        message: `Disk ${src.disk} is already on Peg ${PEG_LETTERS[from]}. Choose a different target peg.` };
    }
    const disk = this.pegs[from].peek();
    const top = this.pegs[to].peek();
    if (top !== null && disk > top) {
      return { ok: false, code: 'LARGER_ON_SMALLER',
        message: `Illegal move: Disk ${disk} is larger than Disk ${top} on Peg ${PEG_LETTERS[to]}. ` +
                 'A larger disk can never be placed on top of a smaller disk.' };
    }
    return { ok: true, disk };
  }

  /**
   * Try to move the top disk. Invalid moves change nothing
   * (the move counter is NOT increased).
   */
  move(from, to) {
    const check = this.validateMove(from, to);
    if (!check.ok) return check;

    const disk = this.pegs[from].pop(); // LIFO: only the top disk leaves
    this.pegs[to].push(disk);           // ...and lands on top of the target
    this.moveCount++;

    const record = { number: this.moveCount, disk, from, to };
    this.history.push(record);
    this.solved = this.isSolved();
    return { ok: true, move: record, solved: this.solved };
  }

  /** Revert the last valid move. Returns the reverted move or null. */
  undo() {
    if (this.history.length === 0) return null;
    const last = this.history.pop();
    const disk = this.pegs[last.to].pop();
    this.pegs[last.from].push(disk);
    this.moveCount--;
    this.solved = false;
    return last;
  }

  /** Solved when every disk is on Peg C. */
  isSolved() {
    return this.pegs[2].size() === this.n;
  }

  /** Optimal next move from the current position (or null if solved). */
  hint() {
    return nextOptimalMove(this.snapshot(), this.n, 2);
  }

  /** Copy of the board: three arrays, bottom -> top. */
  snapshot() {
    return this.pegs.map((s) => s.toArray());
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HanoiGame, PEG_ROLES };
}
