'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Random = require('../../assets/js/random.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquareUniform, assertFair } = require('../helpers/stats.js');

/* A source that returns the given values, in order, and counts how many it gave. */
function listSource(values) {
  let i = 0;
  const source = (buf) => {
    for (let k = 0; k < buf.length; k++) {
      if (i >= values.length) throw new Error('source ran out of values');
      buf[k] = values[i++];
    }
    return buf;
  };
  source.used = () => i;
  return source;
}

test('the fixed sequence is mulberry32, so expected values can be worked out by hand', () => {
  const buf = new Uint32Array(5);
  makeSequence(1)(buf);
  // mulberry32(1) starts 0.6270739405881613 × 2^32 = 2693262067.
  assert.deepEqual(Array.from(buf), [2693262067, 11749833, 2265367787, 4213581821, 4159151403]);
});

test('int, small ranges: below the limit the value is taken modulo max', () => {
  // For max 10 the limit is 4294967290; all five values are below it.
  const rng = Random.create(makeSequence(1));
  assert.deepEqual([10, 10, 10, 10, 10].map((m) => rng.int(m)), [7, 3, 7, 1, 3]);
  assert.equal(Random.create(listSource([0])).int(1), 0);
  assert.equal(Random.create(listSource([0xFFFFFFFF])).int(1), 0); // max 1 accepts every value
  assert.equal(Random.create(listSource([5])).int(2), 1);
  assert.equal(Random.create(listSource([4294967294])).int(3), 2); // limit 4294967295, just under
});

test('int, large ranges: 2^31 + 1, 2^32 - 1 and 2^32', () => {
  assert.equal(Random.create(listSource([2 ** 31])).int(2 ** 31 + 1), 2 ** 31);
  assert.equal(Random.create(listSource([0xFFFFFFFE])).int(2 ** 32 - 1), 0xFFFFFFFE);
  assert.equal(Random.create(listSource([0xFFFFFFFF])).int(2 ** 32), 0xFFFFFFFF); // limit is 2^32: nothing rejected
});

test('int skips values at or above the limit, with no modulo', () => {
  // max 3: limit 4294967295, so only 0xFFFFFFFF is rejected.
  let source = listSource([0xFFFFFFFF, 0xFFFFFFFF, 5]);
  assert.equal(Random.create(source).int(3), 2);
  assert.equal(source.used(), 3);
  // max 10: limit 4294967290; 4294967290..4294967295 are rejected (modulo would give 0..5).
  source = listSource([4294967290, 4294967295, 4294967292, 4294967289]);
  assert.equal(Random.create(source).int(10), 9);
  assert.equal(source.used(), 4);
  // max 2^31 + 1: limit 2^31 + 1, so almost half the values are rejected.
  source = listSource([2 ** 31 + 1, 0xFFFFFFFF, 3000000000, 7]);
  assert.equal(Random.create(source).int(2 ** 31 + 1), 7);
  assert.equal(source.used(), 4);
  // max 2^32 - 1: only 0xFFFFFFFF is rejected.
  source = listSource([0xFFFFFFFF, 0]);
  assert.equal(Random.create(source).int(2 ** 32 - 1), 0);
  assert.equal(source.used(), 2);
});

test('shuffle is Fisher-Yates from the last position down', () => {
  // i = 3: int(4) = 2, swap 3 and 2 -> a b d c
  // i = 2: int(3) = 0, swap 2 and 0 -> d b a c
  // i = 1: int(2) = 1, no change
  const source = listSource([2, 0, 1]);
  assert.deepEqual(Random.create(source).shuffle(['a', 'b', 'c', 'd']), ['d', 'b', 'a', 'c']);
  assert.equal(source.used(), 3);
  // All zeros: each element moves to the front in turn, a rotation by one.
  assert.deepEqual(Random.create(listSource([0, 0, 0, 0])).shuffle([1, 2, 3, 4, 5]), [2, 3, 4, 5, 1]);
});

test('shuffle: empty and one-element arrays use no randomness; the array is shuffled in place', () => {
  const source = listSource([]);
  const rng = Random.create(source);
  assert.deepEqual(rng.shuffle([]), []);
  assert.deepEqual(rng.shuffle(['x']), ['x']);
  assert.equal(source.used(), 0);
  const arr = [1, 2, 3];
  assert.equal(Random.create(listSource([0, 0])).shuffle(arr), arr);
});

test('shuffle is a permutation and repeatable for a fixed sequence', () => {
  const input = Array.from({ length: 50 }, (_, i) => i);
  const a = Random.create(makeSequence(7)).shuffle(input.slice());
  const b = Random.create(makeSequence(7)).shuffle(input.slice());
  assert.deepEqual(a, b);
  assert.deepEqual(a.slice().sort((x, y) => x - y), input);
  assert.notDeepEqual(a, input);
});

test('the default source is crypto.getRandomValues', (t) => {
  const spy = t.mock.method(globalThis.crypto, 'getRandomValues');
  const v = Random.create().int(10);
  assert.ok(v >= 0 && v < 10);
  assert.ok(spy.mock.callCount() >= 1);
  assert.ok(spy.mock.calls[0].arguments[0] instanceof Uint32Array);
});

test('int is uniform (quick sample on the fixed sequence; millions in test:slow)', () => {
  const rng = Random.create(makeSequence(2024));
  for (const max of [2, 3, 7, 62, 2 ** 31 + 1]) {
    const bins = Math.min(max, 100);
    const counts = new Array(bins).fill(0);
    for (let i = 0; i < 50000; i++) counts[Math.floor(rng.int(max) * bins / max)]++;
    assertFair(chiSquareUniform(counts), `max ${max}`);
  }
});

test('no page script uses Math.random', () => {
  const dir = path.join(__dirname, '..', '..', 'assets', 'js');
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0);
  for (const f of files) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /Math\.random/, f);
  }
});
