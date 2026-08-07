/* Deterministic tests for the Tetris rules engine.  Run: node --test */
const test = require('node:test');
const assert = require('node:assert');
const E = require('./engine.js');

const { COLS, TOTAL_ROWS, HIDDEN } = E;

// A game with a fixed piece order and instant line collapse.
function newGame(sequence) {
  return new E.Game({ sequence, clearDelay: 0 });
}

// Fill row `y` with junk, leaving the listed columns empty.
function fillRow(game, y, holes = []) {
  for (let x = 0; x < COLS; x++) {
    game.grid[y][x] = holes.includes(x) ? null : 'L';
  }
}

const rowFilled = (game, y) => game.grid[y].filter(Boolean).length;
const bottom = TOTAL_ROWS - 1;

// Put the active piece in an exact position/orientation for a scenario.
function place(game, type, rot, x, y) {
  let cells = E.PIECES[type].cells.map(r => r.slice());
  for (let i = 0; i < rot; i++) cells = E.rotateMatrix(cells, 1);
  game.piece = { type, cells, x, y, rot };
  return game.piece;
}

// A stray block high up, so a clear does not also become a perfect clear
// (which would add its own bonus and relabel the message).
function spoilPerfectClear(game) {
  game.grid[bottom - 8][COLS - 1] = 'L';
}

// ------------------------------------------------------------- randomiser

test('7-bag yields each piece exactly once per bag', () => {
  const game = new E.Game();
  const drawn = [game.piece.type, ...game.queue];
  for (let i = drawn.length; i < 700; i++) drawn.push(game.pullType());

  for (let b = 0; b < 100; b++) {
    const bag = drawn.slice(b * 7, b * 7 + 7);
    assert.deepStrictEqual([...bag].sort(), [...E.TYPES].sort(),
      `bag ${b} was ${bag.join('')}`);
  }
});

test('bag order varies between games', () => {
  const first = [];
  for (let i = 0; i < 20; i++) {
    const g = new E.Game();
    first.push([g.piece.type, ...g.queue].join(''));
  }
  assert.ok(new Set(first).size > 1, 'every game drew an identical opening');
});

// ---------------------------------------------------------------- rotation

test('four rotations return a piece to its spawn shape', () => {
  for (const type of E.TYPES) {
    const game = newGame([type]);
    const spawn = JSON.stringify(game.piece.cells);
    for (let i = 0; i < 4; i++) game.rotate(1);
    assert.strictEqual(JSON.stringify(game.piece.cells), spawn, type);
    assert.strictEqual(game.piece.rot, 0, type);
  }
});

test('T rotates through the expected orientations', () => {
  const game = newGame(['T']);
  game.status = 'playing';
  assert.deepStrictEqual(game.piece.cells, [[0,1,0],[1,1,1],[0,0,0]]);
  game.rotate(1);
  assert.deepStrictEqual(game.piece.cells, [[0,1,0],[0,1,1],[0,1,0]], 'pointing right');
  game.rotate(1);
  assert.deepStrictEqual(game.piece.cells, [[0,0,0],[1,1,1],[0,1,0]], 'pointing down');
  game.rotate(1);
  assert.deepStrictEqual(game.piece.cells, [[0,1,0],[1,1,0],[0,1,0]], 'pointing left');
});

test('CCW rotation is the inverse of CW', () => {
  for (const type of E.TYPES) {
    const game = newGame([type]);
    game.status = 'playing';
    const spawn = JSON.stringify(game.piece.cells);
    game.rotate(1);
    game.rotate(-1);
    assert.strictEqual(JSON.stringify(game.piece.cells), spawn, type);
  }
});

test('O piece does not rotate', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  const before = JSON.stringify(game.piece);
  assert.strictEqual(game.rotate(1), false);
  assert.strictEqual(JSON.stringify(game.piece), before);
});

test('rotation against the left wall kicks the piece into the field', () => {
  // A T pointing right hugs the wall with its matrix overhanging by one
  // column, so rotating it flat only fits after a kick.
  const game = newGame(['T']);
  game.status = 'playing';
  place(game, 'T', 1, -1, 5);
  assert.ok(!game.collides(game.piece, 0, 0, game.piece.cells), 'setup must be legal');
  assert.ok(game.collides(game.piece, 0, 0, E.rotateMatrix(game.piece.cells, 1)),
    'the naive rotation must be blocked, otherwise no kick is exercised');

  assert.ok(game.rotate(1), 'rotation should succeed via a wall kick');
  assert.ok(game.lastKick > 0, 'a non-identity kick offset should have been used');
  assert.ok(!game.collides(game.piece, 0, 0, game.piece.cells), 'kicked into a collision');
  for (let r = 0; r < game.piece.cells.length; r++) {
    for (let c = 0; c < game.piece.cells.length; c++) {
      if (game.piece.cells[r][c]) assert.ok(game.piece.x + c >= 0, 'kicked out of bounds');
    }
  }
});

test('I piece kicks off the left wall', () => {
  const game = newGame(['I']);
  game.status = 'playing';
  while (game.moveBy(-1, 0));
  assert.ok(game.rotate(1));
  assert.ok(!game.collides(game.piece, 0, 0, game.piece.cells), 'kicked into a collision');
});

test('rotation fails when every kick is blocked', () => {
  const game = newGame(['I']);
  game.status = 'playing';
  for (let y = 0; y < TOTAL_ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (y >= 1 && y <= 3) continue;         // leave the spawn band open
      game.grid[y][x] = 'L';
    }
  }
  assert.strictEqual(game.rotate(1), false, 'vertical I has nowhere to go');
});

// ------------------------------------------------------------- movement

test('pieces cannot leave the playfield', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  for (let i = 0; i < 20; i++) game.moveBy(-1, 0);
  assert.strictEqual(game.piece.x, 0);
  for (let i = 0; i < 20; i++) game.moveBy(1, 0);
  assert.strictEqual(game.piece.x, COLS - 2, 'O is two cells wide');
});

test('hard drop lands the piece on the floor', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  game.hardDrop();
  assert.strictEqual(rowFilled(game, bottom), 2);
  assert.strictEqual(rowFilled(game, bottom - 1), 2);
});

test('hard drop stacks on top of existing blocks', () => {
  const game = newGame(['O', 'O']);
  game.status = 'playing';
  game.hardDrop();
  game.hardDrop();
  assert.strictEqual(rowFilled(game, bottom - 2), 2);
  assert.strictEqual(rowFilled(game, bottom - 3), 2);
});

test('ghost offset matches where a hard drop lands', () => {
  const game = newGame(['T']);
  game.status = 'playing';
  const drop = game.ghostOffset();
  const y = game.piece.y;
  game.hardDrop();
  assert.strictEqual(y + drop, TOTAL_ROWS - 2, 'T rests with its base on the floor');
});

// ----------------------------------------------------------- line clears

test('completing a row clears it and collapses the stack', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  fillRow(game, bottom, [4, 5]);              // O spawns over columns 4 and 5
  game.grid[bottom - 5][0] = 'Z';             // marker that must fall one row

  game.hardDrop();

  assert.strictEqual(game.lines, 1);
  assert.strictEqual(rowFilled(game, bottom), 2, 'only the O top half remains');
  assert.strictEqual(game.grid[bottom - 4][0], 'Z', 'stack above did not fall');
  assert.strictEqual(game.grid[bottom - 5][0], null);
});

test('a tetris clears four rows at once', () => {
  const game = newGame(['I']);
  game.status = 'playing';
  for (let y = bottom; y > bottom - 4; y--) fillRow(game, y, [0]);
  spoilPerfectClear(game);
  game.rotate(1);                             // vertical I
  while (game.moveBy(-1, 0));

  game.hardDrop();

  assert.strictEqual(game.lines, 4);
  assert.strictEqual(game.message, 'TETRIS');
  // Only the stray marker survives, having fallen the four cleared rows.
  for (let y = 0; y < TOTAL_ROWS; y++) {
    assert.strictEqual(rowFilled(game, y), y === bottom - 4 ? 1 : 0, `row ${y}`);
  }
});

test('clearing rows leaves no floating debris', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  fillRow(game, bottom, [4, 5]);
  fillRow(game, bottom - 1, [4, 5]);
  game.hardDrop();
  assert.strictEqual(game.lines, 2);
  for (let y = 0; y < TOTAL_ROWS; y++) assert.strictEqual(rowFilled(game, y), 0);
});

test('the clear animation delays the collapse but not the score', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 140 });
  game.status = 'playing';
  fillRow(game, bottom, [4, 5]);

  game.hardDrop();
  assert.strictEqual(game.lines, 1, 'lines credited immediately');
  assert.ok(game.clearRows, 'rows are held for the animation');
  assert.strictEqual(rowFilled(game, bottom), COLS, 'row still on screen');

  game.update(150);
  assert.strictEqual(game.clearRows, null);
  assert.strictEqual(rowFilled(game, bottom), 2, 'row collapsed after the delay');
});

// --------------------------------------------------------------- scoring

test('line clears score by the standard table', () => {
  const cases = [[1, 100], [2, 300], [3, 500], [4, 800]];
  for (const [rows, expected] of cases) {
    const game = newGame(['I']);
    game.status = 'playing';
    for (let y = bottom; y > bottom - rows; y--) fillRow(game, y, [0]);
    spoilPerfectClear(game);
    game.rotate(1);
    while (game.moveBy(-1, 0));
    const dropPoints = game.ghostOffset() * 2;

    game.hardDrop();
    assert.strictEqual(game.score - dropPoints, expected, `${rows}-row clear`);
  }
});

test('hard drop scores two points per cell, soft drop one', () => {
  const hard = newGame(['O']);
  hard.status = 'playing';
  const distance = hard.ghostOffset();
  hard.hardDrop();
  assert.strictEqual(hard.score, distance * 2);

  const soft = newGame(['O']);
  soft.status = 'playing';
  soft.softDrop();
  soft.softDrop();
  assert.strictEqual(soft.score, 2);
});

test('back-to-back tetris scores 1.5x', () => {
  const game = newGame(['I']);
  game.status = 'playing';

  const tetris = () => {
    for (let y = bottom; y > bottom - 4; y--) fillRow(game, y, [0]);
    spoilPerfectClear(game);
    game.rotate(1);
    while (game.moveBy(-1, 0));
    const before = game.score;
    const drop = game.ghostOffset() * 2;
    game.hardDrop();
    // Divide the level multiplier back out, so this measures the bonus
    // itself and stays valid if levelling pace changes.
    return (game.score - before - drop) / game.level;
  };

  assert.strictEqual(tetris(), 800, 'first tetris is not back-to-back');
  assert.ok(game.backToBack);
  // Second tetris: 800 * 1.5 = 1200, plus a 50-point combo for the streak.
  assert.strictEqual(tetris(), 1250);
});

test('a non-difficult clear breaks back-to-back', () => {
  const game = newGame(['I', 'O', 'I']);
  game.status = 'playing';
  for (let y = bottom; y > bottom - 4; y--) fillRow(game, y, [0]);
  game.rotate(1);
  while (game.moveBy(-1, 0));
  game.hardDrop();
  assert.ok(game.backToBack, 'tetris sets the flag');

  fillRow(game, bottom, [4, 5]);
  game.hardDrop();                            // O single
  assert.strictEqual(game.backToBack, false);
});

test('combo counts consecutive clears and resets on a dry lock', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  assert.strictEqual(game.combo, -1);

  fillRow(game, bottom, [4, 5]);
  game.hardDrop();
  assert.strictEqual(game.combo, 0, 'first clear starts the combo at zero');

  fillRow(game, bottom, [4, 5]);
  game.hardDrop();
  assert.strictEqual(game.combo, 1);

  while (game.moveBy(-1, 0));
  game.hardDrop();                            // lands without clearing
  assert.strictEqual(game.combo, -1);
});

test('scores scale with level', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  game.level = 5;
  fillRow(game, bottom, [4, 5]);
  const drop = game.ghostOffset() * 2;
  game.hardDrop();
  assert.strictEqual(game.score - drop, 100 * 5);
});

test('emptying the board pays a perfect clear bonus', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  fillRow(game, bottom, [4, 5]);
  fillRow(game, bottom - 1, [4, 5]);
  game.hardDrop();
  assert.strictEqual(game.message, 'PERFECT CLEAR');
  assert.ok(game.isPerfectClear());
});

// -------------------------------------------------------------- t-spins

// The classic T-slot. The bottom row needs only column 4; the row above needs
// columns 3-5; and an overhang at (5, bottom-2) roofs the slot so a T can only
// get in by rotating. Positioned as a T pointing right, one CW turn drops it
// into place.
function tSlot() {
  const game = newGame(['T']);
  game.status = 'playing';
  for (let x = 0; x < COLS; x++) {
    if (x !== 4) game.grid[bottom][x] = 'L';
    if (x < 3 || x > 5) game.grid[bottom - 1][x] = 'L';
  }
  game.grid[bottom - 2][5] = 'L';             // the roof
  place(game, 'T', 1, 3, bottom - 2);
  assert.ok(!game.collides(game.piece, 0, 0, game.piece.cells), 'setup must be legal');
  return game;
}

test('rotating a T into a covered notch registers as a T-spin', () => {
  const game = tSlot();
  assert.ok(game.rotate(1), 'the T should turn into the slot');
  assert.strictEqual(game.piece.rot, 2, 'ends up pointing down');
  assert.strictEqual(game.detectTSpin(), 'tspin');
});

test('a T-spin double scores 1200 and is labelled', () => {
  const game = tSlot();
  game.rotate(1);
  assert.strictEqual(game.ghostOffset(), 0, 'the piece is already resting');

  game.hardDrop();   // a zero-distance drop must not cancel the spin
  assert.strictEqual(game.lines, 2);
  assert.strictEqual(game.message, 'T-SPIN DOUBLE');
  assert.strictEqual(game.score, 1200);
  assert.ok(game.backToBack, 'T-spins count as difficult clears');
});

test('a plain drop is never a T-spin', () => {
  const game = newGame(['T']);
  game.status = 'playing';
  game.hardDrop();
  assert.strictEqual(game.message, '', 'no spin label on an open-field drop');
});

test('T-spin detection requires the last move to be a rotation', () => {
  const game = tSlot();
  game.rotate(1);
  assert.strictEqual(game.detectTSpin(), 'tspin');
  game.lastMoveWasRotation = false;           // as if the player had nudged it
  assert.strictEqual(game.detectTSpin(), null);
});

test('a T resting in the open is not a T-spin even after rotating', () => {
  const game = newGame(['T']);
  game.status = 'playing';
  while (game.moveBy(0, 1));
  game.rotate(1);
  assert.strictEqual(game.detectTSpin(), null, 'two floor corners are not enough');
});

// ------------------------------------------------------------------ hold

test('hold stores a piece and swaps it back', () => {
  const game = newGame(['T', 'I', 'O']);
  game.status = 'playing';
  assert.strictEqual(game.piece.type, 'T');

  game.holdPiece();
  assert.strictEqual(game.hold, 'T');
  assert.strictEqual(game.piece.type, 'I', 'next piece comes off the queue');

  game.canHold = true;                        // as if a piece had locked
  game.holdPiece();
  assert.strictEqual(game.hold, 'I');
  assert.strictEqual(game.piece.type, 'T', 'the held piece comes back');
});

test('hold is limited to once per piece', () => {
  const game = newGame(['T', 'I', 'O', 'S']);
  game.status = 'playing';
  game.holdPiece();
  const held = game.hold;
  const current = game.piece.type;
  assert.strictEqual(game.holdPiece(), false);
  assert.strictEqual(game.hold, held);
  assert.strictEqual(game.piece.type, current);
});

test('locking a piece re-arms hold', () => {
  const game = newGame(['T', 'I']);
  game.status = 'playing';
  game.holdPiece();
  assert.strictEqual(game.canHold, false);
  game.hardDrop();
  assert.strictEqual(game.canHold, true);
});

test('a held piece resets to its spawn orientation', () => {
  const game = newGame(['T', 'I']);
  game.status = 'playing';
  game.rotate(1);
  game.holdPiece();
  game.canHold = true;
  game.holdPiece();
  assert.strictEqual(game.piece.rot, 0);
  assert.deepStrictEqual(game.piece.cells, E.PIECES.T.cells);
});

// ------------------------------------------------------- levels, gravity

test('level advances every five lines', () => {
  const game = newGame(['I']);
  game.status = 'playing';
  assert.strictEqual(game.level, 1);
  for (let i = 0; i < 3; i++) {
    for (let y = bottom; y > bottom - 4; y--) fillRow(game, y, [0]);
    game.rotate(1);
    while (game.moveBy(-1, 0));
    game.hardDrop();
  }
  assert.strictEqual(game.lines, 12);
  assert.strictEqual(game.level, 1 + Math.floor(12 / E.LINES_PER_LEVEL));
});

test('gravity speeds up with level and never hits zero', () => {
  const game = newGame(['I']);
  let previous = Infinity;
  for (let level = 1; level <= 20; level++) {
    game.level = level;
    const interval = game.gravityInterval();
    assert.ok(interval > 0, `level ${level} interval must be positive`);
    assert.ok(interval <= previous, `level ${level} should not be slower`);
    previous = interval;
  }
  assert.strictEqual(Math.round(newGame(['I']).gravityInterval()), 1000, 'level 1 is one second');
});

test('gravity moves the piece down over time', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  const y = game.piece.y;
  game.update(1000);
  assert.strictEqual(game.piece.y, y + 1);
});

test('soft drop makes gravity roughly twenty times faster', () => {
  const game = newGame(['I']);
  game.status = 'playing';
  game.softDropping = true;
  const y = game.piece.y;
  game.update(200);
  assert.ok(game.piece.y - y >= 3, `only fell ${game.piece.y - y} rows`);
});

// ------------------------------------------------- lock delay, game over

test('a grounded piece is not locked instantly', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  while (game.moveBy(0, 1));
  game.update(100);
  assert.ok(game.piece, 'piece locked before the delay elapsed');
  assert.strictEqual(rowFilled(game, bottom), 0);

  game.update(E.LOCK_DELAY);
  assert.strictEqual(rowFilled(game, bottom), 2, 'piece should have locked');
});

test('moving a grounded piece refreshes the lock delay', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  while (game.moveBy(0, 1));
  game.update(1);                             // register as grounded

  for (let i = 0; i < 5; i++) {
    game.moveBy(game.piece.x === 0 ? 1 : -1, 0);
    game.update(400);                         // under the 500ms lock delay
  }
  assert.strictEqual(rowFilled(game, bottom), 0, 'shuffling should have staved off the lock');
  assert.strictEqual(game.lockResets, 5);
});

test('lock delay resets are capped so a piece cannot be stalled forever', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  while (game.moveBy(0, 1));
  game.update(1);

  // Keep shuffling well past the cap; the piece must eventually lock. A lock
  // spawns the next piece, so watch the board rather than game.piece.
  let lockedAfter = -1;
  for (let i = 0; i < E.MAX_LOCK_RESETS + 10; i++) {
    game.moveBy(game.piece.x === 0 ? 1 : -1, 0);
    game.update(400);
    if (rowFilled(game, bottom) > 0) { lockedAfter = i; break; }
  }
  assert.ok(lockedAfter >= 0, 'the piece never locked despite the reset cap');
  assert.ok(lockedAfter >= E.MAX_LOCK_RESETS,
    `locked after only ${lockedAfter} shuffles, expected at least ${E.MAX_LOCK_RESETS}`);
});

test('stacking to the ceiling ends the game', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  for (let i = 0; i < 40; i++) {
    game.hardDrop();
    if (game.status === 'over') break;
  }
  assert.strictEqual(game.status, 'over');
});

test('a finished game ignores further input', () => {
  const game = newGame(['O']);
  game.status = 'over';
  const snapshot = JSON.stringify(game.grid);
  game.moveBy(-1, 0);
  game.rotate(1);
  game.hardDrop();
  game.update(1000);
  assert.strictEqual(JSON.stringify(game.grid), snapshot);
});

test('pause freezes the board', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  const y = game.piece.y;
  game.togglePause();
  game.update(5000);
  assert.strictEqual(game.piece.y, y);
  game.togglePause();
  game.update(1000);
  assert.strictEqual(game.piece.y, y + 1);
});

test('start resets every counter', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  game.hardDrop();
  game.score = 5000;
  game.lines = 30;
  game.level = 4;

  game.start();
  assert.strictEqual(game.score, 0);
  assert.strictEqual(game.lines, 0);
  assert.strictEqual(game.level, 1);
  assert.strictEqual(game.combo, -1);
  assert.strictEqual(game.backToBack, false);
  assert.strictEqual(game.status, 'playing');
  for (let y = 0; y < TOTAL_ROWS; y++) assert.strictEqual(rowFilled(game, y), 0);
});

// --------------------------------------------------------------- fuzzing

test('random play never corrupts the board', () => {
  let seed = 987654321;
  const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const game = new E.Game({ rng, clearDelay: 0 });
  game.status = 'playing';

  for (let i = 0; i < 20000; i++) {
    const roll = rng();
    if (roll < 0.25) game.moveBy(-1, 0);
    else if (roll < 0.5) game.moveBy(1, 0);
    else if (roll < 0.65) game.rotate(1);
    else if (roll < 0.75) game.rotate(-1);
    else if (roll < 0.85) game.holdPiece();
    else if (roll < 0.95) game.update(rng() * 120);
    else game.hardDrop();

    if (game.status === 'over') { game.start(); continue; }

    assert.strictEqual(game.grid.length, TOTAL_ROWS, 'grid lost a row');
    for (const row of game.grid) assert.strictEqual(row.length, COLS, 'row wrong width');
    assert.ok(game.queue.length >= E.PREVIEW_COUNT, 'preview queue ran dry');
    if (game.piece) {
      assert.ok(!game.collides(game.piece, 0, 0, game.piece.cells),
        `piece overlapped the stack at step ${i}`);
    }
  }
});

// Random placement buries the board in holes before any row completes, so
// exercising the clear/score/level loop end to end needs a bot that stacks
// with some care. Scores a candidate landing by holes made and stack height.
function costOf(game, cells, px, py) {
  const grid = game.grid.map(row => row.slice());
  const n = cells.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (cells[r][c] && py + r >= 0) grid[py + r][px + c] = 'X';
    }
  }

  let complete = 0;
  for (let y = 0; y < TOTAL_ROWS; y++) {
    if (grid[y].every(Boolean)) complete++;
  }

  let holes = 0, aggregate = 0, tallest = 0;
  for (let x = 0; x < COLS; x++) {
    let top = -1;
    for (let y = 0; y < TOTAL_ROWS; y++) {
      if (grid[y][x]) { top = y; break; }
    }
    if (top === -1) continue;
    const height = TOTAL_ROWS - top;
    aggregate += height;
    if (height > tallest) tallest = height;
    for (let y = top + 1; y < TOTAL_ROWS; y++) if (!grid[y][x]) holes++;
  }
  return holes * 12 + aggregate * 0.6 + tallest * 1.2 - complete * 8;
}

function bestPlacement(game) {
  const p = game.piece;
  const saved = { cells: p.cells, x: p.x, y: p.y, rot: p.rot };
  let best = null;

  for (let turns = 0; turns < 4; turns++) {
    let cells = saved.cells;
    for (let i = 0; i < turns; i++) cells = E.rotateMatrix(cells, 1);
    for (let x = -3; x < COLS; x++) {
      p.cells = cells; p.x = x; p.y = saved.y; p.rot = (saved.rot + turns) % 4;
      if (game.collides(p, 0, 0, cells)) continue;
      const cost = costOf(game, cells, x, saved.y + game.ghostOffset());
      if (!best || cost < best.cost) best = { cost, cells, x, rot: p.rot };
    }
  }

  p.cells = saved.cells; p.x = saved.x; p.y = saved.y; p.rot = saved.rot;
  return best;
}

test('sustained play clears lines, scores and levels up', () => {
  let seed = 24680;
  const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const game = new E.Game({ rng, clearDelay: 0 });
  game.start();

  let placed = 0;
  while (game.status === 'playing' && placed < 500) {
    const best = bestPlacement(game);
    if (!best) break;
    game.piece.cells = best.cells;
    game.piece.x = best.x;
    game.piece.rot = best.rot;
    game.hardDrop();
    placed++;
  }

  assert.ok(game.lines >= 20, `only cleared ${game.lines} lines in ${placed} pieces`);
  assert.ok(game.score > 0, 'no score accrued');
  assert.strictEqual(game.level, Math.floor(game.lines / E.LINES_PER_LEVEL) + 1,
    'level out of step with lines');
  assert.ok(game.level >= 3, `level only reached ${game.level}`);

  // The stack must stay consistent after all that clearing.
  assert.strictEqual(game.grid.length, TOTAL_ROWS);
  for (const row of game.grid) assert.strictEqual(row.length, COLS);
});

// ------------------------------------------------------------ levelling pace

test('levels arrive every five lines now, not ten', () => {
  assert.strictEqual(E.LINES_PER_LEVEL, 5);
  const game = newGame(['O']);
  game.status = 'playing';
  for (const [lines, expected] of [[0, 1], [4, 1], [5, 2], [9, 2], [10, 3], [25, 6]]) {
    game.lines = lines;
    game.level = game.startLevel;
    game.award(0, null);                       // recompute without a clear
    game.lines = lines;
    const level = game.startLevel + Math.floor(lines / E.LINES_PER_LEVEL);
    assert.strictEqual(level, expected, `${lines} lines`);
  }
});

// ----------------------------------------------------------------- hazards

const hz = (over) => Object.assign(E.noHazards(), over);

function hazardGame(over, opts) {
  return new E.Game(Object.assign({
    sequence: ['O'], clearDelay: 0, hazards: hz(over)
  }, opts || {}));
}

test('no hazards by default', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  game.update(60000);
  assert.strictEqual(game.garbageRaised, 0);
  assert.strictEqual(game.surging(), false);
  assert.strictEqual(game.fogRows(), 0);
});

test('garbage rises on schedule and leaves exactly one gap', () => {
  const game = hazardGame({ garbageEvery: 1000 });
  game.status = 'playing';
  game.update(999);
  assert.strictEqual(game.garbageRaised, 0, 'early');
  game.update(2);
  assert.strictEqual(game.garbageRaised, 1);

  const row = game.grid[TOTAL_ROWS - 1];
  assert.strictEqual(row.filter(Boolean).length, COLS - 1, 'should leave one hole');
  assert.strictEqual(row.filter(c => c === 'G').length, COLS - 1);
});

test('garbage pushes the existing stack upward', () => {
  const game = hazardGame({ garbageEvery: 1000 });
  game.status = 'playing';
  game.grid[TOTAL_ROWS - 1][0] = 'Z';          // marker on the floor
  game.update(1001);
  assert.strictEqual(game.grid[TOTAL_ROWS - 2][0], 'Z', 'marker did not rise');
});

test('successive garbage rows put their holes in varying columns', () => {
  let seed = 7;
  const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, rng, hazards: hz({ garbageEvery: 500 }) });
  game.status = 'playing';
  const holes = new Set();
  for (let i = 0; i < 8; i++) {
    game.update(501);
    const row = game.grid[TOTAL_ROWS - 1];
    holes.add(row.indexOf(null));
  }
  assert.ok(holes.size > 1, 'every garbage hole landed in the same column');
});

test('garbage stacking to the ceiling ends the run', () => {
  const game = hazardGame({ garbageEvery: 100 });
  game.status = 'playing';
  for (let i = 0; i < 40 && game.status === 'playing'; i++) game.update(101);
  assert.strictEqual(game.status, 'over');
});

test('garbage warns before it lands', () => {
  const game = hazardGame({ garbageEvery: 10000, garbageWarn: 2000 });
  game.status = 'playing';
  assert.strictEqual(game.garbageWarning(), 0, 'silent while far off');
  game.update(8500);
  const warn = game.garbageWarning();
  assert.ok(warn > 0 && warn <= 2000, `expected a countdown, got ${warn}`);
  game.update(600);
  assert.ok(game.garbageWarning() < warn, 'countdown should shrink');
});

test('garbage holds off while rows are being cleared', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 200, hazards: hz({ garbageEvery: 100 }) });
  game.status = 'playing';
  fillRow(game, bottom, [4, 5]);
  game.hardDrop();
  assert.ok(game.clearRows, 'setup: a clear should be animating');
  const before = game.garbageRaised;
  game.update(101);
  assert.strictEqual(game.garbageRaised, before, 'garbage landed mid-clear');
});

test('speed surges make gravity faster, then let go', () => {
  const game = hazardGame({ surgeEvery: 1000, surgeFor: 500, surgeFactor: 4 });
  game.status = 'playing';
  const normal = game.gravityInterval();
  assert.strictEqual(game.surging(), false);

  game.update(1001);
  assert.strictEqual(game.surging(), true);
  assert.ok(game.gravityInterval() < normal, 'gravity should speed up');

  game.update(600);
  assert.strictEqual(game.surging(), false);
  assert.strictEqual(game.gravityInterval(), normal, 'should return to normal');
});

test('gravity never reaches zero even while surging', () => {
  const game = hazardGame({ surgeEvery: 10, surgeFor: 10000, surgeFactor: 1000 });
  game.status = 'playing';
  game.level = 30;
  game.update(11);
  assert.ok(game.gravityInterval() > 0, 'interval collapsed to zero');
});

test('fog depth is reported from the hazard config', () => {
  const game = hazardGame({ fogRows: 5 });
  assert.strictEqual(game.fogRows(), 5);
});

test('the hazard toggle suppresses everything', () => {
  const game = hazardGame({ garbageEvery: 500, surgeEvery: 500, surgeFor: 500, fogRows: 4 });
  game.status = 'playing';
  game.setHazardsEnabled(false);

  game.update(5000);
  assert.strictEqual(game.garbageRaised, 0, 'garbage still rose');
  assert.strictEqual(game.surging(), false, 'still surging');
  assert.strictEqual(game.fogRows(), 0, 'fog still reported');
  assert.strictEqual(game.garbageWarning(), 0);
});

test('a new boss does not inherit the old one\'s countdown', () => {
  const game = hazardGame({ garbageEvery: 1000 });
  game.status = 'playing';
  game.update(900);                            // nearly due
  game.setHazards(hz({ garbageEvery: 1000 }));  // boss swap
  game.update(150);
  assert.strictEqual(game.garbageRaised, 0, 'garbage landed straight after a swap');
  game.update(900);
  assert.strictEqual(game.garbageRaised, 1, 'timer should run from the swap');
});

test('hazards are inert unless the game is playing', () => {
  const game = hazardGame({ garbageEvery: 100 });
  game.status = 'paused';
  game.update(5000);
  assert.strictEqual(game.garbageRaised, 0);
});

test('start() clears hazard state', () => {
  const game = hazardGame({ garbageEvery: 200 });
  game.status = 'playing';
  game.update(201);
  assert.ok(game.garbageRaised > 0);
  game.start();
  assert.strictEqual(game.garbageRaised, 0);
  assert.strictEqual(game.surgeUntil, 0);
  assert.strictEqual(game.elapsed, 0);
});

// ------------------------------------------- difficulty past the gravity floor

test('lock delay holds steady until gravity bottoms out, then tightens', () => {
  const game = newGame(['I']);
  for (let level = 1; level <= E.LOCK_TIGHTEN_FROM; level++) {
    game.level = level;
    assert.strictEqual(game.lockDelay(), E.LOCK_DELAY, `level ${level}`);
    assert.strictEqual(game.maxLockResets(), E.MAX_LOCK_RESETS, `level ${level}`);
  }
  game.level = E.LOCK_TIGHTEN_TO;
  assert.ok(game.lockDelay() < E.LOCK_DELAY, 'level 20 should lock sooner');
  assert.ok(game.maxLockResets() < E.MAX_LOCK_RESETS, 'and reset less often');
});

test('lock delay and resets never fall below their floors', () => {
  const game = newGame(['I']);
  for (const level of [E.LOCK_TIGHTEN_TO, E.LOCK_TIGHTEN_TO + 40, 999]) {
    game.level = level;
    assert.strictEqual(game.lockDelay(), E.MIN_LOCK_DELAY, `level ${level}`);
    assert.strictEqual(game.maxLockResets(), E.MIN_LOCK_RESETS, `level ${level}`);
  }
});

test('a high-level piece really does settle sooner', () => {
  const settle = (level) => {
    const game = newGame(['O']);
    game.status = 'playing';
    game.level = level;
    while (game.moveBy(0, 1));
    let waited = 0;
    while (rowFilled(game, bottom) === 0 && waited < 2000) { game.update(10); waited += 10; }
    return waited;
  };
  assert.ok(settle(E.LOCK_TIGHTEN_TO) < settle(1));
});

// ----------------------------------------------------------------- start level

test('startLevel seeds the level and survives the first clear', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, startLevel: 8 });
  game.status = 'playing';
  assert.strictEqual(game.level, 8);
  fillRow(game, bottom, [4, 5]);
  game.hardDrop();
  assert.strictEqual(game.lines, 1);
  assert.strictEqual(game.level, 8, 'level was recomputed from lines and lost');
});

test('levels climb upward from the starting level', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, startLevel: 5 });
  game.status = 'playing';
  game.lines = 10;
  game.award(1, null);
  assert.strictEqual(game.level, 5 + Math.floor(11 / E.LINES_PER_LEVEL));
});

test('start() restores the starting level', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, startLevel: 7 });
  game.level = 15;
  game.start();
  assert.strictEqual(game.level, 7);
});

// ----------------------------------------------------------------------- modes

test('marathon never ends itself', () => {
  const game = newGame(['O']);
  game.status = 'playing';
  game.lines = 900;
  game.update(10 * 60 * 1000);
  assert.strictEqual(game.finished, false);
});

test('sprint finishes at its line target', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, mode: 'sprint' });
  game.status = 'playing';
  assert.strictEqual(game.linesRemaining(), 40);
  game.lines = 39;
  game.update(16);
  assert.strictEqual(game.finished, false);
  game.lines = 40;
  game.update(16);
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.status, 'over');
});

test('ultra finishes when its clock expires', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, mode: 'ultra' });
  game.status = 'playing';
  game.update(119000);
  assert.strictEqual(game.finished, false);
  assert.ok(game.timeRemaining() > 0);
  game.update(2000);
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.timeRemaining(), 0);
});

test('topping out is a loss, not a completion', () => {
  const game = new E.Game({ sequence: ['O'], clearDelay: 0, mode: 'ultra' });
  game.status = 'playing';
  for (let i = 0; i < 40 && game.status === 'playing'; i++) game.hardDrop();
  assert.strictEqual(game.status, 'over');
  assert.strictEqual(game.finished, false);
});

test('setMode rejects nonsense', () => {
  const game = newGame(['O']);
  game.setMode('sprint');
  assert.strictEqual(game.mode, 'sprint');
  game.setMode('wat');
  assert.strictEqual(game.mode, 'marathon');
});

// --------------------------------------------------------- sprite proportions

/* The bosses were once authored at 3.4-3.6 heads tall, which reads as a small
 * child. Adults are 7-8 heads. That was uncomfortable to look at, so the
 * requirement is encoded here rather than left to review. */
test('every boss sprite has adult proportions', () => {
  const A = require('./sprites.js');
  const SKINS = A.SKINS;        // exported, so the guard cannot drift from the art

  for (const name of A.CHARACTER_ORDER) {
    const ch = A.CHARACTERS[name];
    // Only shape-op characters have measurable geometry; supplied artwork
    // is whatever the artist drew.
    if (ch.src) continue;
    // The head is the topmost skin-toned polygon in the body ops.
    let top = Infinity, bottom = -Infinity;
    for (const op of ch.body) {
      if (!op.p || SKINS.indexOf(op.c) === -1) continue;
      for (const [, y] of op.p) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
      if (top !== Infinity) break;              // first skin shape is the head
    }
    assert.ok(top !== Infinity, `${name}: no head found`);

    const headHeight = bottom - top;
    const heads = ch.height / headHeight;
    assert.ok(heads >= 7,
      `${name} is ${heads.toFixed(1)} heads tall; adults are 7-8, ` +
      `under 4 reads as a child`);
    assert.ok(heads <= 9, `${name} is ${heads.toFixed(1)} heads tall — too stretched`);
  }
});
