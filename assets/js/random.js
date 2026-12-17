/*
 * Random: uniform random integers and shuffles. Pure: no DOM.
 *
 * A random source fills a Uint32Array, like crypto.getRandomValues. The page always uses
 * crypto.getRandomValues (the default); tests pass a fixed sequence instead.
 *
 *   const rng = Random.create();   // secure
 *   rng.int(10);                   // 0..9, every value equally likely
 *   rng.shuffle(array);            // Fisher-Yates, in place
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

    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    return { int, shuffle };
  }

  return { create, secureSource };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Random;
