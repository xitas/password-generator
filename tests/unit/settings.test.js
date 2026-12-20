'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../../assets/js/settings.js');

function memoryStorage(initial = {}) {
  const items = { ...initial };
  return {
    items,
    getItem: (k) => (k in items ? items[k] : null),
    setItem: (k, v) => { items[k] = String(v); },
    removeItem: (k) => { delete items[k]; }
  };
}

/* What a value saved before step 3 loads as: the checkboxes became choices. */
const upgraded = (value) => {
  const data = { ...Settings.DEFAULTS, ...JSON.parse(value) };
  if (typeof data.cap === 'boolean') data.cap = data.cap ? 'first' : 'none';
  if (typeof data.num === 'boolean') data.num = data.num ? 'end' : 'none';
  return data;
};

test('saves under password-generator.settings', () => {
  assert.equal(Settings.KEY, 'password-generator.settings');
  assert.deepEqual(Settings.FIELDS, ['length', 'upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous',
    'rulesOn', 'ruleMin', 'ruleMax', 'ruleSymbols', 'ruleStart', 'ruleTwice', 'ruleUnique', 'ruleUpper', 'ruleDigits', 'ruleSymbolsLeast',
    'list', 'words', 'sep', 'cap', 'num', 'numDigits', 'sym',
    'pinLength', 'pinAvoid', 'pinDates',
    'syllables', 'shape', 'prSep', 'prCap', 'prNum', 'prNumDigits', 'prSym', 'howMany', 'distinct', 'clearClip', 'shortcuts']);
  const storage = memoryStorage();
  Settings.save({ mode: 'password', length: '20', upper: true }, () => storage);
  assert.deepEqual(Object.keys(storage.items), ['password-generator.settings']);
  assert.equal(storage.items['password-generator.settings'], '{"mode":"password","length":"20","upper":true}');
});

test('loads what was saved, or null when nothing was', () => {
  const storage = memoryStorage();
  assert.equal(Settings.load(() => storage), null);
  const data = { mode: 'passphrase', words: '7', sep: '.', cap: 'none' };
  Settings.save(data, () => storage);
  assert.deepEqual(Settings.load(() => storage), { ...Settings.DEFAULTS, ...data }); // the rest get defaults
});

test('loads a value written by the original version', () => {
  const old = '{"mode":"password","length":"33","upper":false,"lower":true,"digits":true,"symbols":true,"symbolChars":"#$","ambiguous":true,"words":"5","sep":"-","cap":true,"num":true}';
  assert.deepEqual(Settings.load(() => memoryStorage({ 'password-generator': old })), upgraded(old));
});

test('blocked storage and bad data are ignored', () => {
  const blocked = () => { throw new Error('SecurityError'); };
  assert.doesNotThrow(() => Settings.save({ mode: 'password' }, blocked));
  assert.equal(Settings.load(blocked), null);
  assert.equal(Settings.load(() => memoryStorage({ 'password-generator': '{not json' })), null);
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.doesNotThrow(() => Settings.save({ mode: 'password' }, () => full));
});

test('round trip of every field, in every mode', () => {
  const storage = memoryStorage();
  for (const mode of ['password', 'passphrase', 'pin', 'pronounceable', 'check']) {
    const data = {
      mode, length: '64', upper: false, lower: true, digits: false, symbols: true, symbolChars: '😀 #',
      ambiguous: true,
      rulesOn: true, ruleMin: '4', ruleMax: '64', ruleSymbols: '', ruleStart: true, ruleTwice: true, ruleUnique: true,
      ruleUpper: '20', ruleDigits: '1', ruleSymbolsLeast: '2', list: 'short', words: '10', sep: '', cap: 'one', num: 'between', numDigits: '4', sym: 'end',
      pinLength: '12', pinAvoid: false, pinDates: true,
      syllables: '20', shape: 'mixed', prSep: '_', prCap: 'one', prNum: 'between', prNumDigits: '4', prSym: 'end', howMany: '500', distinct: true, clearClip: false, shortcuts: false, crackOpen: true, ruleSets: []
    };
    Settings.save(data, () => storage);
    assert.deepEqual(Settings.load(() => storage), data);
    assert.deepEqual(Object.keys(JSON.parse(storage.items[Settings.KEY])), ['mode', ...Settings.FIELDS, 'crackOpen', 'ruleSets']);
  }
});

test('every value earlier versions saved still loads', () => {
  // What the original single-file app and step 2 really wrote to localStorage, kept as they were.
  const old = require('../fixtures/old-settings.json');
  for (const [key, values] of [[Settings.OLD_KEY, old.original], [Settings.KEY, old.step2]]) {
    assert.ok(values.length > 100);
    for (const value of values) {
      const data = Settings.load(() => memoryStorage({ [key]: value }));
      assert.deepEqual(data, upgraded(value)); // an option they didn't have gets its default
      assert.deepEqual(Object.keys(data), ['mode', ...Settings.FIELDS, 'crackOpen', 'ruleSets']);
    }
  }
});

test('the default storage is localStorage, read inside try', (t) => {
  const storage = memoryStorage();
  t.after(() => { delete globalThis.localStorage; });
  globalThis.localStorage = storage;
  Settings.save({ mode: 'passphrase' });
  assert.equal(storage.items['password-generator.settings'], '{"mode":"passphrase"}');
  assert.deepEqual(Settings.load(), { ...Settings.DEFAULTS, mode: 'passphrase' });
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

test('settings under the old key move to the new one, and the old key is deleted', () => {
  const old = '{"mode":"passphrase","words":"7"}';
  const storage = memoryStorage({ 'password-generator': old });
  assert.deepEqual(Settings.load(() => storage), upgraded(old));
  assert.deepEqual(storage.items, { 'password-generator.settings': old });
  // Read once: the next load finds only the new key.
  assert.deepEqual(Settings.load(() => storage), upgraded(old));
  // When both exist, the new key wins and the old one still goes.
  const both = memoryStorage({ 'password-generator': old, 'password-generator.settings': '{"mode":"password"}' });
  assert.deepEqual(Settings.load(() => both), { ...Settings.DEFAULTS, mode: 'password' });
  assert.deepEqual(Object.keys(both.items), ['password-generator.settings']);
  // A store that can't be written still gives the old settings.
  const readOnly = { getItem: (k) => (k === 'password-generator' ? old : null), setItem: () => { throw new Error('full'); }, removeItem: () => {} };
  assert.deepEqual(Settings.load(() => readOnly), upgraded(old));
});

test('the storage key starts with password-generator.', () => {
  assert.ok(Settings.KEY.startsWith('password-generator.'), Settings.KEY);
});

/* What a loaded value may look like: no field at all, or a valid one. */
function assertValidSettings(data, what) {
  if (data === null) return;
  assert.ok(typeof data === 'object' && !Array.isArray(data), `${what}: ${JSON.stringify(data)} is not a settings object`);
  if ('length' in data) assert.ok(Number(data.length) >= 8 && Number(data.length) <= 64, `${what}: length ${data.length}`);
  if ('words' in data) assert.ok(Number(data.words) >= 3 && Number(data.words) <= 10, `${what}: words ${data.words}`);
  if ('sep' in data) assert.ok(['-', ' ', '.', '_', ''].includes(data.sep), `${what}: separator ${JSON.stringify(data.sep)}`);
  for (const k of ['upper', 'lower', 'digits', 'symbols', 'ambiguous']) {
    if (k in data) assert.equal(typeof data[k], 'boolean', `${what}: ${k}`);
  }
  if ('symbolChars' in data) assert.equal(typeof data.symbolChars, 'string', `${what}: symbolChars`);
}

const stored = (value) => () => ({ getItem: () => value, setItem: () => {} });

test('saved settings are checked when loaded: length out of range', () => {
  for (const length of ['9999', '-5', '0', 'abc', 1e9]) {
    assertValidSettings(Settings.load(stored(JSON.stringify({ mode: 'password', length }))), `length ${length}`);
  }
});

test('saved settings are checked when loaded: unknown separator', () => {
  assertValidSettings(Settings.load(stored('{"mode":"passphrase","sep":"%"}')), 'separator %');
});

test('saved settings are checked when loaded: a value that is not an object', () => {
  for (const value of ['5', '"x"', 'true', '[]', '[1,2]']) {
    assertValidSettings(Settings.load(stored(value)), value);
  }
});

test('each invalid field gets its default; valid ones are kept', () => {
  const saved = {
    mode: 'other', length: '12', upper: 'yes', lower: false, digits: 1, symbols: true, symbolChars: 'x'.repeat(101),
    ambiguous: true,
    rulesOn: 1, ruleMin: 3, ruleMax: 12, ruleSymbols: 7, ruleStart: true, ruleTwice: 'on', ruleUnique: null, ruleUpper: 21, ruleDigits: '2', ruleSymbolsLeast: -1,
    list: 'medium', words: 7, sep: '%', cap: null, num: false, numDigits: 5, sym: true,
    pinLength: 3, pinAvoid: 0, pinDates: true,
    syllables: 3, shape: 'odd', prSep: '', prCap: true, prNum: 'between', prNumDigits: 9, prSym: 1, howMany: 501, distinct: 1, clearClip: 'no', shortcuts: 'yes', crackOpen: 'yes', ruleSets: 'none'
  };
  assert.deepEqual(Settings.load(stored(JSON.stringify(saved))), {
    mode: 'password', length: '12', upper: true, lower: false, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?',
    ambiguous: true,
    rulesOn: false, ruleMin: '8', ruleMax: '12', ruleSymbols: '!@#$%^&*-_+=?', ruleStart: true, ruleTwice: false, ruleUnique: false,
    ruleUpper: '0', ruleDigits: '2', ruleSymbolsLeast: '0', list: 'long', words: '7', sep: '-', cap: 'first', num: 'none', numDigits: '2', sym: 'none',
    pinLength: '6', pinAvoid: true, pinDates: true,
    syllables: '12', shape: 'simple', prSep: '-', prCap: 'none', prNum: 'between', prNumDigits: '2', prSym: 'none', howMany: '1', distinct: false, clearClip: false, shortcuts: true, crackOpen: null, ruleSets: []
  });
});

test('the default passphrase is 6 words from the long list', () => {
  assert.equal(Settings.DEFAULTS.list, 'long');
  assert.equal(Settings.DEFAULTS.words, '6');
});

test('limits: length 8 to 64, words 3 to 10, whole numbers only, symbols up to 100 characters', () => {
  const lengthOf = (length) => Settings.load(stored(JSON.stringify({ length }))).length;
  assert.deepEqual(['8', '64', 8, 64, '7', '65', '12.5', 12.5, ' 20', '1e1', '', true].map(lengthOf),
    ['8', '64', '8', '64', '20', '20', '20', '20', '20', '20', '20', '20']);
  const wordsOf = (words) => Settings.load(stored(JSON.stringify({ words }))).words;
  assert.deepEqual(['3', '10', '2', '11'].map(wordsOf), ['3', '10', '6', '6']);
  assert.equal(Settings.load(stored(JSON.stringify({ symbolChars: 'x'.repeat(100) }))).symbolChars.length, 100);
  assert.equal(Settings.load(stored(JSON.stringify({ symbolChars: '' }))).symbolChars, '');
  for (const sep of Settings.SEPARATORS) assert.equal(Settings.load(stored(JSON.stringify({ sep }))).sep, sep);
});

test('a missing field gets its default, and nothing saved gives null', () => {
  assert.deepEqual(Settings.load(stored('{}')), { ...Settings.DEFAULTS });
  assert.equal(Settings.load(stored(null)), null);
  assert.equal(Settings.load(stored('null')), null);
});

test('the capitals checkbox saved before step 3 loads as the matching choice', () => {
  const capOf = (cap) => Settings.load(stored(JSON.stringify({ cap }))).cap;
  assert.deepEqual([true, false, 'none', 'first', 'one', 'all', 1].map(capOf), ['first', 'none', 'none', 'first', 'one', 'first', 'first']);
});

test('the number checkbox saved before step 3 loads as the matching choice', () => {
  const load = (data) => Settings.load(stored(JSON.stringify(data)));
  assert.deepEqual([true, false, 'none', 'end', 'between', 'start'].map((num) => load({ num }).num), ['end', 'none', 'none', 'end', 'between', 'end']);
  assert.equal(load({ num: true }).numDigits, '2'); // it was 0 to 99
  assert.deepEqual(['1', '4', 3, '0', '5', 'x'].map((numDigits) => load({ numDigits }).numDigits), ['1', '4', '3', '2', '2', '2']);
});

test('the crack-time table: open or closed as chosen, and no choice until there is one', () => {
  const openOf = (data) => Settings.load(stored(JSON.stringify(data))).crackOpen;
  assert.deepEqual([{ crackOpen: true }, { crackOpen: false }, { crackOpen: null }, {}, { crackOpen: 1 }].map(openOf), [true, false, null, null, null]);
});

test('saved rule sets: names once, rules checked like any field, and nothing else kept', () => {
  const load = (ruleSets) => Settings.load(stored(JSON.stringify({ ruleSets }))).ruleSets;
  const rules = Object.fromEntries(Settings.RULE_FIELDS.map((k) => [k, Settings.DEFAULTS[k]]));
  assert.deepEqual(load([{ name: ' My bank ', rules: { ruleMin: 12, ruleStart: true, digits: 'x', password: 'secret' }, password: 'secret' }]),
    [{ name: 'My bank', rules: { ...rules, ruleMin: '12', ruleStart: true } }]);
  assert.deepEqual(load([null, 5, {}, { name: 7 }, { name: ' ' }, { name: 'x'.repeat(41) }, { name: 'ok', rules: null }, { name: 'ok', rules }]),
    [{ name: 'ok', rules }]);
  for (const bad of ['x', 5, {}, null]) assert.deepEqual(load(bad), []);
  assert.equal(load(Array.from({ length: 60 }, (_, i) => ({ name: `site ${i}`, rules }))).length, 50);
});

test('the defaults match the page as it is written, and so do the limits of its text boxes', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '..', 'index.html'), 'utf8');
  const tag = (id) => html.match(new RegExp(`<(?:input|select)\\b[^>]*\\bid="${id}"[^>]*>`))[0];
  const attribute = (text, name) => (text.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];
  const defaults = { ruleSets: [], crackOpen: null }; // not on the page
  defaults.mode = html.match(/id="mode(\w+)"[^>]*aria-selected="true"/)[1].toLowerCase();
  for (const id of Settings.FIELDS) {
    const text = tag(id);
    if (text.startsWith('<select')) {
      const options = html.slice(html.indexOf(text), html.indexOf('</select>', html.indexOf(text))).match(/<option[^>]*>/g);
      defaults[id] = attribute(options.find((o) => /\sselected/.test(o)) || options[0], 'value');
    } else if (attribute(text, 'type') === 'checkbox') defaults[id] = /\schecked/.test(text);
    else defaults[id] = attribute(text, 'value').replace(/&amp;/g, '&');
  }
  assert.deepEqual(defaults, { ...Settings.DEFAULTS });
  assert.deepEqual(['symbolChars', 'ruleSymbols', 'ruleName'].map((id) => Number(attribute(tag(id), 'maxlength'))),
    [Settings.MAX_SYMBOL_CHARS, Settings.MAX_SYMBOL_CHARS, Settings.MAX_NAME]);
});
