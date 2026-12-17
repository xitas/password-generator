'use strict';

/* Statistical checks of random.js with millions of draws from the secure source. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkInt, checkShuffle } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };

test('int is uniform for many ranges, including ones that need rejection', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  // 2^31 + 1 rejects almost half of all values; 3 · 2^30 is where modulo bias would double a third.
  for (const max of [2, 3, 7, 10, 26, 62, 76, 100, 666, 3 * 2 ** 30, 2 ** 31 + 1, 2 ** 32]) {
    checkInt(rng, max, 3000000);
  }
});

test('shuffle makes every order of 3, 4 and 5 items equally likely', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  checkShuffle(rng.shuffle, 3, 600000);
  checkShuffle(rng.shuffle, 4, 1200000);
  checkShuffle(rng.shuffle, 5, 6000000);
});
