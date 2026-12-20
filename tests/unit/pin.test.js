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

test('dates: real days from 1900 to 2099, only when asked, with 4, 6 and 8 digits', () => {
  for (const pin of ['0229', '2902', '3112', '1231', '1900', '2099', '1987', '0704',
    '310187', '013187', '870131', '290200', '022904', '040229', '31121999', '12311999', '20991231', '29022000', '02292024']) {
    assert.equal(weak(pin, true), true, pin);
    assert.equal(weak(pin), false, pin);
  }
  for (const pin of ['0230', '3104', '1332', '1899', '2100', '0015', '1500', // 4 digits
    '310487', '300299', '319931', '135087', // 6 digits: no such day in any order
    '31042001', '29021900', '29022100', '02291999', '18991231', '21000101', '13132020', // 1900 and 2100 are no leap years
    '31011', '3101198', '310119870']) assert.equal(weak(pin, true), false, pin);
});

/* The dates again, from the calendar of Date instead of the rules for leap years. */
function calendar(length) {
  const pins = new Set();
  for (let t = Date.UTC(1900, 0, 1); t < Date.UTC(2100, 0, 1); t += 86400000) {
    const [y, m, d] = new Date(t).toISOString().slice(0, 10).split('-');
    if (length === 4) pins.add(d + m).add(m + d).add(y);
    else for (const year of [length === 6 ? y.slice(2) : y]) pins.add(d + m + year).add(m + d + year).add(year + m + d);
  }
  return pins;
}

test('with dates left out, the count matches brute force for 4 and 6 digits, and a full list for 8', () => {
  for (const length of [4, 6]) {
    const dates = calendar(length);
    let allowed = 0n;
    for (let n = 0; n < 10 ** length; n++) {
      const pin = String(n).padStart(length, '0');
      const out = weak(pin) || dates.has(pin);
      if (out !== weak(pin, true)) assert.fail(pin);
      if (!out) allowed++;
    }
    assert.equal(Pin.count({ length, avoid: true, dates: true }), allowed, `${length} digits`);
  }
  let more = 0n; // dates that no other rule leaves out already
  for (const pin of calendar(8)) {
    if (!weak(pin, true)) assert.fail(pin);
    if (!weak(pin)) more++;
  }
  assert.ok(more > 180000n); // 219,000 in three forms, but 01022000 is both DDMM and MMDD
  assert.equal(Pin.count({ length: 8, avoid: true, dates: true }), Pin.count({ length: 8, avoid: true }) - more);
  for (const length of [5, 7, 9]) {
    assert.equal(Pin.count({ length, avoid: true, dates: true }), Pin.count({ length, avoid: true }));
  }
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
    let allowed = 0n;
    for (let n = 0; n < 10 ** length; n++) if (!weak(String(n).padStart(length, '0'))) allowed++;
    assert.equal(Pin.count({ length, avoid: true }), allowed, `${length} digits`);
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
