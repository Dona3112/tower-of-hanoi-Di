/**
 * Unit tests — run with:  node --test tests/
 * Uses only Node's built-in test runner (no installs needed).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Stack } = require('../js/stack.js');
const { minMoves, solveHanoi, nextOptimalMove } = require('../js/solver.js');
const { HanoiGame } = require('../js/game.js');
const { ChallengeTimer } = require('../js/timer.js');

/* ---------- Stack ADT ---------- */
test('Stack: push / peek / pop follow LIFO order', () => {
  const s = new Stack('Peg A');
  s.push(3); s.push(2); s.push(1);
  assert.equal(s.peek(), 1);
  assert.equal(s.pop(), 1);
  assert.equal(s.pop(), 2);
  assert.equal(s.size(), 1);
});

test('Stack: peek on empty returns null, pop on empty throws (underflow)', () => {
  const s = new Stack('Peg B');
  assert.equal(s.isEmpty(), true);
  assert.equal(s.peek(), null);
  assert.throws(() => s.pop(), /underflow/);
});

/* ---------- Solver ---------- */
test('minMoves = 2^n - 1', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(minMoves), [1, 3, 7, 15, 31]);
});

test('solveHanoi(3) gives the required 7-step solution', () => {
  const L = 'ABC';
  const text = solveHanoi(3).moves.map((m) => `${m.disk}${L[m.from]}${L[m.to]}`);
  assert.deepEqual(text, ['1AC', '2AB', '1CB', '3AC', '1BA', '2BC', '1AC']);
});

test('solveHanoi(n) is legal, optimal and solves the puzzle for n = 1..8', () => {
  for (let n = 1; n <= 8; n++) {
    const g = new HanoiGame(n);
    const { moves, tree } = solveHanoi(n);
    assert.equal(moves.length, minMoves(n));
    assert.equal(tree.length, minMoves(n)); // one call per move: 2^n - 1 calls
    for (const m of moves) assert.equal(g.move(m.from, m.to).ok, true);
    assert.equal(g.isSolved(), true);
  }
});

test('Recursion depth (max call-stack size) equals n', () => {
  for (let n = 1; n <= 6; n++) {
    const depth = Math.max(...solveHanoi(n).moves.map((m) => m.frames.length));
    assert.equal(depth, n);
  }
});

test('Hint follows the optimal path from the start', () => {
  const g = new HanoiGame(4);
  let count = 0;
  while (!g.isSolved()) {
    const h = g.hint();
    assert.equal(g.move(h.from, h.to).ok, true);
    count++;
  }
  assert.equal(count, 15);
  assert.equal(g.hint(), null);
});

test('Hint recovers optimally from a non-optimal position', () => {
  const g = new HanoiGame(3);
  g.move(0, 1); // Disk 1 A->B (not optimal)
  g.move(0, 2); // Disk 2 A->C
  let extra = 0;
  while (!g.isSolved()) { const h = g.hint(); g.move(h.from, h.to); extra++; }
  assert.equal(g.isSolved(), true);
  assert.ok(extra <= 7);
});

test('nextOptimalMove works on a raw state', () => {
  assert.deepEqual(nextOptimalMove([[3, 2, 1], [], []], 3, 2), { disk: 1, from: 0, to: 2 });
});

/* ---------- Game rules (matches the report test matrix) ---------- */
test('TC-01: empty source peg is rejected', () => {
  const g = new HanoiGame(3);
  const r = g.validateSource(1);
  assert.equal(r.ok, false);
  assert.match(r.message, /Source peg contains no disks/);
});

test('TC-02: larger disk on smaller disk is blocked, counter unchanged', () => {
  const g = new HanoiGame(3);
  g.move(0, 2);                 // Disk 1 to C
  const before = g.snapshot();
  const r = g.move(0, 2);       // Disk 2 onto Disk 1
  assert.equal(r.ok, false);
  assert.equal(r.code, 'LARGER_ON_SMALLER');
  assert.equal(g.moveCount, 1);
  assert.deepEqual(g.snapshot(), before);
});

test('Same-peg move is blocked', () => {
  const g = new HanoiGame(3);
  assert.equal(g.move(0, 0).code, 'SAME_PEG');
  assert.equal(g.moveCount, 0);
});

test('TC-04: Undo after 5 moves restores the move-4 state and decrements counter', () => {
  const g = new HanoiGame(3);
  const moves = solveHanoi(3).moves;
  const states = [];
  for (let i = 0; i < 5; i++) { g.move(moves[i].from, moves[i].to); states.push(g.snapshot()); }
  g.undo();
  assert.equal(g.moveCount, 4);
  assert.deepEqual(g.snapshot(), states[3]);
});

test('Reset puts n disks on Peg A, largest at the bottom', () => {
  const g = new HanoiGame(5);
  assert.deepEqual(g.snapshot(), [[5, 4, 3, 2, 1], [], []]);
});

/* ---------- Timer ---------- */
test('Timer format', () => {
  assert.equal(ChallengeTimer.format(20 * 60 * 1000), '20:00');
  assert.equal(ChallengeTimer.format(299_500), '05:00');
  assert.equal(ChallengeTimer.format(0), '00:00');
});

test('Timer fires 05:00 and 01:00 alerts once, then times out (fake clock)', () => {
  let t = 0;
  const events = [];
  const timer = new ChallengeTimer({
    durationMs: 20 * 60 * 1000, now: () => t,
    onAlert: (id) => events.push(id), onTimeout: () => events.push('timeout'),
  });
  timer.start();
  for (t = 0; t <= 20 * 60 * 1000; t += 1000) timer.tick();
  timer.dispose();
  assert.deepEqual(events, ['five', 'one', 'timeout']);
  assert.equal(typeof timer.pause, 'undefined'); // no way to pause by design
});
