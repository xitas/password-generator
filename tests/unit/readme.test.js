'use strict';

/* The README: its links and pictures lead somewhere, and it lists every command. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n');

test('every file and section it links to exists', () => {
  const links = [...readme.matchAll(/\]\(([^)\s]+)\)|(?:src|srcset|href)="([^"]+)"/g)].map((m) => m[1] || m[2]);
  const local = links.filter((link) => !link.startsWith('https://'));
  assert.ok(local.length > 8);
  const sections = [...readme.matchAll(/^#+ (.+)$/gm)].map((m) => `#${m[1].toLowerCase().replace(/[^\w -]/g, '').replace(/ /g, '-')}`);
  for (const link of local) assert.ok(link.startsWith('#') ? sections.includes(link) : fs.existsSync(path.join(root, link)), link);
});

test('it lists every npm script, and only those', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const listed = [...readme.matchAll(/^\| `npm (?:run )?([\w:-]+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), Object.keys(scripts).sort());
});

test('its pictures are only for the README: not kept for offline use, and the demo is under 4 MB', () => {
  assert.ok(!fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes('media/'));
  assert.ok(fs.statSync(path.join(root, 'media/demo.gif')).size < 4 * 1024 * 1024);
});
