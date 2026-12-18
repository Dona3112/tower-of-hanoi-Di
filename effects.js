/**
 * effects.js — fireworks (salute) for the victory screen.
 * Draws on a full-screen <canvas> that ignores mouse clicks.
 */
class Fireworks {
  constructor(canvas, onBurst) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onBurst = onBurst || (() => {});
    this.rockets = [];
    this.sparks = [];
    this.running = false;
    this.colors = ['#ff4fa3', '#ffd23f', '#3ddc97', '#7b61ff', '#29c5f6', '#ff7a3d', '#ffffff'];
  }

  /** Launch `count` rockets over `durationMs`. */
  show(count = 7, durationMs = 2600) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.resize();
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.launch(), (i * durationMs) / count + Math.random() * 150);
    }
    if (!this.running) {
      this.running = true;
      this.canvas.classList.add('show');
      requestAnimationFrame(() => this.frame());
    }
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  launch() {
    const x = this.w * (0.15 + Math.random() * 0.7);
    this.rockets.push({
      x, y: this.h + 10,
      vx: (Math.random() - 0.5) * 2,
      vy: -(this.h * 0.016 + Math.random() * 4),
      targetY: this.h * (0.15 + Math.random() * 0.3),
      color: this.colors[Math.floor(Math.random() * this.colors.length)],
    });
  }

  burst(r) {
    this.onBurst();
    const n = 70;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      const speed = 2 + Math.random() * 4.5;
      this.sparks.push({
        x: r.x, y: r.y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 1, decay: 0.012 + Math.random() * 0.012,
        color: Math.random() < 0.2 ? '#ffffff' : r.color,
      });
    }
  }

  frame() {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = 'lighter';

    this.rockets = this.rockets.filter((r) => {
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.12;
      c.fillStyle = r.color;
      c.beginPath();
      c.arc(r.x, r.y, 3, 0, Math.PI * 2);
      c.fill();
      if (r.y <= r.targetY || r.vy >= 0) { this.burst(r); return false; }
      return true;
    });

    this.sparks = this.sparks.filter((s) => {
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.98;
      s.vy = s.vy * 0.98 + 0.06;
      s.life -= s.decay;
      if (s.life <= 0) return false;
      c.globalAlpha = s.life;
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      c.fill();
      return true;
    });
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';

    if (this.rockets.length || this.sparks.length) {
      requestAnimationFrame(() => this.frame());
    } else {
      // wait a little in case more rockets are scheduled
      setTimeout(() => {
        if (this.rockets.length || this.sparks.length) requestAnimationFrame(() => this.frame());
        else { this.running = false; this.canvas.classList.remove('show'); c.clearRect(0, 0, this.w, this.h); }
      }, 400);
    }
  }
}
