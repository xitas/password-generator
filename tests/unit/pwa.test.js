'use strict';

/* The decisions of offline use and updates. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Pwa = require('../../assets/js/pwa.js');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const HOME = 'https://xitas.github.io/password-generator/';

test('a service worker only over https, or on this computer', () => {
  const can = (address, supported = true) => Pwa.canUseWorker(new URL(address), supported);
  for (const address of [HOME, 'http://localhost:8000/', 'http://127.0.0.1:4173/password-generator/', 'http://[::1]:80/']) assert.equal(can(address), true, address);
  for (const address of ['file:///E:/code/password-generator/index.html', 'http://example.com/', 'http://localhost.example.com/']) assert.equal(can(address), false, address);
  assert.equal(can(HOME, false), false);
  assert.match(read('assets/js/pwa-view.js'), /workers\.register\('sw\.js', \{ scope: '\.\/' \}\)/);
});

test('the messages', () => {
  assert.equal(Pwa.TEXT.update, 'A new version is available. Reloading clears the passwords shown. Your settings stay.');
  assert.deepEqual([56694, 100000, 1856834, 999].map(Pwa.sizeText), ['57 KB', '0.1 MB', '1.9 MB', '1 KB']);
  assert.match(Pwa.offlineText({ saved: 0, total: 1856834 }), /on this device: 1\.9 MB\.$/);
  assert.match(Pwa.offlineText({ saved: 1800140, total: 1856834 }), /1\.9 MB, of which 1\.8 MB is already saved\.$/);
  assert.equal(Pwa.offlineText({ saved: 5, total: 5 }), Pwa.TEXT.saved);
});
