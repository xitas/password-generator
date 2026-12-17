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
