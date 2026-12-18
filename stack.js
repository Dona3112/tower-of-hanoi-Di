/**
 * stack.js — Stack Abstract Data Type (LIFO: Last-In, First-Out)
 *
 * Every peg in the game is one instance of this class. The game is only
 * allowed to change a peg through push() and pop(), so the LIFO rule
 * ("only the top disk can move") is enforced by the data structure itself,
 * not by the user interface.
 *
 * Complexity (backed by a JavaScript array, top of stack = end of array):
 *   push    O(1) amortised   — Array.prototype.push appends at the end
 *   pop     O(1)             — Array.prototype.pop removes from the end
 *   peek    O(1)             — direct index access
 *   isEmpty O(1)
 *   size    O(1)
 *   Space   O(n) for n stored disks
 */
class Stack {
  /** @param {string} name  label used in error messages, e.g. "Peg A" */
  constructor(name = 'Stack') {
    this.name = name;
    /** @private items[0] is the bottom, items[length-1] is the top */
    this._items = [];
  }

  /** Put a value on top of the stack. */
  push(value) {
    this._items.push(value);
    return this.size();
  }

  /** Remove and return the top value. Throws on an empty stack (underflow). */
  pop() {
    if (this.isEmpty()) {
      throw new Error(`Stack underflow: ${this.name} is empty`);
    }
    return this._items.pop();
  }

  /** Return the top value without removing it, or null when empty. */
  peek() {
    return this.isEmpty() ? null : this._items[this._items.length - 1];
  }

  /** True when the stack holds no values. */
  isEmpty() {
    return this._items.length === 0;
  }

  /** Number of values on the stack. */
  size() {
    return this._items.length;
  }

  /** Read-only copy, bottom to top (used for drawing and for hints). */
  toArray() {
    return this._items.slice();
  }

  /** Remove everything. */
  clear() {
    this._items.length = 0;
  }
}

// Allow the same file to be used in the browser and in Node.js unit tests.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Stack };
}
