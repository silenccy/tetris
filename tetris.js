/* Tetris — rendering, input and the animation loop.
 * All game rules live in engine.js (TetrisEngine). */
(function () {
  'use strict';

  var E = window.TetrisEngine;
  var COLS = E.COLS, ROWS = E.ROWS, HIDDEN = E.HIDDEN, TOTAL_ROWS = E.TOTAL_ROWS;
  var PIECES = E.PIECES;

  var CELL = 30;            // board canvas is 300x600
  var PREVIEW_CELL = 20;
  var CLEAR_DELAY = 140;
  var DAS = 150;            // ms before auto-repeat kicks in
  var ARR = 33;             // ms between auto-repeats

  var boardCanvas = document.getElementById('board');
  var boardCtx = boardCanvas.getContext('2d');
  var nextCtx = document.getElementById('next').getContext('2d');
  var holdCtx = document.getElementById('hold').getContext('2d');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var overlayHelp = document.getElementById('overlay-help');
  var pauseBtn = document.getElementById('btn-pause');
  var restartBtn = document.getElementById('btn-restart');
  var scoreEl = document.getElementById('score');
  var linesEl = document.getElementById('lines');
  var levelEl = document.getElementById('level');
  var bestEl = document.getElementById('best');

  var game = new E.Game({ clearDelay: CLEAR_DELAY });
  var wasOver = false;
  var input = { left: false, right: false };
  var dasDir = 0, dasTimer = 0, arrTimer = 0;
  var lastFrame = 0;

  // ------------------------------------------------------------------ scores

  function bestScore() {
    try { return parseInt(localStorage.getItem('tetris-best') || '0', 10) || 0; }
    catch (e) { return 0; }   // storage blocked — scores just aren't persisted
  }

  function saveBest(value) {
    try { localStorage.setItem('tetris-best', String(value)); } catch (e) {}
  }

  // ----------------------------------------------------------------- overlay

  // `help` shows the first-run control summary; only the title screen needs it.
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

  function showTitle() {
    setOverlay('TETRIS', '', 'Play', true);
  }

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
  // Soft and hard drops score between locks, so this runs every frame and
  // only touches the DOM when a value actually changed.

  var shown = { score: -1, lines: -1, level: -1, best: -1 };

  function updateStats() {
    if (shown.score !== game.score) {
      scoreEl.textContent = game.score.toLocaleString();
      shown.score = game.score;
    }
    if (shown.lines !== game.lines) {
      linesEl.textContent = game.lines;
      shown.lines = game.lines;
    }
    if (shown.level !== game.level) {
      levelEl.textContent = game.level;
      shown.level = game.level;
    }
    var best = Math.max(bestScore(), game.score);
    if (shown.best !== best) {
      bestEl.textContent = best.toLocaleString();
      shown.best = best;
    }
  }

  // ------------------------------------------------------------------- input

  function press(action) {
    if (game.status === 'ready' || game.status === 'over') {
      if (action === 'start' || action === 'restart') {
        game.start();
        syncOverlay();
      }
      return;
    }
    if (action === 'pause') { game.togglePause(); syncOverlay(); return; }
    if (action === 'restart') {
      // Losing a game in progress to a stray keypress or misclick is harsh.
      if (game.score > 0 && !window.confirm('Restart? This game will be lost.')) return;
      game.start();
      syncOverlay();
      return;
    }
    if (game.status !== 'playing') return;

    switch (action) {
      case 'left':      dasDir = -1; dasTimer = DAS; arrTimer = ARR; game.moveBy(-1, 0); break;
      case 'right':     dasDir = 1;  dasTimer = DAS; arrTimer = ARR; game.moveBy(1, 0); break;
      case 'soft':      game.softDrop(); break;
      case 'hard':      game.hardDrop(); syncOverlay(); break;
      case 'rotate':    game.rotate(1); break;
      case 'rotateCCW': game.rotate(-1); break;
      case 'hold':      game.holdPiece(); break;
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
    // Leave browser shortcuts (Ctrl+R and friends) alone; Ctrl on its own is
    // still ours, since it rotates.
    var isCtrlKey = e.code === 'ControlLeft' || e.code === 'ControlRight';
    if ((e.ctrlKey || e.metaKey || e.altKey) && !isCtrlKey) return;
    e.preventDefault();
    if (e.repeat) return;             // repeats are handled by the DAS timers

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
    if (game.status === 'ready' || game.status === 'over') {
      game.start();
      syncOverlay();
      return;
    }
    press(btn.dataset.act);
  });

  // The overlay button is the primary way in; clicking the backdrop does the
  // same, so a stray click never feels like a dead end.
  function overlayAction() {
    if (game.status === 'paused') press('pause');
    else press('start');
  }

  overlayBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    overlayAction();
    overlayBtn.blur();          // so Space/Enter go to the game, not the button
  });

  overlay.addEventListener('pointerdown', overlayAction);

  pauseBtn.addEventListener('click', function () {
    press('pause');
    pauseBtn.blur();
  });

  restartBtn.addEventListener('click', function () {
    press('restart');
    restartBtn.blur();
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

  // ------------------------------------------------------------------ render

  function drawCell(ctx, px, py, size, color, alpha) {
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(px, py, size, size * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px, py + size * 0.84, size, size * 0.16);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
    ctx.globalAlpha = 1;
  }

  function drawGrid(w, h) {
    boardCtx.strokeStyle = 'rgba(255,255,255,0.045)';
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
          var fade = 0.35 + 0.65 * Math.max(0, game.clearTimer / CLEAR_DELAY);
          boardCtx.fillStyle = 'rgba(255,255,255,' + fade + ')';
          boardCtx.fillRect(gx * CELL, py, CELL, CELL);
        } else {
          drawCell(boardCtx, gx * CELL, py, CELL, PIECES[type].color);
        }
      }
    }
  }

  function drawPiece() {
    var piece = game.piece;
    var color = PIECES[piece.type].color;
    var drop = game.ghostOffset();
    var n = piece.cells.length;
    var r, c, cx, cy;

    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        cx = piece.x + c;
        cy = piece.y + r + drop - HIDDEN;
        if (cy < 0) continue;
        boardCtx.globalAlpha = 0.22;
        boardCtx.fillStyle = color;
        boardCtx.fillRect(cx * CELL, cy * CELL, CELL, CELL);
        boardCtx.globalAlpha = 0.6;
        boardCtx.strokeStyle = color;
        boardCtx.lineWidth = 2;
        boardCtx.strokeRect(cx * CELL + 1, cy * CELL + 1, CELL - 2, CELL - 2);
        boardCtx.globalAlpha = 1;
      }
    }

    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        cy = piece.y + r - HIDDEN;
        if (cy < 0) continue;
        drawCell(boardCtx, (piece.x + c) * CELL, cy * CELL, CELL, color);
      }
    }
  }

  function drawMessage(w) {
    boardCtx.globalAlpha = Math.min(1, game.messageTimer / 300);
    boardCtx.fillStyle = '#ffffff';
    boardCtx.font = 'bold 18px "Segoe UI", Roboto, sans-serif';
    boardCtx.textAlign = 'center';
    boardCtx.shadowColor = 'rgba(0,0,0,0.9)';
    boardCtx.shadowBlur = 6;
    boardCtx.fillText(game.message, w / 2, 46);
    boardCtx.shadowBlur = 0;
    boardCtx.globalAlpha = 1;
  }

  function drawBoard() {
    var w = boardCanvas.width;
    var h = boardCanvas.height;
    boardCtx.clearRect(0, 0, w, h);
    drawGrid(w, h);
    drawStack();
    if (game.piece && game.status !== 'over') drawPiece();
    if (game.messageTimer > 0 && game.message) drawMessage(w);
  }

  function drawPreview(ctx, type, centerX, centerY) {
    var cells = PIECES[type].cells;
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

    var ox = centerX - ((maxX - minX + 1) * PREVIEW_CELL) / 2 - minX * PREVIEW_CELL;
    var oy = centerY - ((maxY - minY + 1) * PREVIEW_CELL) / 2 - minY * PREVIEW_CELL;
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        drawCell(ctx, ox + c * PREVIEW_CELL, oy + r * PREVIEW_CELL,
                 PREVIEW_CELL, PIECES[type].color);
      }
    }
  }

  function drawPanels() {
    var nc = nextCtx.canvas;
    nextCtx.clearRect(0, 0, nc.width, nc.height);
    var slot = nc.height / E.PREVIEW_COUNT;
    for (var i = 0; i < game.queue.length && i < E.PREVIEW_COUNT; i++) {
      drawPreview(nextCtx, game.queue[i], nc.width / 2, slot * i + slot / 2);
    }

    var hc = holdCtx.canvas;
    holdCtx.clearRect(0, 0, hc.width, hc.height);
    if (game.hold) {
      holdCtx.globalAlpha = game.canHold ? 1 : 0.35;
      drawPreview(holdCtx, game.hold, hc.width / 2, hc.height / 2);
      holdCtx.globalAlpha = 1;
    }
  }

  // -------------------------------------------------------------------- loop

  function frame(now) {
    var dt = Math.min(now - lastFrame, 100);
    lastFrame = now;

    autoRepeat(dt);
    game.update(dt);
    syncOverlay();
    drawBoard();
    drawPanels();
    updateStats();
    requestAnimationFrame(frame);
  }

  showTitle();
  updateStats();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
})();
