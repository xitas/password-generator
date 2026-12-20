'use strict';

/* The manifest, and the decisions of the offline and installed app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const Pwa = require('../../assets/js/pwa.js');
const Settings = require('../../assets/js/settings.js');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.webmanifest'));
const HOME = 'https://xitas.github.io/password-generator/';
const at = (url) => new URL(url, `${HOME}manifest.webmanifest`).href;

test('the manifest is complete, and stays inside /password-generator/', () => {
  assert.equal(manifest.name, 'Password Generator');
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(manifest.description.length > 20);
  assert.equal(manifest.display, 'standalone');
  for (const key of ['id', 'start_url', 'scope']) assert.equal(at(manifest[key]), HOME, key);
  const light = read('assets/css/style.css').match(/:root \{[\s\S]*?--bg: (#[0-9a-f]{6})/)[1];
  assert.equal(manifest.background_color, light);
  assert.equal(manifest.theme_color, light);
});

test('every icon of the manifest exists, in the size it says', () => {
  const icons = [...manifest.icons, ...manifest.shortcuts.flatMap((s) => s.icons)];
  for (const { src, sizes, type } of icons) {
    const { width, height } = PNG.sync.read(fs.readFileSync(path.join(root, src)));
    assert.equal(`${width}x${height}`, sizes, src);
    assert.equal(type, 'image/png');
  }
  assert.deepEqual(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`), ['192x192 any', '512x512 any', '192x192 maskable', '512x512 maskable']);
});

test('the shortcuts open a mode, and nothing else', () => {
  assert.deepEqual(manifest.shortcuts.map((s) => [s.name, Pwa.launchMode(at(s.url))]),
    [['New password', 'password'], ['New passphrase', 'passphrase'], ['Check a password', 'check']]);
  for (const { url } of manifest.shortcuts) assert.match(url, /^\.\/\?mode=[a-z]+$/);
  for (const mode of Pwa.LAUNCH_MODES) assert.equal(Settings.load(() => ({ getItem: () => JSON.stringify({ mode }), setItem() {}, removeItem() {} })).mode, mode);
  for (const address of [HOME, `${HOME}?mode=`, `${HOME}?mode=toString`, `${HOME}?password=monkey`, 'nonsense', undefined]) assert.equal(Pwa.launchMode(address), null);
});

test('no way in for text or files: no share target, file handlers or protocol handlers', () => {
  // They would bring text into the app through the page address or files.
  assert.deepEqual(Object.keys(manifest).sort(), ['background_color', 'description', 'display', 'icons', 'id', 'launch_handler', 'name',
    'scope', 'short_name', 'shortcuts', 'start_url', 'theme_color']);
  for (const file of ['manifest.webmanifest', 'sw.js', 'index.html', 'assets/js/pwa.js', 'assets/js/pwa-view.js', 'assets/js/app.js']) {
    assert.doesNotMatch(read(file), /share_target|file_handlers|protocol_handlers|registerProtocolHandler|\.files\b|getFile\(/, file);
  }
});

test('a service worker only over https, or on this computer', () => {
  const can = (address, supported = true) => Pwa.canUseWorker(new URL(address), supported);
  for (const address of [HOME, 'http://localhost:8000/', 'http://127.0.0.1:4173/password-generator/', 'http://[::1]:80/']) assert.equal(can(address), true, address);
  for (const address of ['file:///E:/code/password-generator/index.html', 'http://example.com/', 'http://localhost.example.com/']) assert.equal(can(address), false, address);
  assert.equal(can(HOME, false), false);
  assert.match(read('assets/js/pwa-view.js'), /workers\.register\('sw\.js', \{ scope: '\.\/' \}\)/);
});

test('knows iPhones and iPads, also iPads that call themselves Macs', () => {
  assert.equal(Pwa.isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5), true);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5), true);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0), false);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 10), false);
});

test('the messages', () => {
  assert.equal(Pwa.TEXT.update, 'A new version is available. Reloading clears the passwords shown. Your settings stay.');
  assert.equal(Pwa.TEXT.ios, 'Tap Share, then Add to Home Screen.');
  assert.deepEqual([56694, 100000, 1856834, 999].map(Pwa.sizeText), ['57 KB', '0.1 MB', '1.9 MB', '1 KB']);
  assert.match(Pwa.offlineText({ saved: 0, total: 1856834 }), /on this device: 1\.9 MB\.$/);
  assert.match(Pwa.offlineText({ saved: 1800140, total: 1856834 }), /1\.9 MB, of which 1\.8 MB is already saved\.$/);
  assert.equal(Pwa.offlineText({ saved: 5, total: 5 }), Pwa.TEXT.saved);
});
