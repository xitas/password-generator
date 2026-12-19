/*
 * Charsets: the character sets a password draws from. Pure: no DOM.
 *
 *   Charsets.analyze({ upper, lower, digits, symbols, symbolChars, ambiguous })
 *     -> { pools, repeated, onlyLookalikes }
 *   pools: one array of characters per chosen type, leaving out empty ones. No character is
 *   in two pools: a custom symbol that a chosen type already has counts once, as that type,
 *   and is listed in repeated. onlyLookalikes: leaving out look-alikes removed every symbol.
 *   Charsets.buildPools(options) is analyze(options).pools.
 *   Charsets.passphraseSymbols(symbolChars) -> { symbols, skipped }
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

  /* The custom symbols a passphrase can use, and the ones it can't: letters and digits. */
  function passphraseSymbols(symbolChars) {
    const typed = symbolPool(symbolChars);
    const isSymbol = (c) => !/[\p{L}\p{N}]/u.test(c);
    return { symbols: typed.filter(isSymbol), skipped: typed.filter((c) => !isSymbol(c)) };
  }

  function analyze(options) {
    const keep = (chars) => (options.ambiguous ? chars.filter((c) => !c.match(LOOKALIKES)) : chars);
    const pools = [];
    for (const type of ['upper', 'lower', 'digits']) {
      if (options[type]) pools.push(keep(Array.from(SETS[type])));
    }
    let repeated = [];
    let onlyLookalikes = false;
    if (options.symbols) {
      const taken = new Set(pools.flat());
      const typed = symbolPool(options.symbolChars);
      const symbols = keep(typed);
      onlyLookalikes = typed.length > 0 && symbols.length === 0;
      repeated = symbols.filter((c) => taken.has(c));
      pools.push(symbols.filter((c) => !taken.has(c)));
    }
    return { pools: pools.filter((p) => p.length > 0), repeated, onlyLookalikes };
  }

  function buildPools(options) {
    return analyze(options).pools;
  }

  return { SETS, LOOKALIKES, symbolPool, passphraseSymbols, analyze, buildPools };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Charsets;
