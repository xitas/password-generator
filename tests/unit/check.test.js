'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const Entropy = require('../../assets/js/entropy.js');
const LONG = require('../../assets/js/wordlists/eff-long.js');
const check = require('../helpers/checker.js');
const { WEAK, LONG_BUT_PREDICTABLE, OTHER_LANGUAGES } = require('../helpers/passwords.js');
const { makeSequence } = require('../helpers/sequence.js');

const levelOf = (password) => Entropy.describe(check(password).bits).level;
const [VERY_WEAK, WEAK_LEVEL, STRONG] = [0, 1, 4];
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: '!@#$%^&*-_+=?', ambiguous: false };
const rng = (seed) => Random.create(makeSequence(seed));

test(`quality: all ${WEAK.length} well-known weak passwords are rated very weak`, () => {
  for (const password of WEAK) assert.equal(levelOf(password), VERY_WEAK, `${password}: ${check(password).bits.toFixed(0)} bits`);
});

test('quality: long passwords made of predictable pieces are rated weak', () => {
  for (const password of LONG_BUT_PREDICTABLE) assert.ok(levelOf(password) <= WEAK_LEVEL, `${password}: ${check(password).bits.toFixed(0)} bits`);
});

test('quality: random passwords and passphrases are all rated strong', () => {
  const makers = {
    'password, 20 characters': (r) => Password.make(20, Charsets.buildPools(ALL), r),
    'password, 22 letters and digits': (r) => Password.make(22, Charsets.buildPools({ ...ALL, symbols: false }), r),
    'password, 32 characters': (r) => Password.make(32, Charsets.buildPools(ALL), r),
    'passphrase, 8 words': (r) => Passphrase.make(LONG, { count: 8, sep: '-' }, r),
    'pronounceable, 15 syllables': (r) => Pronounceable.make({ syllables: Pronounceable.SYLLABLES.simple, count: 15, sep: '-' }, r, Passphrase.finish)
  };
  for (const [name, make] of Object.entries(makers)) {
    for (let seed = 1; seed <= 100; seed++) {
      const password = make(rng(seed));
      assert.ok(levelOf(password) >= STRONG, `${name}: ${password}, ${check(password).bits.toFixed(0)} bits`);
    }
  }
});

test('quality: at least 99 % of random 20-character passwords are recognized as random', () => {
  const pools = Charsets.buildPools(ALL);
  let low = 0;
  for (let seed = 1; seed <= 1000; seed++) if (levelOf(Password.make(20, pools, rng(seed * 13))) < STRONG) low++;
  assert.ok(low <= 10, `${low} of 1000 rated too low`);
});

test('quality: the rating of a passphrase is close to its real strength', () => {
  // 6 words from 7,776 and 2 digits: 84.2 bits. The estimator doesn't know how it was made.
  const options = { count: 6, sep: '-', cap: 'first', num: 'end', digits: 2 };
  const bits = Array.from({ length: 101 }, (_, i) => check(Passphrase.make(LONG, options, rng(i + 1))).bits).sort((a, b) => a - b);
  assert.ok(Math.abs(bits[50] - 84.2) < 5, `median ${bits[50].toFixed(1)}`);
});

test('quality: words in other languages are not taken for random characters', () => {
  for (const password of OTHER_LANGUAGES) assert.ok(levelOf(password) < STRONG, `${password}: ${check(password).bits.toFixed(0)} bits`);
});

test('says what a password is made of', () => {
  const found = (password) => check(password).pieces.map((p) => `${p.text}: ${p.what}`);
  assert.deepEqual(found('p@ssw0rd'), ['p@ssw0rd: a common password, with look-alike swaps']);
  assert.deepEqual(found('drowssap'), ['drowssap: a common password, spelled backwards']);
  assert.deepEqual(found('azertyuiop'), ['azertyuiop: a keyboard pattern']);
  assert.deepEqual(found('abcdefgh'), ['abcdefgh: characters in order']);
  assert.deepEqual(found('aaaaaaaa'), ['aaaaaaaa: one character repeated']);
  assert.deepEqual(found('abcabcabc'), ['abcabcabc: a piece repeated']);
  assert.deepEqual(found('1987-07-12'), ['1987-07-12: a date']);
  assert.deepEqual(found('thequickbrownfoxjumpsoverthelazydog'), ['thequickbrownfoxjumpsoverthelazydog: a famous phrase']);
  assert.deepEqual(found('Welcome2024!'), ['Welcome: a common password', '2024: a year', '!: no known pattern']);
  assert.ok(found('741852963x').some((p) => p.includes('number pad') || p.includes('common password')));
  assert.ok(found('Wilhelmina').some((p) => /name/.test(p)));
});

test('the pieces always add up to the whole password', () => {
  for (const password of [...WEAK, ...LONG_BUT_PREDICTABLE, ...OTHER_LANGUAGES, 'ünï 🔒 cödé', ' ', '--', 'a']) {
    assert.equal(check(password).pieces.map((p) => p.text).join(''), password);
  }
});

test('suggestions fit what was found, and a random password needs none', () => {
  const about = (password) => check(password).suggestions.join(' ');
  assert.match(about('p@ssw0rd'), /common passwords/);
  assert.match(about('azertyuiop'), /keyboard/);
  assert.match(about('Welcome2024!'), /dates and years/);
  assert.deepEqual(check(Password.make(32, Charsets.buildPools({ ...ALL, symbolChars: '#%' }), rng(1))).suggestions.length < 2, true);
});

test('guesses and bits agree, and the same password always gives the same answer', () => {
  for (const password of ['monkey', 'Welcome2024!', 'x']) {
    const { bits, guesses } = check(password);
    assert.ok(Number.isFinite(bits) && bits >= 0);
    assert.ok(Math.abs(Math.log2(guesses) - bits) < 1e-9);
    assert.deepEqual(check(password), check(password));
  }
});

test('the longest input is checked in a moment', () => {
  for (const password of ['P@ssw0rd'.repeat(32), 'aZ3$'.repeat(64), 'a-'.repeat(128)]) assert.ok(check(password).bits < 60, password.slice(0, 8));
});
