/*
 * Passphrase: random words, with options. Pure: no DOM.
 *
 *   Passphrase.make(words, options, rng)
 *   words: the word list, rng: from Random.create().
 *   options:
 *     count   how many words
 *     sep     what goes between the parts, or ''
 *     cap     'none', 'first' (first letter of each word) or 'one' (one random word in capitals)
 *     num     true adds 0 to 99 at the end
 *
 * Every random choice is uniform, and different choices always give different texts, so every
 * passphrase is equally likely and Entropy.passphraseBits can count them exactly.
 */
const Passphrase = (function () {
  'use strict';

  function make(words, options, rng) {
    const { count, sep, cap = 'none', num = false } = options;
    let parts = Array.from({ length: count }, () => words[rng.int(words.length)]);
    if (cap === 'first') parts = parts.map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    if (cap === 'one') {
      const i = rng.int(count);
      parts[i] = parts[i].toUpperCase();
    }
    if (num) parts.push(String(rng.int(100)));
    return parts.join(sep);
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Passphrase;
