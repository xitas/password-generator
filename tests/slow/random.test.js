'use strict';

/* Statistical checks with millions of samples. Each test has a 2-minute timeout. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const { chiSquareUniform, bufferedSecureSource } = require('../helpers/stats.js');

const TIMEOUT = { timeout: 120000 };

test('int is uniform for many ranges', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  // Includes sizes that need rejection, and 2^31 + 1, where nearly half of the values are rejected.
  for (const max of [2, 3, 7, 10, 26, 62, 76, 100, 666, 2 ** 31 + 1]) {
    const bins = Math.min(max, 1000);
    const counts = new Array(bins).fill(0);
    for (let i = 0; i < 5000000; i++) counts[Math.floor(rng.int(max) * bins / max)]++;
    const { chi, limit } = chiSquareUniform(counts);
    assert.ok(chi < limit, `max ${max}: chi-square ${chi.toFixed(1)} over ${limit.toFixed(1)}`);
  }
});

test('shuffle makes every order of 5 items equally likely', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const index = new Map();
  const counts = new Array(120).fill(0);
  for (let i = 0; i < 6000000; i++) {
    const key = rng.shuffle([0, 1, 2, 3, 4]).join('');
    if (!index.has(key)) index.set(key, index.size);
    counts[index.get(key)]++;
  }
  assert.equal(index.size, 120);
  const { chi, limit } = chiSquareUniform(counts);
  assert.ok(chi < limit, `chi-square ${chi.toFixed(1)} over ${limit.toFixed(1)}`);
});
