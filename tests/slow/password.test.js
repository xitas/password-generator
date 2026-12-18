'use strict';

/*
 * Passwords are uniform over every valid password (one with every chosen type).
 * Checked whole, on small alphabets, and position by position against the exact chances
 * (see checkPositions). 2-minute timeout each.
 */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkPositions, checkWholePasswords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const SYMBOLS = '!@#$%^&*-_+=?';
const none = { upper: false, lower: false, digits: false, symbols: false, symbolChars: SYMBOLS, ambiguous: false };

function run(options, length, n) {
  const pools = Charsets.buildPools(options);
  const rng = Random.create(bufferedSecureSource());
  checkPositions(() => Password.make(length, pools, rng), pools, length, n, `${JSON.stringify(options)} length ${length}`);
}

test('every valid password equally often, on alphabets small enough to list them all', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  for (const [pools, length, n] of [
    [[['a', 'b', 'c'], ['1', '2']], 4, 1000000], // 528 passwords
    [[['a', 'b'], ['1', '2', '3'], ['#']], 4, 1000000], // 3 types, one of them a single symbol
    [[['a', 'b'], ['C', 'D'], ['1'], ['#']], 5, 2000000] // 4 types at length 5
  ]) {
    checkWholePasswords(() => Password.make(length, pools, rng), pools, length, n, pools.map((p) => p.join('')).join('+'));
  }
});

test('one type: every character equally often at every position', TIMEOUT, () => {
  run({ ...none, lower: true }, 8, 300000);
  run({ ...none, digits: true, ambiguous: true }, 20, 100000);
  run({ ...none, symbols: true, symbolChars: '#$😀' }, 8, 100000);
});

test('several types: every character as often as expected at every position', TIMEOUT, () => {
  run({ ...none, upper: true, lower: true }, 8, 400000);
  run({ ...none, upper: true, lower: true, digits: true, symbols: true }, 8, 400000);
  run({ ...none, lower: true, digits: true, symbols: true, symbolChars: '#' }, 8, 400000);
  run({ ...none, upper: true, lower: true, digits: true, symbols: true, ambiguous: true }, 64, 60000);
});
