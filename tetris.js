/* Tetris — rendering, input and the animation loop.
 *
 * Rules live in engine.js, boss/palette data in theme.js, pixel assets in
 * sprites.js, the background in forest.js, effects in fx.js, audio in
 * sound.js. This file wires them together. */
(function () {
  'use strict';

  var E = window.TetrisEngine;
  var T = window.TetrisTheme;
  var A = window.TetrisArt;
  var FR = window.TetrisForest;
  var FX = window.TetrisFx;
  var SND = window.TetrisSound;

  var COLS = E.COLS, ROWS = E.ROWS, HIDDEN = E.HIDDEN, TOTAL_ROWS = E.TOTAL_ROWS;

  var CELL = 30;
  var PREVIEW_CELL = 18;
  var CLEAR_DELAY = 140;
  var DAS = 150;
  var ARR = 33;

  var $ = function (id) { return document.getElementById(id); };

  var boardCanvas = $('board');
  var boardCtx = boardCanvas.getContext('2d');
  var bossCanvas = $('boss');
  var bossCtx = bossCanvas.getContext('2d');
  var forestCanvas = $('forest');
  var nextCtx = $('next').getContext('2d');
  var holdCtx = $('hold').getContext('2d');
  var statsCtx = $('stats-canvas').getContext('2d');
  var overlay = $('overlay');
  var overlayTitle = $('overlay-title');
  var overlayText = $('overlay-text');
  var overlayBtn = $('overlay-btn');
  var overlayHelp = $('overlay-help');
  var overlayOptions = $('overlay-options');
  var bossCard = $('boss-card');
  var bossName = $('boss-name');
  var pauseBtn = $('btn-pause');
  var restartBtn = $('btn-restart');
  var bossBtn = $('btn-boss');
  var soundBtn = $('btn-sound');
  var motionBtn = $('btn-motion');
  var hazardBtn = $('btn-hazards');

  [boardCtx, bossCtx, nextCtx, holdCtx, statsCtx].forEach(function (ctx) {
    ctx.imageSmoothingEnabled = false;
  });

  var game = new E.Game({ clearDelay: CLEAR_DELAY });
  var fx = new FX.Fx();
  var sound = new SND.Sound();
  var forest = new FR.Forest(forestCanvas);

  var wasOver = false;
  var input = { left: false, right: false };
  var dasDir = 0, dasTimer = 0, arrTimer = 0;
  var lastFrame = 0;

  var prefersCalm = typeof window.matchMedia === 'function' &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motionOn = !prefersCalm;
  var bossOn = true;

  function blockColor(type) { return A.BLOCK_COLORS[type] || E.PIECES[type].color; }

  // ------------------------------------------------------------------ theming

  var theme = null;
  var themeFlash = 0;

  /* One place decides colour: the boss's palette is written to :root as
   * custom properties, handed to the block painter, and handed to the
   * forest. Nothing downstream keeps its own copy. */
  function applyTheme(boss, announce) {
    if (!boss || (theme && theme.id === boss.id)) return;
    theme = boss;

    var root = document.documentElement.style;
    root.setProperty('--page', boss.ui.page);
    root.setProperty('--panel', boss.ui.panel);
    root.setProperty('--panel-edge', boss.ui.panelEdge);
    root.setProperty('--rune', boss.ui.rune);
    root.setProperty('--ink', boss.ui.ink);
    root.setProperty('--ink-soft', boss.ui.inkSoft);
    root.setProperty('--accent', boss.ui.accent);
    root.setProperty('--accent-2', boss.ui.accent2);
    root.setProperty('--well', boss.ui.well);

    A.setBlockColors(boss.blocks);
    forest.setTheme(boss);
    game.setHazards(boss.hazards);
    bossState.name = null;          // force the sprite to recompose
    shown.score = -1;               // and the readouts to repaint

    if (announce) {
      bossName.textContent = boss.name;
      bossCard.classList.add('show');
      clearTimeout(applyTheme.cardTimer);
      applyTheme.cardTimer = setTimeout(function () {
        bossCard.classList.remove('show');
      }, 2600);
      sound.play('boss');
      themeFlash = 1;
      if (motionOn) fx.addShake(4);
    }
  }

  // -------------------------------------------------------- visual tracking

  var visual = { x: 0, y: 0, squash: 0 };
  var pieceRef = null;
  var trail = null;
  var prevClearRows = null;
  var prevLevel = 1;
  var prevGarbage = 0;
  var warnPulse = 0;
  var skipLockSound = false;

  function resetVisual() {
    if (!game.piece) return;
    visual.x = game.piece.x;
    visual.y = game.piece.y;
    visual.squash = 0;
  }

  function trackPiece(dt) {
    if (!game.piece) { pieceRef = null; return; }

    if (game.piece !== pieceRef) {
      // A different piece object while one was already tracked means the
      // previous piece locked. Hold clears pieceRef, so swaps do not fire it.
      if (pieceRef !== null) {
        if (!skipLockSound) sound.play('lock');
        skipLockSound = false;
      }
      pieceRef = game.piece;
      resetVisual();
      return;
    }
    if (game.clearRows) return;

    if (!motionOn) {
      visual.x = game.piece.x;
      visual.y = game.piece.y;
      visual.squash = 0;
      return;
    }
    visual.x = FX.approach(visual.x, game.piece.x, 0.55, dt);
    visual.y = FX.approach(visual.y, game.piece.y, 0.45, dt);
    if (visual.squash > 0) visual.squash = Math.max(0, visual.squash - dt / 160);
  }

  // ------------------------------------------------------------------- events

  function onHardDrop(distance, cells, px, py) {
    sound.play('harddrop');
    skipLockSound = true;
    visual.squash = motionOn ? 1 : 0;
    if (!motionOn) return;

    if (distance > 0) {
      trail = { cells: cells, x: px, from: py - distance, to: py, life: 200, ttl: 200 };
    }
    fx.addShake(1.5 + Math.min(distance, 20) * 0.35);

    var n = cells.length;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!cells[r][c]) continue;
        if (r + 1 < n && cells[r + 1][c]) continue;
        var sy = (py + r - HIDDEN) * CELL + CELL;
        if (sy > 0) fx.emit((px + c) * CELL + CELL / 2, sy, theme.ui.rune, 3, 0.7);
      }
    }
  }

  // Rows still hold their blocks during the clear animation, so colours can
  // be sampled off the grid before it collapses.
  function onLinesCleared(rows) {
    if (/T-SPIN/.test(game.message)) sound.play('tspin');
    else if (rows.length === 4) sound.play('tetris');
    else sound.play('clear');
    if (!motionOn) return;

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

  function detectEvents(dt) {
    if (game.clearRows && !prevClearRows) onLinesCleared(game.clearRows);
    prevClearRows = game.clearRows;

    if (game.level !== prevLevel) {
      var wasHigher = game.level > prevLevel;
      var nextBoss = T.bossForLevel(game.level);
      var changed = !theme || nextBoss.id !== theme.id;
      prevLevel = game.level;
      if (wasHigher && !changed) sound.play('levelup');
      applyTheme(nextBoss, wasHigher && changed);
    }

    // A garbage row that arrived without warning would feel like cheating,
    // so the telegraph pulses and ticks before it lands.
    var warn = game.garbageWarning();
    if (warn > 0) {
      warnPulse += dt;
      if (warnPulse > 320) { warnPulse = 0; sound.play('warn'); }
    } else {
      warnPulse = 0;
    }

    if (game.garbageRaised !== prevGarbage) {
      prevGarbage = game.garbageRaised;
      sound.play('garbage');
      if (motionOn) {
        fx.addShake(5);
        for (var x = 0; x < COLS; x++) {
          fx.emit(x * CELL + CELL / 2, ROWS * CELL, theme.ui.accent, 4, 1.1);
        }
      }
    }

    if (game.surging() && !detectEvents.wasSurging) sound.play('surge');
    detectEvents.wasSurging = game.surging();

    if (themeFlash > 0) themeFlash = Math.max(0, themeFlash - dt / 900);
  }

  // -------------------------------------------------------------------- boss

  var bossScale = 2;   // 96x240 sprite -> 192x480 in the 300x600 board
  var bossBuffer = document.createElement('canvas');
  var bossBufferCtx = bossBuffer.getContext('2d');
  var bossState = { name: null, face: null, drawn: false };
  var bossAlpha = 0.58;         // 0.25 once made the art effectively invisible
  var bossPulse = 0;
  var faceHold = 0;
  var currentFace = 'idle';

  function stackHeight() {
    for (var y = HIDDEN; y < TOTAL_ROWS; y++) {
      for (var x = 0; x < COLS; x++) if (game.grid[y][x]) return TOTAL_ROWS - y;
    }
    return 0;
  }

  function wantedFace() {
    if (game.status === 'over') return game.finished ? 'panic' : 'lose';
    if (game.messageTimer > 0 && /TETRIS|T-SPIN|PERFECT/.test(game.message)) return 'panic';
    if (game.messageTimer > 0) return 'lose';
    if (stackHeight() > ROWS * 0.7) return 'cheer';   // the boss is winning
    return 'idle';
  }

  function updateFace(dt) {
    faceHold -= dt;
    var want = wantedFace();
    var urgent = want === 'panic' || want === 'lose';
    if (want !== currentFace && (faceHold <= 0 || urgent)) {
      currentFace = want;
      faceHold = 400;
    }
    if (game.messageTimer > 0 && /TETRIS|T-SPIN|PERFECT/.test(game.message)) bossPulse = 1;
    if (bossPulse > 0) bossPulse = Math.max(0, bossPulse - dt / 700);
  }

  /* The whole figure is shown — the stance is the point of the style. The
   * fade that used to crop this away is gone; dark, low-saturation legs and
   * boots are what keep the lower body from muddying the stack now. */
  function composeBoss(name, face) {
    var ch = A.CHARACTERS[name];
    if (!ch) return false;
    var w = ch.width * bossScale;
    var h = ch.height * bossScale;
    bossBuffer.width = w;
    bossBuffer.height = h;
    bossBufferCtx.imageSmoothingEnabled = false;
    bossBufferCtx.clearRect(0, 0, w, h);
    A.drawCharacter(bossBufferCtx, ch, face, 0, 0, bossScale);
    return true;
  }

  function drawBoss() {
    var w = bossCanvas.width, h = bossCanvas.height;
    bossCtx.clearRect(0, 0, w, h);
    if (!bossOn || !theme) return;

    if (bossState.name !== theme.sprite || bossState.face !== currentFace) {
      bossState.drawn = composeBoss(theme.sprite, currentFace);
      bossState.name = theme.sprite;
      bossState.face = currentFace;
    }
    if (!bossState.drawn) {
      // Supplied artwork may still be decoding; clear the cache key so the
      // next frame retries rather than leaving the boss permanently blank.
      bossState.name = null;
      return;
    }

    bossCtx.globalAlpha = Math.min(0.95, bossAlpha + bossPulse * 0.3 + themeFlash * 0.25);
    bossCtx.drawImage(bossBuffer,
      Math.round((w - bossBuffer.width) / 2),
      Math.round(h - bossBuffer.height));
    bossCtx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ scores

  function scoreKey(mode) { return 'tetris-scores-' + mode; }

  function loadScores(mode) {
    try {
      var raw = JSON.parse(localStorage.getItem(scoreKey(mode)) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  // Sprint ranks by time, the rest by score — they are not comparable.
  function rankScores(mode, list) {
    list.sort(function (a, b) {
      if (mode === 'sprint') {
        if (a.complete !== b.complete) return a.complete ? -1 : 1;
        if (a.complete) return a.time - b.time;
      }
      return b.score - a.score;
    });
    return list.slice(0, 5);
  }

  function saveScore(mode, entry) {
    var list = rankScores(mode, loadScores(mode).concat([entry]));
    try { localStorage.setItem(scoreKey(mode), JSON.stringify(list)); } catch (e) {}
    return list;
  }

  function bestScore() {
    var list = loadScores(game.mode);
    var best = 0;
    for (var i = 0; i < list.length; i++) best = Math.max(best, list[i].score || 0);
    return best;
  }

  function formatTime(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ----------------------------------------------------------------- overlay

  function setOverlay(title, text, button, help, options) {
    if (title === null) { overlay.classList.add('hidden'); return; }
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = button;
    overlayHelp.classList.toggle('hidden', !help);
    overlayOptions.classList.toggle('hidden', !options);
    overlay.classList.remove('hidden');
  }

  function scoreboard(mode, list) {
    if (!list.length) return '';
    var out = ['', mode === 'sprint' ? 'FASTEST' : 'DEEPEST RUNS'];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      out.push((i + 1) + '.  ' + (mode === 'sprint' && e.complete
        ? formatTime(e.time) + '   ' + e.score.toLocaleString()
        : e.score.toLocaleString() + '   lv' + (e.level || 1)));
    }
    return out.join('\n');
  }

  function showTitle() {
    setOverlay('DEEPWOOD', scoreboard(game.mode, loadScores(game.mode)).trim(),
               'Enter', true, true);
  }

  function showGameOver() {
    var entry = {
      score: game.score, lines: game.lines, level: game.level,
      time: Math.round(game.elapsed), complete: !!game.finished
    };
    var list = saveScore(game.mode, entry);
    var placed = list.indexOf(entry);

    var headline = game.finished
      ? (game.mode === 'sprint' ? 'CLEARED!' : 'TIME!')
      : 'YOU FELL';
    var summary = 'Score ' + game.score.toLocaleString() +
      '\nLines ' + game.lines + '  ·  Level ' + game.level +
      '\nTime ' + formatTime(game.elapsed) +
      '\nFelled by ' + (theme ? theme.name.replace(/^THE /, '') : '?');
    if (placed === 0) summary = 'Deepest run yet!\n\n' + summary;

    setOverlay(headline, summary + scoreboard(game.mode, list), 'Again', false, true);
  }

  function syncOverlay() {
    if (game.status === 'over') {
      if (!wasOver) { wasOver = true; sound.play('gameover'); showGameOver(); }
    } else {
      wasOver = false;
      if (game.status === 'paused') setOverlay('PAUSED', '', 'Resume', false, false);
      else if (game.status === 'playing') setOverlay(null);
    }
    pauseBtn.textContent = game.status === 'paused' ? 'Resume' : 'Pause';
    pauseBtn.disabled = game.status === 'ready' || game.status === 'over';
  }

  // ------------------------------------------------------------------- stats

  var shown = { score: -1, lines: -1, level: -1, best: -1, clock: '' };

  function pad(value, width) {
    var s = String(value);
    while (s.length < width) s = '0' + s;
    return s;
  }

  function clockText() {
    return formatTime(game.mode === 'ultra' ? game.timeRemaining() : game.elapsed);
  }

  function drawStats() {
    var best = Math.max(bestScore(), game.score);
    var clock = clockText();
    if (shown.score === game.score && shown.lines === game.lines &&
        shown.level === game.level && shown.best === best && shown.clock === clock) return;

    shown.score = game.score; shown.lines = game.lines;
    shown.level = game.level; shown.best = best; shown.clock = clock;

    $('score').textContent = game.score;
    $('lines').textContent = game.lines;
    $('level').textContent = game.level;
    $('time').textContent = clock;
    $('best').textContent = best;

    var linesLabel = game.mode === 'sprint' ? 'LINES LEFT' : 'LINES';
    var linesValue = game.mode === 'sprint'
      ? pad(game.linesRemaining(), 3) : pad(Math.min(game.lines, 999), 3);

    var c = statsCtx.canvas;
    statsCtx.clearRect(0, 0, c.width, c.height);
    var rows = [
      ['SCORE', pad(Math.min(game.score, 9999999), 7)],
      [linesLabel, linesValue],
      ['LEVEL', pad(Math.min(game.level, 99), 2)],
      [game.mode === 'ultra' ? 'TIME LEFT' : 'TIME', clock],
      ['BEST', pad(Math.min(best, 9999999), 7)]
    ];
    var label = theme ? theme.ui.inkSoft : '#7fa88f';
    var value = theme ? theme.ui.ink : '#d6f2e0';
    for (var i = 0; i < rows.length; i++) {
      var y = 4 + i * 31;
      A.drawText(statsCtx, rows[i][0], 4, y, 1, label);
      A.drawTextShadow(statsCtx, rows[i][1], 4, y + 10, 2, value, 'rgba(0,0,0,0.7)');
    }
  }

  // ------------------------------------------------------------------ render

  function drawWell(w, h) {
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
          var fade = Math.max(0, game.clearTimer / CLEAR_DELAY);
          boardCtx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * fade) + ')';
          boardCtx.fillRect(gx * CELL, py, CELL, CELL);
        } else if (type === 'G') {
          // Boss garbage reads as dead stone, never as a usable gem.
          boardCtx.fillStyle = '#3a3a44';
          boardCtx.fillRect(gx * CELL, py, CELL, CELL);
          boardCtx.fillStyle = 'rgba(255,255,255,0.06)';
          boardCtx.fillRect(gx * CELL + 2, py + 2, CELL - 4, 3);
          boardCtx.strokeStyle = 'rgba(0,0,0,0.6)';
          boardCtx.strokeRect(gx * CELL + 0.5, py + 0.5, CELL - 1, CELL - 1);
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

    var n = trail.cells.length;
    boardCtx.globalAlpha = (trail.life / trail.ttl) * 0.3;
    boardCtx.fillStyle = theme ? theme.ui.rune : '#ffffff';
    for (var c = 0; c < n; c++) {
      var top = -1, bottom = -1;
      for (var r = 0; r < n; r++) {
        if (!trail.cells[r][c]) continue;
        if (top < 0) top = r;
        bottom = r;
      }
      if (top < 0) continue;
      var y1 = Math.max(0, (trail.from + top - HIDDEN) * CELL);
      var y2 = (trail.to + bottom - HIDDEN) * CELL + CELL;
      boardCtx.fillRect((trail.x + c) * CELL + 4, y1, CELL - 8, y2 - y1);
    }
    boardCtx.globalAlpha = 1;
  }

  function drawPiece() {
    var piece = game.piece;
    var color = blockColor(piece.type);
    var drop = game.ghostOffset();
    var n = piece.cells.length;
    var r, c, cy;

    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        cy = piece.y + r + drop - HIDDEN;
        if (cy < 0) continue;
        boardCtx.globalAlpha = 0.3;
        boardCtx.fillStyle = color;
        boardCtx.fillRect((piece.x + c) * CELL + 3, cy * CELL + 3, CELL - 6, CELL - 6);
        boardCtx.globalAlpha = 0.9;
        boardCtx.strokeStyle = color;
        boardCtx.lineWidth = 2;
        boardCtx.strokeRect((piece.x + c) * CELL + 2, cy * CELL + 2, CELL - 4, CELL - 4);
        boardCtx.globalAlpha = 1;
      }
    }

    var squash = visual.squash;
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        if (!piece.cells[r][c]) continue;
        cy = visual.y + r - HIDDEN;
        if (cy < -1) continue;
        var h = CELL * (1 - squash * 0.18);
        A.drawBlock(boardCtx, (visual.x + c) * CELL, cy * CELL + (CELL - h), CELL, color);
      }
    }
  }

  // Fog creeps down from the ceiling, hiding the top of the well.
  function drawFog(w, h) {
    var rows = game.fogRows();
    if (!rows) return;
    var depth = rows * CELL;
    var g = boardCtx.createLinearGradient(0, 0, 0, depth);
    g.addColorStop(0, 'rgba(190, 225, 245, 0.5)');
    g.addColorStop(0.65, 'rgba(190, 225, 245, 0.28)');
    g.addColorStop(1, 'rgba(190, 225, 245, 0)');
    boardCtx.fillStyle = g;
    boardCtx.fillRect(0, 0, w, depth);
    void h;
  }

  // The incoming-garbage telegraph: a pulsing bar along the floor.
  function drawWarning(w, h) {
    var warn = game.garbageWarning();
    if (!warn) return;
    var pulse = 0.35 + 0.4 * Math.abs(Math.sin(warn / 120));
    boardCtx.globalAlpha = pulse;
    boardCtx.fillStyle = theme ? theme.ui.accent : '#ff5050';
    boardCtx.fillRect(0, h - 4, w, 4);
    boardCtx.globalAlpha = pulse * 0.35;
    boardCtx.fillRect(0, h - CELL, w, CELL);
    boardCtx.globalAlpha = 1;
  }

  function drawMessage(w) {
    boardCtx.globalAlpha = Math.min(1, game.messageTimer / 300);
    A.drawTextShadow(boardCtx, game.message, w / 2, 40, 2,
                     theme ? theme.ui.rune : '#ffffff', 'rgba(0,0,0,0.85)', 'center');
    boardCtx.globalAlpha = 1;
  }

  function drawBoard(dt) {
    var w = boardCanvas.width, h = boardCanvas.height;
    boardCtx.setTransform(1, 0, 0, 1, 0, 0);
    boardCtx.clearRect(0, 0, w, h);
    boardCtx.translate(Math.round(fx.shakeX), Math.round(fx.shakeY));

    drawWell(w, h);
    drawStack();
    drawTrail(dt);
    if (game.piece && game.status !== 'over') drawPiece();
    fx.draw(boardCtx);
    drawFog(w, h);
    drawWarning(w, h);

    if (game.surging()) {
      boardCtx.fillStyle = 'rgba(255, 120, 40, 0.10)';
      boardCtx.fillRect(0, 0, w, h);
    }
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
    var label = theme ? theme.ui.inkSoft : '#7fa88f';
    var nc = nextCtx.canvas;
    nextCtx.clearRect(0, 0, nc.width, nc.height);
    A.drawText(nextCtx, 'NEXT', nc.width / 2, 4, 2, label, 'center');
    var top = 24;
    var slot = (nc.height - top) / E.PREVIEW_COUNT;
    for (var i = 0; i < game.queue.length && i < E.PREVIEW_COUNT; i++) {
      drawPreview(nextCtx, game.queue[i], nc.width / 2, top + slot * i + slot / 2, PREVIEW_CELL);
    }

    var hc = holdCtx.canvas;
    holdCtx.clearRect(0, 0, hc.width, hc.height);
    A.drawText(holdCtx, 'HOLD', hc.width / 2, 4, 2, label, 'center');
    if (game.hold) {
      holdCtx.globalAlpha = game.canHold ? 1 : 0.35;
      drawPreview(holdCtx, game.hold, hc.width / 2, 24 + (hc.height - 24) / 2, PREVIEW_CELL);
      holdCtx.globalAlpha = 1;
    }
  }

  // -------------------------------------------------------------------- input

  function restartRun() {
    game.start();
    fx.clear();
    trail = null;
    prevClearRows = null;
    prevGarbage = 0;
    pieceRef = null;
    prevLevel = game.level;
    theme = null;                     // force a fresh apply for the new run
    applyTheme(T.bossForLevel(game.level), false);
    syncOverlay();
  }

  function press(action) {
    if (game.status === 'ready' || game.status === 'over') {
      if (action === 'start' || action === 'restart') restartRun();
      return;
    }
    if (action === 'pause') { game.togglePause(); syncOverlay(); return; }
    if (action === 'restart') {
      if (game.score > 0 && !window.confirm('Restart? This run will be lost.')) return;
      restartRun();
      return;
    }
    if (game.status !== 'playing') return;

    switch (action) {
      case 'left':
        dasDir = -1; dasTimer = DAS; arrTimer = ARR;
        if (game.moveBy(-1, 0)) sound.play('move');
        break;
      case 'right':
        dasDir = 1; dasTimer = DAS; arrTimer = ARR;
        if (game.moveBy(1, 0)) sound.play('move');
        break;
      case 'soft':      if (game.softDrop()) sound.play('softdrop'); break;
      case 'rotate':    if (game.rotate(1)) sound.play('rotate'); break;
      case 'rotateCCW': if (game.rotate(-1)) sound.play('rotate'); break;
      case 'hold':      if (game.holdPiece()) { pieceRef = null; sound.play('hold'); } break;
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
    // Leave browser shortcuts alone; Ctrl on its own is still ours (rotate).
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

  $('touch-controls').addEventListener('pointerdown', function (e) {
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

  /* pointerdown lands before click, so without this guard picking a mode or
   * level would start the run out from under the button being pressed. */
  overlay.addEventListener('pointerdown', function (e) {
    if (e.target.closest('#overlay-options')) return;
    overlayAction();
  });

  pauseBtn.addEventListener('click', function () { press('pause'); pauseBtn.blur(); });
  restartBtn.addEventListener('click', function () { press('restart'); restartBtn.blur(); });

  function setToggle(btn, on, label) {
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = label + ': ' + (on ? 'On' : 'Off');
    btn.blur();
  }

  bossBtn.addEventListener('click', function () {
    bossOn = !bossOn;
    setToggle(bossBtn, bossOn, 'Boss');
  });

  soundBtn.addEventListener('click', function () {
    sound.toggleMute();
    setToggle(soundBtn, !sound.muted, 'Sound');
    if (!sound.muted) sound.play('rotate');
  });

  motionBtn.addEventListener('click', function () {
    motionOn = !motionOn;
    if (!motionOn) { fx.clear(); trail = null; }
    setToggle(motionBtn, motionOn, 'Motion');
  });

  hazardBtn.addEventListener('click', function () {
    game.setHazardsEnabled(!game.hazardsOn);
    setToggle(hazardBtn, game.hazardsOn, 'Boss powers');
  });

  overlayOptions.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    e.stopPropagation();

    Array.prototype.forEach.call(btn.parentNode.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b === btn);
    });

    if (btn.dataset.mode) {
      game.setMode(btn.dataset.mode);
      shown.clock = '';
    } else if (btn.dataset.level) {
      game.setStartLevel(parseInt(btn.dataset.level, 10));
    }
    game.reset();
    prevLevel = game.level;
    pieceRef = null;
    theme = null;
    applyTheme(T.bossForLevel(game.level), false);
    if (btn.dataset.mode) showTitle();
    sound.play('move');
  });

  // Coming back to a dead run because you changed tabs is miserable.
  window.addEventListener('blur', function () {
    if (game.status === 'playing') { game.togglePause(); syncOverlay(); }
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

  // ------------------------------------------------------------------ layout

  /* The layout is a fixed pixel size, so on a large monitor it would sit as a
   * small island. Scale up to whatever room there is, snapping to 0.1 steps —
   * every tenth keeps 30px cells on whole pixels, which matters for pixel
   * art. Only ever scales up; shrinking would undercut the phone layout. */
  var stage = $('stage');
  var gameEl = $('game');
  var touchEl = $('touch-controls');

  function fitStage() {
    gameEl.style.transform = 'none';
    stage.style.width = '';
    stage.style.height = '';

    var w = gameEl.offsetWidth, h = gameEl.offsetHeight;
    if (!w || !h) return;

    var chrome = 32;
    if (getComputedStyle(touchEl).display !== 'none') chrome += touchEl.offsetHeight + 14;

    var scale = Math.min((window.innerWidth - 24) / w, (window.innerHeight - chrome) / h);
    scale = Math.max(1, Math.min(scale, 3));
    scale = Math.floor(scale * 10) / 10;

    gameEl.style.transform = 'scale(' + scale + ')';
    stage.style.width = Math.round(w * scale) + 'px';
    stage.style.height = Math.round(h * scale) + 'px';
  }

  function fitForest() {
    forestCanvas.width = Math.max(640, window.innerWidth);
    forestCanvas.height = Math.max(480, window.innerHeight);
    var t = theme;
    forest.themeId = null;              // regenerate layers at the new size
    if (t) forest.setTheme(t);
  }

  window.addEventListener('resize', function () { fitStage(); fitForest(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);

  // --------------------------------------------------------------------- loop

  function frame(now) {
    var dt = Math.min(now - lastFrame, 100);
    lastFrame = now;

    autoRepeat(dt);
    game.update(dt);
    detectEvents(dt);
    trackPiece(dt);
    updateFace(dt);
    fx.update(dt);
    forest.update(dt);

    syncOverlay();
    forest.draw();
    drawBoard(dt);
    drawBoss();
    drawPanels();
    drawStats();
    requestAnimationFrame(frame);
  }

  setToggle(soundBtn, !sound.muted, 'Sound');
  setToggle(motionBtn, motionOn, 'Motion');
  setToggle(hazardBtn, game.hazardsOn, 'Boss powers');
  fitForest();
  applyTheme(T.bossForLevel(game.level), false);
  showTitle();
  resetVisual();
  drawStats();
  fitStage();
  requestAnimationFrame(fitStage);      // panels settle a frame later
  lastFrame = performance.now();
  requestAnimationFrame(frame);
})();
