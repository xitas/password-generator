'use strict';

/*
 * Quick samples of the uniformity checks in test:slow. They use the fixed sequence, so the
 * result is the same on every run: never flaky, but they only see one sample.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Passphrase = require('../../assets/js/passphrase.js');
const words = require('../../assets/js/wordlists/current.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquareCritical, chiSquareTail } = require('../helpers/stats.js');
const { checkInt, checkShuffle, checkPositions, checkWords } = require('../helpers/checks.js');

const rng = (seed) => Random.create(makeSequence(seed));

test('the limits are exact chi-square critical values for p = 1e-6', () => {
  assert.ok(Math.abs(chiSquareCritical(1) - 23.928) < 0.001); // published tables
  assert.ok(Math.abs(chiSquareCritical(2) - 27.631) < 0.001); // -2 ln(1e-6)
  assert.ok(Math.abs(chiSquareTail(18.307, 10) - 0.05) < 1e-4);
  assert.ok(Math.abs(chiSquareTail(124.342, 100) - 0.05) < 1e-4);
});

test('int is uniform (quick sample)', () => {
  const r = rng(2024);
  for (const max of [2, 3, 7, 62, 2 ** 31 + 1]) checkInt(r, max, 50000);
});

test('shuffle gives every order of 4 items equally often (quick sample)', () => {
  checkShuffle(rng(7).shuffle, 4, 48000);
});

test('every character equally often at every position (quick sample)', () => {
  const none = { upper: false, lower: false, digits: false, symbols: false, symbolChars: '!@#$%^&*-_+=?', ambiguous: false };
  for (const [options, length, n] of [[{ ...none, lower: true }, 8, 20000], [{ ...none, upper: true, lower: true, digits: true, symbols: true }, 8, 30000]]) {
    const pools = Charsets.buildPools(options);
    const r = rng(length + n);
    checkPositions(() => Password.make(length, pools, r), pools, length, n, JSON.stringify(options));
  }
});

test('every word equally often (quick sample)', () => {
  const r = rng(99);
  checkWords(() => Passphrase.make(words, 1, ' ', false, false, r), words, 100000);
});
