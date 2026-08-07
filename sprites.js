/* Pixel-art assets: block palette, 5x7 arcade font, and the mascot sprites.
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

  var SKIN = '#e8d3bd', SKIN_S = '#cdb59e';

  // Boss 1 — the Moss Warden. Antlers, leaf mantle, calm.
  var MOSS = {
    width: 48,
    height: 96,
    body: [
      // Antlers, branching up and out from behind the head.
      { p: [[16, 18], [10, 6], [7, 7], [13, 20]], c: '#6b5334' },
      { p: [[11, 11], [5, 8], [4, 11], [11, 14]], c: '#6b5334' },
      { p: [[32, 18], [38, 6], [41, 7], [35, 20]], c: '#6b5334' },
      { p: [[37, 11], [43, 8], [44, 11], [37, 14]], c: '#6b5334' },
      // Hair as a mossy fall.
      { e: [24, 27, 16, 19], c: '#2f5f3a' },
      { p: [[13, 23], [6, 30], [5, 48], [12, 52], [15, 34]], c: '#2f5f3a' },
      { p: [[35, 23], [42, 30], [43, 48], [36, 52], [33, 34]], c: '#2f5f3a' },
      { p: [[13, 25], [8, 31], [8, 45], [12, 47], [14, 34]], c: '#3f7a48' },
      { p: [[35, 25], [40, 31], [40, 45], [36, 47], [34, 34]], c: '#3f7a48' },
      { e: [24, 30, 12.5, 13.5], c: SKIN },
      { e: [11, 30, 3.5, 9], c: '#2f5f3a' },
      { e: [37, 30, 3.5, 9], c: '#2f5f3a' },
      { e: [24, 19, 13, 8], c: '#3f7a48' },
      { e: [19, 16, 5, 3], c: '#57975c' },
      // Leaf crown.
      { p: [[24, 8], [20, 13], [24, 14], [28, 13]], c: '#7fbf5a' },
      { r: [21, 42, 6, 5], c: SKIN_S },
      // Leaf mantle over a bark robe.
      { p: [[15, 46], [33, 46], [38, 73], [10, 73]], c: '#3a5a34' },
      { p: [[13, 45], [24, 44], [35, 45], [30, 58], [24, 62], [18, 58]], c: '#5f9a49' },
      { e: [12, 54, 5, 10], c: '#3a5a34' },
      { e: [36, 54, 5, 10], c: '#3a5a34' },
      { e: [11, 64, 4, 4], c: SKIN },
      { e: [37, 64, 4, 4], c: SKIN },
      { p: [[10, 70], [38, 70], [43, 84], [5, 84]], c: '#4a3a24' },
      { r: [5, 81, 38, 3], c: '#7fbf5a' },
      { r: [17, 84, 6, 9], c: SKIN_S },
      { r: [25, 84, 6, 9], c: SKIN_S },
      { r: [15, 92, 9, 4], c: '#2a2416' },
      { r: [24, 92, 9, 4], c: '#2a2416' }
    ],
    faces: {
      idle: [
        { e: [18, 30, 3.2, 4], c: '#ffffff' },
        { e: [30, 30, 3.2, 4], c: '#ffffff' },
        { e: [18, 31, 2.2, 2.8], c: '#5fbf5a' },
        { e: [30, 31, 2.2, 2.8], c: '#5fbf5a' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { e: [13, 35, 3, 2], c: '#c08a6a' },
        { e: [35, 35, 3, 2], c: '#c08a6a' },
        { e: [24, 37, 2, 1.4], c: '#a02b56' }
      ],
      happy: [
        { e: [18, 30, 3.2, 3.6], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.6], c: '#ffffff' },
        { e: [18, 31, 2.4, 2.6], c: '#5fbf5a' },
        { e: [30, 31, 2.4, 2.6], c: '#5fbf5a' },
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

  // Boss 2 — the Hollow Witch. Horned hood, long violet fall.
  var WITCH = {
    width: 48,
    height: 96,
    body: [
      // Curled horns rising from the hood.
      { p: [[14, 14], [8, 4], [4, 6], [7, 12], [11, 17]], c: '#6b4a8c' },
      { p: [[34, 14], [40, 4], [44, 6], [41, 12], [37, 17]], c: '#6b4a8c' },
      { e: [24, 28, 18, 21], c: '#3a2a5e' },
      { p: [[7, 30], [41, 30], [38, 72], [32, 77], [16, 77], [10, 72]], c: '#3a2a5e' },
      { p: [[9, 33], [14, 33], [13, 70], [10, 68]], c: '#7a5cc0' },
      { p: [[34, 33], [39, 33], [38, 68], [35, 70]], c: '#7a5cc0' },
      { e: [24, 29, 12.5, 14], c: SKIN },
      { e: [24, 16, 13.5, 9], c: '#3a2a5e' },
      { r: [11, 13, 26, 8], c: '#3a2a5e' },
      { p: [[11, 20], [37, 20], [35, 25], [13, 25]], c: '#3a2a5e' },
      { r: [17, 11, 5, 4], c: '#a97fd8' },
      { r: [21, 42, 6, 5], c: SKIN_S },
      { p: [[14, 46], [34, 46], [39, 79], [9, 79]], c: '#2a1c44' },
      { p: [[19, 45], [29, 45], [24, 62]], c: '#c98fff' },
      { e: [11, 56, 5, 12], c: '#2a1c44' },
      { e: [37, 56, 5, 12], c: '#2a1c44' },
      { e: [10, 67, 4, 4], c: SKIN },
      { e: [38, 67, 4, 4], c: SKIN },
      // A rune amulet at the belt.
      { r: [12, 67, 24, 4], c: '#6b4a8c' },
      { e: [24, 69, 3.5, 3.5], c: '#e0b0ff' },
      { r: [17, 79, 6, 12], c: '#241a3a' },
      { r: [25, 79, 6, 12], c: '#241a3a' },
      { r: [15, 90, 9, 6], c: '#140e22' },
      { r: [24, 90, 9, 6], c: '#140e22' }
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

  // Boss 3 — the Ember Seer. Blindfolded, crowned in flame.
  var EMBER = {
    width: 48,
    height: 96,
    body: [
      // Flame crown licking upward behind the head.
      { p: [[24, 2], [19, 14], [24, 11], [29, 14]], c: '#ff8a2f' },
      { p: [[14, 8], [11, 20], [16, 16]], c: '#e05a1f' },
      { p: [[34, 8], [37, 20], [32, 16]], c: '#e05a1f' },
      { p: [[24, 6], [21, 14], [24, 12], [27, 14]], c: '#ffd45f' },
      // Wild, upswept hair.
      { e: [24, 27, 17, 19], c: '#7a2a14' },
      { p: [[10, 26], [3, 40], [8, 50], [14, 36]], c: '#7a2a14' },
      { p: [[38, 26], [45, 40], [40, 50], [34, 36]], c: '#7a2a14' },
      { p: [[11, 28], [6, 39], [10, 46], [14, 35]], c: '#a8401c' },
      { p: [[37, 28], [42, 39], [38, 46], [34, 35]], c: '#a8401c' },
      { e: [24, 30, 12.5, 13.5], c: SKIN },
      { e: [24, 19, 13, 8], c: '#a8401c' },
      { r: [21, 42, 6, 5], c: SKIN_S },
      // Ragged seer's robe with a glowing sash.
      { p: [[15, 46], [33, 46], [40, 75], [8, 75]], c: '#6b2416' },
      { p: [[16, 45], [32, 45], [28, 57], [20, 57]], c: '#c0491f' },
      { e: [12, 55, 5, 11], c: '#6b2416' },
      { e: [36, 55, 5, 11], c: '#6b2416' },
      { e: [11, 65, 4, 4], c: SKIN },
      { e: [37, 65, 4, 4], c: SKIN },
      { r: [11, 63, 26, 3], c: '#ff9a3f' },
      { p: [[8, 72], [40, 72], [44, 86], [4, 86]], c: '#4a1a10' },
      { p: [[10, 74], [38, 74], [40, 82], [8, 82]], c: '#8a3218' },
      { r: [17, 86, 6, 7], c: SKIN_S },
      { r: [25, 86, 6, 7], c: SKIN_S },
      { r: [15, 92, 9, 4], c: '#2a1008' },
      { r: [24, 92, 9, 4], c: '#2a1008' }
    ],
    faces: {
      // Blindfolded, so the "eyes" are a band with a rune where sight was.
      idle: [
        { r: [11, 27, 26, 6], c: '#3a1408' },
        { e: [24, 30, 2, 2.4], c: '#ffb04f' },
        { r: [22, 37, 4, 1.4], c: '#8a2a2a' }
      ],
      happy: [
        { r: [11, 27, 26, 6], c: '#3a1408' },
        { e: [24, 30, 2.6, 3], c: '#ffd45f' },
        { p: [[21, 37], [27, 37], [24, 40]], c: '#8a2a2a' }
      ],
      cheer: [
        { r: [11, 26, 26, 7], c: '#3a1408' },
        { e: [24, 30, 3.4, 3.6], c: '#fff0a0' },
        { e: [16, 30, 1.6, 1.6], c: '#ffb04f' },
        { e: [32, 30, 1.6, 1.6], c: '#ffb04f' },
        { e: [24, 38, 3.6, 2.8], c: '#8a2a2a' }
      ],
      panic: [
        { r: [11, 27, 26, 6], c: '#3a1408' },
        { e: [24, 30, 1.2, 1.4], c: '#ff6a2f' },
        { e: [24, 38, 1.8, 2.2], c: '#8a2a2a' },
        { e: [37, 22, 2, 3], c: '#ffd9a0' }
      ],
      lose: [
        { r: [11, 27, 26, 6], c: '#2a0e06' },
        { r: [20, 29, 8, 1.6], c: '#6b3020' },
        { p: [[20, 40], [24, 37], [28, 40], [24, 38.6]], c: '#8a2a2a' }
      ]
    }
  };

  // Boss 4 — the Frostbound. Ice crown, pale and still.
  var FROST = {
    width: 48,
    height: 96,
    body: [
      // Ice shards rising from the crown.
      { p: [[24, 1], [21, 13], [27, 13]], c: '#bfeaff' },
      { p: [[15, 6], [12, 17], [18, 15]], c: '#8fd0f0' },
      { p: [[33, 6], [36, 17], [30, 15]], c: '#8fd0f0' },
      { e: [24, 27, 17, 20], c: '#2a4a6b' },
      // Long straight fall of pale hair.
      { p: [[7, 29], [41, 29], [39, 74], [33, 80], [15, 80], [9, 74]], c: '#2a4a6b' },
      { p: [[9, 32], [15, 32], [14, 72], [10, 69]], c: '#5f8fb8' },
      { p: [[33, 32], [39, 32], [38, 69], [34, 72]], c: '#5f8fb8' },
      { e: [24, 29, 12.5, 14], c: '#e8dfd6' },
      { e: [24, 17, 13.5, 9], c: '#2a4a6b' },
      { p: [[11, 21], [37, 21], [35, 26], [13, 26]], c: '#2a4a6b' },
      { r: [21, 42, 6, 5], c: '#cfc4ba' },
      // Frozen mantle with an icy collar.
      { p: [[14, 46], [34, 46], [39, 78], [9, 78]], c: '#1e3a5a' },
      { p: [[14, 45], [24, 44], [34, 45], [29, 56], [24, 59], [19, 56]], c: '#7fc0e0' },
      { e: [11, 56, 5, 12], c: '#1e3a5a' },
      { e: [37, 56, 5, 12], c: '#1e3a5a' },
      { e: [10, 67, 4, 4], c: '#e8dfd6' },
      { e: [38, 67, 4, 4], c: '#e8dfd6' },
      { e: [24, 66, 3.5, 3.5], c: '#cfeeff' },
      { r: [17, 78, 6, 13], c: '#16283f' },
      { r: [25, 78, 6, 13], c: '#16283f' },
      { r: [15, 90, 9, 6], c: '#0d1826' },
      { r: [24, 90, 9, 6], c: '#0d1826' }
    ],
    faces: {
      idle: [
        { e: [18, 30, 3.2, 3.4], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.4], c: '#ffffff' },
        { e: [18, 30, 2.2, 2.6], c: '#5fc0e8' },
        { e: [30, 30, 2.2, 2.6], c: '#5fc0e8' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { r: [13, 25, 6, 1.6], c: '#8fb0c8' },
        { r: [29, 25, 6, 1.6], c: '#8fb0c8' },
        { r: [22, 37, 4, 1.2], c: '#8a5f6a' }
      ],
      happy: [
        { e: [18, 30, 3.2, 3.2], c: '#ffffff' },
        { e: [30, 30, 3.2, 3.2], c: '#ffffff' },
        { e: [18, 30, 2.2, 2.4], c: '#5fc0e8' },
        { e: [30, 30, 2.2, 2.4], c: '#5fc0e8' },
        { r: [16, 28, 2, 2], c: '#ffffff' },
        { r: [28, 28, 2, 2], c: '#ffffff' },
        { p: [[21, 37], [27, 37], [24, 39.5]], c: '#8a5f6a' },
        { e: [13, 34, 2.6, 1.6], c: '#a8d8f0' },
        { e: [35, 34, 2.6, 1.6], c: '#a8d8f0' }
      ],
      cheer: [
        { p: [[14, 31], [18, 27], [22, 31], [20, 31], [18, 29], [16, 31]], c: '#2a4a6b' },
        { p: [[26, 31], [30, 27], [34, 31], [32, 31], [30, 29], [28, 31]], c: '#2a4a6b' },
        { e: [24, 38, 3.4, 2.6], c: '#8a5f6a' },
        { e: [24, 36.8, 2.2, 1], c: '#ffffff' },
        { e: [13, 34, 3.2, 2], c: '#a8d8f0' },
        { e: [35, 34, 3.2, 2], c: '#a8d8f0' }
      ],
      panic: [
        { e: [18, 30, 3.6, 4.4], c: '#ffffff' },
        { e: [30, 30, 3.6, 4.4], c: '#ffffff' },
        { e: [18, 30, 1.1, 1.5], c: '#5fc0e8' },
        { e: [30, 30, 1.1, 1.5], c: '#5fc0e8' },
        { r: [13, 24, 6, 1.6], c: '#8fb0c8' },
        { r: [29, 24, 6, 1.6], c: '#8fb0c8' },
        { e: [24, 38, 1.6, 2], c: '#8a5f6a' },
        { e: [37, 21, 2, 3], c: '#cfeeff' }
      ],
      lose: [
        { p: [[15, 27], [16.5, 26], [21, 32], [19.5, 33]], c: '#2a4a6b' },
        { p: [[19.5, 26], [21, 27], [16.5, 33], [15, 32]], c: '#2a4a6b' },
        { p: [[27, 27], [28.5, 26], [33, 32], [31.5, 33]], c: '#2a4a6b' },
        { p: [[31.5, 26], [33, 27], [28.5, 33], [27, 32]], c: '#2a4a6b' },
        { p: [[20, 39], [24, 36], [28, 39], [24, 37.6]], c: '#8a5f6a' }
      ]
    }
  };

  var CHARACTERS = { moss: MOSS, witch: WITCH, ember: EMBER, frost: FROST };
  var CHARACTER_ORDER = ['moss', 'witch', 'ember', 'frost'];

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
    CHARACTERS: CHARACTERS,
    CHARACTER_ORDER: CHARACTER_ORDER,
    drawOps: drawOps,
    drawCharacter: drawCharacter
  };
});
