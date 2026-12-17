'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const words = require('../../assets/js/wordlists/current.js');
const { makeSequence } = require('../helpers/sequence.js');

const rng = (seed) => Random.create(makeSequence(seed));

test('picks the requested number of words from the list', () => {
  for (const count of [3, 5, 10]) {
    const parts = Passphrase.make(words, count, '-', false, false, rng(count)).split('-');
    assert.equal(parts.length, count);
    parts.forEach((w) => assert.ok(words.includes(w), w));
  }
});

test('every separator, including none and space', () => {
  for (const sep of ['-', ' ', '.', '_']) {
    const parts = Passphrase.make(words, 4, sep, false, false, rng(9)).split(sep);
    assert.equal(parts.length, 4);
  }
  const joined = Passphrase.make(['ab', 'cd'], 3, '', false, false, Random.create(() => {}));
  assert.equal(joined, 'ababab'); // a source of zeros always picks the first word
});

test('capitalizes the first letter only', () => {
  const p = Passphrase.make(['hello', 'world'], 4, ' ', true, false, rng(2));
  p.split(' ').forEach((w) => assert.match(w, /^(Hello|World)$/));
});

test('adds a number from 0 to 99 at the end', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const parts = Passphrase.make(words, 3, '.', true, true, rng(seed)).split('.');
    assert.equal(parts.length, 4);
    assert.match(parts[3], /^(\d|[1-9]\d)$/);
  }
});

test('the same sequence gives the same passphrase', () => {
  assert.equal(Passphrase.make(words, 6, '-', true, true, rng(11)), Passphrase.make(words, 6, '-', true, true, rng(11)));
});
