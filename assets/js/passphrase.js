/*
 * Passphrase: random words, with options. Pure: no DOM.
 *
 *   Passphrase.make(words, options, rng)
 *   words: the word list, rng: from Random.create().
 *   options:
 *     count   how many words
 *     sep     what goes between the parts, or ''
 *     cap     'none', 'first' (first letter of each word) or 'one' (one random word in capitals)
 *     num     a number: 'none', 'end', or 'between' two random words
 *     digits  how many digits it has, 1 to 4; leading zeros count, so 2 digits are 00 to 99
 *
 * Every random choice is uniform, and different choices always give different texts, so every
 * passphrase is equally likely and Entropy.passphraseBits can count them exactly.
 */
const Passphrase = (function () {
  'use strict';

  function make(words, options, rng) {
    const { count, sep, cap = 'none', num = 'none', digits = 2 } = options;
    if (num === 'between' && count < 2) throw new RangeError('between needs at least two words');
    let parts = Array.from({ length: count }, () => words[rng.int(words.length)]);
    if (cap === 'first') parts = parts.map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    if (cap === 'one') {
      const i = rng.int(count);
      parts[i] = parts[i].toUpperCase();
    }

    // What follows each word: the last word for 'end', any other word for 'between'.
    const after = parts.map(() => []);
    if (num !== 'none') {
      const number = String(rng.int(10 ** digits)).padStart(digits, '0');
      after[num === 'between' ? rng.int(count - 1) : count - 1].push(number);
    }
    return parts.flatMap((w, i) => [w, ...after[i]]).join(sep);
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Passphrase;
