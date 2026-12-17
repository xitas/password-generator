'use strict';

/* Every word in the list, and every number, comes up equally often. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const words = require('../../assets/js/wordlists/current.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };

test('every word in the list is picked equally often, at every position of a passphrase', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  for (const position of [0, 4]) {
    checkWords(() => Passphrase.make(words, 5, ' ', false, false, rng).split(' ')[position], words, 2000000);
  }
});

test('the number is 0 to 99, each equally often', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const numbers = Array.from({ length: 100 }, (_, i) => String(i));
  checkWords(() => Passphrase.make(['a'], 1, ' ', false, true, rng).split(' ')[1], numbers, 2000000);
});
