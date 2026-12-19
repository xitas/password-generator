'use strict';

/*
 * The checks of PINs, pronounceable passwords and site rules catch the mistakes that are easy
 * to make there: each flawed generator below must fail. The fixed sequence makes the runs exact.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Pin = require('../../assets/js/pin.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const Rules = require('../../assets/js/rules.js');
const { makeSequence } = require('../helpers/sequence.js');
const { checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const fails = (fn) => assert.throws(fn, /over the limit/);

test('PINs: moving on to the next PIN instead of drawing again is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(21));
  const options = { length: 4, avoid: true };
  const allowed = [];
  for (let n = 0; n < 10000; n++) if (!Pin.isWeak(String(n).padStart(4, '0'), options)) allowed.push(String(n).padStart(4, '0'));
  fails(() => checkWords(() => {
    let n = rng.int(10000);
    while (Pin.isWeak(String(n).padStart(4, '0'), options)) n = (n + 1) % 10000;
    return String(n).padStart(4, '0');
  }, allowed, 3000000));
});

test('pronounceable: adding a last consonant half of the time is caught', TIMEOUT, () => {
  // The obvious way to write it, but then ba comes up 4.5 times as often as bak.
  const rng = Random.create(makeSequence(22));
  const { simple, mixed } = Pronounceable.SYLLABLES;
  const last = Array.from('klmnprst');
  fails(() => checkWords(() => simple[rng.int(simple.length)] + (rng.int(2) ? last[rng.int(last.length)] : ''), mixed, 1000000));
});

test('site rules: picking the length first, or the type of each character first, is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(23));
  const pools = { upper: ['A', 'B'], digits: ['1', '2', '3'] };
  const plan = (min, max) => Rules.plan({ pools, min, max, noTwice: true });
  const both = plan(3, 4);
  const all = Array.from({ length: Number(both.count) }, (_, i) => both.at(BigInt(i)));
  const byLength = [plan(3, 3), plan(4, 4)];
  fails(() => checkWords(() => Rules.make(byLength[rng.int(2)], rng), all, 500000));
  const follows = new Set(all);
  fails(() => checkWords(() => {
    for (;;) { // a fair retry of an unfair draw is still unfair
      const pw = Array.from({ length: 3 + rng.int(2) }, () => {
        const pool = rng.int(2) ? pools.upper : pools.digits;
        return pool[rng.int(pool.length)];
      }).join('');
      if (follows.has(pw)) return pw;
    }
  }, all, 500000));
});
