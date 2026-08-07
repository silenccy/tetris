/* Procedural parallax forest.
 *
 * Three depth layers of tree silhouettes plus drifting motes, all generated
 * from a seeded RNG so a given boss's woods look the same every time you
 * meet them but different from everyone else's.
 *
 * Each layer is rendered once to an offscreen canvas per theme and then
 * blitted with a scrolling offset — nothing is regenerated per frame.
 *
 * Loads as a browser global (TetrisForest) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisForest = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LAYERS = 3;
  var MOTE_COUNT = 46;

  // Small deterministic PRNG (mulberry32) so a seed reproduces a wood exactly.
  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashId(id) {
    var h = 2166136261;
    for (var i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* One tree: a tapered trunk with a few angled boughs. Deliberately a flat
   * silhouette — these sit far behind the playfield and only need shape. */
  function drawTree(ctx, rnd, x, groundY, height, width, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - width / 2, groundY);
    ctx.lineTo(x - width * 0.18, groundY - height);
    ctx.lineTo(x + width * 0.18, groundY - height);
    ctx.lineTo(x + width / 2, groundY);
    ctx.closePath();
    ctx.fill();

    var boughs = 2 + Math.floor(rnd() * 3);
    for (var i = 0; i < boughs; i++) {
      var t = 0.35 + rnd() * 0.5;
      var by = groundY - height * t;
      var dir = rnd() < 0.5 ? -1 : 1;
      var len = width * (1.2 + rnd() * 1.8);
      var thick = Math.max(2, width * 0.22 * (1 - t * 0.5));
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + dir * len, by - len * (0.4 + rnd() * 0.5));
      ctx.lineWidth = thick;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function makeLayer(w, h, theme, depth, rnd) {
    var canvas = typeof document !== 'undefined'
      ? document.createElement('canvas') : null;
    if (!canvas) return null;
    // Double width so the layer can scroll and wrap seamlessly.
    canvas.width = w * 2;
    canvas.height = h;
    var ctx = canvas.getContext('2d');

    var color = theme.forest.trees[depth] || theme.forest.trees[0];
    var near = depth / (LAYERS - 1);            // 0 = far, 1 = near
    var count = Math.round((14 - depth * 3) * (theme.forest.density || 1));
    var groundY = h * (0.72 + near * 0.28);

    for (var i = 0; i < count; i++) {
      var x = rnd() * canvas.width;
      var height = h * (0.32 + near * 0.45) * (0.7 + rnd() * 0.6);
      var width = (10 + near * 26) * (0.7 + rnd() * 0.7);
      drawTree(ctx, rnd, x, groundY + rnd() * 20, height, width, color);
    }
    return canvas;
  }

  function Forest(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.layers = [];
    this.motes = [];
    this.themeId = null;
    this.theme = null;
    this.t = 0;
  }

  Forest.prototype.setTheme = function (theme) {
    if (!this.ctx || !theme || theme.id === this.themeId) return;
    this.themeId = theme.id;
    this.theme = theme;

    var w = this.canvas.width;
    var h = this.canvas.height;
    var rnd = seeded(hashId(theme.id));

    this.layers = [];
    for (var d = 0; d < LAYERS; d++) {
      this.layers.push(makeLayer(w, h, theme, d, rnd));
    }

    this.motes = [];
    var n = Math.round(MOTE_COUNT * (theme.forest.density || 1));
    for (var i = 0; i < n; i++) {
      this.motes.push({
        x: rnd() * w,
        y: rnd() * h,
        size: 1 + Math.floor(rnd() * 3),
        speed: 0.004 + rnd() * 0.02,
        drift: (rnd() - 0.5) * 0.012,
        phase: rnd() * Math.PI * 2
      });
    }
  };

  Forest.prototype.update = function (dt) {
    if (!this.theme) return;
    this.t += dt;
    var h = this.canvas.height;
    var w = this.canvas.width;
    var style = this.theme.forest.moteStyle;

    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i];
      if (style === 'rise') m.y -= m.speed * dt;
      else if (style === 'fall') m.y += m.speed * dt;
      else m.y += Math.sin((this.t + m.phase * 1000) / 2200) * m.speed * dt * 0.4;
      m.x += m.drift * dt;

      if (m.y < -4) m.y = h + 4;
      if (m.y > h + 4) m.y = -4;
      if (m.x < -4) m.x = w + 4;
      if (m.x > w + 4) m.x = -4;
    }
  };

  Forest.prototype.draw = function () {
    if (!this.ctx || !this.theme) return;
    var ctx = this.ctx;
    var w = this.canvas.width;
    var h = this.canvas.height;
    var f = this.theme.forest;

    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, f.sky[0]);
    sky.addColorStop(0.55, f.sky[1]);
    sky.addColorStop(1, f.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Parallax: nearer layers slide faster.
    for (var d = 0; d < this.layers.length; d++) {
      var layer = this.layers[d];
      if (!layer) continue;
      var speed = 0.004 + d * 0.008;
      var offset = (this.t * speed) % w;
      ctx.globalAlpha = 0.55 + d * 0.2;
      ctx.drawImage(layer, -offset, 0);
      ctx.drawImage(layer, w - offset, 0);
    }
    ctx.globalAlpha = 1;

    var fog = ctx.createLinearGradient(0, h * 0.45, 0, h);
    fog.addColorStop(0, 'rgba(0,0,0,0)');
    fog.addColorStop(1, f.fog);
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = f.motes;
    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i];
      ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin((this.t + m.phase * 900) / 700));
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
    }
    ctx.globalAlpha = 1;
  };

  return {
    Forest: Forest,
    seeded: seeded,
    hashId: hashId,
    LAYERS: LAYERS,
    MOTE_COUNT: MOTE_COUNT
  };
});
