'use strict';

/* Every word in the lists, and every number, comes up equally often. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkWords, eachOf } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const LISTS = {
  long: require('../../assets/js/wordlists/eff-long.js'),
  short: require('../../assets/js/wordlists/eff-short.js')
};

for (const [name, words] of Object.entries(LISTS)) {
  test(`${name} list: every word is picked equally often`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    // All six words of 2 million passphrases: enough to notice one doubled word in 7,776.
    const pick = eachOf(() => Passphrase.make(words, { count: 6, sep: ' ' }, rng).split(' '));
    checkWords(pick, words, 12000000);
  });
}

test('every word is picked equally often at the first and the last position', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  for (const position of [0, 5]) {
    checkWords(() => Passphrase.make(LISTS.short, { count: 6, sep: ' ' }, rng).split(' ')[position], LISTS.short, 1000000);
  }
});

test('the word in capitals is each of the six equally often', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const which = () => String(Passphrase.make(LISTS.short, { count: 6, sep: ' ', cap: 'one' }, rng).split(' ').findIndex((w) => w === w.toUpperCase()));
  checkWords(which, ['0', '1', '2', '3', '4', '5'], 1000000);
});

test('the number is 0 to 99, each equally often', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const numbers = Array.from({ length: 100 }, (_, i) => String(i));
  checkWords(() => Passphrase.make(['a'], { count: 1, sep: ' ', num: true }, rng).split(' ')[1], numbers, 2000000);
});
