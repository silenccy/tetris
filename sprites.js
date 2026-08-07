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

  /* Ops may carry `s` (stroke colour) and `w` (line width) as well as `c`.
   * The outline is what makes flat shapes read as drawn rather than pasted —
   * without it the figures were just colour blobs. Interior details are left
   * unstroked so the sprite does not turn to mush. */
  function drawOps(ctx, ops) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      ctx.beginPath();
      if (o.e) {
        ctx.ellipse(o.e[0], o.e[1], o.e[2], o.e[3], 0, 0, Math.PI * 2);
      } else if (o.r) {
        ctx.rect(o.r[0], o.r[1], o.r[2], o.r[3]);
      } else if (o.p) {
        ctx.moveTo(o.p[0][0], o.p[0][1]);
        for (var j = 1; j < o.p.length; j++) ctx.lineTo(o.p[j][0], o.p[j][1]);
        ctx.closePath();
      } else if (o.l) {
        // Bare stroked line, for creases and hair strands.
        ctx.moveTo(o.l[0], o.l[1]);
        ctx.lineTo(o.l[2], o.l[3]);
      }
      if (o.c) { ctx.fillStyle = o.c; ctx.fill(); }
      if (o.s) {
        ctx.strokeStyle = o.s;
        ctx.lineWidth = o.w || 1.6;
        ctx.stroke();
      }
    }
  }

  var SKIN = '#f0d5b8', SKIN_S = '#d9b393', SKIN_D = '#b88f70';
  var LINE = '#100c14';          // the outline that ties everything together
  var HAIR = '#efe9e4', HAIR_S = '#c8c0bc';
  var SUIT = '#1a1620', SUIT_S = '#241f2c', SHIRT = '#e8e4e0';
  var SKINS = [SKIN];        // head fill only — the neck/hands use SKIN_S

  var W = 1.6;                   // default outline width

  function ol(op) { op.s = LINE; op.w = W; return op; }

  /* Shared adult armature, ~7.5 heads at 96x240:
   *   head 10-42 (32px)   torso 50-120   hips 120-140
   *   neck 42-50          legs 140-225   boots 200-240
   * Poses are asymmetric — weight on one leg, hip pushed out — because a
   * symmetrical stance is what made the last pass look like a paper doll. */

  function figure(accent, accentDark) {
    return [
      // ---- legs, weight on her right (screen left) ----
      ol({ p: [[40, 132], [56, 132], [58, 178], [54, 208], [42, 208], [39, 176]], c: SUIT }),
      ol({ p: [[40, 198], [57, 198], [59, 236], [40, 236]], c: '#2e2838' }),  // thigh-boot
      ol({ p: [[36, 231], [61, 231], [61, 240], [34, 240]], c: '#443c52' }),
      ol({ p: [[56, 130], [70, 132], [74, 176], [72, 206], [60, 206], [57, 176]], c: SUIT }),
      ol({ p: [[58, 196], [75, 196], [75, 236], [58, 236]], c: '#2e2838' }),
      ol({ p: [[54, 231], [79, 231], [79, 240], [52, 240]], c: '#443c52' }),
      { r: [40, 198, 19, 3.5], c: accent },        // boot cuffs
      { r: [58, 196, 17, 3.5], c: accent },

      // ---- hips and coat ----
      ol({ p: [[34, 112], [78, 112], [82, 140], [76, 152], [36, 152], [30, 140]], c: SUIT }),
      ol({ p: [[30, 138], [82, 138], [86, 176], [72, 172], [56, 178], [40, 172], [26, 176]], c: SUIT_S }),
      // Coat split, showing a wedge of lining rather than a flat panel.
      ol({ p: [[50, 140], [62, 140], [64, 174], [56, 178], [48, 173]], c: accentDark }),

      // ---- torso, shoulders angled ----
      ol({ p: [[34, 54], [78, 50], [84, 88], [80, 114], [32, 116], [28, 88]], c: SUIT }),
      ol({ p: [[48, 50], [64, 48], [62, 96], [50, 96]], c: SHIRT }),        // shirt placket
      ol({ p: [[34, 54], [50, 50], [52, 92], [42, 100], [30, 84]], c: SUIT_S }),  // lapel
      ol({ p: [[78, 50], [62, 48], [60, 92], [70, 100], [82, 84]], c: SUIT_S }),
      ol({ p: [[52, 56], [60, 55], [62, 78], [56, 86], [50, 78]], c: accent }),   // tie
      ol({ r: [32, 108, 48, 10], c: accentDark }),                          // belt
      { r: [50, 109, 12, 8], c: accent },

      // ---- arms: one at the hip, one loose ----
      ol({ p: [[32, 56], [22, 66], [16, 104], [22, 122], [32, 118], [30, 84]], c: SUIT }),
      ol({ e: [24, 124, 8, 9], c: SKIN_S }),                                // fist at the hip
      ol({ p: [[80, 54], [90, 66], [94, 108], [88, 128], [78, 124], [80, 88]], c: SUIT }),
      ol({ e: [86, 131, 8, 9], c: SKIN_S }),
      ol({ r: [18, 100, 14, 8], c: accentDark }),                           // cuff
      ol({ r: [80, 100, 14, 8], c: accentDark })
    ];
  }

  function headBase() {
    return [
      ol({ p: [[42, 40], [58, 40], [58, 54], [42, 54]], c: SKIN_S }),       // neck
      // Jaw tapers to a chin — a round head is what read as a child before.
      ol({ p: [[32, 18], [40, 10], [60, 10], [68, 18], [69, 32], [62, 40], [50, 44], [38, 40], [31, 32]], c: SKIN })
    ];
  }

  /* Faces get real structure now that the head is 32px: an 8px eye can carry
   * a white, an iris, a pupil and a highlight. */
  function faces(iris, lip) {
    function eye(x, open, tilt) {
      return [
        ol({ p: [[x, 26 + tilt], [x + 13, 26 - tilt], [x + 13, 26 - tilt + open], [x, 26 + tilt + open]], c: '#fbf8f6' }),
        { r: [x + 3, 26 + tilt * 0.4, 7, open], c: iris },
        { r: [x + 5, 27 + tilt * 0.4, 3, open - 2], c: '#161018' },
        { r: [x + 3.5, 26.6 + tilt * 0.4, 2.4, 2.4], c: '#ffffff' },
        // Heavy upper lash, above the opening rather than across it.
        { p: [[x - 1, 26 + tilt - 2.6], [x + 14, 26 - tilt - 2.6], [x + 14, 26 - tilt + 0.6], [x - 1, 26 + tilt + 0.6]], c: LINE }
      ];
    }
    function brows(a, b) {
      return [
        { p: [[33, a], [46, a - 2.5], [46, a - 0.4], [33, a + 2.2]], c: LINE },
        { p: [[67, b], [54, b - 2.5], [54, b - 0.4], [67, b + 2.2]], c: LINE }
      ];
    }
    var nose = { p: [[49, 33], [53, 33], [51, 35.5]], c: SKIN_D };
    return {
      // Smug, one brow raised.
      idle: brows(20, 22.5).concat(eye(34, 8, 0.6), eye(53, 8, -0.6), [nose,
        ol({ p: [[44, 37], [57, 37], [54, 40.5], [46, 40.5]], c: lip })]),
      happy: brows(19.5, 21.5).concat(eye(34, 7, 1.2), eye(53, 7, -1.2), [nose,
        ol({ p: [[43, 36.5], [58, 36.5], [54, 41.5], [47, 41.5]], c: lip })]),
      // Delighted — eyes closed in a grin, mouth open.
      cheer: brows(18, 18).concat([
        { p: [[33, 28], [42, 22], [51, 28], [48, 28], [42, 24.5], [36, 28]], c: LINE },
        { p: [[69, 28], [60, 22], [51, 28], [54, 28], [60, 24.5], [66, 28]], c: LINE },
        nose,
        ol({ p: [[42, 35], [60, 35], [57, 43], [45, 43]], c: lip }),
        { p: [[44, 36], [58, 36], [57, 38], [45, 38]], c: '#fbf8f6' }
      ]),
      // Caught out.
      panic: brows(17, 17).concat(eye(34, 11, -0.8), eye(53, 11, 0.8), [nose,
        ol({ e: [51, 39, 4, 5], c: lip })]),
      lose: [
        { p: [[33, 22], [46, 25], [46, 27], [33, 24.5]], c: LINE },
        { p: [[67, 22], [54, 25], [54, 27], [67, 24.5]], c: LINE },
        { p: [[34, 28], [47, 30], [47, 32.5], [34, 30.5]], c: LINE },
        { p: [[66, 28], [53, 30], [53, 32.5], [66, 30.5]], c: LINE },
        nose,
        ol({ p: [[45, 41], [56, 41], [53, 37.5], [48, 37.5]], c: lip })
      ]
    };
  }

  // Boss 1 — the Moss Warden. Antlers, acid-green accents.
  var MOSS = {
    width: 96, height: 240,
    body: [].concat(
      [
        ol({ p: [[38, 14], [26, 0], [20, 2], [32, 20]], c: HAIR_S }),
        ol({ p: [[26, 5], [12, 1], [10, 6], [26, 11]], c: HAIR_S }),
        ol({ p: [[62, 14], [74, 0], [80, 2], [68, 20]], c: HAIR_S }),
        ol({ p: [[74, 5], [88, 1], [90, 6], [74, 11]], c: HAIR_S })
      ],
      headBase(),
      [
        ol({ p: [[30, 26], [30, 12], [40, 3], [60, 3], [70, 12], [70, 26], [64, 14], [56, 18], [44, 16], [36, 14]], c: HAIR }),
        ol({ p: [[30, 20], [22, 48], [28, 76], [36, 44], [34, 26]], c: HAIR }),
        ol({ p: [[70, 20], [78, 48], [72, 76], [64, 44], [66, 26]], c: HAIR }),
        { p: [[32, 24], [26, 48], [30, 68], [35, 44]], c: HAIR_S },
        ol({ p: [[46, 2], [56, 0], [58, 6], [48, 8]], c: '#9de86a' })
      ],
      figure('#9de86a', '#3f7a48')
    ),
    faces: faces('#5fbf5a', '#9a5560')
  };

  // Boss 2 — the Hollow Witch. Curled horns, violet accents.
  var WITCH = {
    width: 96, height: 240,
    body: [].concat(
      [
        ol({ p: [[36, 12], [18, 0], [4, 6], [10, 18], [26, 22]], c: '#6b4a8c' }),
        ol({ p: [[64, 12], [82, 0], [96, 6], [90, 18], [74, 22]], c: '#6b4a8c' })
      ],
      headBase(),
      [
        ol({ p: [[30, 26], [30, 12], [40, 3], [60, 3], [70, 12], [70, 26], [62, 15], [50, 19], [38, 15]], c: HAIR }),
        ol({ p: [[30, 20], [20, 56], [26, 104], [38, 60], [35, 26]], c: HAIR }),
        ol({ p: [[70, 20], [80, 56], [74, 104], [62, 60], [65, 26]], c: HAIR }),
        { p: [[32, 24], [24, 56], [28, 92], [36, 56]], c: HAIR_S }
      ],
      figure('#e070ff', '#6b4a8c'),
      [ol({ e: [56, 113, 5, 5], c: '#e0b0ff' })]
    ),
    faces: faces('#e03a5a', '#8a3a5a')
  };

  // Boss 3 — the Ember Seer. Blindfolded, flame-crowned.
  var EMBER = {
    width: 96, height: 240,
    body: [].concat(
      [
        ol({ p: [[50, 0], [40, 16], [50, 11], [60, 16]], c: '#ff8a2f' }),
        ol({ p: [[32, 4], [26, 20], [38, 15]], c: '#e05a1f' }),
        ol({ p: [[68, 4], [74, 20], [62, 15]], c: '#e05a1f' })
      ],
      headBase(),
      [
        ol({ p: [[30, 26], [30, 12], [40, 3], [60, 3], [70, 12], [70, 26], [62, 15], [50, 19], [38, 15]], c: HAIR }),
        ol({ p: [[30, 20], [16, 50], [24, 86], [38, 52], [35, 26]], c: HAIR }),
        ol({ p: [[70, 20], [84, 50], [76, 86], [62, 52], [65, 26]], c: HAIR }),
        { p: [[32, 24], [22, 50], [27, 78], [37, 50]], c: HAIR_S }
      ],
      figure('#ffa15f', '#a8401c')
    ),
    // Blindfolded, so the eyes are replaced by a bound band.
    faces: (function () {
      var band = ol({ p: [[30, 22], [70, 22], [70, 32], [30, 32]], c: '#2a1408' });
      var lip = '#9a4a44';
      var nose = { p: [[49, 35], [53, 35], [51, 37]], c: SKIN_D };
      return {
        idle:  [band, { e: [50, 27, 4, 4], c: '#ffb04f' }, nose,
                ol({ p: [[44, 39], [57, 39], [54, 42], [46, 42]], c: lip })],
        happy: [band, { e: [50, 27, 5, 5], c: '#ffd45f' }, nose,
                ol({ p: [[43, 38], [58, 38], [54, 43], [47, 43]], c: lip })],
        cheer: [band, { e: [50, 27, 6.5, 6], c: '#fff0a0' },
                { e: [36, 27, 3, 3], c: '#ffb04f' }, { e: [64, 27, 3, 3], c: '#ffb04f' }, nose,
                ol({ p: [[42, 37], [60, 37], [57, 44], [45, 44]], c: lip })],
        panic: [band, { e: [50, 27, 2.4, 2.6], c: '#ff6a2f' }, nose,
                ol({ e: [51, 40, 4, 5], c: lip })],
        lose:  [ol({ p: [[30, 22], [70, 22], [70, 32], [30, 32]], c: '#1a0c04' }),
                { r: [40, 26, 20, 2.4], c: '#6b3020' }, nose,
                ol({ p: [[45, 42], [56, 42], [53, 38.5], [48, 38.5]], c: lip })]
      };
    })()
  };

  // Boss 4 — the Frostbound. Ice-crowned, pale, still.
  var FROST = {
    width: 96, height: 240,
    body: [].concat(
      [
        ol({ p: [[50, 0], [43, 16], [57, 16]], c: '#bfeaff' }),
        ol({ p: [[32, 3], [26, 19], [40, 15]], c: '#8fd0f0' }),
        ol({ p: [[68, 3], [74, 19], [60, 15]], c: '#8fd0f0' })
      ],
      headBase(),
      [
        ol({ p: [[30, 26], [30, 12], [40, 3], [60, 3], [70, 12], [70, 26], [60, 16], [50, 20], [40, 16]], c: HAIR }),
        ol({ p: [[30, 20], [22, 70], [28, 140], [40, 74], [35, 26]], c: HAIR }),
        ol({ p: [[70, 20], [78, 70], [72, 140], [60, 74], [65, 26]], c: HAIR }),
        { p: [[32, 24], [26, 70], [30, 124], [38, 70]], c: HAIR_S }
      ],
      figure('#9fe8ff', '#3f6b8c'),
      [ol({ e: [56, 113, 4.5, 4.5], c: '#cfeeff' })]
    ),
    faces: faces('#5fc0e8', '#8a5f6a')
  };

  var CHARACTERS = { moss: MOSS, witch: WITCH, ember: EMBER, frost: FROST };
  var CHARACTER_ORDER = ['moss', 'witch', 'ember', 'frost'];

  /* Characters come in two flavours. Shape-op characters carry `body` and
   * `faces` arrays and are drawn with drawOps. Image-backed characters carry
   * `src` — a face-name -> URL map — and are drawn with drawImage, so real
   * artwork can be dropped in without touching anything downstream. */
  var imageCache = {};

  function getImage(src) {
    if (imageCache[src]) return imageCache[src];
    if (typeof Image === 'undefined') return null;
    var im = new Image();
    im.src = src;
    imageCache[src] = im;
    return im;
  }

  // Falls back through the expression list, so a set with fewer than five
  // images still works rather than drawing nothing.
  function faceSrc(ch, face) {
    var order = [face, 'idle', 'happy', 'cheer', 'panic', 'lose'];
    for (var i = 0; i < order.length; i++) {
      if (ch.src[order[i]]) return ch.src[order[i]];
    }
    return null;
  }

  function drawImageCharacter(ctx, ch, face, x, y, scale) {
    var src = faceSrc(ch, face);
    if (!src) return false;
    var im = getImage(src);
    // Not decoded yet — report failure so the caller retries next frame.
    if (!im || !im.complete || !im.naturalWidth) return false;

    var w = ch.width * scale;
    var h = ch.height * scale;
    ctx.imageSmoothingEnabled = ch.smooth !== false;
    ctx.drawImage(im, x, y, w, h);

    // Optional per-boss wash, so supplied art still shifts with the theme.
    if (ch.tint) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = ch.tintStrength === undefined ? 0.3 : ch.tintStrength;
      ctx.fillStyle = ch.tint;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    return true;
  }

  var scratch = null;

  /* Rasterises the character at 1:1 then blits it upscaled with smoothing
   * off, so the shapes become hard-edged pixels rather than smooth curves. */
  function drawCharacter(ctx, ch, face, x, y, scale) {
    if (ch && ch.src) return drawImageCharacter(ctx, ch, face, x, y, scale);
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
    SKINS: SKINS,
    CHARACTER_ORDER: CHARACTER_ORDER,
    drawOps: drawOps,
    drawCharacter: drawCharacter,
    getImage: getImage,
    faceSrc: faceSrc
  };
});
