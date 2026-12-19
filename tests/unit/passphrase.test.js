'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const words = require('../../assets/js/wordlists/eff-long.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource } = require('../helpers/sources.js');

const LIST = ['alpha', 'beta', 'gamma'];
const SEPARATORS = ['-', ' ', '.', '_', ''];

test('exact output for every separator, capitalization and number', () => {
  // Draws 2, 0, 1 pick gamma, alpha, beta; the number draw is 42.
  const expected = {
    'false,false': ['gamma', 'alpha', 'beta'],
    'true,false': ['Gamma', 'Alpha', 'Beta'],
    'false,true': ['gamma', 'alpha', 'beta', '42'],
    'true,true': ['Gamma', 'Alpha', 'Beta', '42']
  };
  for (const sep of SEPARATORS) {
    for (const cap of [false, true]) {
      for (const num of [false, true]) {
        const source = listSource([2, 0, 1, 42]);
        const got = Passphrase.make(LIST, 3, sep, cap, num, Random.create(source));
        assert.equal(got, expected[`${cap},${num}`].join(sep), JSON.stringify({ sep, cap, num }));
        assert.equal(source.used(), num ? 4 : 3);
      }
    }
  }
});

test('the number runs from 0 to 99, without leading zeros', () => {
  assert.equal(Passphrase.make(LIST, 1, '-', false, true, Random.create(listSource([0, 0]))), 'alpha-0');
  assert.equal(Passphrase.make(LIST, 1, '-', false, true, Random.create(listSource([0, 7]))), 'alpha-7');
  assert.equal(Passphrase.make(LIST, 1, '-', false, true, Random.create(listSource([0, 99]))), 'alpha-99');
  assert.equal(Passphrase.make(LIST, 1, '-', false, true, Random.create(listSource([0, 199]))), 'alpha-99'); // 199 % 100
});

test('capitalization changes only the first letter', () => {
  assert.equal(Passphrase.make(['hello', 'wORLD'], 2, ' ', true, false, Random.create(listSource([0, 1]))), 'Hello WORLD');
});

test('picks the requested number of words from the list, 3 to 10', () => {
  for (let count = 3; count <= 10; count++) {
    for (const sep of [' ', '.', '_']) { // not '-': a few words contain one
      const parts = Passphrase.make(words, count, sep, false, false, Random.create(makeSequence(count))).split(sep);
      assert.equal(parts.length, count);
      parts.forEach((w) => assert.ok(words.includes(w), w));
    }
  }
});

test('with real words: every option combination has the right shape', () => {
  let seed = 1;
  for (const sep of SEPARATORS) {
    for (const cap of [false, true]) {
      for (const num of [false, true]) {
        const p = Passphrase.make(words, 5, sep, cap, num, Random.create(makeSequence(seed++)));
        const word = cap ? '[A-Z][a-z]+(?:-[a-z]+)?' : '[a-z]+(?:-[a-z]+)?';
        const escaped = sep.replace(/[.\-]/g, '\\$&');
        const shape = new RegExp(`^${word}(${escaped}${word}){4}${num ? `${escaped}(\\d|[1-9]\\d)` : ''}$`);
        assert.match(p, shape, JSON.stringify({ sep, cap, num }));
      }
    }
  }
});

test('the same sequence gives the same passphrase', () => {
  const make = (seed) => Passphrase.make(words, 6, '-', true, true, Random.create(makeSequence(seed)));
  assert.equal(make(11), make(11));
  assert.notEqual(make(11), make(12));
});
