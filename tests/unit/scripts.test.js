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
  ['assets/js/rules.js', 'Rules'],
  ['assets/js/passphrase.js', 'Passphrase'],
  ['assets/js/pronounceable.js', 'Pronounceable'],
  ['assets/js/pin.js', 'Pin'],
  ['assets/js/batch.js', 'Batch'],
  ['assets/js/check.js', 'Checker'],
  ['assets/js/entropy.js', 'Entropy'],
  ['assets/js/export.js', 'Exporter'],
  ['assets/js/qr.js', 'Qr'],
  ['assets/js/settings.js', 'Settings'],
  ['assets/js/pwa.js', 'Pwa'],
  ['assets/js/wordlists/eff-long.js', 'WordlistLong'],
  ['assets/js/wordlists/eff-short.js', 'WordlistShort'],
  ['assets/js/pwa-view.js', 'PwaView'],
  ['assets/js/app.js', 'App']
];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('index.html loads every script in order, deferred, as a classic script', () => {
  // <script> alone is the inline theme script, and application/ld+json is data for search engines.
  const tags = read('index.html').match(/<script\b[^>]+>/g).filter((tag) => !tag.includes('application/ld+json'));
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
  for (const [file, name] of ORDER.slice(0, -2)) { // the last two are the page
    const source = read(file);
    assert.ok(source.trimEnd().endsWith(`if (typeof module !== 'undefined' && module.exports) module.exports = ${name};`), file);
    vm.runInContext(source, context, { filename: file });
    assert.equal(vm.runInContext(`typeof ${name}`, context), 'object', name);
  }
});

test('the page\'s own scripts and the service worker parse', () => {
  for (const file of ['assets/js/pwa-view.js', 'assets/js/app.js', 'sw.js']) assert.doesNotThrow(() => new vm.Script(read(file), { filename: file }));
});

test('the one inline script sets the theme in <head>, before the stylesheet, and adds no global', () => {
  const html = read('index.html');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 1);
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(head.includes(inline[0][0]), 'in <head>');
  assert.ok(head.indexOf(inline[0][0]) < head.indexOf('assets/css/style.css'), 'before the stylesheet');
  const code = inline[0][1].trim().replace(/^\/\*[\s\S]*?\*\/\s*/, '');
  assert.match(code, /^\(function \(\) \{[\s\S]*\}\)\(\);$/, 'wrapped in a function, so nothing leaks');
  assert.ok(code.includes("'password-generator.theme'"));
});

test('the result box has a role, so its label is read out', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const tag = html.match(/<[a-z]+[^>]*\bid="output"[^>]*>/)[0];
  assert.match(tag, /\brole="[a-z]+"|^<(output|textarea|input)\b/, tag);
});

test('the theme script: the saved choice, else the system\'s, also without storage', () => {
  const code = read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const theme = (saved, system, blocked = false) => {
    let set = null;
    vm.runInNewContext(code, {
      localStorage: { getItem: (key) => { if (blocked) throw new Error('blocked'); return key === 'password-generator.theme' ? saved : null; } },
      window: { matchMedia: (query) => ({ matches: query === '(prefers-color-scheme: dark)' && system === 'dark' }) },
      document: { documentElement: { setAttribute: (name, value) => { assert.equal(name, 'data-theme'); set = value; } } }
    });
    return set;
  };
  for (const [saved, system, expected] of [[null, 'light', 'light'], [null, 'dark', 'dark'], ['dark', 'light', 'dark'], ['light', 'dark', 'light'],
    ['system', 'dark', 'dark'], ['system', 'light', 'light'], ['nonsense', 'dark', 'dark']]) assert.equal(theme(saved, system), expected, `${saved}, ${system}`);
  assert.equal(theme('dark', 'light', true), 'light');
});
