/* Tetris — rendering, input and the animation loop.
 * Game rules live in engine.js; pixel assets in sprites.js; effects in fx.js. */
(function () {
  'use strict';

  var E = window.TetrisEngine;
  var A = window.TetrisArt;
  var FX = window.TetrisFx;

  var COLS = E.COLS, ROWS = E.ROWS, HIDDEN = E.HIDDEN, TOTAL_ROWS = E.TOTAL_ROWS;

  var CELL = 30;
  var PREVIEW_CELL = 18;
  var CLEAR_DELAY = 140;
  var DAS = 150;
  var ARR = 33;

  var INK = '#191a4a';
  var LABEL = '#d4297f';       // pink reads clearly at 1x glyph size on white

  var boardCanvas = document.getElementById('board');
  var boardCtx = boardCanvas.getContext('2d');
  var mascotCanvas = document.getElementById('mascot');
  var mascotCtx = mascotCanvas.getContext('2d');
  var nextCtx = document.getElementById('next').getContext('2d');
  var holdCtx = document.getElementById('hold').getContext('2d');
  var statsCtx = document.getElementById('stats-canvas').getContext('2d');
  var backdrop = document.getElementById('backdrop');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var overlayHelp = document.getElementById('overlay-help');
  var pauseBtn = document.getElementById('btn-pause');
  var restartBtn = document.getElementById('btn-restart');
  var mascotBtn = document.getElementById('btn-mascot');
  var scoreEl = document.getElementById('score');
  var linesEl = document.getElementById('lines');
  var levelEl = document.getElementById('level');
  var bestEl = document.getElementById('best');

  [boardCtx, mascotCtx, nextCtx, holdCtx, statsCtx].forEach(function (ctx) {
    ctx.imageSmoothingEnabled = false;
  });

  var game = new E.Game({ clearDelay: CLEAR_DELAY });
  var fx = new FX.Fx();
  var wasOver = false;
  var input = { left: false, right: false };
  var dasDir = 0, dasTimer = 0, arrTimer = 0;
  var lastFrame = 0;

  function blockColor(type) {
    return A.BLOCK_COLORS[type] || E.PIECES[type].color;
  }

  // --------------------------------------------------------- visual tracking

  // The engine owns cell positions; these ease toward them so pieces glide.
  var visual = { x: 0, y: 0, squash: 0 };
  var pieceRef = null;
  var trail = null;
  var prevClearRows = null;
  var prevLevel = 1;

  function resetVisual() {
    if (!game.piece) return;
    visual.x = game.piece.x;
    visual.y = game.piece.y;
    visual.squash = 0;
  }

  function trackPiece(dt) {
    if (!game.piece) { pieceRef = null; return; }

    // A new piece must appear where it spawns, never slide in from the last.
    if (game.piece !== pieceRef) {
      pieceRef = game.piece;
      resetVisual();
      return;
    }
    if (game.clearRows) return;    // hold still while rows are flashing

    visual.x = FX.approach(visual.x, game.piece.x, 0.55, dt);
    visual.y = FX.approach(visual.y, game.piece.y, 0.45, dt);
    if (visual.squash > 0) visual.squash = Math.max(0, visual.squash - dt / 160);
  }

  // ------------------------------------------------------------------ events

  function onHardDrop(distance, cells, px, py) {
    if (distance > 0) {
      trail = { cells: cells, x: px, from: py - distance, to: py, life: 200, ttl: 200 };
    }
    fx.addShake(1.5 + Math.min(distance, 20) * 0.35);
    visual.squash = 1;

    var n = cells.length;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        var isFloor = r + 1 >= n || !cells[r + 1][c];
        if (!isFloor) continue;
        var sx = (px + c) * CELL + CELL / 2;
        var sy = (py + r - HIDDEN) * CELL + CELL;
        if (sy > 0) fx.emit(sx, sy, '#ffffff', 3, 0.7);
      }
    }
  }

  // Rows still hold their blocks while the clear animation runs, so colours
  // can be sampled straight off the grid before it collapses.
  function onLinesCleared(rows) {
    for (var i = 0; i < rows.length; i++) {
      var gy = rows[i];
      var colors = [];
      for (var gx = 0; gx < COLS; gx++) {
        var type = game.grid[gy][gx];
        colors.push(type ? blockColor(type) : null);
      }
      fx.burstRow((gy - HIDDEN) * CELL, COLS * CELL, colors, CELL);
    }
    fx.addShake(2 + rows.length * 1.6);
  }

  function detectEvents() {
    if (game.clearRows && !prevClearRows) onLinesCleared(game.clearRows);
    prevClearRows = game.clearRows;

    if (game.level !== prevLevel) {
      prevLevel = game.level;
      backdrop.style.filter = 'saturate(' + (1.05 + game.level * 0.06) +
                              ') hue-rotate(' + ((game.level - 1) * 14) + 'deg)';
    }
  }

  // ------------------------------------------------------------------ mascot

  var mascotOn = true;
  var mascotScale = 5;
  var mascotBuffer = document.createElement('canvas');
  var mascotBufferCtx = mascotBuffer.getContext('2d');
  var mascotState = { name: null, face: null, drawn: false };
  var mascotAlpha = 0.25;
  var mascotPulse = 0;
  var faceHold = 0;
  var currentFace = 'idle';

  function characterName() {
    var names = A.CHARACTER_ORDER;
    if (!names || !names.length) return null;
    return game.level >= 5 && names.length > 1 ? names[1] : names[0];
  }

  function stackHeight() {
    for (var y = HIDDEN; y < TOTAL_ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if (game.grid[y][x]) return TOTAL_ROWS - y;
      }
    }
    return 0;
  }

  function wantedFace() {
    if (game.status === 'over') return 'lose';
    if (game.messageTimer > 0 && /TETRIS|T-SPIN|PERFECT/.test(game.message)) return 'cheer';
    if (game.messageTimer > 0) return 'happy';
    if (stackHeight() > ROWS * 0.7) return 'panic';
    return 'idle';
  }

  // A short hold stops the expression flickering between frames.
  function updateFace(dt) {
    faceHold -= dt;
    var want = wantedFace();
    var urgent = want === 'lose' || want === 'cheer';
    if (want !== currentFace && (faceHold <= 0 || urgent)) {
      currentFace = want;
      faceHold = 400;
    }
    if (game.messageTimer > 0 && /TETRIS|T-SPIN|PERFECT/.test(game.message)) {
      mascotPulse = 1;
    }
    if (mascotPulse > 0) mascotPulse = Math.max(0, mascotPulse - dt / 700);
  }

  /* Only the upper half of the character is kept. Her legs and skirt are big
   * flat mid-tones that turn to muddy slabs behind a stack, so the sprite is
   * faded out above the play area and the expressive part is what remains. */
  function composeMascot(name, face) {
    var ch = A.CHARACTERS[name];
    if (!ch) return false;
    var w = ch.width * mascotScale;
    var h = ch.height * mascotScale;
    mascotBuffer.width = w;
    mascotBuffer.height = h;
    mascotBufferCtx.imageSmoothingEnabled = false;
    mascotBufferCtx.clearRect(0, 0, w, h);
    A.drawCharacter(mascotBufferCtx, ch, face, 0, 0, mascotScale);

    var fade = mascotBufferCtx.createLinearGradient(0, h * 0.42, 0, h * 0.78);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    mascotBufferCtx.globalCompositeOperation = 'destination-in';
    mascotBufferCtx.fillStyle = fade;
    mascotBufferCtx.fillRect(0, 0, w, h);
    mascotBufferCtx.globalCompositeOperation = 'source-over';
    return true;
  }

  function drawMascot() {
    var w = mascotCanvas.width, h = mascotCanvas.height;
    mascotCtx.clearRect(0, 0, w, h);
    if (!mascotOn || !A.CHARACTERS) return;

    var name = characterName();
    if (!name) return;

    if (mascotState.name !== name || mascotState.face !== currentFace) {
      mascotState.drawn = composeMascot(name, currentFace);
      mascotState.name = name;
      mascotState.face = currentFace;
    }
    if (!mascotState.drawn) return;

    mascotCtx.globalAlpha = mascotAlpha + mascotPulse * 0.2;
    mascotCtx.drawImage(mascotBuffer,
      Math.round((w - mascotBuffer.width) / 2), 30);
    mascotCtx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ scores

  function bestScore() {
    try { return parseInt(localStorage.getItem('tetris-best') || '0', 10) || 0; }
    catch (e) { return 0; }
  }

  function saveBest(value) {
    try { localStorage.setItem('tetris-best', String(value)); } catch (e) {}
  }

  // ----------------------------------------------------------------- overlay

  function setOverlay(title, text, button, help) {
    if (title === null) {
      overlay.classList.add('hidden');
      return;
    }
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = button;
    overlayHelp.classList.toggle('hidden', !help);
    overlay.classList.remove('hidden');
  }

  function showTitle() { setOverlay('TETRIS', '', 'Play', true); }

  function showGameOver() {
    var best = bestScore();
    var beat = game.score > best;
    if (beat) { best = game.score; saveBest(best); }
    setOverlay('GAME OVER',
      (beat && game.score > 0 ? 'New best score!\n\n' : '') +
      'Score ' + game.score.toLocaleString() +
      '\nLines ' + game.lines + '  ·  Level ' + game.level +
      '\nBest ' + best.toLocaleString(),
      'Play Again', false);
  }

  function syncOverlay() {
    if (game.status === 'over') {
      if (!wasOver) { wasOver = true; showGameOver(); }
    } else {
      wasOver = false;
      if (game.status === 'paused') setOverlay('PAUSED', '', 'Resume', false);
      else if (game.status === 'playing') setOverlay(null);
    }
    pauseBtn.textContent = game.status === 'paused' ? 'Resume' : 'Pause';
    pauseBtn.disabled = game.status === 'ready' || game.status === 'over';
  }

  // ------------------------------------------------------------------- stats

  var shown = { score: -1, lines: -1, level: -1, best: -1 };

  function pad(value, width) {
    var s = String(value);
    while (s.length < width) s = '0' + s;
    return s;
  }

  function drawStats() {
    var best = Math.max(bestScore(), game.score);
    if (shown.score === game.score && shown.lines === game.lines &&
        shown.level === game.level && shown.best === best) {
      return;                      // nothing changed; skip the repaint
    }
    shown.score = game.score;
    shown.lines = game.lines;
    shown.level = game.level;
    shown.best = best;

    scoreEl.textContent = game.score;
    linesEl.textContent = game.lines;
    levelEl.textContent = game.level;
    bestEl.textContent = best;

    var c = statsCtx.canvas;
    statsCtx.clearRect(0, 0, c.width, c.height);
    var rows = [
      ['SCORE', pad(Math.min(game.score, 9999999), 7)],
      ['LINES', pad(Math.min(game.lines, 999), 3)],
      ['LEVEL', pad(Math.min(game.level, 99), 2)],
      ['BEST', pad(Math.min(best, 9999999), 7)]
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = 4 + i * 31;
      A.drawText(statsCtx, rows[i][0], 4, y, 1, LABEL);
      A.drawTextShadow(statsCtx, rows[i][1], 4, y + 10, 2, INK, 'rgba(0,0,0,0.18)');
    }
  }

  // ------------------------------------------------------------------ render

  /* No opaque fill here: the well colour comes from .board-wrap in CSS and
   * the mascot canvas sits between it and this one, so painting a background
   * would bury the character. */
  function drawWell(w, h) {
    boardCtx.strokeStyle = 'rgba(255,255,255,0.05)';
    boardCtx.lineWidth = 1;
    for (var x = 1; x < COLS; x++) {
      boardCtx.beginPath();
      boardCtx.moveTo(x * CELL + 0.5, 0);
      boardCtx.lineTo(x * CELL + 0.5, h);
      boardCtx.stroke();
    }
    for (var y = 1; y < ROWS; y++) {
      boardCtx.beginPath();
      boardCtx.moveTo(0, y * CELL + 0.5);
      boardCtx.lineTo(w, y * CELL + 0.5);
      boardCtx.stroke();
    }
  }

  function drawStack() {
    for (var gy = HIDDEN; gy < TOTAL_ROWS; gy++) {
      var flashing = game.clearRows && game.clearRows.indexOf(gy) !== -1;
      for (var gx = 0; gx < COLS; gx++) {
        var type = game.grid[gy][gx];
        if (!type) continue;
        var py = (gy - HIDDEN) * CELL;
        if (flashing) {
          var fade = Math.max(0, game.clearTimer / CLEAR_DELAY);
          boardCtx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * fade) + ')';
          boardCtx.fillRect(gx * CELL, py, CELL, CELL);
        } else {
          A.drawBlock(boardCtx, gx * CELL, py, CELL, blockColor(type));
        }
      }
    }
  }

  function drawTrail(dt) {
    if (!trail) return;
    trail.life -= dt;
    if (trail.life <= 0) { trail = null; return; }

    var alpha = (trail.life / trail.ttl) * 0.28;
    var n = trail.cells.length;
    boardCtx.globalAlpha = alpha;
    for (var c = 0; c < n; c++) {
      var top = -1, bottom = -1;
      for (var r = 0; r < n; r++) {
        if (!trail.cells[r][c]) continue;
        if (top < 0) top = r;
        bottom = r;
      }
      if (top < 0) continue;
      var x = (trail.x + c) * CELL;
      var y1 = (trail.from + top - HIDDEN) * CELL;
      var y2 = (trail.to + bottom - HIDDEN) * CELL + CELL;
      boardCtx.fillStyle = '#ffffff';
      boardCtx.fillRect(x + 4, Math.max(0, y1), CELL - 8, y2 - Math.max(0, y1));
    }
    boardCtx.globalAlpha = 1;
  }

  function drawGhost(piece, color) {
    var drop = game.ghostOffset();
    var n = piece.cells.length;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        var cx = piece.x + c;
        var cy = piece.y + r + drop - HIDDEN;
        if (cy < 0) continue;
        boardCtx.globalAlpha = 0.25;
        boardCtx.fillStyle = color;
        boardCtx.fillRect(cx * CELL + 3, cy * CELL + 3, CELL - 6, CELL - 6);
        boardCtx.globalAlpha = 0.75;
        boardCtx.strokeStyle = color;
        boardCtx.lineWidth = 2;
        boardCtx.strokeRect(cx * CELL + 2, cy * CELL + 2, CELL - 4, CELL - 4);
        boardCtx.globalAlpha = 1;
      }
    }
  }

  function drawPiece() {
    var piece = game.piece;
    var color = blockColor(piece.type);
    drawGhost(piece, color);

    var squash = visual.squash;
    var n = piece.cells.length;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        var cy = visual.y + r - HIDDEN;
        if (cy < -1) continue;
        var h = CELL * (1 - squash * 0.18);
        A.drawBlock(boardCtx, (visual.x + c) * CELL, cy * CELL + (CELL - h),
                    CELL, color);
        void h;
      }
    }
  }

  function drawMessage(w) {
    var alpha = Math.min(1, game.messageTimer / 300);
    boardCtx.globalAlpha = alpha;
    A.drawTextShadow(boardCtx, game.message, w / 2, 40, 2,
                     '#ffe95c', '#c01d5a', 'center');
    boardCtx.globalAlpha = 1;
  }

  function drawBoard(dt) {
    var w = boardCanvas.width;
    var h = boardCanvas.height;
    boardCtx.setTransform(1, 0, 0, 1, 0, 0);
    boardCtx.clearRect(0, 0, w, h);
    boardCtx.translate(Math.round(fx.shakeX), Math.round(fx.shakeY));

    drawWell(w, h);
    drawStack();
    drawTrail(dt);
    if (game.piece && game.status !== 'over') drawPiece();
    fx.draw(boardCtx);
    if (game.messageTimer > 0 && game.message) drawMessage(w);
    boardCtx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawPreview(ctx, type, centerX, centerY, cell) {
    var cells = E.PIECES[type].cells;
    var n = cells.length;
    var minX = n, maxX = -1, minY = n, maxY = -1;
    var r, c;

    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        if (c < minX) minX = c;
        if (c > maxX) maxX = c;
        if (r < minY) minY = r;
        if (r > maxY) maxY = r;
      }
    }

    var ox = Math.round(centerX - ((maxX - minX + 1) * cell) / 2 - minX * cell);
    var oy = Math.round(centerY - ((maxY - minY + 1) * cell) / 2 - minY * cell);
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        A.drawBlock(ctx, ox + c * cell, oy + r * cell, cell, blockColor(type));
      }
    }
  }

  function drawPanels() {
    var nc = nextCtx.canvas;
    nextCtx.clearRect(0, 0, nc.width, nc.height);
    A.drawText(nextCtx, 'NEXT', nc.width / 2, 4, 1, LABEL, 'center');
    var top = 18;
    var slot = (nc.height - top) / E.PREVIEW_COUNT;
    for (var i = 0; i < game.queue.length && i < E.PREVIEW_COUNT; i++) {
      drawPreview(nextCtx, game.queue[i], nc.width / 2,
                  top + slot * i + slot / 2, PREVIEW_CELL);
    }

    var hc = holdCtx.canvas;
    holdCtx.clearRect(0, 0, hc.width, hc.height);
    A.drawText(holdCtx, 'HOLD', hc.width / 2, 4, 1, LABEL, 'center');
    if (game.hold) {
      holdCtx.globalAlpha = game.canHold ? 1 : 0.35;
      drawPreview(holdCtx, game.hold, hc.width / 2, 18 + (hc.height - 18) / 2,
                  PREVIEW_CELL);
      holdCtx.globalAlpha = 1;
    }
  }

  // -------------------------------------------------------------------- input

  function press(action) {
    if (game.status === 'ready' || game.status === 'over') {
      if (action === 'start' || action === 'restart') {
        game.start();
        fx.clear();
        trail = null;
        prevClearRows = null;
        prevLevel = game.level;
        pieceRef = null;
        syncOverlay();
      }
      return;
    }
    if (action === 'pause') { game.togglePause(); syncOverlay(); return; }
    if (action === 'restart') {
      if (game.score > 0 && !window.confirm('Restart? This game will be lost.')) return;
      game.start();
      fx.clear();
      trail = null;
      pieceRef = null;
      syncOverlay();
      return;
    }
    if (game.status !== 'playing') return;

    switch (action) {
      case 'left':      dasDir = -1; dasTimer = DAS; arrTimer = ARR; game.moveBy(-1, 0); break;
      case 'right':     dasDir = 1;  dasTimer = DAS; arrTimer = ARR; game.moveBy(1, 0); break;
      case 'soft':      game.softDrop(); break;
      case 'rotate':    game.rotate(1); break;
      case 'rotateCCW': game.rotate(-1); break;
      case 'hold':      if (game.holdPiece()) pieceRef = null; break;
      case 'hard':
        if (game.piece) {
          var distance = game.ghostOffset();
          var cells = game.piece.cells;
          var px = game.piece.x;
          var py = game.piece.y + distance;
          game.hardDrop();
          onHardDrop(distance, cells, px, py);
        }
        syncOverlay();
        break;
    }
  }

  var KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'soft',
    ArrowUp: 'rotate', KeyX: 'rotate',
    KeyA: 'left', KeyD: 'right', KeyS: 'soft', KeyW: 'rotate',
    KeyZ: 'rotateCCW', ControlLeft: 'rotateCCW', ControlRight: 'rotateCCW',
    Space: 'hard',
    KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold',
    KeyP: 'pause', Escape: 'pause',
    KeyR: 'restart', Enter: 'start'
  };

  document.addEventListener('keydown', function (e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    var isCtrlKey = e.code === 'ControlLeft' || e.code === 'ControlRight';
    if ((e.ctrlKey || e.metaKey || e.altKey) && !isCtrlKey) return;
    e.preventDefault();
    if (e.repeat) return;

    if (action === 'left') input.left = true;
    if (action === 'right') input.right = true;
    if (action === 'soft') game.softDropping = true;
    if (action === 'start' && game.status === 'playing') return;

    press(action);
  });

  document.addEventListener('keyup', function (e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    if (action === 'left') {
      input.left = false;
      if (dasDir === -1) dasDir = input.right ? 1 : 0;
    }
    if (action === 'right') {
      input.right = false;
      if (dasDir === 1) dasDir = input.left ? -1 : 0;
    }
    if (action === 'soft') game.softDropping = false;
  });

  document.getElementById('touch-controls').addEventListener('pointerdown', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    e.preventDefault();
    if (game.status === 'ready' || game.status === 'over') { press('start'); return; }
    press(btn.dataset.act);
  });

  function overlayAction() {
    if (game.status === 'paused') press('pause');
    else press('start');
  }

  overlayBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    overlayAction();
    overlayBtn.blur();
  });

  overlay.addEventListener('pointerdown', overlayAction);

  pauseBtn.addEventListener('click', function () { press('pause'); pauseBtn.blur(); });
  restartBtn.addEventListener('click', function () { press('restart'); restartBtn.blur(); });

  mascotBtn.addEventListener('click', function () {
    mascotOn = !mascotOn;
    mascotBtn.setAttribute('aria-pressed', String(mascotOn));
    mascotBtn.textContent = 'Character: ' + (mascotOn ? 'On' : 'Off');
    mascotBtn.blur();
  });

  function autoRepeat(dt) {
    if (dasDir === 0 || game.status !== 'playing') return;
    dasTimer -= dt;
    if (dasTimer > 0) return;
    arrTimer -= dt;
    while (arrTimer <= 0) {
      if (!game.moveBy(dasDir, 0)) { arrTimer = ARR; break; }
      arrTimer += ARR;
    }
  }

  // --------------------------------------------------------------------- loop

  function frame(now) {
    var dt = Math.min(now - lastFrame, 100);
    lastFrame = now;

    autoRepeat(dt);
    game.update(dt);
    detectEvents();
    trackPiece(dt);
    updateFace(dt);
    fx.update(dt);

    syncOverlay();
    drawBoard(dt);
    drawMascot();
    drawPanels();
    drawStats();
    requestAnimationFrame(frame);
  }

  showTitle();
  resetVisual();
  drawStats();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
})();
