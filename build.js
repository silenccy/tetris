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

/* Inline any asset referenced from the scripts as a data URI, so dropping
 * real artwork into assets/ does not break the single-file promise. */
const MIME = { png: 'image/png', gif: 'image/gif', jpg: 'image/jpeg',
               jpeg: 'image/jpeg', webp: 'image/webp' };

html = html.replace(/(['"])(assets\/[^'"]+\.(png|gif|jpe?g|webp))\1/gi, (m, q, rel, ext) => {
  const file = path.join(dir, rel);
  if (!fs.existsSync(file)) {
    console.error(`Build failed: ${rel} is referenced but missing.`);
    process.exit(1);
  }
  const b64 = fs.readFileSync(file).toString('base64');
  return `${q}data:${MIME[ext.toLowerCase()]};base64,${b64}${q}`;
});

if (/["']assets\//.test(html)) {
  console.error('Build failed: an asset reference was left un-inlined.');
  process.exit(1);
}

if (/<link rel="stylesheet"|<script src=/.test(html)) {
  console.error('Build failed: an external reference was left behind.');
  process.exit(1);
}

const out = path.join(dir, 'tetris.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
