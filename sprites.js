/* Pixel-art assets: block palette, 5x7 arcade font, and the mascot sprites.
 * Pure data plus small canvas helpers — no game rules, no DOM lookups.
 * Loads as a browser global (TetrisArt) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisArt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Brighter than the engine's defaults — a candy arcade palette. These are
  // presentation values, so they live here rather than in the rules engine.
  var BLOCK_COLORS = {
    I: '#2ce8f5',
    J: '#3b5bff',
    L: '#ff9a1f',
    O: '#ffd93d',
    S: '#3ddc84',
    T: '#d94dff',
    Z: '#ff4757'
  };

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

  /* The classic Super Famicom puzzle block: a saturated core, a bright bevel
   * along the top and left, a dark bevel along the bottom and right, and a
   * hard black outline holding it all together. */
  function drawBlock(ctx, px, py, size, color, alpha) {
    var bevel = Math.max(2, Math.round(size * 0.16));
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;

    ctx.fillStyle = shade(color, -0.55);
    ctx.fillRect(px, py, size, size);

    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);

    ctx.fillStyle = shade(color, 0.55);
    ctx.fillRect(px + 1, py + 1, size - 2, bevel);
    ctx.fillRect(px + 1, py + 1, bevel, size - 2);

    ctx.fillStyle = shade(color, -0.35);
    ctx.fillRect(px + 1, py + size - 1 - bevel, size - 2, bevel);
    ctx.fillRect(px + size - 1 - bevel, py + 1, bevel, size - 2);

    // Inner core, kept clear of both bevels so the block still reads flat.
    ctx.fillStyle = color;
    ctx.fillRect(px + 1 + bevel, py + 1 + bevel,
                 size - 2 - bevel * 2, size - 2 - bevel * 2);

    // A single highlight pip in the top-left, the way the era's tiles did it.
    ctx.fillStyle = shade(color, 0.85);
    ctx.fillRect(px + 1 + bevel, py + 1 + bevel,
                 Math.max(1, Math.round(size * 0.1)),
                 Math.max(1, Math.round(size * 0.1)));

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

  // -------------------------------------------------------------- characters

  /* The mascots are authored as ordered shape ops rather than raw pixel
   * grids: each is rasterised at its native 48x96 and then upscaled with
   * smoothing disabled, which produces genuine chunky pixel art while
   * staying editable. Sitting behind the playfield at low opacity, it is
   * silhouette and colour blocking that read — so the shapes are bold and
   * the detail is deliberately coarse.
   *
   * Op shapes: { e: [cx, cy, rx, ry] } ellipse, { r: [x, y, w, h] } rect,
   * { p: [[x, y], ...] } polygon. Every op carries `c`, its colour.
   * Ops paint in order, so later ops layer over earlier ones. */

  function drawOps(ctx, ops) {
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      ctx.fillStyle = o.c;
      if (o.e) {
        ctx.beginPath();
        ctx.ellipse(o.e[0], o.e[1], o.e[2], o.e[3], 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.r) {
        ctx.fillRect(o.r[0], o.r[1], o.r[2], o.r[3]);
      } else if (o.p) {
        ctx.beginPath();
        ctx.moveTo(o.p[0][0], o.p[0][1]);
        for (var j = 1; j < o.p.length; j++) ctx.lineTo(o.p[j][0], o.p[j][1]);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  var SKIN = '#ffe0c8', SKIN_S = '#f0cbb0';

  // Character A — cheerful, twin-tailed, pink.
  var MIKA = {
    width: 48,
    height: 96,
    body: [
      { e: [24, 27, 16, 19], c: '#e26aa5' },
      // Twin tails sweep out and down; earlier versions sat too low and
      // read as drooping ears.
      { p: [[14, 20], [4, 25], [1, 41], [8, 46], [11, 33], [16, 26]], c: '#e26aa5' },
      { p: [[34, 20], [44, 25], [47, 41], [40, 46], [37, 33], [32, 26]], c: '#e26aa5' },
      { p: [[13, 23], [7, 27], [5, 39], [9, 42], [12, 32]], c: '#ff9ec4' },
      { p: [[35, 23], [41, 27], [43, 39], [39, 42], [36, 32]], c: '#ff9ec4' },
      { e: [24, 30, 12.5, 13.5], c: SKIN },
      // Side locks stop short of the eyes, which sit at x=18 and x=30.
      { e: [11, 30, 3.5, 9], c: '#e26aa5' },
      { e: [37, 30, 3.5, 9], c: '#e26aa5' },
      { e: [24, 19, 13, 8], c: '#ff9ec4' },
      { e: [19, 16, 5, 3], c: '#ffd0e4' },
      { p: [[23, 9], [27, 6], [28, 11], [25, 12]], c: '#ff9ec4' },
      { r: [21, 42, 6, 5], c: SKIN_S },
      { p: [[15, 46], [33, 46], [38, 73], [10, 73]], c: '#ff4d94' },
      { r: [18, 44, 12, 4], c: '#ffffff' },
      { e: [12, 54, 5, 10], c: '#ff4d94' },
      { e: [36, 54, 5, 10], c: '#ff4d94' },
      { e: [11, 64, 4, 4], c: SKIN },
      { e: [37, 64, 4, 4], c: SKIN },
      { p: [[10, 70], [38, 70], [43, 84], [5, 84]], c: '#ffd93d' },
      { r: [5, 81, 38, 3], c: '#ffffff' },
      { r: [17, 84, 6, 9], c: SKIN },
      { r: [25, 84, 6, 9], c: SKIN },
      { r: [15, 92, 9, 4], c: '#5a3fd0' },
      { r: [24, 92, 9, 4], c: '#5a3fd0' }
    ],
    faces: {
      idle: [
        { e: [18, 30, 3.2, 4], c: '#ffffff' },
        { e: [30, 30, 3.2, 4], c: '#ffffff' },
        { e: [18, 31, 2.2, 2.8], c: '#7a3fd0' },
        { e: [30, 31, 2.2, 2.8], c: '#7a3fd0' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { e: [13, 35, 3, 2], c: '#ff8fb0' },
        { e: [35, 35, 3, 2], c: '#ff8fb0' },
        { e: [24, 37, 2, 1.4], c: '#a02b56' }
      ],
      happy: [
        { e: [18, 30, 3.2, 3.6], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.6], c: '#ffffff' },
        { e: [18, 31, 2.4, 2.6], c: '#7a3fd0' },
        { e: [30, 31, 2.4, 2.6], c: '#7a3fd0' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { e: [13, 35, 3.4, 2.2], c: '#ff7aa2' },
        { e: [35, 35, 3.4, 2.2], c: '#ff7aa2' },
        { e: [24, 37, 3.4, 2.4], c: '#a02b56' },
        { e: [24, 36, 2.4, 1], c: '#ffffff' }
      ],
      cheer: [
        { p: [[14, 32], [18, 27], [22, 32], [20, 32], [18, 29.5], [16, 32]], c: '#3a2a5a' },
        { p: [[26, 32], [30, 27], [34, 32], [32, 32], [30, 29.5], [28, 32]], c: '#3a2a5a' },
        { e: [13, 35, 3.6, 2.4], c: '#ff5f92' },
        { e: [35, 35, 3.6, 2.4], c: '#ff5f92' },
        { e: [24, 38, 4, 3], c: '#a02b56' },
        { e: [24, 36.5, 2.6, 1.1], c: '#ffffff' }
      ],
      panic: [
        { e: [18, 30, 3.8, 4.6], c: '#ffffff' },
        { e: [30, 30, 3.8, 4.6], c: '#ffffff' },
        { e: [18, 30, 1.2, 1.6], c: '#3a2a5a' },
        { e: [30, 30, 1.2, 1.6], c: '#3a2a5a' },
        { e: [24, 38, 1.8, 2.2], c: '#a02b56' },
        { e: [37, 21, 2, 3], c: '#8fe3ff' },
        { e: [13, 35, 2.6, 1.6], c: '#ffb4c8' },
        { e: [35, 35, 2.6, 1.6], c: '#ffb4c8' }
      ],
      lose: [
        { p: [[15, 27], [16.5, 26], [21, 32], [19.5, 33]], c: '#3a2a5a' },
        { p: [[19.5, 26], [21, 27], [16.5, 33], [15, 32]], c: '#3a2a5a' },
        { p: [[27, 27], [28.5, 26], [33, 32], [31.5, 33]], c: '#3a2a5a' },
        { p: [[31.5, 26], [33, 27], [28.5, 33], [27, 32]], c: '#3a2a5a' },
        { p: [[20, 39], [24, 36], [28, 39], [24, 37.6]], c: '#a02b56' },
        { e: [13, 35, 2.4, 1.4], c: '#c9b8cc' },
        { e: [35, 35, 2.4, 1.4], c: '#c9b8cc' }
      ]
    }
  };

  // Character B — the rival who takes over from level 5. Cool, long-haired,
  // deliberately a different silhouette so the swap reads at a glance.
  var REI = {
    width: 48,
    height: 96,
    body: [
      { e: [24, 28, 18, 21], c: '#4a3fa8' },
      // Tapered fall rather than a full-width slab, so the figure reads.
      { p: [[7, 30], [41, 30], [38, 72], [32, 77], [16, 77], [10, 72]], c: '#4a3fa8' },
      { p: [[9, 33], [14, 33], [13, 70], [10, 68]], c: '#7a6ce0' },
      { p: [[34, 33], [39, 33], [38, 68], [35, 70]], c: '#7a6ce0' },
      { e: [24, 29, 12.5, 14], c: SKIN },
      { e: [24, 16, 13.5, 9], c: '#4a3fa8' },
      { r: [11, 13, 26, 8], c: '#4a3fa8' },
      { p: [[11, 20], [37, 20], [35, 25], [13, 25]], c: '#4a3fa8' },
      { r: [17, 11, 5, 4], c: '#9d8cff' },
      { r: [21, 42, 6, 5], c: SKIN_S },
      { p: [[14, 46], [34, 46], [39, 79], [9, 79]], c: '#2b3fa0' },
      { p: [[19, 45], [29, 45], [24, 62]], c: '#7fe3f0' },
      { e: [11, 56, 5, 12], c: '#2b3fa0' },
      { e: [37, 56, 5, 12], c: '#2b3fa0' },
      { e: [10, 67, 4, 4], c: SKIN },
      { e: [38, 67, 4, 4], c: SKIN },
      { r: [12, 67, 24, 4], c: '#ffd93d' },
      { r: [17, 79, 6, 12], c: '#3a3060' },
      { r: [25, 79, 6, 12], c: '#3a3060' },
      { r: [15, 90, 9, 6], c: '#1a1636' },
      { r: [24, 90, 9, 6], c: '#1a1636' }
    ],
    faces: {
      idle: [
        { e: [18, 30, 3.2, 3.4], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.4], c: '#ffffff' },
        { e: [18, 30, 2.2, 2.6], c: '#e03a5a' },
        { e: [30, 30, 2.2, 2.6], c: '#e03a5a' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { r: [13, 25, 6, 1.6], c: '#3a2a5a' },
        { r: [29, 25, 6, 1.6], c: '#3a2a5a' },
        { r: [22, 37, 4, 1.2], c: '#a02b56' }
      ],
      happy: [
        { e: [18, 30, 3.2, 3.2], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.2], c: '#ffffff' },
        { e: [18, 30, 2.2, 2.4], c: '#e03a5a' },
        { e: [30, 30, 2.2, 2.4], c: '#e03a5a' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { p: [[21, 37], [27, 37], [24, 39.5]], c: '#a02b56' },
        { e: [13, 34, 2.6, 1.6], c: '#ff9ec4' },
        { e: [35, 34, 2.6, 1.6], c: '#ff9ec4' }
      ],
      cheer: [
        { p: [[14, 31], [18, 27], [22, 31], [20, 31], [18, 29], [16, 31]], c: '#3a2a5a' },
        { p: [[26, 31], [30, 27], [34, 31], [32, 31], [30, 29], [28, 31]], c: '#3a2a5a' },
        { e: [24, 38, 3.4, 2.6], c: '#a02b56' },
        { e: [24, 36.8, 2.2, 1], c: '#ffffff' },
        { e: [13, 34, 3.2, 2], c: '#ff7aa2' },
        { e: [35, 34, 3.2, 2], c: '#ff7aa2' }
      ],
      panic: [
        { e: [18, 30, 3.6, 4.4], c: '#ffffff' },
        { e: [30, 30, 3.6, 4.4], c: '#ffffff' },
        { e: [18, 30, 1.1, 1.5], c: '#e03a5a' },
        { e: [30, 30, 1.1, 1.5], c: '#e03a5a' },
        { r: [13, 24, 6, 1.6], c: '#3a2a5a' },
        { r: [29, 24, 6, 1.6], c: '#3a2a5a' },
        { e: [24, 38, 1.6, 2], c: '#a02b56' },
        { e: [37, 21, 2, 3], c: '#8fe3ff' }
      ],
      lose: [
        { p: [[15, 27], [16.5, 26], [21, 32], [19.5, 33]], c: '#3a2a5a' },
        { p: [[19.5, 26], [21, 27], [16.5, 33], [15, 32]], c: '#3a2a5a' },
        { p: [[27, 27], [28.5, 26], [33, 32], [31.5, 33]], c: '#3a2a5a' },
        { p: [[31.5, 26], [33, 27], [28.5, 33], [27, 32]], c: '#3a2a5a' },
        { p: [[20, 39], [24, 36], [28, 39], [24, 37.6]], c: '#a02b56' }
      ]
    }
  };

  var CHARACTERS = { mika: MIKA, rei: REI };
  var CHARACTER_ORDER = ['mika', 'rei'];

  var scratch = null;

  /* Rasterises the character at 1:1 then blits it upscaled with smoothing
   * off, so the shapes become hard-edged pixels rather than smooth curves. */
  function drawCharacter(ctx, ch, face, x, y, scale) {
    if (!scratch) {
      if (typeof document === 'undefined') return false;
      scratch = document.createElement('canvas');
    }
    scratch.width = ch.width;
    scratch.height = ch.height;
    var sctx = scratch.getContext('2d');
    sctx.clearRect(0, 0, ch.width, ch.height);

    drawOps(sctx, ch.body);
    drawOps(sctx, ch.faces[face] || ch.faces.idle);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratch, 0, 0, ch.width, ch.height,
                  x, y, ch.width * scale, ch.height * scale);
    return true;
  }

  return {
    BLOCK_COLORS: BLOCK_COLORS,
    shade: shade,
    drawBlock: drawBlock,
    GLYPHS: GLYPHS,
    GLYPH_W: GLYPH_W,
    GLYPH_H: GLYPH_H,
    TRACKING: TRACKING,
    textWidth: textWidth,
    drawText: drawText,
    drawTextShadow: drawTextShadow,
    CHARACTERS: CHARACTERS,
    CHARACTER_ORDER: CHARACTER_ORDER,
    drawOps: drawOps,
    drawCharacter: drawCharacter
  };
});
