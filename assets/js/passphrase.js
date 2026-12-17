/*
 * Passphrase: random words joined by a separator. Pure: no DOM.
 *
 *   Passphrase.make(words, count, sep, capitalize, withNumber, rng)
 *   words: the word list, rng: from Random.create(). withNumber adds 0 to 99 at the end.
 */
const Passphrase = (function () {
  'use strict';

  function make(words, count, sep, capitalize, withNumber, rng) {
    const picked = [];
    for (let i = 0; i < count; i++) {
      let w = words[rng.int(words.length)];
      if (capitalize) w = w.charAt(0).toUpperCase() + w.slice(1);
      picked.push(w);
    }
    if (withNumber) picked.push(String(rng.int(100)));
    return picked.join(sep);
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Passphrase;
