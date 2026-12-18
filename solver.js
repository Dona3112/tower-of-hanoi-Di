/**
 * solver.js — Recursive Tower of Hanoi algorithms
 *
 *  minMoves(n)            closed form 2^n - 1
 *  solveHanoi(n, ...)     recursive optimal solution + call-tree trace
 *  nextOptimalMove(...)   optimal next move from ANY legal position (Hint button)
 *
 * Recurrence for solveHanoi:  T(1) = 1,  T(n) = 2T(n-1) + 1  =>  T(n) = 2^n - 1
 * Time O(2^n), extra space O(n) (maximum recursion depth = n).
 */

const PEG_LETTERS = ['A', 'B', 'C'];

/** Minimum number of moves for n disks: 2^n - 1. */
function minMoves(n) {
  return Math.pow(2, n) - 1;
}

/**
 * Solve the puzzle recursively.
 * @param {number} n     number of disks
 * @param {number} from  source peg index (0 = A)
 * @param {number} to    target peg index (2 = C)
 * @param {number} via   spare peg index  (1 = B)
 * @returns {{moves: Array, tree: Array}}
 *   moves[i] = { disk, from, to, nodeId, frames }  frames = call stack at that moment
 *   tree[j]  = { id, parentId, depth, n, from, to, via, firstMove, lastMove }
 */
function solveHanoi(n, from = 0, to = 2, via = 1) {
  const moves = [];
  const tree = [];
  const frames = []; // our own copy of the call stack, for teaching

  function hanoi(k, src, dst, spare, parentId, depth) {
    const node = { id: tree.length, parentId, depth, n: k, from: src, to: dst, via: spare,
                   firstMove: moves.length, lastMove: -1 };
    tree.push(node);
    frames.push({ n: k, from: src, to: dst, via: spare, nodeId: node.id });

    if (k === 1) {
      // Base case: one disk moves directly.
      moves.push({ disk: 1, from: src, to: dst, nodeId: node.id, frames: frames.slice() });
    } else {
      // 1) move the top k-1 disks out of the way (onto the spare peg)
      hanoi(k - 1, src, spare, dst, node.id, depth + 1);
      // 2) move the largest disk of this sub-tower to its target
      moves.push({ disk: k, from: src, to: dst, nodeId: node.id, frames: frames.slice() });
      // 3) move the k-1 disks from the spare peg onto the largest disk
      hanoi(k - 1, spare, dst, src, node.id, depth + 1);
    }

    node.lastMove = moves.length - 1;
    frames.pop();
  }

  if (n >= 1) hanoi(n, from, to, via, null, 0);
  return { moves, tree };
}

/**
 * Optimal next move from any legal position (used by the Hint button).
 * @param {number[][]} state  three arrays, bottom -> top, e.g. [[3,2],[1],[]]
 * @param {number} n          number of disks
 * @param {number} target     peg that should finally hold all disks (2 = C)
 * @returns {{disk, from, to} | null}  null when already solved
 *
 * Idea (recursive): to bring disks 1..k to peg t —
 *   if disk k is already on t, just bring disks 1..k-1 to t;
 *   otherwise disks 1..k-1 must first go to the third peg, then disk k moves to t.
 * The first move that this plan needs is the hint.
 */
function nextOptimalMove(state, n, target = 2) {
  const pegOf = (disk) => state.findIndex((peg) => peg.includes(disk));

  function firstMove(k, t) {
    if (k === 0) return null;
    const p = pegOf(k);
    if (p === t) return firstMove(k - 1, t);
    const other = 3 - p - t; // the peg that is neither p nor t
    const sub = firstMove(k - 1, other);
    return sub || { disk: k, from: p, to: t };
  }

  return firstMove(n, target);
}

/** "Move Disk 1 from Peg A to Peg C" */
function describeMove(m) {
  return `Move Disk ${m.disk} from Peg ${PEG_LETTERS[m.from]} to Peg ${PEG_LETTERS[m.to]}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { minMoves, solveHanoi, nextOptimalMove, describeMove, PEG_LETTERS };
}
