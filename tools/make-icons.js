'use strict';

/*
 * Draws every app icon from one design, and writes the <head> links between the app-icon
 * markers in index.html. The files are committed; run this again after changing the design,
 * and then tools/build-sw.js, as the icons are part of what works offline.
 * Usage: node tools/make-icons.js   (or: npm run icons)
 *
 * The design: a key on a dark gray tile, in the light theme's colors. It sits on a grid of 16
 * units with its straight edges on whole units, so it stays sharp at 16 px. favicon.svg swaps
 * the colors in dark mode, to stand out on a dark tab bar.
 *
 * Files in assets/icons/:
 *   favicon.ico                          16, 32 and 48 px
 *   favicon.svg                          any size, with the dark version
 *   apple-touch-icon.png                 180 px, full bleed: iOS rounds the corners itself
 *   icon-192.png, icon-512.png           rounded tile
 *   maskable-192.png, maskable-512.png   full bleed, the key inside the safe zone
 */
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const ROOT = path.join(__dirname, '..');
const DIR = 'assets/icons/';
const COLORS = { tile: '#262626', mark: '#f5f5f5', darkTile: '#e8e8e8', darkMark: '#1f1f1f' }; // --btn-bg and --btn-fg of both themes

/* The key, between 2 and 14 across and 5 and 11 down. */
const RING = { x: 5, y: 8, outer: 3, inner: 1 };
const BARS = [[7, 7, 7, 2], [12, 9, 2, 2], [9, 9, 2, 1]]; // shaft and two teeth: x, y, width, height

/*
 * Layouts: a canvas of grid units with the 16-unit design in the middle, and the radius of the
 * tile's corners (0: full bleed). On the maskable grid the key's far corners are 6.8 units from
 * the center, inside the safe zone: a circle with a radius of 40 % of 20 = 8 units.
 */
const LAYOUTS = { tile: { grid: 16, radius: 3.5 }, full: { grid: 20, radius: 0 } };

function svg() {
  const { grid, radius } = LAYOUTS.tile;
  const ring = `<circle cx="${RING.x}" cy="${RING.y}" r="${(RING.outer + RING.inner) / 2}" fill="none" stroke-width="${RING.outer - RING.inner}"/>`;
  const bars = BARS.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid} ${grid}"><style>` +
    `.t{fill:${COLORS.tile}}.k{fill:${COLORS.mark};stroke:none}.k circle{stroke:${COLORS.mark}}` +
    `@media(prefers-color-scheme:dark){.t{fill:${COLORS.darkTile}}.k{fill:${COLORS.darkMark}}.k circle{stroke:${COLORS.darkMark}}}` +
    `</style><rect class="t" width="${grid}" height="${grid}" rx="${radius}"/><g class="k">${ring}<path d="${bars}"/></g></svg>\n`;
}

function inTile(x, y, { grid, radius }) {
  const dx = Math.max(radius - x, x - (grid - radius), 0);
  const dy = Math.max(radius - y, y - (grid - radius), 0);
  return Math.hypot(dx, dy) <= radius || (dx === 0 && dy === 0);
}

function inMark(x, y) {
  const r = Math.hypot(x - RING.x, y - RING.y);
  return (r <= RING.outer && r >= RING.inner) || BARS.some(([bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h && r > RING.inner);
}

/* The design at size px, with 8 x 8 samples per pixel for smooth edges: the same on every computer. */
function draw(layout, size) {
  const { grid } = layout;
  const shift = (grid - 16) / 2;
  const samples = 8;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [tile, mark] = [rgb(COLORS.tile), rgb(COLORS.mark)];
  const png = new PNG({ width: size, height: size });
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let [covered, marked] = [0, 0];
      for (let i = 0; i < samples * samples; i++) {
        const x = ((px + ((i % samples) + 0.5) / samples) * grid) / size;
        const y = ((py + (Math.floor(i / samples) + 0.5) / samples) * grid) / size;
        if (!inTile(x, y, layout)) continue;
        covered++;
        if (inMark(x - shift, y - shift)) marked++;
      }
      const part = covered === 0 ? 0 : marked / covered;
      const at = (py * size + px) * 4;
      tile.forEach((t, c) => { png.data[at + c] = Math.round(t + (mark[c] - t) * part); });
      png.data[at + 3] = Math.round((covered * 255) / (samples * samples));
    }
  }
  return PNG.sync.write(png, { deflateLevel: 9 });
}

/* An .ico file holding PNG images. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // an icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4); // planes
    header.writeUInt16LE(32, at + 6); // bits per pixel
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

/* Every icon file: { name: Buffer }. */
function build() {
  const { tile, full } = LAYOUTS;
  return {
    'favicon.ico': ico([16, 32, 48].map((size) => ({ size, data: draw(tile, size) }))),
    'favicon.svg': Buffer.from(svg()),
    'apple-touch-icon.png': draw(full, 180),
    'icon-192.png': draw(tile, 192),
    'icon-512.png': draw(tile, 512),
    'maskable-192.png': draw(full, 192),
    'maskable-512.png': draw(full, 512)
  };
}

const START = '  <!-- app-icon: written by tools/make-icons.js -->';
const END = '  <!-- /app-icon -->';

/* The <head> links, with relative paths: the site lives in a folder on GitHub Pages. */
const headLinks = () => [
  START,
  `  <link rel="icon" href="${DIR}favicon.ico" sizes="16x16 32x32 48x48">`,
  `  <link rel="icon" href="${DIR}favicon.svg" type="image/svg+xml">`,
  `  <link rel="apple-touch-icon" href="${DIR}apple-touch-icon.png">`,
  END
].join('\n');

const readPage = () => fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

/* The links as they are in index.html now. */
function currentLinks() {
  const html = readPage();
  const [from, to] = [html.indexOf(START), html.indexOf(END)];
  if (from < 0 || to < from) throw new Error('index.html has no app-icon markers');
  return html.slice(from, to + END.length);
}

module.exports = { ROOT, DIR, LAYOUTS, RING, BARS, build, headLinks, currentLinks };

if (require.main === module) {
  fs.mkdirSync(path.join(ROOT, DIR), { recursive: true });
  for (const [name, data] of Object.entries(build())) {
    fs.writeFileSync(path.join(ROOT, DIR, name), data);
    console.log(`${DIR}${name}: ${data.length} bytes`);
  }
  fs.writeFileSync(path.join(ROOT, 'index.html'), readPage().replace(currentLinks(), headLinks()));
  console.log('index.html: icon links written');
}
