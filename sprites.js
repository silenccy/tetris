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

  var SKIN = '#e8c9a8', SKIN_S = '#c9a487', SKIN_D = '#a8836a';

  /* All four are built to the same adult armature — roughly 7.6 heads tall,
   * which is where the proportions actually come from:
   *
   *   head    8-27    (19px)      torso  32-72   cinched at ~58
   *   neck   27-32                hips   72-86
   *   legs   86-132   (~45% of the figure)       boots 118-144
   *
   * Angular polygons rather than soft ellipses: the flat, hard-edged vector
   * look is what sells the style, and it survives being drawn small. */

  // Shared silhouette pieces, tinted per boss.
  function torso(coat, shade, trim) {
    return [
      { p: [[22, 30], [34, 30], [36, 35], [20, 35]], c: SKIN_S },        // collarbone
      // Shoulders square, waist cinched at ~58, hips kept narrow.
      { p: [[18, 35], [38, 35], [37, 50], [35, 58], [21, 58], [19, 50]], c: coat },
      { p: [[25, 34], [31, 34], [29, 50], [27, 50]], c: SKIN },          // open collar
      { p: [[18, 35], [25, 34], [27, 50], [23, 55], [18, 46]], c: shade },  // lapels
      { p: [[38, 35], [31, 34], [29, 50], [33, 55], [38, 46]], c: shade },
      { p: [[21, 57], [35, 57], [35, 62], [21, 62]], c: trim },          // belt
      { p: [[21, 61], [35, 61], [38, 74], [18, 74]], c: coat },          // hips
      { p: [[18, 72], [38, 72], [37, 84], [19, 84]], c: shade }          // hem, mid-thigh
    ];
  }

  function arms(coat, glove) {
    return [
      { p: [[18, 35], [14, 41], [12, 62], [17, 64], [19, 45]], c: coat },
      { p: [[38, 35], [42, 41], [44, 62], [39, 64], [37, 45]], c: coat },
      { p: [[12, 61], [17, 63], [16, 71], [11, 69]], c: glove },
      { p: [[44, 61], [39, 63], [40, 71], [45, 69]], c: glove }
    ];
  }

  // Long legs with heeled boots — the stance the whole style rests on.
  function legs(stocking, boot, skin) {
    return [
      { p: [[21, 82], [27, 82], [26, 118], [21, 118]], c: skin },
      { p: [[29, 82], [35, 82], [35, 118], [30, 118]], c: skin },
      { p: [[21, 96], [27, 96], [26, 120], [21, 120]], c: stocking },
      { p: [[29, 96], [35, 96], [35, 120], [30, 120]], c: stocking },
      { p: [[20, 118], [27, 118], [27, 138], [19, 138]], c: boot },
      { p: [[29, 118], [36, 118], [37, 138], [29, 138]], c: boot },
      { p: [[18, 136], [28, 136], [28, 142], [16, 142]], c: boot },
      { p: [[28, 136], [38, 136], [40, 142], [28, 142]], c: boot },
      { p: [[14, 140], [27, 140], [27, 144], [13, 144]], c: '#0b0b10' },
      { p: [[30, 140], [42, 140], [43, 144], [29, 144]], c: '#0b0b10' }
    ];
  }

  function head(skin, jaw) {
    return [
      { p: [[22, 29], [34, 29], [34, 33], [22, 33]], c: jaw },           // neck
      { p: [[20, 12], [36, 12], [37, 21], [33, 26], [28, 29], [23, 26], [19, 21]], c: skin }
    ];
  }

  /* Faces are built from a shared generator so all four share the same
   * narrow-eyed adult structure and only the colours change. `mood` picks
   * the brow angle and mouth. */
  function face(iris, lash, lip) {
    function eyes(browL, browR, open) {
      var top = 19.6;
      return [
        { p: browL, c: lash },
        { p: browR, c: lash },
        // Lash line sits above the opening, never across it.
        { r: [22, top - 0.8, 5, 0.8], c: lash },
        { r: [29, top - 0.8, 5, 0.8], c: lash },
        { r: [22, top, 5, open], c: '#f4ece4' },
        { r: [29, top, 5, open], c: '#f4ece4' },
        { r: [23.4, top, 2.2, open], c: iris },
        { r: [30.4, top, 2.2, open], c: iris }
      ];
    }
    return {
      // Smug: one brow up, a slight smirk.
      idle: eyes([[21, 17], [27, 16], [27, 17.6], [21, 18.4]],
                 [[35, 17], [29, 16], [29, 17.6], [35, 18.4]], 3)
        .concat([{ p: [[26, 25], [31, 25], [30, 26.4], [27, 26.4]], c: lip }]),
      // Amused at your misfortune.
      happy: eyes([[21, 17], [27, 15.6], [27, 17.2], [21, 18.4]],
                  [[35, 17], [29, 15.6], [29, 17.2], [35, 18.4]], 2.6)
        .concat([{ p: [[25, 24.6], [32, 24.6], [30, 27], [27, 27]], c: lip }]),
      // Openly delighted — the boss is winning.
      cheer: [
        { p: [[21, 18], [27, 16], [27, 18], [21, 19.4]], c: lash },
        { p: [[35, 18], [29, 16], [29, 18], [35, 19.4]], c: lash },
        { p: [[22, 19.6], [27, 18.6], [27, 21], [22, 21.4]], c: lash },
        { p: [[34, 19.6], [29, 18.6], [29, 21], [34, 21.4]], c: lash },
        { p: [[25, 24], [32, 24], [31, 27.6], [26, 27.6]], c: lip },
        { p: [[26, 24.4], [31, 24.4], [30.6, 25.4], [26.4, 25.4]], c: '#f4ece4' }
      ],
      // Caught off guard by a tetris.
      panic: eyes([[21, 15.6], [27, 16.4], [27, 18], [21, 17.2]],
                  [[35, 15.6], [29, 16.4], [29, 18], [35, 17.2]], 4.4)
        .concat([{ p: [[27, 25], [31, 25], [31, 27.4], [27, 27.4]], c: lip }]),
      // Beaten.
      lose: [
        { p: [[21, 17.4], [27, 18.6], [27, 20], [21, 18.8]], c: lash },
        { p: [[35, 17.4], [29, 18.6], [29, 20], [35, 18.8]], c: lash },
        { p: [[22, 20], [27, 20.6], [27, 22], [22, 21.4]], c: lash },
        { p: [[34, 20], [29, 20.6], [29, 22], [34, 21.4]], c: lash },
        { p: [[26, 26.6], [31, 26.6], [30, 25.2], [27, 25.2]], c: lip }
      ]
    };
  }

  // Boss 1 — the Moss Warden. Antlered, deep green, unhurried.
  var MOSS = {
    width: 56, height: 144,
    body: [].concat(
      [
        { p: [[22, 12], [16, 1], [13, 2], [19, 14]], c: '#6b5334' },
        { p: [[16, 5], [9, 2], [8, 5], [17, 8]], c: '#6b5334' },
        { p: [[34, 12], [40, 1], [43, 2], [37, 14]], c: '#6b5334' },
        { p: [[40, 5], [47, 2], [48, 5], [39, 8]], c: '#6b5334' },
        { p: [[17, 20], [16, 8], [22, 3], [34, 3], [40, 8], [39, 20], [37, 12], [19, 12]], c: '#2f5f3a' },
        { p: [[16, 14], [12, 30], [17, 44], [19, 26]], c: '#2f5f3a' },
        { p: [[40, 14], [44, 30], [39, 44], [37, 26]], c: '#2f5f3a' },
        { p: [[19, 6], [28, 2], [30, 6], [21, 9]], c: '#3f7a48' }
      ],
      head(SKIN, SKIN_S),
      torso('#24482c', '#1a3320', '#7fbf5a'),
      arms('#24482c', '#3f7a48'),
      legs('#1c3823', '#141f16', SKIN_S)
    ),
    faces: face('#5fbf5a', '#20301f', '#8a4a52')
  };

  // Boss 2 — the Hollow Witch. Curled horns, violet, imperious.
  var WITCH = {
    width: 56, height: 144,
    body: [].concat(
      [
        { p: [[20, 11], [12, 1], [6, 3], [10, 9], [16, 14]], c: '#6b4a8c' },
        { p: [[36, 11], [44, 1], [50, 3], [46, 9], [40, 14]], c: '#6b4a8c' },
        { p: [[17, 20], [16, 8], [22, 3], [34, 3], [40, 8], [39, 20], [36, 11], [20, 11]], c: '#3a2a5e' },
        { p: [[16, 13], [10, 34], [14, 62], [20, 40], [19, 22]], c: '#3a2a5e' },
        { p: [[40, 13], [46, 34], [42, 62], [36, 40], [37, 22]], c: '#3a2a5e' },
        { p: [[17, 16], [13, 34], [16, 54], [19, 34]], c: '#7a5cc0' }
      ],
      head(SKIN, SKIN_S),
      torso('#2a1c44', '#1d1230', '#c98fff'),
      arms('#2a1c44', '#6b4a8c'),
      legs('#241a3a', '#120d1e', SKIN_S),
      [{ e: [28, 61, 2.6, 2.6], c: '#e0b0ff' }]        // rune at the waist
    ),
    faces: face('#e03a5a', '#1e1430', '#8a3a5a')
  };

  // Boss 3 — the Ember Seer. Blindfolded, crowned in fire.
  var EMBER = {
    width: 56, height: 144,
    body: [].concat(
      [
        { p: [[28, 0], [23, 10], [28, 7], [33, 10]], c: '#ff8a2f' },
        { p: [[19, 3], [16, 13], [22, 10]], c: '#e05a1f' },
        { p: [[37, 3], [40, 13], [34, 10]], c: '#e05a1f' },
        { p: [[17, 20], [16, 8], [22, 3], [34, 3], [40, 8], [39, 20], [37, 12], [19, 12]], c: '#7a2a14' },
        { p: [[16, 13], [8, 30], [13, 48], [19, 28]], c: '#7a2a14' },
        { p: [[40, 13], [48, 30], [43, 48], [37, 28]], c: '#7a2a14' },
        { p: [[17, 15], [11, 30], [15, 44], [19, 26]], c: '#a8401c' }
      ],
      head(SKIN, SKIN_S),
      torso('#6b2416', '#4a180e', '#ff9a3f'),
      arms('#6b2416', '#a8401c'),
      legs('#4a1a10', '#25100a', SKIN_S)
    ),
    // Blindfolded: the band replaces the eyes, so this face is authored whole.
    faces: (function () {
      var band = { p: [[18, 18], [38, 18], [38, 22.4], [18, 22.4]], c: '#3a1408' };
      var lip = '#8a3a3a';
      return {
        idle:  [band, { e: [28, 20.2, 1.6, 1.6], c: '#ffb04f' },
                { p: [[26, 25], [31, 25], [30, 26.4], [27, 26.4]], c: lip }],
        happy: [band, { e: [28, 20.2, 2, 2], c: '#ffd45f' },
                { p: [[25, 24.6], [32, 24.6], [30, 27], [27, 27]], c: lip }],
        cheer: [band, { e: [28, 20.2, 2.6, 2.4], c: '#fff0a0' },
                { e: [21, 20.2, 1.2, 1.2], c: '#ffb04f' },
                { e: [35, 20.2, 1.2, 1.2], c: '#ffb04f' },
                { p: [[25, 24], [32, 24], [31, 27.6], [26, 27.6]], c: lip }],
        panic: [band, { e: [28, 20.2, 0.9, 1.1], c: '#ff6a2f' },
                { p: [[27, 25], [31, 25], [31, 27.4], [27, 27.4]], c: lip }],
        lose:  [{ p: [[18, 18], [38, 18], [38, 22.4], [18, 22.4]], c: '#2a0e06' },
                { r: [24, 19.6, 8, 1.2], c: '#6b3020' },
                { p: [[26, 26.6], [31, 26.6], [30, 25.2], [27, 25.2]], c: lip }]
      };
    })()
  };

  // Boss 4 — the Frostbound. Ice-crowned, pale, still.
  var FROST = {
    width: 56, height: 144,
    body: [].concat(
      [
        { p: [[28, 0], [24, 11], [32, 11]], c: '#bfeaff' },
        { p: [[19, 3], [16, 13], [23, 11]], c: '#8fd0f0' },
        { p: [[37, 3], [40, 13], [33, 11]], c: '#8fd0f0' },
        { p: [[17, 20], [16, 8], [22, 3], [34, 3], [40, 8], [39, 20], [37, 12], [19, 12]], c: '#2a4a6b' },
        { p: [[16, 13], [11, 40], [15, 76], [20, 44], [19, 22]], c: '#2a4a6b' },
        { p: [[40, 13], [45, 40], [41, 76], [36, 44], [37, 22]], c: '#2a4a6b' },
        { p: [[17, 16], [13, 40], [16, 68], [19, 40]], c: '#5f8fb8' }
      ],
      head('#efe4da', '#cfc0b2'),
      torso('#1e3a5a', '#132639', '#7fc0e0'),
      arms('#1e3a5a', '#3f6b8c'),
      legs('#16283f', '#0b1622', '#cfc0b2'),
      [{ e: [28, 61, 2.4, 2.4], c: '#cfeeff' }]
    ),
    faces: face('#5fc0e8', '#1b2c3e', '#8a5f6a')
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
