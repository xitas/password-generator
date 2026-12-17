'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Random = require('../../assets/js/random.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquareUniform, bufferedSecureSource } = require('../helpers/stats.js');

/* A source that returns the given values, in order. */
function listSource(values) {
  let i = 0;
  return (buf) => {
    for (let k = 0; k < buf.length; k++) buf[k] = values[i++];
    return buf;
  };
}

test('int returns values in [0, max)', () => {
  const rng = Random.create(makeSequence(1));
  for (const max of [1, 2, 3, 10, 62, 666, 2 ** 31 + 1, 2 ** 32]) {
    for (let i = 0; i < 200; i++) {
      const v = rng.int(max);
      assert.ok(Number.isInteger(v) && v >= 0 && v < max, `${v} for max ${max}`);
    }
  }
});

test('int rejects values in the biased tail instead of using modulo', () => {
  // For max 3 the limit is 4294967295, so 0xFFFFFFFF is rejected and the next value is used.
  const rng = Random.create(listSource([0xFFFFFFFF, 0xFFFFFFFF, 5]));
  assert.equal(rng.int(3), 2);
  // For max 2^31 + 1 the limit is 2^31 + 1: anything above is rejected.
  const big = Random.create(listSource([2 ** 31 + 1, 0xFFFFFFFF, 2 ** 31]));
  assert.equal(big.int(2 ** 31 + 1), 2 ** 31);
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

test('int is uniform (quick sample; millions in test:slow)', () => {
  const rng = Random.create(bufferedSecureSource());
  for (const max of [3, 7, 62]) {
    const counts = new Array(max).fill(0);
    for (let i = 0; i < 30000; i++) counts[rng.int(max)]++;
    const { chi, limit } = chiSquareUniform(counts);
    assert.ok(chi < limit, `max ${max}: chi-square ${chi.toFixed(1)} over ${limit.toFixed(1)}`);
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
