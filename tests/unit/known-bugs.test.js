'use strict';

/*
 * Known bugs, recorded as todo tests: each one fails because of its bug. node:test reports a
 * failing todo test without failing the run. When a bug is fixed its test starts to pass:
 * then drop the todo and move the test next to the module's other tests.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Entropy = require('../../assets/js/entropy.js');
const Settings = require('../../assets/js/settings.js');
const words = require('../../assets/js/wordlists/current.js');
const { makeSequence } = require('../helpers/sequence.js');
const { chiSquareUniform, assertFair } = require('../helpers/stats.js');

const SYMBOLS = '!@#$%^&*-_+=?';
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: SYMBOLS, ambiguous: false };
const LOWER = 'abcdefghijklmnopqrstuvwxyz';

/* Shannon entropy in bits of one draw from a list where repeats count as extra weight. */

function shannon(list) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) || 0) + 1);
  let h = 0;
  for (const c of counts.values()) h -= (c / list.length) * Math.log2(c / list.length);
  return h;
}

test('a letter typed as a symbol is no more likely than other letters', {
  todo: 'Known bug: a custom symbol that is also a letter or digit is picked more often'
}, () => {
  // Lowercase plus the symbols "#a": "a" is in the pool twice, and is the forced symbol half the time.
  const pools = Charsets.buildPools({ ...ALL, upper: false, digits: false, symbolChars: '#a' });
  const rng = Random.create(makeSequence(1));
  const counts = new Map(Array.from(LOWER, (c) => [c, 0]));
  for (let i = 0; i < 20000; i++) {
    for (const ch of Password.make(16, pools, rng)) if (counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
  }
  assertFair(chiSquareUniform([...counts.values()]), 'lowercase letters');
});

test('a letter or digit typed as a symbol does not overstate the strength', {
  todo: 'Known bug: the estimate counts distinct characters, but repeated ones are picked more often'
}, () => {
  // Each character after the first few is drawn from all pools together, repeats included.
  // Its entropy (Shannon) is at most log2(distinct characters), and less when some repeat.
  for (const symbolChars of ['a', '1', 'aZ9#']) {
    const pools = Charsets.buildPools({ ...ALL, symbolChars });
    const perCharacter = Entropy.passwordBits(20, pools) / 20;
    assert.ok(perCharacter <= shannon(pools.flat()) + 1e-9,
      `symbols ${symbolChars}: ${perCharacter.toFixed(4)} bits per character claimed, a draw has ${shannon(pools.flat()).toFixed(4)}`);
  }
});

test('the strength counts only passwords that have every chosen type', {
  todo: 'Known bug: the estimate ignores the "every chosen type appears" rule, so it is slightly too high'
}, () => {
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

test('the word list gives at least 12.9 bits per word (7776 words, like a diceware list)', {
  todo: 'Known bug: the word list is small (666 words, about 9.4 bits each)'
}, () => {
  assert.ok(words.length >= 7776, `${words.length} words, ${Math.log2(words.length).toFixed(1)} bits each`);
});

/* What a loaded value may look like: no field at all, or a valid one. */
function assertValidSettings(data, what) {
  if (data === null) return;
  assert.ok(typeof data === 'object' && !Array.isArray(data), `${what}: ${JSON.stringify(data)} is not a settings object`);
  if ('length' in data) assert.ok(Number(data.length) >= 8 && Number(data.length) <= 64, `${what}: length ${data.length}`);
  if ('words' in data) assert.ok(Number(data.words) >= 3 && Number(data.words) <= 10, `${what}: words ${data.words}`);
  if ('sep' in data) assert.ok(['-', ' ', '.', '_', ''].includes(data.sep), `${what}: separator ${JSON.stringify(data.sep)}`);
  for (const k of ['upper', 'lower', 'digits', 'symbols', 'ambiguous', 'cap', 'num']) {
    if (k in data) assert.equal(typeof data[k], 'boolean', `${what}: ${k}`);
  }
  if ('symbolChars' in data) assert.equal(typeof data.symbolChars, 'string', `${what}: symbolChars`);
}

const stored = (value) => () => ({ getItem: () => value, setItem: () => {} });

test('saved settings are checked when loaded: length out of range', {
  todo: 'Known bug: saved settings are not checked (a length of 9999 loads as is)'
}, () => {
  for (const length of ['9999', '-5', '0', 'abc', 1e9]) {
    assertValidSettings(Settings.load(stored(JSON.stringify({ mode: 'password', length }))), `length ${length}`);
  }
});

test('saved settings are checked when loaded: unknown separator', {
  todo: 'Known bug: saved settings are not checked (an unknown separator loads as is)'
}, () => {
  assertValidSettings(Settings.load(stored('{"mode":"passphrase","sep":"%"}')), 'separator %');
});

test('saved settings are checked when loaded: a value that is not an object', {
  todo: 'Known bug: saved settings are not checked (a non-object value stops the page from starting)'
}, () => {
  for (const value of ['5', '"x"', 'true', '[]', '[1,2]']) {
    assertValidSettings(Settings.load(stored(value)), value);
  }
});

test('the crack text never reads "about less than a second"', {
  todo: 'Known bug: the crack text can read "about less than a second"'
}, () => {
  for (const bits of [0, 10, 27.9]) assert.doesNotMatch(Entropy.describe(bits).crackText, /about less than/);
});

test('the storage key starts with password-generator.', {
  todo: 'Known bug: the storage key is "password-generator", without the dot every key on xitas.github.io needs'
}, () => {
  assert.ok(Settings.KEY.startsWith('password-generator.'), Settings.KEY);
});

test('the rounded bits shown never contradict the label', {
  todo: 'Known bug: 59.54 bits shows "60 bits of entropy" with the label Fair, while 60 bits is Good'
}, () => {
  // Upper, lower and digits at length 10: 59.54 bits.
  const real = Entropy.passwordBits(10, Charsets.buildPools({ ...ALL, symbols: false }));
  const shown = Entropy.describe(real);
  assert.equal(shown.label, Entropy.describe(Math.round(real)).label, `${shown.bitsText}, ${shown.label}`);
  for (let tenths = 0; tenths < 1300; tenths++) {
    const d = Entropy.describe(tenths / 10);
    assert.equal(d.label, Entropy.describe(Math.round(tenths / 10)).label, `${tenths / 10} bits: ${d.bitsText}, ${d.label}`);
  }
});

test('time to crack uses the singular for one: "1 minute", not "1 minutes"', {
  todo: 'Known bug: the crack text says "1 seconds", "1 minutes", "1 hours", "1 days", "1 years"'
}, () => {
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  for (const seconds of [1.2, 61, 3700, 90000, 31557600 * 1.2]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds)), /^1 (seconds|minutes|hours|days|years)$/);
  }
});

test('time to crack never rounds up to the size of the next unit ("60 seconds", "24 hours")', {
  todo: 'Known bug: values just under a unit edge round to "60 seconds", "60 minutes", "24 hours", "365 days"'
}, () => {
  const bitsFor = (seconds) => Math.log2(seconds * 1e10) + 1;
  for (const seconds of [59.7, 59.7 * 60, 23.7 * 3600, 365.2 * 86400]) {
    assert.doesNotMatch(Entropy.describeTime(bitsFor(seconds)), /^(60 seconds|60 minutes|24 hours|365 days|366 days)$/);
  }
});

test('with no separator and no capitals, different words never give the same passphrase', {
  todo: 'Known bug: "star" + "table" and "start" + "able" both give "startable", so the strength is a little high'
}, () => {
  const seen = new Map();
  for (const a of words) {
    for (const b of words) {
      const joined = a + b;
      const pair = `${a}|${b}`;
      if (seen.has(joined)) assert.fail(`${seen.get(joined)} and ${pair} both give ${joined}`);
      seen.set(joined, pair);
    }
  }
});

test('the result box has a role, so its label is read out', {
  todo: 'Known bug: #output is a plain div with aria-label, and ARIA does not allow a name on a generic element'
}, () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const tag = html.match(/<[a-z]+[^>]*\bid="output"[^>]*>/)[0];
  assert.match(tag, /\brole="[a-z]+"|^<(output|textarea|input)\b/, tag);
});
