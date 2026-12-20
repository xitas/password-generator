'use strict';

/* The license: the project's own everywhere, and others only for the bundled files that have them. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const ID = 'PolyForm-Noncommercial-1.0.0';
const BUNDLED = { 'assets/js/wordlists': /Creative Commons Attribution 4\.0|CC BY 4\.0/, 'assets/js/vendor/zxcvbn-ts': /MIT License/, 'assets/js/vendor/qrcode-generator': /MIT License/ };

/* Every file of the project, without what git ignores. */
function walk(folder = '') {
  const skip = ['node_modules', '.git', '.claude', 'scratch', 'screenshots', 'test-results', 'CLAUDE.md'];
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true }).filter((e) => folder !== '' || !skip.includes(e.name))
    .flatMap((e) => (e.isDirectory() ? walk(`${folder}${e.name}/`) : [folder + e.name]));
}

test('LICENSE is the unchanged PolyForm Noncommercial License 1.0.0, below the notice', () => {
  const [notice, blank, ...text] = read('LICENSE').split('\n');
  assert.match(notice, /^Required Notice: Copyright \(c\) \d{4} xitas$/);
  assert.equal(blank, '');
  // SHA-256 of PolyForm-Noncommercial-1.0.0.md as published by the PolyForm Project.
  assert.equal(crypto.createHash('sha256').update(text.join('\n')).digest('hex'), 'c0ea4a896d2c8c394b29f9427589996db826cd501c512279ff0ed3ef48fabbe5');
});

test('package.json and package-lock.json name it, and nothing else is needed to run the page', () => {
  const [pkg, lock] = [JSON.parse(read('package.json')), JSON.parse(read('package-lock.json'))];
  assert.equal(pkg.license, ID);
  assert.equal(lock.packages[''].license, ID);
  assert.equal(pkg.dependencies, undefined);
  for (const [name, entry] of Object.entries(lock.packages)) if (name !== '') assert.equal(entry.dev, true, name);
});

test('other licenses belong only to bundled files, each with its own license file', () => {
  const files = walk();
  assert.deepEqual(files.filter((f) => /(^|\/)(licen[sc]e|copying)[^/]*$/i.test(f) && !f.startsWith('tests/')).sort(), ['LICENSE', ...Object.keys(BUNDLED).map((folder) => `${folder}/LICENSE.txt`)].sort());
  for (const [folder, license] of Object.entries(BUNDLED)) assert.match(read(`${folder}/LICENSE.txt`), license);
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets/js/vendor')).sort(), ['qrcode-generator', 'zxcvbn-ts']);
  // Where other licenses may be named: the credits, what makes or checks the bundled files, and the lock file.
  const allowed = /^(README\.md|package-lock\.json|assets\/js\/(vendor|wordlists)\/|tools\/build-wordlists\.js|tests\/unit\/(license|vendor|wordlists)\.test\.js)/;
  for (const file of files.filter((f) => /\.(html|css|js|json|md|txt|yml|webmanifest|xml)$/.test(f) && !allowed.test(f))) {
    assert.doesNotMatch(read(file), /\b(MIT|Apache|GPL|LGPL|BSD|MPL|CC BY)\b/, file);
  }
});

test('the project is nowhere called open source: the license doesn\'t allow commercial use', () => {
  const words = new RegExp(['open', 'source'].join('[\\s-]?'), 'i');
  for (const file of walk().filter((f) => /\.(html|css|js|json|md|txt|yml|webmanifest|xml)$/.test(f) && !/\/(vendor|wordlists)\/|license\.test\.js$/.test(f))) {
    assert.doesNotMatch(read(file), words, file);
  }
});
