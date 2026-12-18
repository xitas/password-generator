'use strict';

/*
 * The checks catch real bias: each one is run, at the same sample size as test:slow, on a
 * generator with a known flaw, and must fail. The fixed sequence makes these runs exact.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Passphrase = require('../../assets/js/passphrase.js');
const words = require('../../assets/js/wordlists/current.js');
const { makeSequence } = require('../helpers/sequence.js');
const { checkInt, checkShuffle, checkPositions, checkWholePasswords, checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };
const fails = (fn) => assert.throws(fn, /over the limit|orders seen/);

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

test('shuffle: the classic mistake (swap with any position) is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(3));
  const naive = (arr) => {
    for (let i = 0; i < arr.length; i++) {
      const j = rng.int(arr.length);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  fails(() => checkShuffle(naive, 3, 600000));
  fails(() => checkShuffle(naive, 5, 6000000));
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
  const old = () => rng.shuffle(pools.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 4 }, () => all[rng.int(all.length)]))).join('');
  fails(() => checkPositions(old, pools, 8, 400000, 'old method'));
  // Whole passwords too: on a small alphabet the old method favours some passwords.
  const small = [['a', 'b', 'c'], ['1', '2']];
  const smallAll = small.flat();
  const oldSmall = () => rng.shuffle(small.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 2 }, () => smallAll[rng.int(smallAll.length)]))).join('');
  fails(() => checkWholePasswords(oldSmall, small, 4, 1000000, 'old method, small'));
});

test('passwords: leaving out the shuffle is caught', TIMEOUT, () => {
  const rng = Random.create(makeSequence(6));
  const pools = Charsets.buildPools({ upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?' });
  const all = pools.flat();
  const unshuffled = () => pools.map((p) => p[rng.int(p.length)]).concat(Array.from({ length: 4 }, () => all[rng.int(all.length)])).join('');
  fails(() => checkPositions(unshuffled, pools, 8, 400000, 'no shuffle'));
});

test('passphrases: a word in the list twice is caught, and so is one 50 % more likely', TIMEOUT, () => {
  const rng = Random.create(makeSequence(7));
  const twice = words.concat(['zone']);
  fails(() => checkWords(() => Passphrase.make(twice, 1, ' ', false, false, rng), twice, 2000000));
  const favorite = { int: (max) => (rng.int(2 * max + 1) === 0 ? 0 : rng.int(max)) }; // word 0 about 50 % more often
  fails(() => checkWords(() => words[favorite.int(words.length)], words, 2000000));
});
