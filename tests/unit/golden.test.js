'use strict';

/*
 * The pure modules give exactly what the original page showed (tests/fixtures/golden.json),
 * for the same fixed random sequence. The browser suite checks the page itself.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Charsets = require('../../assets/js/charsets.js');
const Password = require('../../assets/js/password.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Entropy = require('../../assets/js/entropy.js');
const words = require('../../assets/js/wordlists/current.js');
const { makeSequence } = require('../helpers/sequence.js');
const golden = require('../fixtures/golden.json');

const textOf = (html) => html.replace(/<[^>]*>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

test('every recorded combination is reproduced by the modules', () => {
  assert.equal(golden.combos.length, 200);
  golden.combos.forEach(({ input: c, expected }, i) => {
    const what = `combo ${i}: ${JSON.stringify(c)}`;
    const rng = Random.create(makeSequence(c.seed));
    let value;
    let bits;
    if (c.mode === 'password') {
      const pools = Charsets.buildPools(c);
      if (pools.length === 0) {
        assert.equal(expected.outputHTML, '<span class="ph">Choose at least one character type.</span>', what);
        return;
      }
      value = Password.make(c.length, pools, rng);
      bits = Entropy.passwordBits(c.length, pools);
    } else {
      value = Passphrase.make(words, c.words, c.sep, c.cap, c.num, rng);
      bits = Entropy.passphraseBits(c.words, words.length, c.num);
    }
    const strength = Entropy.describe(bits);
    assert.equal(value, textOf(expected.outputHTML), what);
    assert.equal(String(strength.level), expected.level, what);
    assert.equal(strength.label, expected.label, what);
    assert.equal(strength.bitsText, expected.bits, what);
    assert.equal(strength.crackText, expected.crack, what);
    assert.ok(Math.abs(strength.meterPercent - parseFloat(expected.meter)) < 0.0005, what);
  });
});
