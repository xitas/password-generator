/*
 * Random: uniform random integers. Pure: no DOM.
 *
 * A random source fills a Uint32Array, like crypto.getRandomValues. The page always uses
 * crypto.getRandomValues (the default); tests pass a fixed sequence instead.
 *
 *   const rng = Random.create();   // secure
 *   rng.int(10);                   // 0..9, every value equally likely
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

    return { int };
  }

  return { create, secureSource };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Random;
