'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const { makeSequence } = require('../helpers/sequence.js');

const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?', ambiguous: false };

test('has the requested length, using only pool characters', () => {
  const pools = Charsets.buildPools(ALL);
  const allowed = new Set([].concat(...pools));
  const rng = Random.create(makeSequence(3));
  for (const length of [8, 20, 64]) {
    const pw = Password.make(length, pools, rng);
    assert.equal(Array.from(pw).length, length);
    for (const ch of pw) assert.ok(allowed.has(ch), ch);
  }
});

test('every chosen type appears, even at the shortest length', () => {
  const pools = Charsets.buildPools({ ...ALL, symbolChars: '#' });
  for (let seed = 1; seed <= 300; seed++) {
    const pw = Password.make(8, pools, Random.create(makeSequence(seed)));
    for (const p of pools) assert.ok(p.some((c) => pw.includes(c)), `${pw} lacks one of ${p.join('')}`);
  }
});

test('the same sequence gives the same password', () => {
  const pools = Charsets.buildPools(ALL);
  const a = Password.make(20, pools, Random.create(makeSequence(42)));
  const b = Password.make(20, pools, Random.create(makeSequence(42)));
  const c = Password.make(20, pools, Random.create(makeSequence(43)));
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('multi-unit symbols stay whole', () => {
  const pools = Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbolChars: '😀🔒' });
  const pw = Password.make(10, pools, Random.create(makeSequence(5)));
  assert.equal(Array.from(pw).length, 10);
  assert.match(pw, /^(😀|🔒)+$/u);
});
