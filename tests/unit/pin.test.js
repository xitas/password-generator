'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Pin = require('../../assets/js/pin.js');
const { makeSequence } = require('../helpers/sequence.js');
const { listSource } = require('../helpers/sources.js');

const weak = (pin, dates = false) => Pin.isWeak(pin, { length: pin.length, avoid: true, dates });

test('weak PINs: one digit, repeated blocks, runs up and down, and common ones', () => {
  for (const pin of ['0000', '777777', '1212', '123123', '121212', '123412341234', '1234', '9876', '7890', '0987', '2109',
    '34567890', '2580', '1122', '159753', '31415926']) assert.equal(weak(pin), true, pin);
  for (const pin of ['1243', '12123', '1213', '7891', '123124', '12351235123', '0192', '4071']) assert.equal(weak(pin), false, pin);
});

test('dates: MMDD, DDMM and years 1900 to 2099, only when asked and only for 4 digits', () => {
  for (const pin of ['0229', '2902', '3112', '1231', '1900', '2099', '1987', '0704']) {
    assert.equal(weak(pin, true), true, pin);
    assert.equal(weak(pin), false, pin);
  }
  for (const pin of ['0230', '3104', '1332', '1899', '2100', '0015', '1500']) assert.equal(weak(pin, true), false, pin);
  assert.equal(weak('198704', true), false);
});

test('the common list holds only PINs that no other rule catches, each once', () => {
  assert.equal(new Set(Pin.COMMON).size, Pin.COMMON.length);
  for (const pin of Pin.COMMON) {
    assert.match(pin, /^\d{4,12}$/);
    assert.equal(/^(\d+)\1+$/.test(pin), false, `${pin} repeats`);
    assert.ok(!'01234567890123456789'.includes(pin) && !'98765432109876543210'.includes(pin), `${pin} is a run`);
  }
});

test('the count matches brute force for 4, 5 and 6 digits', () => {
  for (const length of [4, 5, 6]) {
    for (const dates of [false, true]) {
      let allowed = 0n;
      for (let n = 0; n < 10 ** length; n++) if (!weak(String(n).padStart(length, '0'), dates)) allowed++;
      assert.equal(Pin.count({ length, avoid: true, dates }), allowed, `${length} digits, dates ${dates}`);
    }
    assert.equal(Pin.count({ length, avoid: false }), 10n ** BigInt(length));
  }
});

test('the count for long PINs matches a list of everything left out', () => {
  // Every PIN that repeats a block, written out from its blocks, and the runs and common ones.
  for (const length of [7, 8, 9, 10, 11, 12]) {
    const out = new Set(Pin.COMMON.filter((p) => p.length === length));
    for (let size = 1; size <= length / 2; size++) {
      if (length % size) continue;
      for (let n = 0; n < 10 ** size; n++) out.add(String(n).padStart(size, '0').repeat(length / size));
    }
    for (let i = 0; i < 10; i++) {
      out.add('012345678901234567890123'.slice(i, i + length));
      out.add('987654321098765432109876'.slice(i, i + length));
    }
    assert.equal(Pin.count({ length, avoid: true }), 10n ** BigInt(length) - BigInt(out.size), `${length} digits`);
    for (const pin of out) if (!weak(pin)) assert.fail(pin);
  }
});

test('exact output: digits as drawn, and a weak PIN is drawn again', () => {
  // 1234 is a run; 0704 is a date, so with dates it goes too.
  const source = listSource([1, 2, 3, 4, 0, 7, 0, 4, 0, 7, 6, 2]);
  assert.equal(Pin.make({ length: 4, avoid: true, dates: true }, Random.create(source)), '0762');
  assert.equal(source.used(), 12);
  assert.equal(Pin.make({ length: 4, avoid: true }, Random.create(listSource([1, 2, 3, 4, 0, 7, 0, 4]))), '0704');
  assert.equal(Pin.make({ length: 4, avoid: false }, Random.create(listSource([1, 2, 3, 4]))), '1234');
  for (let length = 4; length <= 12; length++) {
    const pin = Pin.make({ length, avoid: true }, Random.create(makeSequence(length)));
    assert.match(pin, new RegExp(`^\\d{${length}}$`));
    assert.equal(weak(pin), false);
  }
});
