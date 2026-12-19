'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { LISTS } = require('../../tools/build-wordlists.js');

/* EFF numbers its words with dice: 11111, 11112, ... 66666. */
function dice(index, rolls) {
  let s = '';
  for (let k = 0; k < rolls; k++) {
    s = (index % 6 + 1) + s;
    index = Math.floor(index / 6);
  }
  return s;
}

for (const { out, name, count, sha256 } of LISTS) {
  const words = require(`../../assets/js/wordlists/${out}`);

  test(`${name}: exactly ${count} words, no repeats, lowercase`, () => {
    assert.equal(words.length, count);
    assert.equal(new Set(words).size, count);
    for (const w of words) assert.match(w, /^[a-z]+(-[a-z]+)?$/); // four have a hyphen, such as yo-yo
  });

  test(`${name}: is EFF's official file, word for word`, () => {
    // With the dice numbers put back, the words give EFF's file byte for byte.
    const rolls = Math.round(Math.log(count) / Math.log(6));
    const file = words.map((w, i) => `${dice(i, rolls)}\t${w}\n`).join('');
    assert.equal(crypto.createHash('sha256').update(file).digest('hex'), sha256);
  });
}

test('the default word list gives at least 12.9 bits per word (7776 words, like a diceware list)', () => {
  const words = require('../../assets/js/wordlists/eff-long.js');
  assert.ok(words.length >= 7776, `${words.length} words, ${Math.log2(words.length).toFixed(1)} bits each`);
});
