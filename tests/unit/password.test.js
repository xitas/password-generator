'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource, typeCombinations } = require('../helpers/sources.js');
const { chiSquareUniform, assertFair } = require('../helpers/stats.js');

const LOWER = 'abcdefghijklmnopqrstuvwxyz';

const SYMBOLS = '!@#$%^&*-_+=?';
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: SYMBOLS, ambiguous: false };

/* Checks one password against its pools: length, allowed characters, every pool present. */
function check(pw, length, pools, what) {
  const chars = Array.from(pw);
  assert.equal(chars.length, length, what);
  const allowed = new Set(pools.flat());
  for (const ch of chars) assert.ok(allowed.has(ch), `${what}: ${ch} is not allowed in ${pw}`);
  for (const p of pools) assert.ok(p.some((c) => chars.includes(c)), `${what}: ${pw} has none of ${p.join('')}`);
}

test('exact output: every character from all pools; a password missing a type is drawn again', () => {
  // Pools AB and 12, length 3, drawing from A B 1 2.
  // First try: [0] [1] [0] = A B A, which has no digit, so it is thrown away.
  // Second try: [2] [0] [3] = 1 A 2, which has both types.
  const pools = [['A', 'B'], ['1', '2']];
  const source = listSource([0, 1, 0, 2, 0, 3]);
  assert.equal(Password.make(3, pools, Random.create(source)), '1A2');
  assert.equal(source.used(), 6);
});

test('a password cannot be shorter than the number of types', () => {
  assert.throws(() => Password.make(2, [['a'], ['1'], ['#']], Random.create(makeSequence(1))), RangeError);
});

test('every type combination, with and without look-alikes, at lengths 8 and 64', () => {
  let seed = 1;
  for (const ambiguous of [false, true]) {
    for (const options of typeCombinations({ symbolChars: SYMBOLS, ambiguous }).slice(1)) {
      const pools = Charsets.buildPools(options);
      for (const length of [8, 64]) {
        for (let n = 0; n < 25; n++) {
          const pw = Password.make(length, pools, Random.create(makeSequence(seed++)));
          check(pw, length, pools, JSON.stringify({ ...options, length }));
          if (ambiguous) assert.doesNotMatch(pw, /[Il1O0]/);
        }
      }
    }
  }
});

test('custom symbols: spaces, repeats, emoji, and letters or digits typed as symbols', () => {
  const cases = [' ! ? ', '!!!?', '😀🔒', '§€£', 'a1', 'Z', '😀'];
  let seed = 100;
  for (const symbolChars of cases) {
    for (const onlySymbols of [false, true]) {
      const options = { ...ALL, symbolChars, upper: !onlySymbols, lower: !onlySymbols, digits: !onlySymbols };
      const pools = Charsets.buildPools(options);
      for (const length of [8, 64]) {
        for (let n = 0; n < 20; n++) {
          const pw = Password.make(length, pools, Random.create(makeSequence(seed++)));
          check(pw, length, pools, `symbols ${JSON.stringify(symbolChars)}, only symbols ${onlySymbols}`);
          assert.doesNotMatch(pw, /\s/);
        }
      }
    }
  }
});

test('with as many types as characters, each type appears exactly once', () => {
  const pools = Charsets.buildPools({ ...ALL, symbolChars: '#' }).slice(0, 4);
  for (let seed = 1; seed <= 50; seed++) {
    const pw = Password.make(4, pools, Random.create(makeSequence(seed)));
    assert.equal(pools.filter((p) => p.some((c) => pw.includes(c))).length, 4, pw);
  }
});

test('the same sequence gives the same password; another gives another', () => {
  const pools = Charsets.buildPools(ALL);
  const a = Password.make(20, pools, Random.create(makeSequence(42)));
  assert.equal(a, Password.make(20, pools, Random.create(makeSequence(42))));
  assert.notEqual(a, Password.make(20, pools, Random.create(makeSequence(43))));
});

test('a letter typed as a symbol is no more likely than other letters', () => {
  // Lowercase plus the symbols "#a": "a" is in the pool twice, and is the forced symbol half the time.
  const pools = Charsets.buildPools({ ...ALL, upper: false, digits: false, symbolChars: '#a' });
  const rng = Random.create(makeSequence(1));
  const counts = new Map(Array.from(LOWER, (c) => [c, 0]));
  for (let i = 0; i < 20000; i++) {
    for (const ch of Password.make(16, pools, rng)) if (counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
  }
  assertFair(chiSquareUniform([...counts.values()]), 'lowercase letters');
});
