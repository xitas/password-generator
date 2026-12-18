/*
 * Settings: saves and loads the options, never a password. No DOM.
 *
 *   Settings.save(data[, getStorage])   data: { mode, ...one value per Settings.FIELDS }
 *   Settings.load([getStorage])         the saved object, or null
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
  const FIELDS = ['length', 'upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous', 'words', 'sep', 'cap', 'num'];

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

  function load(getStorage = defaultStorage) {
    let data = null;
    try {
      const storage = getStorage();
      try { migrate(storage); } catch (e) { /* storage full or read-only: still read what is there */ }
      data = JSON.parse(storage.getItem(KEY) ?? storage.getItem(OLD_KEY));
    } catch (e) { /* ignore */ }
    return data;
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

  return { KEY, OLD_KEY, FIELDS, save, load, THEME_KEY, THEMES, saveTheme, loadTheme };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
