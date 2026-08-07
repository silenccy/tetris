# Boss artwork

Drop character images here and the game will use them instead of the
code-drawn sprites.

## What to provide

One image per boss is enough. Five per boss is ideal — one for each
expression. Any missing expression falls back to `idle`, so a single image
works fine.

```
assets/
  moss-idle.png     moss-happy.png    moss-cheer.png    moss-panic.png    moss-lose.png
  witch-idle.png    ...
  ember-idle.png    ...
  frost-idle.png    ...
```

- **Format:** PNG, GIF, JPEG or WebP. PNG with a transparent background is
  best, since the figure is drawn over the forest.
- **Size:** any. The game scales to fit the 300x600 well; something around
  400x900 or taller gives room without waste.
- **Orientation:** portrait. A standing figure reads better than a
  head-and-shoulders crop, because the whole height sits behind the board.

## Wiring them up

In `sprites.js`, replace a shape-op character with an image-backed one:

```js
var MOSS = {
  width: 96, height: 240,          // aspect ratio used for scaling
  src: {
    idle:  'assets/moss-idle.png',
    happy: 'assets/moss-happy.png',
    cheer: 'assets/moss-cheer.png',
    panic: 'assets/moss-panic.png',
    lose:  'assets/moss-lose.png'
  },
  tint: '#9de86a',                 // optional per-boss wash
  tintStrength: 0.25               // optional, defaults to 0.3
};
```

Nothing downstream changes — `drawCharacter` branches on `src`, and the
expression logic, arrival cards and theme swapping all keep working.

`build.js` inlines everything referenced here as base64 data URIs, so
`tetris.html` stays a single self-contained file. The build **fails loudly**
if an image is referenced but missing, rather than shipping a broken page.

## Licensing

Only add artwork you have the right to distribute — your own, commissioned,
or licensed. If a licence requires attribution, record the source, author and
licence in `CREDITS.md` at the repository root and it will be surfaced on the
title screen.
