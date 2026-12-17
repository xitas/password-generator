'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Entropy = require('../../assets/js/entropy.js');

test('password bits: length × log2(distinct characters)', () => {
  assert.equal(Entropy.passwordBits(20, [Array.from('abcd'), Array.from('efgh')]), 60);
  assert.equal(Entropy.passwordBits(10, [['a', 'b'], ['b']]), 10); // shared characters count once
  assert.equal(Entropy.passwordBits(64, [['x']]), 0);
  assert.equal(Entropy.passwordBits(8, []), 0);
});

test('passphrase bits: words × log2(list size), plus log2(100) for the number', () => {
  assert.equal(Entropy.passphraseBits(4, 1024, false), 40);
  assert.ok(Math.abs(Entropy.passphraseBits(4, 1024, true) - (40 + Math.log2(100))) < 1e-12);
});

test('levels change at 28, 40, 60, 80 and 100 bits', () => {
  const at = (b) => Entropy.describe(b).label;
  assert.deepEqual([0, 27.9, 28, 39.9, 40, 59.9, 60, 79.9, 80, 99.9, 100, 500].map(at), [
    'Very weak', 'Very weak', 'Weak', 'Weak', 'Fair', 'Fair', 'Good', 'Good', 'Strong', 'Strong', 'Excellent', 'Excellent'
  ]);
  assert.equal(Entropy.describe(85).level, 4);
});

test('describe gives the texts and meter width', () => {
  const d = Entropy.describe(64.4);
  assert.equal(d.bitsText, '64 bits of entropy');
  assert.equal(d.meterPercent, 64.4 / 128 * 100);
  assert.equal(Entropy.describe(300).meterPercent, 100);
  assert.match(d.crackText, /^Time to crack: about .+, at 10 billion guesses per second\.$/);
});

test('time to crack at 10 billion guesses per second, half the space on average', () => {
  // 2^(bits-1) / 1e10 seconds
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  assert.equal(Entropy.describeTime(10), 'less than a second');
  assert.equal(Entropy.describeTime(bitsFor(42)), '42 seconds');
  assert.equal(Entropy.describeTime(bitsFor(30 * 60)), '30 minutes');
  assert.equal(Entropy.describeTime(bitsFor(5 * 3600)), '5 hours');
  assert.equal(Entropy.describeTime(bitsFor(46 * 86400)), '46 days');
  assert.equal(Entropy.describeTime(bitsFor(12 * 31557600)), '12 years');
  assert.equal(Entropy.describeTime(bitsFor(5e3 * 31557600)), '5 thousand years');
  assert.equal(Entropy.describeTime(bitsFor(7e6 * 31557600)), '7 million years');
  assert.equal(Entropy.describeTime(bitsFor(3e9 * 31557600)), '3 billion years');
  assert.equal(Entropy.describeTime(bitsFor(2e12 * 31557600)), 'trillions of years or more');
});
