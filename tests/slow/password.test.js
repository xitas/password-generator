'use strict';

/* Every character comes up equally often at every position (see checkPositions). 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkPositions } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const SYMBOLS = '!@#$%^&*-_+=?';
const none = { upper: false, lower: false, digits: false, symbols: false, symbolChars: SYMBOLS, ambiguous: false };

function run(options, length, n) {
  const pools = Charsets.buildPools(options);
  const rng = Random.create(bufferedSecureSource());
  checkPositions(() => Password.make(length, pools, rng), pools, length, n, `${JSON.stringify(options)} length ${length}`);
}

test('one type: every character equally often at every position', TIMEOUT, () => {
  run({ ...none, lower: true }, 8, 300000);
  run({ ...none, digits: true, ambiguous: true }, 20, 100000);
  run({ ...none, symbols: true, symbolChars: '#$😀' }, 8, 100000);
});

test('two types of the same size: all 52 letters equally often at every position', TIMEOUT, () => {
  run({ ...none, upper: true, lower: true }, 8, 400000);
});

test('all four types: equal within each type, and each type\'s share the same at every position', TIMEOUT, () => {
  run({ ...none, upper: true, lower: true, digits: true, symbols: true }, 8, 400000);
  run({ ...none, upper: true, lower: true, digits: true, symbols: true, ambiguous: true }, 64, 100000);
});
