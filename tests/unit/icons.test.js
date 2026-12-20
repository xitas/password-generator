'use strict';

/* The app icons: every file there, drawn by tools/make-icons.js, and linked in <head>. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const icons = require('../../tools/make-icons.js');

const built = icons.build();
const read = (name) => fs.readFileSync(path.join(icons.ROOT, icons.DIR, name));

/* The PNG images in an .ico file. */
function images(ico) {
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const at = 6 + 16 * i;
    const from = ico.readUInt32LE(at + 12);
    return ico.subarray(from, from + ico.readUInt32LE(at + 8));
  });
}

test('every icon file is what the script draws (run npm run icons if not)', () => {
  assert.deepEqual(fs.readdirSync(path.join(icons.ROOT, icons.DIR)).sort(), Object.keys(built).sort());
  assert.equal(read('favicon.svg').toString().replace(/\r\n/g, '\n'), built['favicon.svg'].toString());
  // Pixels, not bytes: another version of Node may compress them differently.
  const pixels = (png) => { const { width, height, data } = PNG.sync.read(png); return { width, height, data }; };
  for (const name of Object.keys(built).filter((n) => n.endsWith('.png'))) assert.deepEqual(pixels(read(name)), pixels(built[name]), name);
  const [now, wanted] = [images(read('favicon.ico')), images(built['favicon.ico'])];
  assert.deepEqual(now.map((png) => pixels(png).width), [16, 32, 48]);
  assert.deepEqual(now.map(pixels), wanted.map(pixels));
});

test('the maskable key stays inside the safe zone, and full-bleed icons have no clear corners', () => {
  const { grid } = icons.LAYOUTS.full;
  for (const [x, y, w, h] of icons.BARS) {
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) assert.ok(Math.hypot(cx - 8, cy - 8) <= 0.4 * grid, `${cx} ${cy}`);
  }
  assert.ok(Math.hypot(icons.RING.x - 8, icons.RING.y - 8) + icons.RING.outer <= 0.4 * grid);
  for (const name of ['apple-touch-icon.png', 'maskable-192.png', 'maskable-512.png']) {
    const { data } = PNG.sync.read(read(name));
    assert.ok(data.every((v, i) => i % 4 !== 3 || v === 255), name);
  }
});

test('the SVG icon has a dark version, and <head> links the icons', () => {
  assert.match(built['favicon.svg'].toString(), /@media\(prefers-color-scheme:dark\)/);
  assert.equal(icons.currentLinks(), icons.headLinks());
});
