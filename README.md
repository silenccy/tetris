# Tetris

A Tetris game in vanilla JavaScript — no build step, no dependencies.

**To play:** open `index.html` in a browser. Or grab `tetris.html`, which is
the whole game inlined into one file you can put anywhere and double-click.

Everything is clickable — a **Play** button to start, **Pause** and **Restart**
beside the board — so no keyboard chart is needed to get going. The controls
are listed on the title screen, and restarting mid-game asks first.

## Controls

Arrow keys or WASD, whichever you prefer.

| Key | Action |
| --- | --- |
| <kbd>&larr;</kbd> <kbd>&rarr;</kbd> / <kbd>A</kbd> <kbd>D</kbd> | Move (hold to auto-repeat) |
| <kbd>&darr;</kbd> / <kbd>S</kbd> | Soft drop |
| <kbd>Space</kbd> | Hard drop |
| <kbd>&uarr;</kbd> / <kbd>X</kbd> / <kbd>W</kbd> | Rotate clockwise |
| <kbd>Z</kbd> / <kbd>Ctrl</kbd> | Rotate counter-clockwise |
| <kbd>C</kbd> / <kbd>Shift</kbd> | Hold |
| <kbd>P</kbd> / <kbd>Esc</kbd> | Pause |
| <kbd>R</kbd> | Restart |
| <kbd>Enter</kbd> | Start / play again |

On phones and tablets an on-screen control pad appears below the board.

## What it implements

Standard guideline behaviour rather than a rough approximation:

- **SRS rotation with wall kicks** — the full kick tables, so pieces twist out
  of tight spots the way they should.
- **7-bag randomiser** — every seven pieces contain each tetromino once, so you
  never wait forever for an I.
- **Hold** with the usual once-per-piece limit, and a **five-piece preview**.
- **Ghost piece** showing where a hard drop lands.
- **Lock delay** of 500 ms with a 15-reset cap, so you can slide a piece into
  place without being able to stall indefinitely.
- **T-spin detection** by the three-corner rule, including minis.
- **Scoring** — the standard line table, T-spin bonuses, back-to-back at 1.5x,
  combos, soft/hard drop points, and a perfect-clear bonus.
- **Levels** every ten lines, with gravity following the guideline curve.

Best score is kept in `localStorage`.

## Look

90s Japanese puzzle-game styling — a candy-bright page with thick bevelled
panel chrome, chunky Super Famicom-style blocks, and arcade readouts drawn in
a hand-authored 5x7 bitmap font.

Two mascots sit behind the playfield and react as you play: they grin on a
line clear, cheer on a tetris or T-spin, panic when the stack gets high, and
go cross-eyed on a game over. A rival character takes over from level 5. Both
are authored in code as shape ops, rasterised at 48x96 and upscaled with
smoothing off, so there are no image files to keep alongside the game. The
character fades out above the play area so she never competes with the blocks
— and **Character: On/Off** turns her off entirely.

Line clears burst into coloured particles, hard drops land with a trail and a
screen shake scaled to the drop, pieces ease between cells rather than
snapping, and the background hue shifts as the level climbs.

## Layout

| File | Purpose |
| --- | --- |
| `engine.js` | The rules — grid, collision, rotation, scoring. No DOM. |
| `sprites.js` | Block palette, 5x7 bitmap font, and the two mascot sprites. |
| `fx.js` | Particle pool, screen shake, motion easing. |
| `tetris.js` | Canvas rendering, keyboard/touch input, animation loop. |
| `engine.test.js`, `fx.test.js` | Tests for the rules and the effects. |
| `index.html`, `style.css` | Page and styling. |
| `build.js` | Inlines everything into the standalone `tetris.html`. |

The engine is deliberately free of DOM references so the rules can be tested
directly. It loads as a browser global (`TetrisEngine`) or a CommonJS module.

## Tests

```sh
node --test
```

58 tests. 46 cover the rules — the bag randomiser, every rotation and kick
path, line clears and collapse, the scoring table, T-spins, hold, lock delay,
levels and game over — plus a fuzz run that checks random input never corrupts
the board, and a bot that plays a full game to confirm clears and levelling
work end to end. The other 12 cover the effects layer: particle pooling and
expiry, gravity, shake capping and decay, and frame-rate independent easing.

The rules tests never touch the renderer, so they stay a valid regression net
across visual changes.
