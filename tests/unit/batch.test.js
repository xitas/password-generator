'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Batch = require('../../assets/js/batch.js');
const Pin = require('../../assets/js/pin.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource } = require('../helpers/sources.js');

const letters = (draws) => {
  const source = listSource(draws);
  const rng = Random.create(source);
  return { make: () => 'abcd'[rng.int(4)], count: 4n, used: source.used };
};

test('with repeats allowed, every draw is a result', () => {
  const draw = letters([1, 1, 0, 1]);
  assert.deepEqual(Batch.make({ ...draw, n: 4 }), ['b', 'b', 'a', 'b']);
});

test('without repeats, one that was used is drawn again', () => {
  const draw = letters([1, 1, 0, 1, 0, 3]);
  assert.deepEqual(Batch.make({ ...draw, n: 3, distinct: true }), ['b', 'a', 'd']);
  assert.equal(draw.used(), 6);
});

test('asking for more than there are gives every possible result once', () => {
  const rng = Random.create(makeSequence(3));
  const list = Batch.make({ make: () => 'abcd'[rng.int(4)], count: 4n, n: 500, distinct: true });
  assert.deepEqual(list.slice().sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(Batch.make({ make: () => 'x', count: 1n, n: 2, distinct: true }), ['x']);
  assert.deepEqual(Batch.make({ make: () => 'x', count: 1n, n: 2 }), ['x', 'x']);
});

test('500 different 4-digit PINs', () => {
  const rng = Random.create(makeSequence(4));
  const options = { length: 4, avoid: true };
  const list = Batch.make({ make: () => Pin.make(options, rng), count: Pin.count(options), n: 500, distinct: true });
  assert.equal(new Set(list).size, 500);
});
