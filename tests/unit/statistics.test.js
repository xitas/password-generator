'use strict';

/*
 * Quick samples of the uniformity checks in test:slow. They use the fixed sequence, so the
 * result is the same on every run: never flaky, but they only see one sample.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Batch = require('../../assets/js/batch.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Pin = require('../../assets/js/pin.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const Rules = require('../../assets/js/rules.js');
const words = require('../../assets/js/wordlists/eff-long.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquare, chiSquareCritical, chiSquareTail, assertFair } = require('../helpers/stats.js');
const { checkInt, checkBig, checkPositions, checkWholePasswords, checkWords, eachOf, countValid, cellProbabilities } = require('../helpers/checks.js');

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

test('big is uniform (quick sample)', () => {
  const r = rng(2025);
  for (const max of [3n, 10n, 75n ** 20n]) checkBig(r, max, 50000);
});

test('the expected chances per position match a count of every valid password', () => {
  for (const [pools, length] of [[[['a', 'b', 'c'], ['1', '2']], 4], [[['a', 'b'], ['1', '2', '3'], ['#']], 4], [[['a', 'b', 'c', 'd']], 3]]) {
    const chars = pools.flat();
    const poolOf = new Map();
    pools.forEach((p, i) => p.forEach((c) => poolOf.set(c, i)));
    let valid = 0;
    const atFirst = new Map(chars.map((c) => [c, 0]));
    const walk = (prefix) => {
      if (prefix.length === length) {
        if (new Set(prefix.map((c) => poolOf.get(c))).size === pools.length) { valid++; atFirst.set(prefix[0], atFirst.get(prefix[0]) + 1); }
        return;
      }
      for (const c of chars) walk(prefix.concat(c));
    };
    walk([]);
    assert.equal(countValid(pools.map((p) => p.length), length), BigInt(valid));
    const expected = cellProbabilities(pools, length);
    pools.forEach((p, i) => p.forEach((c) => assert.ok(Math.abs(atFirst.get(c) / valid - expected[i]) < 1e-12, c)));
    assert.ok(Math.abs(pools.reduce((a, p, i) => a + p.length * expected[i], 0) - 1) < 1e-12);
  }
});

test('every valid password equally often, small alphabet (quick sample)', () => {
  const pools = [['a', 'b', 'c'], ['1', '2']];
  const r = rng(31);
  checkWholePasswords(() => Password.make(4, pools, r), pools, 4, 60000, 'abc + 12');
});

test('every character as often as expected at every position (quick sample)', () => {
  const none = { upper: false, lower: false, digits: false, symbols: false, symbolChars: '!@#$%^&*-_+=?', ambiguous: false };
  for (const [options, length, n] of [[{ ...none, lower: true }, 8, 20000], [{ ...none, upper: true, lower: true, digits: true, symbols: true }, 8, 30000]]) {
    const pools = Charsets.buildPools(options);
    const r = rng(length + n);
    checkPositions(() => Password.make(length, pools, r), pools, length, n, JSON.stringify(options));
  }
});

test('the word in capitals: each word equally often (quick sample)', () => {
  const r = rng(100);
  const which = () => String(Passphrase.make(words, { count: 6, sep: ' ', cap: 'one' }, r).split(' ').findIndex((w) => w === w.toUpperCase()));
  checkWords(which, ['0', '1', '2', '3', '4', '5'], 30000);
});

test('the number: every value and every gap equally often (quick sample)', () => {
  const r = rng(101);
  const all = [];
  for (let v = 0; v < 10; v++) for (let gap = 1; gap < 4; gap++) all.push(`${v} at ${gap}`);
  checkWords(() => {
    const parts = Passphrase.make(['a'], { count: 4, sep: ' ', num: 'between', digits: 1 }, r).split(' ');
    const at = parts.findIndex((p) => p !== 'a');
    return `${parts[at]} at ${at}`;
  }, all, 30000);
});

test('the symbol: every symbol and every gap equally often (quick sample)', () => {
  const r = rng(102);
  const symbols = ['!', '#', '-'];
  const all = symbols.flatMap((s) => [1, 2, 3].map((gap) => `${s} at ${gap}`));
  checkWords(() => {
    const parts = Passphrase.make(['a'], { count: 4, sep: ' ', sym: 'between', symbols }, r).split(' ');
    const at = parts.findIndex((p) => p !== 'a');
    return `${parts[at]} at ${at}`;
  }, all, 30000);
});

test('every allowed PIN equally often, in blocks of 100 (quick sample)', () => {
  // Blocks by first two digits; each holds a known number of allowed PINs.
  const r = rng(103);
  const options = { length: 4, avoid: true };
  const sizes = new Array(100).fill(0);
  for (let n = 0; n < 10000; n++) if (!Pin.isWeak(String(n).padStart(4, '0'), options)) sizes[Math.floor(n / 100)]++;
  const total = sizes.reduce((a, b) => a + b, 0);
  const counts = new Array(100).fill(0);
  for (let i = 0; i < 60000; i++) counts[Number(Pin.make(options, r).slice(0, 2))]++;
  assertFair(chiSquare(counts, sizes.map((s) => s / total)), 'PINs');
});

test('every syllable equally often (quick sample)', () => {
  const r = rng(104);
  const syllables = Pronounceable.SYLLABLES.simple;
  const pick = eachOf(() => Pronounceable.make({ syllables, count: 12, sep: '' }, r, Passphrase.finish).match(/../g));
  checkWords(pick, syllables, 60000);
});

test('every password that follows the site rules equally often (quick sample)', () => {
  const r = rng(105);
  const plan = Rules.plan({ pools: { upper: ['A', 'B'], digits: ['1', '2', '3'] }, min: 3, max: 4, startLetter: true, noTwice: true });
  const all = Array.from({ length: Number(plan.count) }, (_, i) => plan.at(BigInt(i)));
  checkWords(() => Rules.make(plan, r), all, 40000);
});

test('lists without repeats: every order equally often (quick sample)', () => {
  const r = rng(106);
  const all = ['ab', 'ac', 'ad', 'ba', 'bc', 'bd', 'ca', 'cb', 'cd', 'da', 'db', 'dc'];
  checkWords(() => Batch.make({ make: () => 'abcd'[r.int(4)], count: 4n, n: 2, distinct: true }).join(''), all, 30000);
});

test('every word equally often (quick sample)', () => {
  const r = rng(99);
  checkWords(() => Passphrase.make(words, { count: 1, sep: ' ' }, r), words, 200000);
});
