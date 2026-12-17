'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const words = require('../../assets/js/wordlists/current.js');

test('current word list: 666 lowercase words, no repeats', () => {
  assert.equal(words.length, 666);
  assert.equal(new Set(words).size, words.length);
  for (const w of words) assert.match(w, /^[a-z]+$/);
  assert.equal(words[0], 'able');
  assert.equal(words[words.length - 1], 'zone');
});
