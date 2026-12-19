'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const Entropy = require('../../assets/js/entropy.js');
const { decodable } = require('../helpers/decodable.js');
const { listSource, everyOutcome } = require('../helpers/sources.js');

const { simple, mixed } = Pronounceable.SYLLABLES;

test('the syllables: 85 simple ones, 765 with an optional last consonant, no repeats', () => {
  assert.equal(simple.length, 17 * 5);
  assert.equal(mixed.length, 17 * 5 * 9);
  for (const s of simple) assert.match(s, /^[b-df-hj-np-tv-z][aeiou]$/);
  for (const s of mixed) assert.match(s, /^[b-df-hj-np-tv-z][aeiou][klmnprst]?$/);
  assert.equal(new Set(mixed).size, mixed.length);
});

test('any text splits into syllables in only one way (Sardinas-Patterson)', () => {
  assert.equal(decodable(simple).unique, true);
  const result = decodable(mixed);
  assert.equal(result.unique, true, JSON.stringify(result.example));
  assert.equal(result.prefixFree, false); // ba starts bak, so this needed the full test
  // A syllable that starts with a vowel would break it: ba + kan, or bak + an.
  assert.equal(decodable(['ba', 'bak', 'kan', 'an']).unique, false);
});

test('chunks: threes, and twos where a single syllable would be left over', () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 12].map(Pronounceable.chunkSizes),
    [[2, 2], [3, 2], [3, 3], [3, 2, 2], [3, 3, 2], [3, 3, 3], [3, 3, 2, 2], [3, 3, 3, 3]]);
});

/* Makes one with the given draws and checks that all of them are used. */
function makeWith(draws, options) {
  const source = listSource(draws);
  const text = Pronounceable.make({ syllables: ['ba', 'ko', 'mi', 'tef'], sep: '-', ...options }, Random.create(source), Passphrase.finish);
  assert.equal(source.used(), draws.length);
  return text;
}

test('exact output for capitals, number and symbol', () => {
  const symbols = ['!', '-'];
  const six = [0, 1, 2, 3, 1, 0];
  assert.equal(makeWith(six, { count: 6 }), 'bakomi-tefkoba');
  assert.equal(makeWith([0, 1, 2, 3], { count: 4, sep: '.' }), 'bako.mitef');
  assert.equal(makeWith(six, { count: 6, cap: 'first' }), 'Bakomi-Tefkoba');
  assert.equal(makeWith([...six, 1], { count: 6, cap: 'one' }), 'bakomi-TEFKOBA');
  assert.equal(makeWith([...six, 42], { count: 6, num: 'end', digits: 2 }), 'bakomi-tefkoba-42');
  assert.equal(makeWith([...six, 7, 0], { count: 6, num: 'between', digits: 3 }), 'bakomi-007-tefkoba');
  assert.equal(makeWith([...six, 7, 1, 0], { count: 6, num: 'end', digits: 1, sym: 'between', symbols }), 'bakomi---tefkoba-7');
});

test('the strength is exact for every option: all outcomes equally likely, all different, and counted', () => {
  const syllables = ['ba', 'bak', 'ka'];
  const symbols = ['-', '.'];
  const places = ['none', 'end', 'between'];
  for (const sep of ['-', ' ', '.', '_']) {
    for (const cap of ['none', 'first', 'one']) {
      for (const num of places) {
        for (const sym of places) {
          const options = { syllables, count: 4, sep, cap, num, digits: 1, sym, symbols };
          const what = JSON.stringify(options);
          const outcomes = everyOutcome((rng) => Pronounceable.make(options, rng, Passphrase.finish));
          assert.equal(new Set(outcomes.map((o) => o.ways)).size, 1, `${what}: equally likely`);
          assert.equal(outcomes[0].ways, outcomes.length, `${what}: every outcome seen`);
          assert.equal(new Set(outcomes.map((o) => o.text)).size, outcomes.length, `${what}: all different`);
          assert.ok(Math.abs(Entropy.pronounceableBits(options, 2) - Math.log2(outcomes.length)) < 1e-12, `${what}: strength`);
        }
      }
    }
  }
});

test('strength in bits: syllables, and each option on top', () => {
  const bits = (options, chunks) => Entropy.pronounceableBits({ syllables: new Array(64), ...options }, chunks);
  assert.equal(bits({ count: 6 }, 2), 36);
  assert.equal(bits({ count: 12, cap: 'one' }, 4), 74);
  assert.ok(Math.abs(bits({ count: 6, num: 'between', digits: 2 }, 3) - (36 + Math.log2(200))) < 1e-12);
});
