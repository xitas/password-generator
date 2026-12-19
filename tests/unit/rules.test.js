'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Entropy = require('../../assets/js/entropy.js');
const Rules = require('../../assets/js/rules.js');
const { makeSequence } = require('../helpers/sequence.js');

const FULL = {
  upper: Array.from(Charsets.SETS.upper), lower: Array.from(Charsets.SETS.lower),
  digits: Array.from(Charsets.SETS.digits), symbols: Array.from('!@#$%^&*-_+=?')
};
const SMALL = { upper: ['A', 'B'], lower: ['a'], digits: ['1', '2'], symbols: ['#'] };

/* Says whether a password follows the rules, straight from their wording. */
function follows(pw, { pools, min, max, startLetter, noTwice, unique, least }) {
  const chars = Array.from(pw);
  const ofType = (type) => chars.filter((c) => (pools[type] || []).includes(c)).length;
  if (chars.length < min || chars.length > max) return false;
  if (!chars.every((c) => Rules.TYPES.some((t) => (pools[t] || []).includes(c)))) return false;
  if (startLetter && !/^[A-Za-z]/.test(pw)) return false;
  if (noTwice && chars.some((c, i) => c === chars[i - 1])) return false;
  if (unique && new Set(chars).size < chars.length) return false;
  return Rules.TYPES.every((t) => ofType(t) >= Math.max((pools[t] || []).length ? 1 : 0, (least || {})[t] || 0));
}

/* Every text of 1 to longest characters. */
function everyText(chars, longest) {
  const all = [];
  let level = [''];
  for (let n = 1; n <= longest; n++) {
    level = level.flatMap((start) => chars.map((c) => start + c));
    all.push(...level);
  }
  return all;
}

test('every combination of rules: the count matches brute force, and the numbering gives each password once', () => {
  let combinations = 0;
  let impossible = 0;
  for (let mask = 1; mask < 16; mask++) {
    const pools = Object.fromEntries(Rules.TYPES.filter((_, i) => mask & (1 << i)).map((t) => [t, SMALL[t]]));
    const texts = everyText(Object.values(pools).flat(), 4);
    for (const [min, max] of [[1, 3], [3, 4], [4, 4]]) {
      for (let flags = 0; flags < 8; flags++) {
        const base = { pools, min, max, startLetter: Boolean(flags & 1), noTwice: Boolean(flags & 2), unique: Boolean(flags & 4) };
        const candidates = texts.filter((t) => follows(t, base));
        for (const upper of [0, 2]) for (const digits of [0, 1, 3]) for (const symbols of [0, 2]) {
          const rules = { ...base, least: { upper, digits, symbols } };
          const what = JSON.stringify(rules);
          const expected = candidates.filter((t) => follows(t, rules));
          const plan = Rules.plan(rules);
          assert.equal(plan.count, BigInt(expected.length), what);
          assert.equal(plan.problem === null, expected.length > 0, `${what}: ${plan.problem}`);
          const made = new Set();
          for (let i = 0; i < expected.length; i++) made.add(plan.at(BigInt(i)));
          assert.equal(made.size, expected.length, `${what}: all different`);
          if (!expected.every((t) => made.has(t))) assert.fail(`${what}: some are never made`);
          combinations++;
          if (expected.length === 0) impossible++;
        }
      }
    }
  }
  assert.equal(combinations, 15 * 3 * 8 * 12);
  assert.ok(impossible > 100 && impossible < combinations - 100);
});

test('with no rules but a length, the strength is the same as without site rules', () => {
  for (const length of [8, 20, 64]) {
    const plan = Rules.plan({ pools: FULL, min: length, max: length });
    assert.equal(Entropy.countBits(plan.count), Entropy.passwordBits(length, Object.values(FULL)));
  }
});

test('counts worked out by hand', () => {
  const digits = { digits: FULL.digits };
  const count = (rules) => Rules.plan(rules).count;
  assert.equal(count({ pools: digits, min: 4, max: 4 }), 10000n);
  assert.equal(count({ pools: digits, min: 4, max: 6 }), 1110000n);
  assert.equal(count({ pools: digits, min: 4, max: 4, noTwice: true }), 7290n); // 10 x 9 x 9 x 9
  assert.equal(count({ pools: digits, min: 4, max: 4, unique: true }), 5040n); // 10 x 9 x 8 x 7
  const both = { upper: FULL.upper, digits: FULL.digits };
  assert.equal(count({ pools: both, min: 3, max: 3, startLetter: true }), BigInt(26 * (36 * 36 - 26 * 26))); // a digit must follow
  assert.equal(count({ pools: both, min: 3, max: 3, least: { digits: 2 } }), BigInt(3 * 26 * 100));
});

test('a small set, in full: numbers outside it are refused', () => {
  // One capital first, then both digits in either order: 2 x 2 passwords.
  const plan = Rules.plan({ pools: { upper: ['A', 'B'], digits: ['1', '2'] }, min: 3, max: 3, startLetter: true, unique: true, least: { digits: 2 } });
  assert.deepEqual([0n, 1n, 2n, 3n].map(plan.at).sort(), ['A12', 'A21', 'B12', 'B21']);
  assert.throws(() => plan.at(4n), RangeError);
  assert.throws(() => plan.at(-1n), RangeError);
});

test('real rules at full size: every password follows them, also when they are strict', () => {
  const sets = [
    { min: 8, max: 64, startLetter: true, noTwice: true, least: { upper: 3, digits: 4, symbols: 5 } },
    { min: 14, max: 16, startLetter: true, unique: true, least: { upper: 2, digits: 10, symbols: 2 } },
    { min: 64, max: 64, noTwice: true, least: { upper: 20, digits: 20, symbols: 20 } },
    { min: 8, max: 8, startLetter: true, noTwice: true, least: { digits: 5 } }
  ];
  sets.forEach((set, s) => {
    const rules = { pools: FULL, ...set };
    const plan = Rules.plan(rules);
    assert.equal(plan.problem, null);
    for (let seed = 1; seed <= 60; seed++) {
      const pw = Rules.make(plan, Random.create(makeSequence(seed * 10 + s)));
      assert.ok(follows(pw, rules), `${JSON.stringify(set)}: ${pw}`);
    }
    assert.ok(follows(plan.at(0n), rules) && follows(plan.at(plan.count - 1n), rules));
  });
});

test('the same sequence gives the same password', () => {
  const plan = Rules.plan({ pools: FULL, min: 12, max: 12, noTwice: true });
  const make = (seed) => Rules.make(plan, Random.create(makeSequence(seed)));
  assert.equal(make(5), make(5));
  assert.notEqual(make(5), make(6));
});

test('rules that can\'t be met say why', () => {
  const problem = (rules) => Rules.plan({ pools: FULL, min: 8, max: 12, ...rules }).problem;
  assert.equal(problem({}), null);
  assert.equal(problem({ min: 10, max: 8 }), 'The minimum length (10) is above the maximum (8).');
  assert.equal(problem({ pools: {} }), 'No characters are allowed. Choose at least one character type.');
  assert.equal(problem({ pools: { ...FULL, digits: [] }, least: { digits: 1 } }), 'At least 1 digit must appear, but no digits are allowed.');
  assert.equal(problem({ pools: { digits: FULL.digits }, startLetter: true }), 'It must start with a letter, but no letters are allowed.');
  assert.equal(problem({ max: 8, least: { symbols: 10 } }),
    'At least 1 capital, 1 lowercase letter, 1 digit, 10 symbols must appear. That is 13 characters, but the maximum length is 8.');
  assert.equal(problem({ max: 20, unique: true, least: { digits: 11 } }), 'At least 11 different digits must appear, but only 10 are allowed.');
  assert.equal(problem({ pools: { digits: FULL.digits }, min: 12, unique: true }), 'No character may be used twice, but only 10 are allowed and the minimum length is 12.');
  assert.match(problem({ pools: { digits: ['1'], symbols: ['#'] }, min: 4, max: 6, noTwice: true, least: { digits: 5 } }), /^No character may come twice in a row/);
});
