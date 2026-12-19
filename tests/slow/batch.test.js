'use strict';

/* Lists without repeats: every possible list, in every order, equally often. 2-minute timeout each. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Batch = require('../../assets/js/batch.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { makeSequence } = require('../helpers/sequence.js');
const { checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const ITEMS = Array.from('abcdef');
const lists = (n) => (n === 0 ? [''] : lists(n - 1).flatMap((start) => ITEMS.filter((c) => !start.includes(c)).map((c) => start + c)));

for (const n of [3, 6]) {
  test(`${n} of 6 without repeats: each of the ${lists(n).length} lists equally often`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    const make = () => ITEMS[rng.int(6)];
    checkWords(() => Batch.make({ make, count: 6n, n, distinct: true }).join(''), lists(n), 1500000);
  });
}

test('power: taking the next unused result instead of drawing again is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(31));
  assert.throws(() => checkWords(() => {
    const used = [];
    while (used.length < 3) {
      let i = rng.int(6);
      while (used.includes(ITEMS[i])) i = (i + 1) % 6;
      used.push(ITEMS[i]);
    }
    return used.join('');
  }, lists(3), 1500000), /over the limit/);
});
