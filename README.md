# Tower of Hanoi: The 20-Minute Challenge!

An educational web game for Data Structures & Algorithms. It teaches:

- **Stacks (LIFO)** — every peg is a `Stack` with `push`, `pop`, `peek`, `isEmpty`.
- **Recursion** — the optimal solution is built by `hanoi(n, from, to, via)`.
- **Complexity** — minimum moves `2^n − 1`, time `O(2^n)`, recursion depth `O(n)`.

## How to run

No build step and no libraries. Any of these work:

1. Double-click `index.html` (opens in your browser), **or**
2. `npm start` then open <http://localhost:8080>, **or**
3. Upload the folder to GitHub Pages / Netlify for a live link.

## How to run the tests

```bash
npm test        # same as: node --test tests/hanoi.test.js
```

16 unit tests cover the Stack ADT, the recursive solver (n = 1..8), the hint
algorithm, the rule checks (TC-01, TC-02, TC-04) and the timer alerts.

## Demo mode for the video

The challenge is 20 minutes. To show the 05:00 and 01:00 alerts and the
"Time's up!" screen without waiting, open the page with a shorter clock:

- `index.html?seconds=310` → 5-minute alert after 10 s, 1-minute alert after ~4 min
- `index.html?seconds=65`  → 1-minute alert after 5 s, timeout after 65 s

The page shows "(demo length)" next to the clock when this is used.

## Project structure

```
index.html          page layout (header, board, controls, side panel, modals)
css/styles.css      responsive styles, projector mode, disk colours
js/stack.js         Stack ADT (LIFO)                       – model
js/solver.js        recursive solver, 2^n − 1, hint logic  – model
js/game.js          game rules, move counter, undo history  – model
js/timer.js         20-minute ChallengeTimer (no pause())   – model
js/learning.js      Step-by-Step Learning Mode (own stacks) – view + controller
js/app.js           rendering, input, messages, modals      – view + controller
tests/hanoi.test.js unit tests (Node built-in test runner)
```

## Features (assignment checklist)

- Three pegs: Peg A — Source, Peg B — Spare, Peg C — Target
- Disk colours: 1 green, 2 purple, 3 red, 4 amber, 5 blue (numbers on every disk)
- Click-to-select **and** drag-and-drop (mouse + touch), keyboard A/B/C, H, U
- Illegal moves are blocked with a clear message; the counter does not change
- 20:00 countdown starts on "Start Challenge", never pauses, alerts at 05:00 and 01:00
- At 00:00 gameplay and autoplay stop, "Time's up!" overlay, Final Summary modal
- Hint (optimal next move from any position), Undo, Restart Puzzle
- 3 / 4 / 5 disks, live move counter, minimum moves `2^n − 1`, move history log
- Victory screen comparing your moves with the optimal number; "Next level" button
- Step-by-Step mode: Previous, Next, Autoplay, Pause, speed, live call stack,
  recursion tree, stack operations for every move
- Theory tab: stack mapping, recursive decomposition, 2^n − 1 derivation
- Responsive (phone → projector) plus a Projector mode button
