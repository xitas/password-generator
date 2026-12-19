'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Entropy = require('../../assets/js/entropy.js');
const Charsets = require('../../assets/js/charsets.js');

/* Bits whose time to crack (2^(bits-1) / rate, half the space on average) is the given seconds. */
const RATE = 1e10;
const bitsFor = (seconds, rate = RATE) => Math.log2(seconds * rate) + 1;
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
    assert.equal(Entropy.describeTime(bits, RATE), time, `${bits} bits`);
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
  for (const [seconds, text] of cases) assert.equal(Entropy.describeTime(bitsFor(seconds), RATE), text, `${seconds} s`);
});

test('time to crack switches unit at 1 s, 1 min, 1 h, 1 day, 1 year and 1000×', () => {
  const below = [[0.99, 'less than a second'], [59.4, '59 seconds'], [3540, '59 minutes'], [82800, '23 hours'],
    [364 * 86400, '364 days'], [999 * YEAR, '999 years'], [999e3 * YEAR, '999 thousand years'],
    [999e6 * YEAR, '999 million years'], [999e9 * YEAR, '999 billion years']];
  for (const [seconds, text] of below) assert.equal(Entropy.describeTime(bitsFor(seconds), RATE), text, `${seconds} s`);
  const above = [[2, 'seconds'], [120, 'minutes'], [7200, 'hours'], [2 * 86400, 'days'], [2 * YEAR, 'years'],
    [2e3 * YEAR, 'thousand years'], [2e6 * YEAR, 'million years'], [2e9 * YEAR, 'billion years']];
  for (const [seconds, unit] of above) assert.ok(Entropy.describeTime(bitsFor(seconds), RATE).endsWith(' ' + unit), `${seconds} s`);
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

test('time to crack uses the singular for one: "1 minute", not "1 minutes"', () => {
  for (const seconds of [1.2, 61, 3700, 90000, 31557600 * 1.2]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds), RATE), /^1 (seconds|minutes|hours|days|years)$/);
  }
});

test('one bit of entropy is "1 bit"', () => {
  assert.equal(Entropy.describe(1).bitsText, '1 bit of entropy');
  assert.equal(Entropy.describe(0).bitsText, '0 bits of entropy');
  assert.equal(Entropy.describe(2).bitsText, '2 bits of entropy');
});

test('time to crack never rounds up to the size of the next unit ("60 seconds", "24 hours")', () => {
  for (const seconds of [59.7, 59.7 * 60, 23.7 * 3600, 365.2 * 86400]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds), RATE), /^(60 seconds|60 minutes|24 hours|365 days|366 days)$/);
  }
});

test('values just under a unit edge are said in the next unit', () => {
  const cases = [
    [59.4, '59 seconds'], [59.6, '1 minute'], [89, '1 minute'], [91, '2 minutes'],
    [59.6 * 60, '1 hour'], [23.6 * 3600, '1 day'], [364.4 * 86400, '364 days'], [364.6 * 86400, '1 year'],
    [999.6 * YEAR, '1 thousand years'], [999.6e3 * YEAR, '1 million years'], [999.6e6 * YEAR, '1 billion years'],
    [999.4e9 * YEAR, '999 billion years'], [999.6e9 * YEAR, 'trillions of years or more']
  ];
  for (const [seconds, text] of cases) assert.equal(Entropy.describeTime(bitsFor(seconds), RATE), text, `${seconds} s`);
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

test('the five scenarios and their guess rates', () => {
  assert.deepEqual(Entropy.SCENARIOS.map((s) => [s.id, s.rate, s.rateText]), [
    ['online-limited', 100 / 3600, '100 per hour'],
    ['online', 10, '10 per second'],
    ['slow-hash', 10000, '10,000 per second'],
    ['fast-hash', 10000000000, '10 billion per second'],
    ['very-large', 1000000000000, '1 trillion per second']
  ]);
  for (const s of Entropy.SCENARIOS) assert.match(s.plain, /^[A-Z].*\.$/, s.id);
});

test('40 bits in every scenario, worked out by hand: 2^39 = 5.498e11 guesses on average', () => {
  assert.deepEqual(Entropy.crackTimes(40).map((s) => s.time), [
    'about 627 thousand years', // / 100 per hour = 5.498e9 hours = 627,170 years
    'about 2 thousand years', // / 10 = 5.498e10 s = 1,742 years
    'about 2 years', // / 1e4 = 5.498e7 s = 1.74 years
    'about 55 seconds', // / 1e10 = 54.98 s
    'less than a second' // / 1e12 = 0.55 s
  ]);
});

for (const [i, scenario] of Entropy.SCENARIOS.entries()) {
  test(`${scenario.name}: every unit boundary, with the wording rules`, () => {
    const DAY = 86400;
    const cases = [
      [0.99, 'less than a second'], [1.01, 'about 1 second'], [1.6, 'about 2 seconds'], [59.4, 'about 59 seconds'],
      [59.6, 'about 1 minute'], [60.1, 'about 1 minute'], [120, 'about 2 minutes'], [59.4 * 60, 'about 59 minutes'],
      [59.6 * 60, 'about 1 hour'], [3601, 'about 1 hour'], [7200, 'about 2 hours'], [23.4 * 3600, 'about 23 hours'],
      [23.6 * 3600, 'about 1 day'], [DAY * 1.01, 'about 1 day'], [DAY * 2, 'about 2 days'], [DAY * 364.4, 'about 364 days'],
      [DAY * 364.6, 'about 1 year'], [YEAR * 1.01, 'about 1 year'], [YEAR * 2, 'about 2 years'], [YEAR * 999.4, 'about 999 years'],
      [YEAR * 999.6, 'about 1 thousand years'], [YEAR * 999.4e3, 'about 999 thousand years'], [YEAR * 999.6e3, 'about 1 million years'],
      [YEAR * 999.6e6, 'about 1 billion years'], [YEAR * 999.4e9, 'about 999 billion years'],
      [YEAR * 999.6e9, 'trillions of years or more'], [YEAR * 1e30, 'trillions of years or more']
    ];
    for (const [seconds, time] of cases) {
      assert.equal(Entropy.crackTimes(bitsFor(seconds, scenario.rate))[i].time, time, `${seconds} s`);
    }
  });
}

test('a faster attacker never takes longer, at any strength the page can show', () => {
  const rank = (time) => {
    if (time === 'less than a second') return 0;
    if (time.startsWith('trillions')) return Infinity;
    const [, n, unit] = time.match(/^about (\d+) (.+?)s?$/);
    const sizes = { second: 1, minute: 60, hour: 3600, day: 86400, year: YEAR, 'thousand year': 1e3 * YEAR, 'million year': 1e6 * YEAR, 'billion year': 1e9 * YEAR };
    assert.ok(unit in sizes, time);
    return n * sizes[unit];
  };
  for (let bits = 0; bits <= 500; bits += 0.5) {
    const ranks = Entropy.crackTimes(bits).map((s) => rank(s.time));
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a), `${bits} bits`);
  }
});

test('guesses in words: two digits, then million, billion and trillion, then a power of ten', () => {
  const cases = [[1, 'about 1 guess'], [2, 'about 2 guesses'], [844, 'about 840 guesses'], [12345, 'about 12,000 guesses'], [999999, 'about 1 million guesses'],
    [12.4e6, 'about 12 million guesses'], [3.5e9, 'about 3.5 billion guesses'], [7e12, 'about 7 trillion guesses'], [1e15, 'about 10^15 guesses'], [4e23, 'about 10^24 guesses']];
  for (const [n, text] of cases) assert.equal(Entropy.describeGuesses(n), text);
});
