'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Entropy = require('../../assets/js/entropy.js');
const Charsets = require('../../assets/js/charsets.js');

/* Bits whose time to crack (2^(bits-1) / 1e10, half the space on average) is the given seconds. */
const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
const YEAR = 31557600; // Julian year, 365.25 days

test('password bits: one type is length × log2(size); with more, only passwords that use every type count', () => {
  assert.equal(Entropy.passwordBits(20, [Array.from('abcdefgh')]), 60);
  // 8^20 strings, minus the 4^20 with no a-d and the 4^20 with no e-h.
  assert.equal(Entropy.passwordBits(20, [Array.from('abcd'), Array.from('efgh')]), Math.log2(8 ** 20 - 2 * 4 ** 20));
  assert.equal(Entropy.passwordBits(64, [['x']]), 0); // one possible character: no entropy
  assert.equal(Entropy.passwordBits(8, []), 0);
});

test('passphrase bits: log2 of the number of passphrases, for every option', () => {
  const bits = (options) => Entropy.passphraseBits(1024, { count: 4, ...options });
  assert.equal(bits({}), 40);
  assert.equal(bits({ cap: 'first' }), 40); // always the same letters: no choice, no bits
  assert.equal(bits({ cap: 'one' }), 42); // one of 4 words
  assert.equal(Entropy.passphraseBits(1024, { count: 8, cap: 'one' }), 83);
  for (const digits of [1, 2, 3, 4]) {
    assert.equal(bits({ num: 'end', digits }), Math.log2(1024 ** 4 * 10 ** digits)); // 000 counts too
    assert.equal(bits({ num: 'between', digits }), Math.log2(1024 ** 4 * 10 ** digits * 3)); // 3 gaps
  }
  const symbols = Array.from('!@#$%^&*'); // 8 symbols: 3 bits
  assert.equal(bits({ sym: 'end', symbols }), 43);
  assert.equal(bits({ sym: 'between', symbols }), Math.log2(1024 ** 4 * 8 * 3));
  assert.equal(bits({ sym: 'end', symbols: [] }), 40); // nothing to pick from: no symbol
  // Everything at once: each choice multiplies the number of passphrases.
  assert.equal(bits({ cap: 'one', num: 'between', digits: 1, sym: 'between', symbols }), Math.log2(1024 ** 4 * 4 * 10 * 3 * 8 * 3));
  // The default, 6 words from the long list with a number: 77.5 + 6.6 bits.
  assert.ok(Math.abs(Entropy.passphraseBits(7776, { count: 6, cap: 'first', num: 'end', digits: 2 }) - (6 * Math.log2(7776) + Math.log2(100))) < 1e-12);
});

test('every level boundary: label, bits text and time to crack, under and at it', () => {
  // Time to crack is 2^(bits-1) / 1e10 seconds; a year is 31557600 s.
  const expected = [
    [27, 0, 'Very weak', 'less than a second'], // 0.0067 s
    [27.4, 0, 'Very weak', 'less than a second'], // shown as 27
    [27.6, 1, 'Weak', 'less than a second'], // shown as 28, so Weak like 28
    [28, 1, 'Weak', 'less than a second'], // 0.013 s
    [39, 1, 'Weak', '27 seconds'], // 27.5 s
    [40, 2, 'Fair', '55 seconds'], // 55.0 s
    [59, 2, 'Fair', '334 days'], // 2.88e7 s = 333.6 days
    [60, 3, 'Good', '2 years'], // 5.76e7 s = 1.83 years
    [79, 3, 'Good', '958 thousand years'], // 3.02e13 s = 957,710 years
    [80, 4, 'Strong', '2 million years'], // 6.04e13 s = 1.92 million years
    [99, 4, 'Strong', 'trillions of years or more'], // 1.004e12 years
    [100, 5, 'Excellent', 'trillions of years or more'] // 2.01e12 years
  ];
  for (const [bits, level, label, time] of expected) {
    const d = Entropy.describe(bits);
    assert.equal(d.level, level, `${bits} bits`);
    assert.equal(d.label, label, `${bits} bits`);
    assert.equal(d.bitsText, `${Math.round(bits)} bits of entropy`, `${bits} bits`);
    assert.equal(Entropy.describeTime(bits), time, `${bits} bits`);
    if (/^\d/.test(time)) { // checked below: no "about" before the other two
      assert.equal(d.crackText, `Time to crack: about ${time}, at 10 billion guesses per second.`, `${bits} bits`);
    }
  }
});

test('time to crack in every unit, away from the unit edges', () => {
  const cases = [
    [0.5, 'less than a second'],
    [2, '2 seconds'], [59.4, '59 seconds'],
    [2 * 60, '2 minutes'], [59.4 * 60, '59 minutes'],
    [2 * 3600, '2 hours'], [23.4 * 3600, '23 hours'],
    [2 * 86400, '2 days'], [364 * 86400, '364 days'],
    [2 * YEAR, '2 years'], [999.4 * YEAR, '999 years'],
    [2e3 * YEAR, '2 thousand years'], [999.4e3 * YEAR, '999 thousand years'],
    [2e6 * YEAR, '2 million years'], [999.4e6 * YEAR, '999 million years'],
    [2e9 * YEAR, '2 billion years'], [999.4e9 * YEAR, '999 billion years'],
    [2e12 * YEAR, 'trillions of years or more'], [1e30 * YEAR, 'trillions of years or more']
  ];
  for (const [seconds, text] of cases) assert.equal(Entropy.describeTime(bitsFor(seconds)), text, `${seconds} s`);
});

test('time to crack switches unit at 1 s, 1 min, 1 h, 1 day, 1 year and 1000×', () => {
  const below = [[0.99, 'less than a second'], [59.4, '59 seconds'], [3540, '59 minutes'], [82800, '23 hours'],
    [364 * 86400, '364 days'], [999 * YEAR, '999 years'], [999e3 * YEAR, '999 thousand years'],
    [999e6 * YEAR, '999 million years'], [999e9 * YEAR, '999 billion years']];
  for (const [seconds, text] of below) assert.equal(Entropy.describeTime(bitsFor(seconds)), text, `${seconds} s`);
  const above = [[2, 'seconds'], [120, 'minutes'], [7200, 'hours'], [2 * 86400, 'days'], [2 * YEAR, 'years'],
    [2e3 * YEAR, 'thousand years'], [2e6 * YEAR, 'million years'], [2e9 * YEAR, 'billion years']];
  for (const [seconds, unit] of above) assert.ok(Entropy.describeTime(bitsFor(seconds)).endsWith(' ' + unit), `${seconds} s`);
});

/* Shannon entropy in bits of one draw from a list where repeats count as extra weight. */
function shannon(list) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) || 0) + 1);
  let h = 0;
  for (const c of counts.values()) h -= (c / list.length) * Math.log2(c / list.length);
  return h;
}

const SYMBOLS = '!@#$%^&*-_+=?';
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: SYMBOLS, ambiguous: false };

test('a letter or digit typed as a symbol does not overstate the strength', () => {
  // Each character after the first few is drawn from all pools together, repeats included.
  // Its entropy (Shannon) is at most log2(distinct characters), and less when some repeat.
  for (const symbolChars of ['a', '1', 'aZ9#']) {
    const pools = Charsets.buildPools({ ...ALL, symbolChars });
    const perCharacter = Entropy.passwordBits(20, pools) / 20;
    assert.ok(perCharacter <= shannon(pools.flat()) + 1e-9,
      `symbols ${symbolChars}: ${perCharacter.toFixed(4)} bits per character claimed, a draw has ${shannon(pools.flat()).toFixed(4)}`);
  }
});

test('the strength counts only passwords that have every chosen type', () => {
  // At most log2(number of passwords that contain every chosen type), by inclusion-exclusion.
  const types = ['upper', 'lower', 'digits', 'symbols'];
  for (let mask = 3; mask < 16; mask++) {
    const chosen = types.filter((_, i) => mask & (1 << i));
    if (chosen.length < 2) continue;
    const options = { ...ALL };
    types.forEach((t) => { options[t] = chosen.includes(t); });
    const sizes = Charsets.buildPools(options).map((p) => p.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    for (const length of [8, 20]) {
      let count = 0n;
      for (let subset = 0; subset < 1 << sizes.length; subset++) {
        let left = total;
        let sign = 1n;
        sizes.forEach((s, i) => { if (subset & (1 << i)) { left -= s; sign = -sign; } });
        count += sign * BigInt(left) ** BigInt(length);
      }
      const possible = Math.log2(Number(count));
      assert.ok(Entropy.passwordBits(length, Charsets.buildPools(options)) <= possible + 1e-9,
        `${chosen.join('+')} length ${length}: ${Entropy.passwordBits(length, Charsets.buildPools(options)).toFixed(3)} bits claimed, only ${possible.toFixed(3)} possible`);
    }
  }
});

test('password bits equal log2 of a count of every valid password, on small alphabets', () => {
  for (const [pools, length] of [[[['a', 'b', 'c'], ['1', '2']], 4], [[['a', 'b'], ['1', '2', '3'], ['#']], 5], [[['x']], 6], [[['a', 'b']], 3]]) {
    const chars = pools.flat();
    let valid = 0;
    const walk = (prefix) => {
      if (prefix.length === length) {
        if (pools.every((p) => p.some((c) => prefix.includes(c)))) valid++;
        return;
      }
      for (const c of chars) walk(prefix.concat(c));
    };
    walk([]);
    assert.ok(Math.abs(Entropy.passwordBits(length, pools) - Math.log2(valid)) < 1e-12, `${pools.join('|')}: ${valid}`);
  }
});

test('password bits stay exact for long passwords with every type', () => {
  const pools = Charsets.buildPools(ALL);
  const bits = Entropy.passwordBits(64, pools);
  // Nearly every 64-character string has every type: about 1 in 10,000 misses the digits
  // ((65/75)^64), so the count is just under 75^64, by about 0.00016 bits.
  assert.ok(bits < 64 * Math.log2(75) && bits > 64 * Math.log2(75) - 0.001, String(bits));
  assert.ok(Entropy.passwordBits(8, pools) < 8 * Math.log2(75) - 1);
});

test('the crack text never reads "about less than a second"', () => {
  for (const bits of [0, 10, 27.9]) assert.doesNotMatch(Entropy.describe(bits).crackText, /about less than/);
});

test('under a second, the crack text reads "less than a second" without "about"', () => {
  assert.equal(Entropy.describe(20).crackText, 'Time to crack: less than a second, at 10 billion guesses per second.');
  assert.equal(Entropy.describe(40).crackText, 'Time to crack: about 55 seconds, at 10 billion guesses per second.');
});

test('time to crack uses the singular for one: "1 minute", not "1 minutes"', () => {
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  for (const seconds of [1.2, 61, 3700, 90000, 31557600 * 1.2]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds)), /^1 (seconds|minutes|hours|days|years)$/);
  }
});

test('one bit of entropy is "1 bit"', () => {
  assert.equal(Entropy.describe(1).bitsText, '1 bit of entropy');
  assert.equal(Entropy.describe(0).bitsText, '0 bits of entropy');
  assert.equal(Entropy.describe(2).bitsText, '2 bits of entropy');
});

test('time to crack never rounds up to the size of the next unit ("60 seconds", "24 hours")', () => {
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  for (const seconds of [59.7, 59.7 * 60, 23.7 * 3600, 365.2 * 86400]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds)), /^(60 seconds|60 minutes|24 hours|365 days|366 days)$/);
  }
});

test('values just under a unit edge are said in the next unit', () => {
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  const cases = [
    [59.4, '59 seconds'], [59.6, '1 minute'], [89, '1 minute'], [91, '2 minutes'],
    [59.6 * 60, '1 hour'], [23.6 * 3600, '1 day'], [364.4 * 86400, '364 days'], [364.6 * 86400, '1 year'],
    [999.6 * YEAR, '1 thousand years'], [999.6e3 * YEAR, '1 million years'], [999.6e6 * YEAR, '1 billion years'],
    [999.4e9 * YEAR, '999 billion years'], [999.6e9 * YEAR, 'trillions of years or more']
  ];
  for (const [seconds, text] of cases) assert.equal(Entropy.describeTime(bitsFor(seconds)), text, `${seconds} s`);
});

test('the rounded bits shown never contradict the label', () => {
  // Upper, lower and digits at length 10: 59.54 bits.
  const real = Entropy.passwordBits(10, Charsets.buildPools({ ...ALL, symbols: false }));
  const shown = Entropy.describe(real);
  assert.equal(shown.label, Entropy.describe(Math.round(real)).label, `${shown.bitsText}, ${shown.label}`);
  for (let tenths = 0; tenths < 1300; tenths++) {
    const d = Entropy.describe(tenths / 10);
    assert.equal(d.label, Entropy.describe(Math.round(tenths / 10)).label, `${tenths / 10} bits: ${d.bitsText}, ${d.label}`);
  }
});

test('no "about" before "trillions of years or more"', () => {
  assert.equal(Entropy.describe(120).crackText, 'Time to crack: trillions of years or more, at 10 billion guesses per second.');
});
