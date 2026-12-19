'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Charsets = require('../../assets/js/charsets.js');
const { typeCombinations, TYPES } = require('../helpers/sources.js');

const SYMBOLS = '!@#$%^&*-_+=?';
const FULL = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: SYMBOLS
};
const NO_LOOKALIKES = {
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', // no I, O
  lower: 'abcdefghijkmnopqrstuvwxyz', // no l
  digits: '23456789', // no 0, 1
  symbols: SYMBOLS
};
const ALL = { upper: true, lower: true, digits: true, symbols: true, symbolChars: SYMBOLS, ambiguous: false };

test('every type combination gives one pool per chosen type, in a fixed order', () => {
  for (const ambiguous of [false, true]) {
    for (const options of typeCombinations({ symbolChars: SYMBOLS, ambiguous })) {
      const expected = TYPES.filter((t) => options[t]).map((t) => (ambiguous ? NO_LOOKALIKES : FULL)[t]);
      assert.deepEqual(Charsets.buildPools(options).map((p) => p.join('')), expected, JSON.stringify(options));
    }
  }
});

test('the character sets', () => {
  assert.equal(Charsets.SETS.upper, FULL.upper);
  assert.equal(Charsets.SETS.lower, FULL.lower);
  assert.equal(Charsets.SETS.digits, FULL.digits);
});

test('look-alikes I l 1 O 0 are left out when asked, also from custom symbols', () => {
  const pools = Charsets.buildPools({ ...ALL, symbolChars: 'O0Il1#', ambiguous: true });
  assert.deepEqual(pools.map((p) => p.join('')), [NO_LOOKALIKES.upper, NO_LOOKALIKES.lower, NO_LOOKALIKES.digits, '#']);
  assert.doesNotMatch(pools.flat().join(''), /[Il1O0]/);
  // Other characters that can look alike (o, i, L, 5, S) stay: only these five are filtered.
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbolChars: 'oiLS5|', ambiguous: true })[0], ['o', 'i', 'L', 'S', '5', '|']);
});

test('custom symbols: white space is removed', () => {
  assert.deepEqual(Charsets.symbolPool(' ! ?\t#\n'), ['!', '?', '#']);
  assert.deepEqual(Charsets.symbolPool('   '), []);
  assert.deepEqual(Charsets.symbolPool('  '), []); // no-break space, em space
});

test('custom symbols: repeats count once, first-seen order is kept', () => {
  assert.deepEqual(Charsets.symbolPool('!!?!#?'), ['!', '?', '#']);
});

test('custom symbols: emoji and other characters beyond U+FFFF stay whole', () => {
  assert.deepEqual(Charsets.symbolPool('😀🔒😀'), ['😀', '🔒']);
  assert.deepEqual(Charsets.symbolPool('§€£'), ['§', '€', '£']);
});

test('custom symbols: letters and digits typed as symbols are kept as symbols', () => {
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbolChars: 'a1' }), [['a', '1']]);
});

test('empty pools are dropped', () => {
  assert.deepEqual(Charsets.buildPools({ ...ALL, symbolChars: '  ' }).map((p) => p.length), [26, 26, 10]);
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbolChars: 'O0', ambiguous: true }), []);
  assert.deepEqual(Charsets.buildPools({ ...ALL, upper: false, lower: false, digits: false, symbols: false }), []);
});

test('buildPools returns new arrays each time', () => {
  const a = Charsets.buildPools(ALL);
  a[0].push('!');
  assert.equal(Charsets.buildPools(ALL)[0].length, 26);
});

test('a custom symbol that a chosen type already has counts once, as that type', () => {
  const result = Charsets.analyze({ ...ALL, symbolChars: '#a1Z#' });
  assert.deepEqual(result.pools.map((p) => p.join('')), [FULL.upper, FULL.lower, FULL.digits, '#']);
  assert.deepEqual(result.repeated, ['a', '1', 'Z']);
  // No character is in two pools, for every type combination.
  for (const options of typeCombinations({ symbolChars: 'aZ9#lO', ambiguous: false })) {
    const flat = Charsets.buildPools(options).flat();
    assert.equal(new Set(flat).size, flat.length, JSON.stringify(options));
  }
});

test('a letter typed as a symbol stays a symbol when letters of that case are off', () => {
  const result = Charsets.analyze({ ...ALL, lower: false, symbolChars: 'a#' });
  assert.deepEqual(result.pools.at(-1), ['a', '#']);
  assert.deepEqual(result.repeated, []);
});

test('symbols that are all repeats leave the symbols pool empty, and it is dropped', () => {
  const result = Charsets.analyze({ ...ALL, symbolChars: 'abc' });
  assert.equal(result.pools.length, 3);
  assert.deepEqual(result.repeated, ['a', 'b', 'c']);
});

test('a look-alike left out is not reported as a repeat', () => {
  assert.deepEqual(Charsets.analyze({ ...ALL, symbolChars: 'l#', ambiguous: true }).repeated, []);
});

test('reports when leaving out look-alikes removes every symbol', () => {
  assert.equal(Charsets.analyze({ ...ALL, symbolChars: 'O0', ambiguous: true }).onlyLookalikes, true);
  assert.equal(Charsets.analyze({ ...ALL, symbolChars: 'O0#', ambiguous: true }).onlyLookalikes, false);
  assert.equal(Charsets.analyze({ ...ALL, symbolChars: 'O0', ambiguous: false }).onlyLookalikes, false);
  assert.equal(Charsets.analyze({ ...ALL, symbolChars: '  ', ambiguous: true }).onlyLookalikes, false); // no symbols typed at all
  assert.equal(Charsets.analyze({ ...ALL, symbols: false, symbolChars: 'O0', ambiguous: true }).onlyLookalikes, false);
});

test('a passphrase uses only real symbols: letters and digits of any alphabet are skipped', () => {
  assert.deepEqual(Charsets.passphraseSymbols('#a1 #-é٣😀'), { symbols: ['#', '-', '😀'], skipped: ['a', '1', 'é', '٣'] });
  assert.deepEqual(Charsets.passphraseSymbols('abc'), { symbols: [], skipped: ['a', 'b', 'c'] });
  assert.deepEqual(Charsets.passphraseSymbols(SYMBOLS), { symbols: Array.from(SYMBOLS), skipped: [] });
});
