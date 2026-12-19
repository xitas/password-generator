'use strict';

/* Every syllable, and every whole result, comes up equally often. 2-minute timeout each. */
const test = require('node:test');
const Random = require('../../assets/js/random.js');
const Passphrase = require('../../assets/js/passphrase.js');
const Pronounceable = require('../../assets/js/pronounceable.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { everyOutcome } = require('../helpers/sources.js');
const { checkWords, eachOf } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };

for (const [name, syllables] of Object.entries(Pronounceable.SYLLABLES)) {
  test(`${name}: every syllable equally often, read back from the text`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    const make = () => Pronounceable.make({ syllables, count: 12, sep: ' ' }, rng, Passphrase.finish);
    // A last consonant is one that another consonant or the end of the chunk follows.
    checkWords(eachOf(() => make().match(/[^aeiou ][aeiou](?:[^aeiou ](?![aeiou]))?/g)), syllables, 6000000);
  });
}

test('whole results: every possible one equally often, with every option on', TIMEOUT, () => {
  const options = { syllables: ['ba', 'bak', 'ka'], count: 4, sep: '-', cap: 'one', num: 'between', digits: 1, sym: 'end', symbols: ['-', '#'] };
  const make = (rng) => Pronounceable.make(options, rng, Passphrase.finish);
  const all = everyOutcome(make).map((o) => o.text); // 3,240 of them
  const rng = Random.create(bufferedSecureSource());
  checkWords(() => make(rng), all, 3000000);
});
