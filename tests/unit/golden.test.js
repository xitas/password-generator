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
const Rules = require('../../assets/js/rules.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const Pin = require('../../assets/js/pin.js');
const Entropy = require('../../assets/js/entropy.js');
const LISTS = { long: require('../../assets/js/wordlists/eff-long.js'), short: require('../../assets/js/wordlists/eff-short.js') };
const { makeSequence } = require('../helpers/sequence.js');
const golden = require('../fixtures/golden.json');


test('every recorded combination is reproduced by the modules', () => {
  assert.equal(golden.combos.length, 297);
  golden.combos.forEach(({ input: c, expected }, i) => {
    const what = `combo ${i}: ${JSON.stringify(c)}`;
    const rng = Random.create(makeSequence(c.seed));
    let value;
    let bits;
    if (c.rulesOn) {
      const { symbols } = Charsets.passphraseSymbols(c.ruleSymbols);
      const pools = {};
      for (const type of Rules.TYPES) [pools[type]] = Charsets.buildPools({ [type]: c[type], symbolChars: symbols.join(''), ambiguous: c.ambiguous });
      const plan = Rules.plan({
        pools, min: c.ruleMin, max: c.ruleMax, startLetter: c.ruleStart, noTwice: c.ruleTwice, unique: c.ruleUnique,
        least: { upper: c.ruleUpper, digits: c.ruleDigits, symbols: c.ruleSymbolsLeast }
      });
      assert.equal(plan.problem, expected.note, what);
      if (plan.problem) {
        assert.equal(expected.text, 'No password can follow these rules.', what);
        return;
      }
      value = Rules.make(plan, rng);
      bits = Entropy.countBits(plan.count);
    } else if (c.mode === 'password') {
      const pools = Charsets.buildPools(c);
      if (pools.length === 0) {
        assert.equal(expected.text, 'Choose at least one character type.', what);
        return;
      }
      value = Password.make(c.length, pools, rng);
      bits = Entropy.passwordBits(c.length, pools);
    } else if (c.mode === 'pronounceable') {
      const options = {
        syllables: Pronounceable.SYLLABLES[c.shape], count: c.syllables, sep: c.prSep, cap: c.prCap, num: c.prNum,
        digits: c.prNumDigits, sym: c.prSym, symbols: Charsets.passphraseSymbols(c.symbolChars).symbols
      };
      value = Pronounceable.make(options, rng, Passphrase.finish);
      bits = Entropy.pronounceableBits(options, Pronounceable.chunkSizes(c.syllables).length);
    } else if (c.mode === 'pin') {
      const options = { length: c.pinLength, avoid: c.pinAvoid, dates: c.pinDates };
      value = Pin.make(options, rng);
      bits = Entropy.countBits(Pin.count(options));
    } else {
      const words = LISTS[c.list];
      const options = { ...c, count: c.words, digits: c.numDigits, symbols: Charsets.passphraseSymbols(c.symbolChars).symbols };
      value = Passphrase.make(words, options, rng);
      bits = Entropy.passphraseBits(words.length, options);
    }
    const strength = Entropy.describe(bits);
    assert.equal(value, expected.text, what);
    assert.equal(String(strength.level), expected.level, what);
    assert.equal(strength.label, expected.label, what);
    assert.equal(strength.bitsText, expected.bits, what);
    assert.deepEqual(Entropy.crackTimes(bits).map((s) => s.time), expected.crack, what);
    assert.equal(expected.segments, strength.level + 1, what);
  });
});
