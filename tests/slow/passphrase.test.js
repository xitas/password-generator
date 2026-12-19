'use strict';

/* Every word in the lists, and every number, comes up equally often. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { everyOutcome } = require('../helpers/sources.js');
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

for (const digits of [1, 2, 3, 4]) {
  test(`the number: every value of ${digits} digit${digits > 1 ? 's' : ''}, and every gap between words, equally often`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    // Value and gap together, so a link between the two would show as well.
    const all = [];
    for (let v = 0; v < 10 ** digits; v++) for (let gap = 0; gap < 3; gap++) all.push(`${String(v).padStart(digits, '0')} after ${gap}`);
    checkWords(() => {
      const parts = Passphrase.make(['a'], { count: 4, sep: ' ', num: 'between', digits }, rng).split(' ');
      const at = parts.findIndex((p) => p !== 'a');
      return `${parts[at]} after ${at - 1}`;
    }, all, 3000000);
  });
}

test('the symbol: every symbol and every gap equally often, whatever the number does', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const symbols = Array.from('!@#$%^&*-_+=?');
  // Symbol, its gap and the number's gap together: 13 x 4 x 4 equally likely cases.
  const all = symbols.flatMap((s) => [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].map((b) => `${s} ${a} ${b}`)));
  checkWords(() => {
    const parts = Passphrase.make(['a'], { count: 5, sep: ' ', num: 'between', digits: 1, sym: 'between', symbols }, rng).split(' ');
    const gap = (test) => parts.slice(0, parts.findIndex(test)).filter((p) => p === 'a').length - 1;
    const isNumber = (p) => /\d/.test(p);
    const isSymbol = (p) => p !== 'a' && !isNumber(p);
    return `${parts.find(isSymbol)} ${gap(isSymbol)} ${gap(isNumber)}`;
  }, all, 3000000);
});

test('whole passphrases: every possible one equally often, with every option on', TIMEOUT, () => {
  const small = ['yo-yo', 'cat'];
  const options = { count: 3, sep: '-', cap: 'one', num: 'between', digits: 1, sym: 'between', symbols: ['-', '#'] };
  const all = everyOutcome((rng) => Passphrase.make(small, options, rng)).map((o) => o.text); // 1,920 of them
  const rng = Random.create(bufferedSecureSource());
  checkWords(() => Passphrase.make(small, options, rng), all, 4000000);
});
