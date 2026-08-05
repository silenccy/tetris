/* Tetris rules engine — pure state, no DOM.
 *
 * Implements the usual guideline behaviour: SRS rotation with wall kicks,
 * a 7-bag randomiser, hold, lock delay, T-spin detection, and back-to-back
 * plus combo scoring. Rendering and input live in tetris.js.
 *
 * Loads as a browser global (TetrisEngine) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var COLS = 10;
  var ROWS = 20;          // visible rows
  var HIDDEN = 2;         // buffer rows above the visible field
  var TOTAL_ROWS = ROWS + HIDDEN;

  var LOCK_DELAY = 500;
  var MAX_LOCK_RESETS = 15;
  var CLEAR_DELAY = 140;
  var MESSAGE_TIME = 900;
  var PREVIEW_COUNT = 5;

  var PIECES = {
    I: { color: '#31c7ef', kicks: 'I', x: 3,
         cells: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    J: { color: '#5a65d8', kicks: 'JLSTZ', x: 3,
         cells: [[1,0,0],[1,1,1],[0,0,0]] },
    L: { color: '#ef7921', kicks: 'JLSTZ', x: 3,
         cells: [[0,0,1],[1,1,1],[0,0,0]] },
    O: { color: '#f7d308', kicks: 'O', x: 4,
         cells: [[1,1],[1,1]] },
    S: { color: '#42b642', kicks: 'JLSTZ', x: 3,
         cells: [[0,1,1],[1,1,0],[0,0,0]] },
    T: { color: '#ad4d9c', kicks: 'JLSTZ', x: 3,
         cells: [[0,1,0],[1,1,1],[0,0,0]] },
    Z: { color: '#ef2029', kicks: 'JLSTZ', x: 3,
         cells: [[1,1,0],[0,1,1],[0,0,0]] }
  };
  var TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  // Standard SRS offsets, written in the usual y-up convention. Screen y grows
  // downward, so the y component is negated where it is applied.
  var KICKS = {
    JLSTZ: {
      '0>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
      '1>0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
      '1>2': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
      '2>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
      '2>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
      '3>2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
      '3>0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
      '0>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]]
    },
    I: {
      '0>1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
      '1>0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
      '1>2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
      '2>1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
      '2>3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
      '3>2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
      '3>0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
      '0>3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]]
    },
    O: {}
  };

  var LINE_SCORES = [0, 100, 300, 500, 800];
  var TSPIN_SCORES = [400, 800, 1200, 1600];
  var MINI_SCORES = [100, 200, 400, 1600];
  var CLEAR_NAMES = ['', 'SINGLE', 'DOUBLE', 'TRIPLE'];

  function emptyRow() { return new Array(COLS).fill(null); }

  function rotateMatrix(cells, dir) {
    var n = cells.length;
    var out = [];
    for (var r = 0; r < n; r++) {
      out.push(new Array(n).fill(0));
      for (var c = 0; c < n; c++) {
        out[r][c] = dir > 0 ? cells[n - 1 - c][r] : cells[c][n - 1 - r];
      }
    }
    return out;
  }

  /* options:
   *   rng       - () => [0,1), for a seedable bag
   *   sequence  - fixed array of piece types, cycled; overrides the bag
   *   clearDelay - ms the line-clear animation holds rows before collapsing */
  function Game(options) {
    options = options || {};
    this.rng = options.rng || Math.random;
    this.sequence = options.sequence || null;
    this.clearDelay = options.clearDelay === undefined ? CLEAR_DELAY : options.clearDelay;
    this.seqIndex = 0;
    this.reset();
  }

  Game.prototype.reset = function () {
    this.grid = [];
    for (var y = 0; y < TOTAL_ROWS; y++) this.grid.push(emptyRow());

    this.piece = null;
    this.hold = null;
    this.canHold = true;
    this.bag = [];
    this.queue = [];
    this.seqIndex = 0;

    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = -1;
    this.backToBack = false;

    this.status = 'ready';
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.grounded = false;
    this.clearRows = null;
    this.clearTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.softDropping = false;
    this.lastKick = 0;
    this.lastMoveWasRotation = false;

    for (var i = 0; i < PREVIEW_COUNT; i++) this.queue.push(this.pullType());
    this.spawn();
  };

  Game.prototype.start = function () {
    this.reset();
    this.status = 'playing';
  };

  Game.prototype.togglePause = function () {
    if (this.status === 'playing') this.status = 'paused';
    else if (this.status === 'paused') this.status = 'playing';
  };

  // ------------------------------------------------------------ piece supply

  Game.prototype.pullType = function () {
    if (this.sequence) {
      return this.sequence[this.seqIndex++ % this.sequence.length];
    }
    if (this.bag.length === 0) {
      this.bag = TYPES.slice();
      for (var i = this.bag.length - 1; i > 0; i--) {
        var j = Math.floor(this.rng() * (i + 1));
        var t = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = t;
      }
    }
    return this.bag.pop();
  };

  Game.prototype.spawn = function (type) {
    var fromQueue = !type;
    if (fromQueue) type = this.queue.shift();

    this.piece = {
      type: type,
      cells: PIECES[type].cells.map(function (row) { return row.slice(); }),
      x: PIECES[type].x,
      y: 1,             // pokes one row into the visible field
      rot: 0
    };
    if (fromQueue) this.queue.push(this.pullType());

    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.grounded = false;
    this.lastMoveWasRotation = false;

    // Block out: no room for the new piece.
    if (this.collides(this.piece, 0, 0, this.piece.cells)) this.status = 'over';
  };

  // ----------------------------------------------------------------- physics

  Game.prototype.collides = function (p, dx, dy, cells) {
    var n = cells.length;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        var x = p.x + c + dx;
        var y = p.y + r + dy;
        if (x < 0 || x >= COLS || y >= TOTAL_ROWS) return true;
        if (y >= 0 && this.grid[y][x]) return true;
      }
    }
    return false;
  };

  Game.prototype.active = function () {
    return this.status === 'playing' && this.piece && !this.clearRows;
  };

  Game.prototype.moveBy = function (dx, dy) {
    if (!this.active()) return false;
    if (this.collides(this.piece, dx, dy, this.piece.cells)) return false;
    this.piece.x += dx;
    this.piece.y += dy;
    this.lastMoveWasRotation = false;
    this.touchLockTimer();
    return true;
  };

  Game.prototype.rotate = function (dir) {
    if (!this.active() || this.piece.type === 'O') return false;
    var from = this.piece.rot;
    var to = (from + (dir > 0 ? 1 : 3)) % 4;
    var rotated = rotateMatrix(this.piece.cells, dir);
    var table = KICKS[PIECES[this.piece.type].kicks][from + '>' + to];

    for (var i = 0; i < table.length; i++) {
      var dx = table[i][0];
      var dy = -table[i][1];
      if (this.collides(this.piece, dx, dy, rotated)) continue;
      this.piece.cells = rotated;
      this.piece.x += dx;
      this.piece.y += dy;
      this.piece.rot = to;
      this.lastKick = i;
      this.lastMoveWasRotation = true;
      this.touchLockTimer();
      return true;
    }
    return false;
  };

  // A move that keeps the piece grounded refreshes the lock delay, but only a
  // bounded number of times so a piece cannot be stalled indefinitely.
  Game.prototype.touchLockTimer = function () {
    if (this.grounded && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets++;
    }
  };

  Game.prototype.ghostOffset = function () {
    if (!this.piece) return 0;
    var dy = 0;
    while (!this.collides(this.piece, 0, dy + 1, this.piece.cells)) dy++;
    return dy;
  };

  Game.prototype.softDrop = function () {
    if (!this.moveBy(0, 1)) return false;
    this.score++;
    this.gravityTimer = 0;
    return true;
  };

  Game.prototype.hardDrop = function () {
    if (!this.active()) return false;
    var dy = this.ghostOffset();
    // Only a drop that actually travels counts as a move; hard-dropping a
    // piece that is already resting must not cancel a T-spin.
    if (dy > 0) {
      this.piece.y += dy;
      this.score += dy * 2;
      this.lastMoveWasRotation = false;
    }
    this.lock();
    return true;
  };

  Game.prototype.holdPiece = function () {
    if (!this.active() || !this.canHold) return false;
    var swap = this.hold;
    this.hold = this.piece.type;
    this.canHold = false;
    this.spawn(swap || undefined);
    return true;
  };

  // -------------------------------------------------------- locking, scoring

  Game.prototype.isBlocked = function (x, y) {
    if (x < 0 || x >= COLS || y >= TOTAL_ROWS) return true;
    if (y < 0) return false;
    return !!this.grid[y][x];
  };

  // Three-corner rule: a T is spun in when three of the four corners around
  // its centre are occupied. Both corners on the pointing side make it a full
  // T-spin; otherwise it is a mini, unless the last kick offset was used.
  Game.prototype.detectTSpin = function () {
    if (this.piece.type !== 'T' || !this.lastMoveWasRotation) return null;
    var corners = [[0, 0], [2, 0], [0, 2], [2, 2]];  // TL, TR, BL, BR
    var front = { 0: [0, 1], 1: [1, 3], 2: [2, 3], 3: [0, 2] }[this.piece.rot];
    var frontCount = 0, total = 0;

    for (var i = 0; i < 4; i++) {
      if (!this.isBlocked(this.piece.x + corners[i][0], this.piece.y + corners[i][1])) continue;
      total++;
      if (front.indexOf(i) !== -1) frontCount++;
    }
    if (total < 3) return null;
    if (frontCount === 2 || this.lastKick === 4) return 'tspin';
    return 'mini';
  };

  Game.prototype.lock = function () {
    var n = this.piece.cells.length;
    var aboveField = true;
    var r, c;

    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!this.piece.cells[r][c]) continue;
        var y = this.piece.y + r;
        if (y < 0) continue;
        this.grid[y][this.piece.x + c] = this.piece.type;
        if (y >= HIDDEN) aboveField = false;
      }
    }

    // Lock out: the piece came to rest entirely inside the buffer.
    if (aboveField) {
      this.status = 'over';
      this.piece = null;
      return;
    }

    var spin = this.detectTSpin();
    var full = [];
    for (var y2 = 0; y2 < TOTAL_ROWS; y2++) {
      var filled = 0;
      for (var x = 0; x < COLS; x++) if (this.grid[y2][x]) filled++;
      if (filled === COLS) full.push(y2);
    }

    this.award(full.length, spin);
    this.piece = null;
    this.canHold = true;

    if (full.length) {
      this.clearRows = full;
      this.clearTimer = this.clearDelay;
      if (this.clearDelay <= 0) this.collapse();
    } else {
      this.spawn();
    }
  };

  Game.prototype.award = function (cleared, spin) {
    var points = 0;
    var label = '';

    if (spin === 'tspin') {
      points = TSPIN_SCORES[cleared];
      label = 'T-SPIN' + (cleared ? ' ' + CLEAR_NAMES[cleared] : '');
    } else if (spin === 'mini') {
      points = MINI_SCORES[cleared];
      label = 'T-SPIN MINI' + (cleared ? ' ' + CLEAR_NAMES[cleared] : '');
    } else if (cleared) {
      points = LINE_SCORES[cleared];
      label = cleared === 4 ? 'TETRIS' : CLEAR_NAMES[cleared];
    }

    var difficult = cleared > 0 && (cleared === 4 || spin !== null);

    if (cleared > 0) {
      if (difficult && this.backToBack) {
        points = Math.floor(points * 1.5);
        label = 'B2B ' + label;
      }
      this.backToBack = difficult;
      this.combo++;
      if (this.combo > 0) {
        points += 50 * this.combo;
        label += ' +' + this.combo + ' COMBO';
      }
      this.lines += cleared;
      var newLevel = Math.floor(this.lines / 10) + 1;
      if (newLevel > this.level) this.level = newLevel;
      if (this.isPerfectClear()) {
        points += 1000;
        label = 'PERFECT CLEAR';
      }
    } else {
      this.combo = -1;   // any lock without a clear breaks the combo
    }

    if (points) this.score += points * this.level;
    if (label) {
      this.message = label;
      this.messageTimer = MESSAGE_TIME;
    }
  };

  // Called after the piece merges but before rows collapse: the board comes
  // out empty exactly when every row is either completely full or empty.
  Game.prototype.isPerfectClear = function () {
    for (var y = 0; y < TOTAL_ROWS; y++) {
      var filled = 0;
      for (var x = 0; x < COLS; x++) if (this.grid[y][x]) filled++;
      if (filled !== 0 && filled !== COLS) return false;
    }
    return true;
  };

  // Splicing low-to-high stays correct because each unshift shifts the
  // remaining rows back down by one.
  Game.prototype.collapse = function () {
    for (var i = 0; i < this.clearRows.length; i++) {
      this.grid.splice(this.clearRows[i], 1);
      this.grid.unshift(emptyRow());
    }
    this.clearRows = null;
    this.clearTimer = 0;
    this.spawn();
  };

  Game.prototype.gravityInterval = function () {
    var seconds = Math.pow(0.8 - (this.level - 1) * 0.007, this.level - 1);
    return Math.max(seconds * 1000, 20);
  };

  // -------------------------------------------------------------------- tick

  Game.prototype.update = function (dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.status !== 'playing') return;

    if (this.clearRows) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) this.collapse();
      return;
    }
    if (!this.piece) return;

    var interval = this.gravityInterval();
    if (this.softDropping) interval = Math.min(interval, Math.max(interval / 20, 15));

    this.gravityTimer += dt;
    while (this.gravityTimer >= interval) {
      this.gravityTimer -= interval;
      if (this.collides(this.piece, 0, 1, this.piece.cells)) break;
      this.piece.y++;
      this.lastMoveWasRotation = false;
      if (this.softDropping) this.score++;
    }

    // Lock delay only runs while the piece is resting on something.
    if (this.collides(this.piece, 0, 1, this.piece.cells)) {
      if (!this.grounded) { this.grounded = true; this.lockTimer = 0; }
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY) this.lock();
    } else if (this.grounded) {
      this.grounded = false;
      this.lockTimer = 0;
    }
  };

  return {
    Game: Game,
    PIECES: PIECES,
    TYPES: TYPES,
    KICKS: KICKS,
    rotateMatrix: rotateMatrix,
    COLS: COLS,
    ROWS: ROWS,
    HIDDEN: HIDDEN,
    TOTAL_ROWS: TOTAL_ROWS,
    LOCK_DELAY: LOCK_DELAY,
    MAX_LOCK_RESETS: MAX_LOCK_RESETS,
    PREVIEW_COUNT: PREVIEW_COUNT
  };
});
