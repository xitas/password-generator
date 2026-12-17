/*
 * Password: random passwords from character pools. Pure: no DOM.
 *
 *   Password.make(length, pools, rng)
 *   pools: arrays of characters (from Charsets.buildPools), rng: from Random.create().
 */
const Password = (function () {
  'use strict';

  /* One character from every chosen type, the rest from all of them, then shuffled. */
  function make(length, pools, rng) {
    const all = [].concat(...pools);
    const chars = pools.map((p) => p[rng.int(p.length)]);
    while (chars.length < length) chars.push(all[rng.int(all.length)]);
    return rng.shuffle(chars).join('');
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Password;
