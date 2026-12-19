/*
 * Random: uniform random integers. Pure: no DOM.
 *
 * A random source fills a Uint32Array, like crypto.getRandomValues. The page always uses
 * crypto.getRandomValues (the default); tests pass a fixed sequence instead.
 *
 *   const rng = Random.create();   // secure
 *   rng.int(10);                   // 0..9, every value equally likely
 *   rng.big(10n ** 50n);           // the same for a BigInt of any size
 */
const Random = (function () {
  'use strict';

  function secureSource(buf) {
    return crypto.getRandomValues(buf);
  }

  function create(source = secureSource) {
    /* Uniform integer in [0, max) from the random source, without modulo bias. */
    function int(max) {
      const limit = Math.floor(0x100000000 / max) * max;
      const buf = new Uint32Array(1);
      do { source(buf); } while (buf[0] >= limit);
      return buf[0] % max;
    }

    /* Uniform BigInt in [0, max): just enough random bits, drawn again when they reach max. */
    function big(max) {
      if (max < 1n) throw new RangeError('max must be at least 1');
      const bits = max === 1n ? 0 : (max - 1n).toString(2).length;
      const words = Math.ceil(bits / 32);
      const buf = new Uint32Array(1);
      for (;;) {
        let value = 0n;
        for (let i = 0; i < words; i++) {
          source(buf);
          value = (value << 32n) | BigInt(buf[0]);
        }
        value >>= BigInt(words * 32 - bits);
        if (value < max) return value;
      }
    }

    return { int, big };
  }

  return { create, secureSource };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Random;
