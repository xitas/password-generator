'use strict';

/* Statistical checks of random.js with millions of draws from the secure source. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkInt, checkBig } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };

test('int is uniform for many ranges, including ones that need rejection', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  // 2^31 + 1 rejects almost half of all values; 3 · 2^30 is where modulo bias would double a third.
  for (const max of [2, 3, 7, 10, 26, 62, 76, 100, 666, 3 * 2 ** 30, 2 ** 31 + 1, 2 ** 32]) {
    checkInt(rng, max, 3000000);
  }
});

test('big is uniform, for small numbers and far beyond 2^32', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  // 3 * 2^62 is where cutting off random bits with modulo would double a third of the values.
  for (const max of [3n, 10n, 1000n, 2n ** 32n + 1n, 3n * 2n ** 62n, 75n ** 20n]) checkBig(rng, max, 1000000);
});
