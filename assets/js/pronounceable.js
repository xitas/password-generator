/*
 * Pronounceable: passwords made of syllables, such as bakomi-tefuro-42. Pure: no DOM.
 *
 *   Pronounceable.make(options, rng, finish)
 *   options: { syllables: one of SYLLABLES, count: how many, and sep, cap, num, digits, sym and
 *   symbols as for Passphrase.make, for chunks instead of words }
 *   finish: Passphrase.finish, which adds those to the chunks
 *   Pronounceable.chunkSizes(count)   syllables per chunk: threes, and twos where needed
 *
 * Every syllable starts with a consonant and has one vowel, so a text can be split into
 * syllables in only one way: a consonant after a vowel ends its syllable when another consonant
 * or the end follows, and starts the next one otherwise. Different picks therefore always give
 * different texts, and every result is equally likely.
 */
const Pronounceable = (function () {
  'use strict';

  const VOWELS = Array.from('aeiou');
  const FIRST = Array.from('bdfghjklmnprstvwz'); // no c, q, x or y: they can be said in several ways
  const LAST = Array.from('klmnprst'); // easy to say before any other consonant

  const simple = FIRST.flatMap((c) => VOWELS.map((v) => c + v));
  const SYLLABLES = Object.freeze({
    simple: Object.freeze(simple),
    mixed: Object.freeze(simple.concat(simple.flatMap((s) => LAST.map((c) => s + c))))
  });

  function chunkSizes(count) {
    const sizes = new Array(Math.floor(count / 3)).fill(3);
    if (count % 3 === 2) sizes.push(2);
    if (count % 3 === 1) sizes.splice(-1, 1, 2, 2); // 3 + 1 becomes 2 + 2
    return sizes;
  }

  function make(options, rng, finish) {
    const chunks = chunkSizes(options.count).map((size) => (
      Array.from({ length: size }, () => options.syllables[rng.int(options.syllables.length)]).join('')
    ));
    return finish(chunks, options, rng);
  }

  return { SYLLABLES, chunkSizes, make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pronounceable;
