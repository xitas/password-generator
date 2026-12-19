/*
 * Settings: saves and loads the options, never a password. No DOM.
 *
 *   Settings.save(data[, getStorage])   data: { mode, ...one value per Settings.FIELDS, crackOpen }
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
  const FIELDS = ['length', 'upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous', 'list', 'words', 'sep', 'cap', 'num', 'numDigits', 'sym', 'clearClip'];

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
    symbolChars: '!@#$%^&*-_+=?', ambiguous: false, list: 'long', words: '6', sep: '-', cap: 'first', num: 'end', numDigits: '2', sym: 'none', clearClip: false,
    crackOpen: null // the crack-time table: true or false once the user chose, until then by width
  });
  const MODES = ['password', 'passphrase'];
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

  /* A choice that was a checkbox before step 3: on loads as the choice that did the same. */
  function oneOf(choices, value, on) {
    if (typeof value === 'boolean') return value ? on : 'none';
    return choices.includes(value) ? value : null;
  }

  /* Every field checked; anything missing or not allowed gets its default. */
  function check(data) {
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return null;
    const valid = {
      mode: MODES.includes(data.mode) ? data.mode : null,
      length: wholeNumber(data.length, 8, 64),
      list: WORD_LISTS.includes(data.list) ? data.list : null,
      words: wholeNumber(data.words, 3, 10),
      sep: SEPARATORS.includes(data.sep) ? data.sep : null,
      cap: oneOf(CAPS, data.cap, 'first'),
      num: oneOf(PLACES, data.num, 'end'),
      numDigits: wholeNumber(data.numDigits, 1, 4),
      sym: PLACES.includes(data.sym) ? data.sym : null,
      symbolChars: typeof data.symbolChars === 'string' && data.symbolChars.length <= MAX_SYMBOL_CHARS ? data.symbolChars : null
    };
    for (const k of ['upper', 'lower', 'digits', 'symbols', 'ambiguous', 'clearClip']) {
      valid[k] = typeof data[k] === 'boolean' ? data[k] : null;
    }
    valid.crackOpen = typeof data.crackOpen === 'boolean' ? data.crackOpen : null;
    const result = {};
    for (const k of ['mode', ...FIELDS, 'crackOpen']) result[k] = valid[k] === null ? DEFAULTS[k] : valid[k];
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

  return { KEY, OLD_KEY, FIELDS, DEFAULTS, SEPARATORS, MAX_SYMBOL_CHARS, save, load, THEME_KEY, THEMES, saveTheme, loadTheme };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
