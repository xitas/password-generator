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

test('the word list gives at least 12.9 bits per word (7776 words, like a diceware list)', {
  todo: 'Known bug: the word list is small (666 words, about 9.4 bits each)'
}, () => {
  assert.ok(words.length >= 7776, `${words.length} words, ${Math.log2(words.length).toFixed(1)} bits each`);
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
