/* Pixel-art assets: block palette, 5x7 arcade font, and the boss sigils.
 * Pure data plus small canvas helpers — no game rules, no DOM lookups.
 * Loads as a browser global (TetrisArt) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisArt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Live block palette. Presentation only, so it lives here rather than in
   * the rules engine — and it is replaced wholesale whenever a boss takes
   * over, via setBlockColors(). */
  var BLOCK_COLORS = {
    I: '#5fe3c0', J: '#5a7fe0', L: '#e0a33f',
    O: '#e8d75f', S: '#6fd45f', T: '#b16fe0', Z: '#e05f7a'
  };

  function setBlockColors(colors) {
    for (var k in colors) if (colors.hasOwnProperty(k)) BLOCK_COLORS[k] = colors[k];
  }

  function channels(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // amount > 0 mixes toward white, < 0 toward black.
  function shade(hex, amount) {
    var c = channels(hex);
    var target = amount > 0 ? 255 : 0;
    var t = Math.abs(amount);
    for (var i = 0; i < 3; i++) {
      c[i] = Math.round(c[i] + (target - c[i]) * t);
    }
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  /* A cut gem rather than a flat tile: dark facets at the edges, a lit core,
   * and a bright rim so pieces glow against the forest behind them. */
  function drawBlock(ctx, px, py, size, color, alpha) {
    var bevel = Math.max(2, Math.round(size * 0.18));
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;

    ctx.fillStyle = shade(color, -0.7);
    ctx.fillRect(px, py, size, size);

    ctx.fillStyle = shade(color, -0.3);
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);

    // Facets: lit from the top-left, shadowed bottom-right.
    ctx.fillStyle = shade(color, 0.45);
    ctx.beginPath();
    ctx.moveTo(px + 1, py + 1);
    ctx.lineTo(px + size - 1, py + 1);
    ctx.lineTo(px + size - 1 - bevel, py + 1 + bevel);
    ctx.lineTo(px + 1 + bevel, py + 1 + bevel);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 1, py + 1);
    ctx.lineTo(px + 1 + bevel, py + 1 + bevel);
    ctx.lineTo(px + 1 + bevel, py + size - 1 - bevel);
    ctx.lineTo(px + 1, py + size - 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shade(color, -0.5);
    ctx.beginPath();
    ctx.moveTo(px + size - 1, py + size - 1);
    ctx.lineTo(px + 1, py + size - 1);
    ctx.lineTo(px + 1 + bevel, py + size - 1 - bevel);
    ctx.lineTo(px + size - 1 - bevel, py + size - 1 - bevel);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + size - 1, py + size - 1);
    ctx.lineTo(px + size - 1 - bevel, py + size - 1 - bevel);
    ctx.lineTo(px + size - 1 - bevel, py + 1 + bevel);
    ctx.lineTo(px + size - 1, py + 1);
    ctx.closePath();
    ctx.fill();

    // Lit core plus a glint, which is what sells it as a gem.
    ctx.fillStyle = color;
    ctx.fillRect(px + 1 + bevel, py + 1 + bevel,
                 size - 2 - bevel * 2, size - 2 - bevel * 2);
    ctx.fillStyle = shade(color, 0.9);
    var pip = Math.max(1, Math.round(size * 0.13));
    ctx.fillRect(px + 1 + bevel + 1, py + 1 + bevel + 1, pip, pip);

    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 5x7 font

  /* Each glyph is 7 rows of 5 columns; '#' is a lit pixel. Canvas has no
   * pixel font available, and embedding one would mean an external file, so
   * the arcade text is drawn from these by hand. */
  var GLYPHS = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
    4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
    '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
    ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
    ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....']
  };

  var GLYPH_W = 5, GLYPH_H = 7, TRACKING = 1;

  function textWidth(text, scale) {
    if (!text.length) return 0;
    return (text.length * (GLYPH_W + TRACKING) - TRACKING) * scale;
  }

  /* Draws `text` with its top-left at (x, y). `align` accepts 'left' or
   * 'center'; centering is done in whole pixels so glyphs stay on the grid. */
  function drawText(ctx, text, x, y, scale, color, align) {
    text = String(text).toUpperCase();
    var startX = x;
    if (align === 'center') startX = Math.round(x - textWidth(text, scale) / 2);

    ctx.fillStyle = color;
    for (var i = 0; i < text.length; i++) {
      var glyph = GLYPHS[text[i]] || GLYPHS['?'];
      var gx = startX + i * (GLYPH_W + TRACKING) * scale;
      for (var r = 0; r < GLYPH_H; r++) {
        for (var c = 0; c < GLYPH_W; c++) {
          if (glyph[r][c] !== '#') continue;
          ctx.fillRect(gx + c * scale, y + r * scale, scale, scale);
        }
      }
    }
  }

  // Same text stamped as a hard drop shadow first, arcade-style.
  function drawTextShadow(ctx, text, x, y, scale, color, shadowColor, align) {
    drawText(ctx, text, x + scale, y + scale, scale, shadowColor, align);
    drawText(ctx, text, x, y, scale, color, align);
  }

  // -------------------------------------------------------------------- sigil

  /* Each boss is represented by a slowly turning sigil behind the playfield
   * rather than a figure. Purely procedural: concentric rings, radiating
   * spokes and an angular glyph, drawn in the boss's accent colour.
   *
   * `phase` is a running time value in ms; `intensity` scales opacity so the
   * sigil can flare on a big clear. */
  function drawSigil(ctx, w, h, color, phase, intensity) {
    var cx = w / 2;
    var cy = h / 2;
    var r = Math.min(w, h) * 0.44;
    var a = phase / 9000;
    var lit = intensity === undefined ? 1 : intensity;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'butt';

    // Concentric rings, the outermost counter-rotating.
    var rings = [[1, 2.5, 0.34], [0.82, 1.4, 0.24], [0.55, 1.8, 0.3], [0.3, 1.2, 0.22]];
    for (var i = 0; i < rings.length; i++) {
      ctx.globalAlpha = rings[i][2] * lit;
      ctx.lineWidth = rings[i][1];
      ctx.beginPath();
      ctx.arc(0, 0, r * rings[i][0], 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spokes between the two outer rings.
    ctx.globalAlpha = 0.26 * lit;
    ctx.lineWidth = 1.4;
    ctx.save();
    ctx.rotate(a);
    for (var k = 0; k < 12; k++) {
      ctx.beginPath();
      ctx.moveTo(r * 0.82, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
      ctx.rotate(Math.PI * 2 / 12);
    }
    ctx.restore();

    // Angular glyph, turning the other way so the sigil never looks static.
    ctx.save();
    ctx.rotate(-a * 1.7);
    ctx.globalAlpha = 0.3 * lit;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var p = 0; p < 5; p++) {
      var ang = (p / 5) * Math.PI * 2 - Math.PI / 2;
      var x = Math.cos(ang) * r * 0.55;
      var y = Math.sin(ang) * r * 0.55;
      if (p === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    // Inner star: every second vertex, which reads as a rune at low opacity.
    ctx.globalAlpha = 0.22 * lit;
    ctx.beginPath();
    for (var q = 0; q < 5; q++) {
      var ang2 = ((q * 2) % 5 / 5) * Math.PI * 2 - Math.PI / 2;
      var x2 = Math.cos(ang2) * r * 0.55;
      var y2 = Math.sin(ang2) * r * 0.55;
      if (q === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Core.
    ctx.globalAlpha = 0.3 * lit;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  return {
    BLOCK_COLORS: BLOCK_COLORS,
    setBlockColors: setBlockColors,
    shade: shade,
    drawBlock: drawBlock,
    GLYPHS: GLYPHS,
    GLYPH_W: GLYPH_W,
    GLYPH_H: GLYPH_H,
    TRACKING: TRACKING,
    textWidth: textWidth,
    drawText: drawText,
    drawTextShadow: drawTextShadow,
    drawSigil: drawSigil
  };
});
