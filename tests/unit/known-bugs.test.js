'use strict';

/*
 * Known bugs, recorded as todo tests: each one fails because of its bug. node:test reports a
 * failing todo test without failing the run. When a bug is fixed its test starts to pass:
 * then drop the todo and move the test next to the module's other tests.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Entropy = require('../../assets/js/entropy.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquareUniform, assertFair } = require('../helpers/stats.js');

const SYMBOLS = '!@#$%^&*-_+=?';
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: SYMBOLS, ambiguous: false };
const LOWER = 'abcdefghijklmnopqrstuvwxyz';

/* Shannon entropy in bits of one draw from a list where repeats count as extra weight. */
function shannon(list) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) || 0) + 1);
  let h = 0;
  for (const c of counts.values()) h -= (c / list.length) * Math.log2(c / list.length);
  return h;
}

test('a letter typed as a symbol is no more likely than other letters', {
  todo: 'Known bug: a custom symbol that is also a letter or digit is picked more often'
}, () => {
  // Lowercase plus the symbols "#a": "a" is in the pool twice, and is the forced symbol half the time.
  const pools = Charsets.buildPools({ ...ALL, upper: false, digits: false, symbolChars: '#a' });
  const rng = Random.create(makeSequence(1));
  const counts = new Map(Array.from(LOWER, (c) => [c, 0]));
  for (let i = 0; i < 20000; i++) {
    for (const ch of Password.make(16, pools, rng)) if (counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
  }
  assertFair(chiSquareUniform([...counts.values()]), 'lowercase letters');
});

test('a letter or digit typed as a symbol does not overstate the strength', {
  todo: 'Known bug: the estimate counts distinct characters, but repeated ones are picked more often'
}, () => {
  // Each character after the first few is drawn from all pools together, repeats included.
  // Its entropy (Shannon) is at most log2(distinct characters), and less when some repeat.
  for (const symbolChars of ['a', '1', 'aZ9#']) {
    const pools = Charsets.buildPools({ ...ALL, symbolChars });
    const perCharacter = Entropy.passwordBits(20, pools) / 20;
    assert.ok(perCharacter <= shannon(pools.flat()) + 1e-9,
      `symbols ${symbolChars}: ${perCharacter.toFixed(4)} bits per character claimed, a draw has ${shannon(pools.flat()).toFixed(4)}`);
  }
});
