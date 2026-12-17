'use strict';

/* The page loads plain scripts in a fixed order, each exposing one global. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');
const ORDER = [
  ['assets/js/random.js', 'Random'],
  ['assets/js/charsets.js', 'Charsets'],
  ['assets/js/password.js', 'Password'],
  ['assets/js/passphrase.js', 'Passphrase'],
  ['assets/js/entropy.js', 'Entropy'],
  ['assets/js/settings.js', 'Settings'],
  ['assets/js/wordlists/current.js', 'WordlistCurrent'],
  ['assets/js/app.js', 'App']
];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('index.html loads every script in order, deferred, as a classic script', () => {
  const tags = read('index.html').match(/<script\b[^>]*>/g);
  assert.deepEqual(tags, ORDER.map(([file]) => `<script src="${file}" defer></script>`.replace('</script>', '')));
});

test('each script declares exactly one top-level global, with the documented name', () => {
  for (const [file, name] of ORDER) {
    const globals = read(file).match(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm) || [];
    assert.deepEqual(globals.map((g) => g.split(/\s+/)[1]), [name], file);
  }
});

test('pure scripts end with a guarded module.exports, and run in order without a DOM', () => {
  const context = vm.createContext({ crypto: globalThis.crypto });
  for (const [file, name] of ORDER.slice(0, -1)) {
    const source = read(file);
    assert.ok(source.trimEnd().endsWith(`if (typeof module !== 'undefined' && module.exports) module.exports = ${name};`), file);
    vm.runInContext(source, context, { filename: file });
    assert.equal(vm.runInContext(`typeof ${name}`, context), 'object', name);
  }
});

test('app.js parses', () => {
  assert.doesNotThrow(() => new vm.Script(read('assets/js/app.js'), { filename: 'app.js' }));
});
