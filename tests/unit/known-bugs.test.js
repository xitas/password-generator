'use strict';

/*
 * Known bugs, recorded as todo tests: each one fails because of its bug. node:test reports a
 * failing todo test without failing the run. When a bug is fixed its test starts to pass:
 * then drop the todo and move the test next to the module's other tests.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const words = require('../../assets/js/wordlists/current.js');

test('the word list gives at least 12.9 bits per word (7776 words, like a diceware list)', {
  todo: 'Known bug: the word list is small (666 words, about 9.4 bits each)'
}, () => {
  assert.ok(words.length >= 7776, `${words.length} words, ${Math.log2(words.length).toFixed(1)} bits each`);
});
