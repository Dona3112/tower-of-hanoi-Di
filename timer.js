/**
 * timer.js — 20-minute global challenge countdown
 *
 * Design decisions:
 *  - The remaining time is computed from a fixed end time (Date.now() based),
 *    not by counting ticks. Ticks can be late (busy tab, animations), but the
 *    clock never drifts.
 *  - This class has NO pause() method on purpose. Hints, the walkthrough,
 *    restarts and difficulty changes cannot stop the challenge clock.
 *  - Each alert (05:00 and 01:00) fires exactly once.
 */
class ChallengeTimer {
  constructor({ durationMs = 20 * 60 * 1000, onTick, onAlert, onTimeout, now = () => Date.now() } = {}) {
    this.durationMs = durationMs;
    this.onTick = onTick || (() => {});
    this.onAlert = onAlert || (() => {});
    this.onTimeout = onTimeout || (() => {});
    this.now = now;
    this.running = false;
    this.finished = false;
    this.alerts = [
      { id: 'five', atMs: 5 * 60 * 1000, fired: false },
      { id: 'one',  atMs: 1 * 60 * 1000, fired: false },
    ];
  }

  start() {
    if (this.running || this.finished) return;
    this.endAt = this.now() + this.durationMs;
    this.running = true;
    // An alert whose time is already passed at the start is skipped.
    this.alerts.forEach((a) => { if (this.durationMs <= a.atMs) a.fired = true; });
    this._handle = setInterval(() => this.tick(), 200);
    this.tick();
  }

  remainingMs() {
    if (!this.running && !this.finished) return this.durationMs;
    if (this.finished) return 0;
    return Math.max(0, this.endAt - this.now());
  }

  tick() {
    if (!this.running) return;
    const left = this.remainingMs();
    this.onTick(left);
    for (const a of this.alerts) {
      if (!a.fired && left <= a.atMs && left > 0) {
        a.fired = true;
        this.onAlert(a.id, left);
      }
    }
    if (left <= 0) {
      this.running = false;
      this.finished = true;
      clearInterval(this._handle);
      this.onTimeout();
    }
  }

  /** Used only when a whole new challenge is started. */
  dispose() {
    clearInterval(this._handle);
    this.running = false;
  }

  /** 1 199 000 ms -> "19:59" (rounded up so the clock shows 20:00 at the start) */
  static format(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ChallengeTimer };
}
