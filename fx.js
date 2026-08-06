/* Visual effects: particle burst, screen shake, and motion easing.
 * Pure maths over a fixed pool — no game rules, no DOM.
 * Loads as a browser global (TetrisFx) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisFx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_PARTICLES = 400;
  var GRAVITY = 0.0016;      // px per ms^2
  var SHAKE_CAP = 9;         // px, so it never becomes unpleasant

  function Fx() {
    this.particles = [];
    for (var i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ life: 0, ttl: 1, x: 0, y: 0, vx: 0, vy: 0, size: 0, color: '#fff' });
    }
    this.cursor = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  // Recycling the oldest slot keeps allocation at zero during a burst.
  Fx.prototype.emit = function (x, y, color, count, spread) {
    for (var i = 0; i < count; i++) {
      var p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;

      var angle = Math.random() * Math.PI * 2;
      var speed = (0.06 + Math.random() * 0.20) * (spread || 1);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 0.12;   // biased upward, so it pops
      p.size = 2 + Math.floor(Math.random() * 3);
      p.color = color;
      p.ttl = 420 + Math.random() * 320;
      p.life = p.ttl;
    }
  };

  // Burst along a cleared row: sampled across its width, not per pixel.
  Fx.prototype.burstRow = function (y, width, colors, cell) {
    for (var i = 0; i < colors.length; i++) {
      var color = colors[i];
      if (!color) continue;
      this.emit(i * cell + cell / 2, y + cell / 2, color, 8, 1.3);
    }
    void width;
  };

  Fx.prototype.addShake = function (amount) {
    this.shake = Math.min(SHAKE_CAP, this.shake + amount);
  };

  Fx.prototype.update = function (dt) {
    for (var i = 0; i < MAX_PARTICLES; i++) {
      var p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (this.shake > 0.05) {
      this.shake *= Math.pow(0.86, dt / 16.67);   // frame-rate independent decay
      this.shakeX = (Math.random() * 2 - 1) * this.shake;
      this.shakeY = (Math.random() * 2 - 1) * this.shake;
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  };

  Fx.prototype.draw = function (ctx) {
    for (var i = 0; i < MAX_PARTICLES; i++) {
      var p = this.particles[i];
      if (p.life <= 0) continue;
      var t = p.life / p.ttl;
      ctx.globalAlpha = t > 0.7 ? 1 : t / 0.7;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  };

  Fx.prototype.activeCount = function () {
    var n = 0;
    for (var i = 0; i < MAX_PARTICLES; i++) if (this.particles[i].life > 0) n++;
    return n;
  };

  Fx.prototype.clear = function () {
    for (var i = 0; i < MAX_PARTICLES; i++) this.particles[i].life = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  };

  /* Frame-rate independent exponential approach. `rate` is roughly the
   * fraction of the remaining distance covered per 16.7ms frame. */
  function approach(current, target, rate, dt) {
    var t = 1 - Math.pow(1 - rate, dt / 16.67);
    var next = current + (target - current) * t;
    return Math.abs(target - next) < 0.001 ? target : next;
  }

  return {
    Fx: Fx,
    approach: approach,
    MAX_PARTICLES: MAX_PARTICLES,
    SHAKE_CAP: SHAKE_CAP
  };
});
