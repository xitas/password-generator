'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Charsets = require('../../assets/js/charsets.js');

const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?', ambiguous: false };

test('each chosen type is one pool, in a fixed order', () => {
  const pools = Charsets.buildPools(ALL);
  assert.deepEqual(pools.map((p) => p.join('')), [
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '!@#$%^&*-_+=?'
  ]);
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, symbols: false }).map((p) => p.length), [26, 10]);
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbols: false }), []);
});

test('look-alikes I l 1 O 0 are left out when asked, also from symbols', () => {
  const pools = Charsets.buildPools({ ...ALL, symbolChars: 'O0Il1#', ambiguous: true });
  const joined = pools.map((p) => p.join(''));
  assert.equal(joined[0].length, 24);
  assert.equal(joined[1].length, 25);
  assert.equal(joined[2], '23456789');
  assert.equal(joined[3], '#');
  assert.doesNotMatch(joined.join(''), /[Il1O0]/);
});

test('custom symbols drop white space and repeats, keep order and whole characters', () => {
  assert.deepEqual(Charsets.symbolPool(' !! ?\t! '), ['!', '?']);
  assert.deepEqual(Charsets.symbolPool('😀a😀§'), ['😀', 'a', '§']);
  assert.deepEqual(Charsets.symbolPool('   '), []);
});

test('empty pools are dropped', () => {
  assert.equal(Charsets.buildPools({ ...ALL, symbolChars: '  ' }).length, 3);
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbolChars: 'O0', ambiguous: true }), []);
});
