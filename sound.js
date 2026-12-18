/**
 * sound.js — small sound effects made with the Web Audio API.
 * No audio files are needed: every sound is generated in code.
 *   pick()  wooden "tak" when a disk is lifted
 *   drop()  lower wooden "tak" when a disk lands on a peg
 *   error() short buzz for an illegal move
 *   win()   victory tune
 *   pop()   firework burst
 *   alert(level) beeps for the 05:00 / 01:00 warnings
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('hanoi-muted') === '1'; } catch (e) { /* storage may be blocked */ }
  }

  /** Browsers only allow audio after a user click, so the context is created lazily. */
  ready() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('hanoi-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  /** Woodblock: a fast-falling sine "knock" plus a tiny noise click. */
  tak(freq = 900, volume = 0.5) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.06);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
    this._noise(t, 0.015, volume * 0.5, 2500);
  }

  pick() { this.tak(1150, 0.35); }
  drop() { this.tak(760, 0.55); }

  error() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.setValueAtTime(0.22, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    [140, 147].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      o.connect(lp);
      o.start(t);
      o.stop(t + 0.34);
    });
    lp.connect(g).connect(ctx.destination);
  }

  win() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.12, 0.24, 0.36, 0.52, 0.64];
    notes.forEach((f, i) => this._tone(f, t + times[i], i === notes.length - 1 ? 0.6 : 0.14, 'triangle', 0.25));
    // final chord
    [523.25, 659.25, 783.99].forEach((f) => this._tone(f, t + 0.64, 0.6, 'sine', 0.12));
  }

  pop() {
    const ctx = this.ready();
    if (!ctx) return;
    this._noise(ctx.currentTime, 0.25, 0.25, 600);
  }

  alert(level) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const count = level === 'danger' ? 3 : 2;
    for (let i = 0; i < count; i++) this._tone(level === 'danger' ? 1040 : 880, t + i * 0.2, 0.12, 'square', 0.12);
  }

  _tone(freq, start, dur, type, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    o.connect(g).connect(ctx.destination);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  _noise(start, dur, vol, cutoff) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = cutoff > 1500 ? 'highpass' : 'lowpass';
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(start);
  }
}
