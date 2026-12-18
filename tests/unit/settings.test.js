'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../../assets/js/settings.js');

function memoryStorage(initial = {}) {
  const items = { ...initial };
  return {
    items,
    getItem: (k) => (k in items ? items[k] : null),
    setItem: (k, v) => { items[k] = String(v); }
  };
}

test('saves under the key the original version used', () => {
  assert.equal(Settings.KEY, 'password-generator');
  assert.deepEqual(Settings.FIELDS, ['length', 'upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous', 'words', 'sep', 'cap', 'num']);
  const storage = memoryStorage();
  Settings.save({ mode: 'password', length: '20', upper: true }, () => storage);
  assert.deepEqual(Object.keys(storage.items), ['password-generator']);
  assert.equal(storage.items['password-generator'], '{"mode":"password","length":"20","upper":true}');
});

test('loads what was saved, or null when nothing was', () => {
  const storage = memoryStorage();
  assert.equal(Settings.load(() => storage), null);
  const data = { mode: 'passphrase', words: '7', sep: '.', cap: false };
  Settings.save(data, () => storage);
  assert.deepEqual(Settings.load(() => storage), data);
});

test('loads a value written by the original version', () => {
  const old = '{"mode":"password","length":"33","upper":false,"lower":true,"digits":true,"symbols":true,"symbolChars":"#$","ambiguous":true,"words":"5","sep":"-","cap":true,"num":true}';
  assert.deepEqual(Settings.load(() => memoryStorage({ 'password-generator': old })), JSON.parse(old));
});

test('blocked storage and bad data are ignored', () => {
  const blocked = () => { throw new Error('SecurityError'); };
  assert.doesNotThrow(() => Settings.save({ mode: 'password' }, blocked));
  assert.equal(Settings.load(blocked), null);
  assert.equal(Settings.load(() => memoryStorage({ 'password-generator': '{not json' })), null);
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.doesNotThrow(() => Settings.save({ mode: 'password' }, () => full));
});

test('round trip of every field, both modes', () => {
  const storage = memoryStorage();
  for (const mode of ['password', 'passphrase']) {
    const data = {
      mode, length: '64', upper: false, lower: true, digits: false, symbols: true, symbolChars: '😀 #',
      ambiguous: true, words: '10', sep: '', cap: false, num: true
    };
    Settings.save(data, () => storage);
    assert.deepEqual(Settings.load(() => storage), data);
    assert.deepEqual(Object.keys(JSON.parse(storage.items[Settings.KEY])), ['mode', ...Settings.FIELDS]);
  }
});

test('every value the original version saved loads unchanged', () => {
  // golden.json holds what the original single-file app wrote to localStorage for 200 settings.
  const golden = require('../fixtures/golden.json');
  const saved = new Set(golden.combos.map((c) => c.expected.saved));
  assert.ok(saved.size > 100);
  for (const value of saved) {
    const data = Settings.load(() => memoryStorage({ 'password-generator': value }));
    assert.deepEqual(data, JSON.parse(value));
    assert.deepEqual(Object.keys(data), ['mode', ...Settings.FIELDS]);
  }
});

test('the default storage is localStorage, read inside try', (t) => {
  const storage = memoryStorage();
  t.after(() => { delete globalThis.localStorage; });
  globalThis.localStorage = storage;
  Settings.save({ mode: 'passphrase' });
  assert.equal(storage.items['password-generator'], '{"mode":"passphrase"}');
  assert.deepEqual(Settings.load(), { mode: 'passphrase' });
  delete globalThis.localStorage; // reading it now throws a ReferenceError, which is caught
  assert.doesNotThrow(() => Settings.save({ mode: 'password' }));
  assert.equal(Settings.load(), null);
});

test('the theme is saved under password-generator.theme, and only a known value loads', () => {
  const storage = memoryStorage();
  assert.equal(Settings.THEME_KEY, 'password-generator.theme');
  assert.equal(Settings.loadTheme(() => storage), 'system');
  for (const theme of ['light', 'dark', 'system']) {
    Settings.saveTheme(theme, () => storage);
    assert.equal(storage.items['password-generator.theme'], theme);
    assert.equal(Settings.loadTheme(() => storage), theme);
  }
  Settings.saveTheme('purple', () => storage);
  assert.equal(storage.items['password-generator.theme'], 'system');
  for (const bad of ['purple', '', 'DARK', '{"x":1}']) {
    assert.equal(Settings.loadTheme(() => memoryStorage({ 'password-generator.theme': bad })), 'system', bad);
  }
  assert.equal(Settings.loadTheme(() => { throw new Error('blocked'); }), 'system');
});
