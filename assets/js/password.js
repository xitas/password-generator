/*
 * Password: random passwords from character pools. Pure: no DOM.
 *
 *   Password.make(length, pools, rng)
 *   pools: arrays of characters, one per chosen type, with no character in two pools
 *   (from Charsets.buildPools); rng: from Random.create().
 *
 * Every character is drawn uniformly from all the pools together; a password that misses a
 * chosen type is thrown away and drawn again. So every password that has every chosen type is
 * equally likely, and Entropy.passwordBits can count them exactly.
 */
const Password = (function () {
  'use strict';

  function make(length, pools, rng) {
    if (length < pools.length) throw new RangeError('a password must be at least as long as the number of types');
    const all = [...new Set(pools.flat())];
    const poolOf = new Map();
    pools.forEach((pool, i) => pool.forEach((c) => poolOf.set(c, i)));
    for (;;) {
      const chars = [];
      const seen = new Set();
      for (let i = 0; i < length; i++) {
        const c = all[rng.int(all.length)];
        chars.push(c);
        seen.add(poolOf.get(c));
      }
      if (seen.size === pools.length) return chars.join('');
    }
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Password;
