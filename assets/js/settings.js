/*
 * Settings: saves and loads the options, never a password. No DOM.
 *
 *   Settings.save(data[, getStorage])   data: { mode, ...one value per Settings.FIELDS,
 *                                       crackOpen, ruleSets: [{ name, rules }] }
 *   Settings.load([getStorage])         the saved object, every field checked against what is
 *                                       allowed (invalid ones get their default), or null
 *   Settings.saveTheme(theme[, getStorage]) / Settings.loadTheme([getStorage])
 *                                       'system', 'light' or 'dark', under password-generator.theme
 *
 * getStorage returns the storage to use (localStorage by default). It is called inside
 * try, because reading localStorage itself can throw when storage is blocked.
 */
const Settings = (function () {
  'use strict';

  const KEY = 'password-generator.settings';
  const OLD_KEY = 'password-generator'; // before step 2; read once, then deleted

  function defaultStorage() {
    return localStorage;
  }

  function save(data, getStorage = defaultStorage) {
    try {
      getStorage().setItem(KEY, JSON.stringify(data));
    } catch (e) { /* storage not available */ }
  }

  /* Settings saved under the old key move to the new one: used if there are no new ones, then deleted. */
  function migrate(storage) {
    const old = storage.getItem(OLD_KEY);
    if (old === null) return;
    if (storage.getItem(KEY) === null) storage.setItem(KEY, old);
    storage.removeItem(OLD_KEY);
  }

  /* What the page starts with; also what replaces any saved value that isn't allowed. */
  const DEFAULTS = Object.freeze({
    mode: 'password', length: '20', upper: true, lower: true, digits: true, symbols: true,
    symbolChars: '!@#$%^&*-_+=?', ambiguous: false,
    rulesOn: false, ruleMin: '8', ruleMax: '20', ruleSymbols: '!@#$%^&*-_+=?',
    ruleStart: false, ruleTwice: false, ruleUnique: false, ruleUpper: '0', ruleDigits: '0', ruleSymbolsLeast: '0',
    list: 'long', words: '6', sep: '-', cap: 'first', num: 'end', numDigits: '2', sym: 'none',
    pinLength: '6', pinAvoid: true, pinDates: false,
    syllables: '12', shape: 'simple', prSep: '-', prCap: 'none', prNum: 'end', prNumDigits: '2', prSym: 'none',
    howMany: '1', distinct: false, clearClip: false, shortcuts: true,
    ruleSets: Object.freeze([]), // saved site rules: { name, rules }
    crackOpen: null // the crack-time table: true or false once the user chose, until then by width
  });
  const MODES = ['password', 'passphrase', 'pin', 'pronounceable', 'check'];
  const SHAPES = ['simple', 'mixed'];
  const WORD_LISTS = ['long', 'short'];
  const SEPARATORS = ['-', ' ', '.', '_', ''];
  const CAPS = ['none', 'first', 'one'];
  const PLACES = ['none', 'end', 'between'];
  const MAX_SYMBOL_CHARS = 100; // also the field's maxlength

  /* A whole number from min to max, as a number or a string of digits; returned as a string. */
  function wholeNumber(value, min, max) {
    const n = typeof value === 'number' ? value : (typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN);
    return Number.isInteger(n) && n >= min && n <= max ? String(n) : null;
  }

  /* Checks: each gives the value to use, or null when the saved one isn't allowed. */
  const yesNo = (value) => (typeof value === 'boolean' ? value : null);
  const whole = (min, max) => (value) => wholeNumber(value, min, max);
  const text = (longest) => (value) => (typeof value === 'string' && value.length <= longest ? value : null);
  /* One of some choices. A checkbox before step 3 was saved as true or false: on is the choice that did the same. */
  const oneOf = (choices, on) => (value) => {
    if (on && typeof value === 'boolean') return value ? on : 'none';
    return choices.includes(value) ? value : null;
  };

  const CHECKS = {
    length: whole(8, 64), upper: yesNo, lower: yesNo, digits: yesNo, symbols: yesNo, symbolChars: text(MAX_SYMBOL_CHARS), ambiguous: yesNo,
    rulesOn: yesNo, ruleMin: whole(4, 64), ruleMax: whole(4, 64), ruleSymbols: text(MAX_SYMBOL_CHARS),
    ruleStart: yesNo, ruleTwice: yesNo, ruleUnique: yesNo, ruleUpper: whole(0, 20), ruleDigits: whole(0, 20), ruleSymbolsLeast: whole(0, 20),
    list: oneOf(WORD_LISTS), words: whole(3, 10), sep: oneOf(SEPARATORS), cap: oneOf(CAPS, 'first'),
    num: oneOf(PLACES, 'end'), numDigits: whole(1, 4), sym: oneOf(PLACES),
    pinLength: whole(4, 12), pinAvoid: yesNo, pinDates: yesNo,
    syllables: whole(4, 20), shape: oneOf(SHAPES), prSep: oneOf(SEPARATORS.slice(0, 4)), prCap: oneOf(CAPS),
    prNum: oneOf(PLACES), prNumDigits: whole(1, 4), prSym: oneOf(PLACES),
    howMany: whole(1, 500), distinct: yesNo, clearClip: yesNo, shortcuts: yesNo
  };
  /* The fields that are controls on the page, with the same id. */
  const FIELDS = Object.keys(CHECKS);

  /* Saved rule sets: [{ name, rules }], where rules holds these fields. Never a password. */
  const RULE_FIELDS = ['upper', 'lower', 'digits', 'symbols', 'ruleMin', 'ruleMax', 'ruleSymbols', 'ruleStart', 'ruleTwice', 'ruleUnique',
    'ruleUpper', 'ruleDigits', 'ruleSymbolsLeast'];
  const MAX_RULE_SETS = 50;
  const MAX_NAME = 40; // also the field's maxlength

  /* Keeps the sets with a usable name, each name once; their rules are checked like any field. */
  function checkRuleSets(sets) {
    const names = new Set();
    return (Array.isArray(sets) ? sets : []).flatMap((set) => {
      if (set === null || typeof set !== 'object' || typeof set.name !== 'string') return [];
      const name = set.name.trim();
      if (name === '' || name.length > MAX_NAME || names.has(name)) return [];
      names.add(name);
      const saved = set.rules !== null && typeof set.rules === 'object' ? set.rules : {};
      return [{ name, rules: Object.fromEntries(RULE_FIELDS.map((k) => [k, CHECKS[k](saved[k]) ?? DEFAULTS[k]])) }];
    }).slice(0, MAX_RULE_SETS);
  }

  /* Every field checked; anything missing or not allowed gets its default. */
  function check(data) {
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return null;
    const result = { mode: oneOf(MODES)(data.mode) ?? DEFAULTS.mode };
    for (const k of FIELDS) result[k] = CHECKS[k](data[k]) ?? DEFAULTS[k];
    result.crackOpen = yesNo(data.crackOpen);
    result.ruleSets = checkRuleSets(data.ruleSets);
    return result;
  }

  /* The saved settings, checked; null when nothing usable is saved (the page keeps its defaults). */
  function load(getStorage = defaultStorage) {
    let data = null;
    try {
      const storage = getStorage();
      try { migrate(storage); } catch (e) { /* storage full or read-only: still read what is there */ }
      data = JSON.parse(storage.getItem(KEY) ?? storage.getItem(OLD_KEY));
    } catch (e) { /* ignore */ }
    return check(data);
  }

  /* The theme has its own key, read before the page is drawn (see the script in index.html). */
  const THEME_KEY = 'password-generator.theme';
  const THEMES = ['system', 'light', 'dark'];

  function saveTheme(theme, getStorage = defaultStorage) {
    if (!THEMES.includes(theme)) return;
    try {
      getStorage().setItem(THEME_KEY, theme);
    } catch (e) { /* storage not available */ }
  }

  /* The saved theme, or 'system' when none is saved or the value is unknown. */
  function loadTheme(getStorage = defaultStorage) {
    let theme = null;
    try { theme = getStorage().getItem(THEME_KEY); } catch (e) { /* ignore */ }
    return THEMES.includes(theme) ? theme : 'system';
  }

  return { KEY, OLD_KEY, FIELDS, DEFAULTS, SEPARATORS, MAX_SYMBOL_CHARS, RULE_FIELDS, MAX_RULE_SETS, MAX_NAME, save, load, THEME_KEY, THEMES, saveTheme, loadTheme };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
