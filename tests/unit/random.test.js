'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Random = require('../../assets/js/random.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource } = require('../helpers/sources.js');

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

test('the default source is crypto.getRandomValues', (t) => {
  const spy = t.mock.method(globalThis.crypto, 'getRandomValues');
  const v = Random.create().int(10);
  assert.ok(v >= 0 && v < 10);
  assert.ok(spy.mock.callCount() >= 1);
  assert.ok(spy.mock.calls[0].arguments[0] instanceof Uint32Array);
});

test('big takes just enough bits, from the top, and draws again at or above max', () => {
  // max 10: 4 bits of one value. 0xA0000000 gives 10, too big; 0x9FFFFFFF gives 9.
  let source = listSource([0xA0000000, 0xFFFFFFFF, 0x9FFFFFFF]);
  assert.equal(Random.create(source).big(10n), 9n);
  assert.equal(source.used(), 3);
  // max 2^40: two values, 40 bits, never drawn again.
  source = listSource([0xFFFFFFFF, 0xFFFFFFFF]);
  assert.equal(Random.create(source).big(2n ** 40n), 2n ** 40n - 1n);
  // 33 bits: 2^32 + 1 values, so 2^32 is allowed and 2^32 + 1 is not.
  source = listSource([0x80000000, 0x80000000, 0x80000000, 0]);
  assert.equal(Random.create(source).big(2n ** 32n + 1n), 2n ** 32n);
  assert.equal(source.used(), 4);
  source = listSource([]);
  assert.equal(Random.create(source).big(1n), 0n); // nothing to choose, nothing drawn
  assert.throws(() => Random.create(source).big(0n), RangeError);
});

test('no page script uses Math.random', () => {
  const dir = path.join(__dirname, '..', '..', 'assets', 'js');
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0);
  for (const f of files) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /Math\.random/, f);
  }
});
