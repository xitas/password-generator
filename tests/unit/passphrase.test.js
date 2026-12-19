'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Entropy = require('../../assets/js/entropy.js');
const Settings = require('../../assets/js/settings.js');
const words = require('../../assets/js/wordlists/eff-long.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource, everyOutcome } = require('../helpers/sources.js');

const LIST = ['alpha', 'beta', 'gamma'];
const SEPARATORS = Settings.SEPARATORS;

/* Makes a passphrase of three words from LIST with the given draws, and checks that all are used. */
function makeWith(draws, options) {
  const source = listSource(draws);
  const text = Passphrase.make(LIST, { count: 3, sep: '-', ...options }, Random.create(source));
  assert.equal(source.used(), draws.length);
  return text;
}

test('exact output for every separator and capitalization', () => {
  // Draws 2, 0, 1 pick gamma, alpha, beta; in 'one' the last draw picks which word.
  for (const sep of SEPARATORS) {
    assert.equal(makeWith([2, 0, 1], { sep }), ['gamma', 'alpha', 'beta'].join(sep));
    assert.equal(makeWith([2, 0, 1], { sep, cap: 'first' }), ['Gamma', 'Alpha', 'Beta'].join(sep));
    assert.equal(makeWith([2, 0, 1, 0], { sep, cap: 'one' }), ['GAMMA', 'alpha', 'beta'].join(sep));
    assert.equal(makeWith([2, 0, 1, 1], { sep, cap: 'one' }), ['gamma', 'ALPHA', 'beta'].join(sep));
    assert.equal(makeWith([2, 0, 1, 2], { sep, cap: 'one' }), ['gamma', 'alpha', 'BETA'].join(sep));
  }
});

test('exact output for the number: 1 to 4 digits, at the end or between two words', () => {
  // After the words: the number, then for 'between' which gap (0 is after the first word).
  assert.equal(makeWith([2, 0, 1, 7], { num: 'end', digits: 1 }), 'gamma-alpha-beta-7');
  assert.equal(makeWith([2, 0, 1, 7], { num: 'end', digits: 2 }), 'gamma-alpha-beta-07');
  assert.equal(makeWith([2, 0, 1, 0], { num: 'end', digits: 3 }), 'gamma-alpha-beta-000');
  assert.equal(makeWith([2, 0, 1, 9999], { num: 'end', digits: 4 }), 'gamma-alpha-beta-9999');
  assert.equal(makeWith([2, 0, 1, 42, 0], { num: 'between', digits: 2 }), 'gamma-42-alpha-beta');
  assert.equal(makeWith([2, 0, 1, 42, 1], { num: 'between', digits: 2 }), 'gamma-alpha-42-beta');
  assert.equal(makeWith([2, 0, 1, 1, 42, 1], { num: 'between', digits: 2, cap: 'one', sep: '' }), 'gammaALPHA42beta');
  assert.throws(() => Passphrase.make(LIST, { count: 1, sep: '-', num: 'between' }, Random.create(makeSequence(1))), RangeError);
});

test('exact output for the symbol: at the end or between two words, after the number', () => {
  const symbols = ['!', '#', '-'];
  assert.equal(makeWith([2, 0, 1, 1], { sym: 'end', symbols }), 'gamma-alpha-beta-#');
  assert.equal(makeWith([2, 0, 1, 0, 1], { sym: 'between', symbols }), 'gamma-alpha-!-beta');
  assert.equal(makeWith([2, 0, 1, 2, 0], { sym: 'between', symbols }), 'gamma---alpha-beta'); // the separator as symbol
  assert.equal(makeWith([2, 0, 1, 42, 1], { num: 'end', sym: 'end', symbols }), 'gamma-alpha-beta-42-#');
  assert.equal(makeWith([2, 0, 1, 42, 0, 1, 0], { num: 'between', sym: 'between', symbols }), 'gamma-42-#-alpha-beta');
  assert.equal(makeWith([2, 0, 1, 42, 1, 0, 0], { num: 'between', sym: 'between', symbols, sep: '', cap: 'first' }), 'Gamma!Alpha42Beta');
  assert.equal(makeWith([2, 0, 1], { sym: 'end', symbols: [] }), 'gamma-alpha-beta'); // none to pick from
});

test('capitals change only what they should, hyphenated words included', () => {
  const make = (cap) => Passphrase.make(['yo-yo'], { count: 2, sep: ' ', cap }, Random.create(listSource([0, 0, 1])));
  assert.equal(make('first'), 'Yo-yo Yo-yo');
  assert.equal(make('one'), 'yo-yo YO-YO');
});

test('picks the requested number of words from the list, 3 to 10', () => {
  for (let count = 3; count <= 10; count++) {
    const parts = Passphrase.make(words, { count, sep: ' ' }, Random.create(makeSequence(count))).split(' ');
    assert.equal(parts.length, count);
    parts.forEach((w) => assert.ok(words.includes(w), w));
  }
});

test('the same sequence gives the same passphrase', () => {
  const make = (seed) => Passphrase.make(words, { count: 6, sep: '-', cap: 'one', num: 'between' }, Random.create(makeSequence(seed)));
  assert.equal(make(11), make(11));
  assert.notEqual(make(11), make(12));
});

test('the strength is exact for every option: all outcomes equally likely, all different, and counted', () => {
  // Every possible outcome on a small list, with what could be confused most easily: a
  // hyphenated word, and symbols that are also separators.
  const small = ['yo-yo', 'cat', 'dog'];
  const symbols = ['-', '.', '#'];
  const places = ['none', 'end', 'between'];
  let combinations = 0;
  for (const sep of SEPARATORS) {
    for (const cap of ['none', 'first', 'one']) {
      for (const num of places) {
        for (const sym of places) {
          const options = { count: 3, sep, cap, num, digits: 1, sym, symbols };
          const what = JSON.stringify(options);
          const outcomes = everyOutcome((rng) => Passphrase.make(small, options, rng));
          assert.equal(new Set(outcomes.map((o) => o.ways)).size, 1, `${what}: equally likely`);
          assert.equal(outcomes[0].ways, outcomes.length, `${what}: every outcome seen`);
          assert.equal(new Set(outcomes.map((o) => o.text)).size, outcomes.length, `${what}: all different`);
          assert.ok(Math.abs(Entropy.passphraseBits(small.length, options) - Math.log2(outcomes.length)) < 1e-12, `${what}: strength`);
          combinations++;
        }
      }
    }
  }
  assert.equal(combinations, 135);
});
