'use strict';

/* Every password that follows a site's rules comes up equally often. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Rules = require('../../assets/js/rules.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const SMALL = { upper: ['A', 'B'], lower: ['a'], digits: ['1', '2'], symbols: ['#'] };

const SETS = [
  { min: 4, max: 5, startLetter: true },
  { min: 4, max: 5, noTwice: true, least: { digits: 2 } },
  { min: 4, max: 6, unique: true, startLetter: true },
  { min: 5, max: 5, startLetter: true, noTwice: true, least: { upper: 2 } }
];
for (const set of SETS) {
  test(`every possible password equally often: ${JSON.stringify(set)}`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    const plan = Rules.plan({ pools: SMALL, ...set });
    // tests/unit/rules.test.js shows that the numbers give every password that follows the rules, once.
    const all = Array.from({ length: Number(plan.count) }, (_, i) => plan.at(BigInt(i)));
    checkWords(() => Rules.make(plan, rng), all, 1500000);
  });
}

test('full size: the first letter is each of the 52 equally often', TIMEOUT, () => {
  const rng = Random.create(bufferedSecureSource());
  const pools = { upper: Array.from(Charsets.SETS.upper), lower: Array.from(Charsets.SETS.lower), digits: Array.from(Charsets.SETS.digits), symbols: ['#', '!'] };
  for (const rule of ['noTwice', 'unique']) {
    const plan = Rules.plan({ pools, min: 8, max: 12, startLetter: true, [rule]: true, least: { digits: 2 } });
    checkWords(() => Rules.make(plan, rng)[0], pools.upper.concat(pools.lower), 300000);
  }
});
