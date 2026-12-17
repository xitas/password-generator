/*
 * Charsets: the character sets a password draws from. Pure: no DOM.
 *
 *   Charsets.buildPools({ upper, lower, digits, symbols, symbolChars, ambiguous })
 *   returns one array of characters per chosen type, leaving out empty ones.
 */
const Charsets = (function () {
  'use strict';

  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789'
  };
  const LOOKALIKES = /[Il1O0]/g;

  /* The custom symbols, without white space or repeats. */
  function symbolPool(symbolChars) {
    return Array.from(new Set(Array.from(symbolChars.replace(/\s/g, ''))));
  }

  function buildPools(options) {
    const pools = [];
    if (options.upper) pools.push(Array.from(SETS.upper));
    if (options.lower) pools.push(Array.from(SETS.lower));
    if (options.digits) pools.push(Array.from(SETS.digits));
    if (options.symbols) pools.push(symbolPool(options.symbolChars));
    return pools
      .map((p) => (options.ambiguous ? p.filter((c) => !c.match(LOOKALIKES)) : p))
      .filter((p) => p.length > 0);
  }

  return { SETS, LOOKALIKES, symbolPool, buildPools };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Charsets;
