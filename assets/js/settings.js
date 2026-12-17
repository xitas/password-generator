/*
 * Settings: saves and loads the options, never a password. No DOM.
 *
 *   Settings.save(data[, getStorage])   data: { mode, ...one value per Settings.FIELDS }
 *   Settings.load([getStorage])         the saved object, or null
 *
 * getStorage returns the storage to use (localStorage by default). It is called inside
 * try, because reading localStorage itself can throw when storage is blocked.
 */
const Settings = (function () {
  'use strict';

  const KEY = 'password-generator';
  const FIELDS = ['length', 'upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous', 'words', 'sep', 'cap', 'num'];

  function defaultStorage() {
    return localStorage;
  }

  function save(data, getStorage = defaultStorage) {
    try {
      getStorage().setItem(KEY, JSON.stringify(data));
    } catch (e) { /* storage not available */ }
  }

  function load(getStorage = defaultStorage) {
    let data = null;
    try { data = JSON.parse(getStorage().getItem(KEY)); } catch (e) { /* ignore */ }
    return data;
  }

  return { KEY, FIELDS, save, load };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
