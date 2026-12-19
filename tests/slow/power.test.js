'use strict';

/*
 * The checks catch real bias: each one is run, at the same sample size as test:slow, on a
 * generator with a known flaw, and must fail. The fixed sequence makes these runs exact.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Passphrase = require('../../assets/js/passphrase.js');
const LONG = require('../../assets/js/wordlists/eff-long.js');
const SHORT = require('../../assets/js/wordlists/eff-short.js');
const { makeSequence } = require('../helpers/sequence.js');
const { checkInt, checkBig, checkPositions, checkWholePasswords, checkWords, eachOf } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const fails = (fn) => assert.throws(fn, /over the limit/);

/* Fisher-Yates, as the old password method used it (the page no longer shuffles). */
function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

test('int: modulo without rejection is caught', TIMEOUT, () => {
  const source = makeSequence(1);
  const buf = new Uint32Array(1);
  const modulo = { int: (max) => { source(buf); return buf[0] % max; } };
  fails(() => checkInt(modulo, 3 * 2 ** 30, 3000000)); // the first third twice as likely
  checkInt(Random.create(makeSequence(1)), 3 * 2 ** 30, 3000000); // the real one passes
});

test('int: one value of ten 3 % more likely is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(2));
  // 1003 slots: 103 for 0 and 100 for each other value, so 0 is 3 % more likely.
  const skewed = { int: () => { const v = rng.int(1003); return v < 103 ? 0 : Math.floor((v - 103) / 100) + 1; } };
  fails(() => checkInt(skewed, 10, 3000000));
});

test('passwords: a character in the pool twice is caught', TIMEOUT, () => {
  // How a symbol that was also a letter used to behave: the letter is drawn twice as often.
  const rng = Random.create(makeSequence(4));
  const pools = [Array.from('abcdefghijklmnopqrstuvwxyz')];
  const drawn = pools[0].concat('a');
  const twice = () => Array.from({ length: 8 }, () => drawn[rng.int(drawn.length)]).join('');
  fails(() => checkPositions(twice, pools, 8, 300000, 'a twice'));
});

test('passwords: the old method (one of each type, the rest at random, shuffled) is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(5));
  const pools = Charsets.buildPools({ upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?' });
  const all = pools.flat();
  const old = () => shuffle(rng, pools.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 4 }, () => all[rng.int(all.length)]))).join('');
  fails(() => checkPositions(old, pools, 8, 400000, 'old method'));
  // Whole passwords too: on a small alphabet the old method favours some passwords.
  const small = [['a', 'b', 'c'], ['1', '2']];
  const smallAll = small.flat();
  const oldSmall = () => shuffle(rng, small.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 2 }, () => smallAll[rng.int(smallAll.length)]))).join('');
  fails(() => checkWholePasswords(oldSmall, small, 4, 1000000, 'old method, small'));
});

test('passwords: leaving out the shuffle is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(6));
  const pools = Charsets.buildPools({ upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?' });
  const all = pools.flat();
  const unshuffled = () => pools.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 4 }, () => all[rng.int(all.length)])).join('');
  fails(() => checkPositions(unshuffled, pools, 8, 400000, 'no shuffle'));
});

test('passphrases: one doubled word in the long list is caught, and one 50 % more likely in the short list', TIMEOUT, () => {
  const rng = Random.create(makeSequence(7));
  const twice = LONG.concat(['zoom']);
  fails(() => checkWords(eachOf(() => Passphrase.make(twice, { count: 6, sep: ' ' }, rng).split(' ')), twice, 12000000));
  const favorite = { int: (max) => (rng.int(2 * max + 1) === 0 ? 0 : rng.int(max)) }; // word 0 about 50 % more often
  fails(() => checkWords(() => SHORT[favorite.int(SHORT.length)], SHORT, 12000000));
});

test('passphrases: a careless choice of gap is caught', TIMEOUT, () => {
  // Drawing from one gap too many and moving the extra one back makes the last gap twice as likely.
  const rng = Random.create(makeSequence(8));
  const careless = { int: (max) => (max === 3 ? Math.min(rng.int(4), 2) : rng.int(max)) };
  const gap = () => String(Passphrase.make(['a'], { count: 4, sep: ' ', num: 'between', digits: 1 }, careless).split(' ').findIndex((p) => p !== 'a'));
  fails(() => checkWords(gap, ['1', '2', '3'], 3000000));
});

test('big: modulo instead of drawing again is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(9));
  const careless = { big: (max) => rng.big(2n ** 64n) % max };
  fails(() => checkBig(careless, 3n * 2n ** 62n, 1000000));
});
