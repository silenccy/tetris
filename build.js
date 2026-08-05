/* Inlines the stylesheet and scripts into one self-contained tetris.html,
 * so the game can be dropped anywhere and opened with a double-click.
 * Run: node build.js */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');

let html = read('index.html');

html = html.replace(
  /[ \t]*<link rel="stylesheet" href="([^"]+)">\n?/g,
  (_, href) => `<style>\n${read(href).trimEnd()}\n</style>\n`
);

html = html.replace(
  /[ \t]*<script src="([^"]+)"><\/script>\n?/g,
  (_, src) => `<script>\n${read(src).trimEnd()}\n</script>\n`
);

if (/<link rel="stylesheet"|<script src=/.test(html)) {
  console.error('Build failed: an external reference was left behind.');
  process.exit(1);
}

const out = path.join(dir, 'tetris.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
