'use strict';

/*
 * Passphrases are unambiguous: different words never give the same text, with any separator
 * or with none. Otherwise two picks would share a passphrase and the strength shown would
 * be too high. If a list ever fails this, "None" must not be allowed for it as it is.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { decodable } = require('../helpers/decodable.js');
const Charsets = require('../../assets/js/charsets.js');
const Settings = require('../../assets/js/settings.js');

const LISTS = {
  long: require('../../assets/js/wordlists/eff-long.js'),
  short: require('../../assets/js/wordlists/eff-short.js')
};

test('the Sardinas-Patterson test finds real ambiguity, and only that', () => {
  // The old word list had this one: both give "startable".
  const bad = decodable(['star', 'table', 'start', 'able']);
  assert.equal(bad.unique, false);
  assert.equal(bad.example[0].join(''), bad.example[1].join(''));
  assert.notDeepEqual(bad.example[0], bad.example[1]);
  // Ambiguous only in longer texts: 0 11 0 and 01 10 both give 0110.
  const longer = decodable(['0', '01', '11', '10']);
  assert.equal(longer.unique, false);
  assert.equal(longer.example[0].join(''), longer.example[1].join(''));
  // One word starts another, yet every text splits in one way only.
  assert.deepEqual(decodable(['a', 'ab', 'bb']), { unique: true, prefixFree: false, example: null });
  assert.deepEqual(decodable(['ab', 'cd']), { unique: true, prefixFree: true, example: null });
});

for (const [name, words] of Object.entries(LISTS)) {
  test(`${name} list: with no separator and no capitals, different words never give the same passphrase`, () => {
    // Stronger than needed: no word starts another one, so a text can be split only one way.
    assert.deepEqual(decodable(words), { unique: true, prefixFree: true, example: null });
  });

  test(`${name} list: unambiguous with every separator and with capitals, hyphenated words included`, () => {
    for (const sep of Settings.SEPARATORS) {
      for (const form of [(w) => w, (w) => w[0].toUpperCase() + w.slice(1)]) {
        const result = decodable(words.map((w) => form(w) + sep));
        assert.equal(result.unique, true, `separator "${sep}": ${JSON.stringify(result.example)}`);
      }
    }
  });
}

/*
 * Everything a passphrase can be made of: words in all their forms, numbers and symbols. If
 * these parts can be told apart, with each separator, then every choice (which words, which one
 * in capitals, which number and symbol, and where they go) can be read back from the text. So
 * different choices give different texts, and multiplying the choices gives the exact strength.
 */
const numbers = (digits) => Array.from({ length: 10 ** digits }, (_, i) => String(i).padStart(digits, '0'));

for (const [name, words] of Object.entries(LISTS)) {
  test(`${name} list: words, capitals, numbers and symbols can always be told apart, with any separator or none`, () => {
    const forms = words.flatMap((w) => [w, w[0].toUpperCase() + w.slice(1), w.toUpperCase()]);
    const symbols = Charsets.passphraseSymbols('!@#$%^&*-_+=?.,~|/😀§ a1Z').symbols; // the separators among them
    for (const digits of [1, 4]) {
      const parts = [...forms, ...numbers(digits), ...symbols];
      assert.equal(new Set(parts).size, parts.length);
      for (const sep of Settings.SEPARATORS) {
        const result = decodable(parts.map((p) => p + sep));
        assert.equal(result.unique, true, `${digits} digits, separator "${sep}": ${JSON.stringify(result.example)}`);
      }
    }
  });
}

test('with letters or digits as symbols they could not: that is why passphrases skip them', () => {
  assert.equal(new Set([...numbers(1), '1']).size, 10); // the symbol 1 and the number 1 are the same text
  assert.equal(decodable(['cat', 'cats', 's']).unique, false); // cat + s, or cats
});
