/*
 * Passphrase: random words, with options. Pure: no DOM.
 *
 *   Passphrase.make(words, options, rng)
 *   Passphrase.finish(parts, options, rng)   everything after picking the words
 *   words: the word list, rng: from Random.create().
 *   options:
 *     count   how many words
 *     sep     what goes between the parts, or ''
 *     cap     'none', 'first' (first letter of each word) or 'one' (one random word in capitals)
 *     num     a number: 'none', 'end', or 'between' two random words
 *     digits  how many digits it has, 1 to 4; leading zeros count, so 2 digits are 00 to 99
 *     sym     one symbol: 'none', 'end', or 'between' two random words; after the number when
 *             both land in the same place
 *     symbols what the symbol is picked from (Charsets.passphraseSymbols: no letters or digits,
 *             which could be mistaken for part of a word or of the number)
 *
 * Every random choice is uniform, and different choices always give different texts, so every
 * passphrase is equally likely and Entropy.passphraseBits can count them exactly.
 */
const Passphrase = (function () {
  'use strict';

  function make(words, options, rng) {
    return finish(Array.from({ length: options.count }, () => words[rng.int(words.length)]), options, rng);
  }

  /* Capitals, number, symbol and separator for parts already picked (any words of letters). */
  function finish(picked, options, rng) {
    const { sep, cap = 'none', num = 'none', digits = 2, sym = 'none', symbols = [] } = options;
    const count = picked.length;
    if ((num === 'between' || sym === 'between') && count < 2) throw new RangeError('between needs at least two words');
    let parts = picked;
    if (cap === 'first') parts = parts.map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    if (cap === 'one') {
      const chosen = rng.int(count);
      parts = parts.map((w, i) => (i === chosen ? w.toUpperCase() : w));
    }

    if (num === 'none' && sym === 'none') return parts.join(sep);

    // What follows each word: the last word for 'end', any other word for 'between'.
    const after = parts.map(() => []);
    const place = (where) => after[where === 'between' ? rng.int(count - 1) : count - 1];
    if (num !== 'none') {
      const number = String(rng.int(10 ** digits)).padStart(digits, '0');
      place(num).push(number);
    }
    if (sym !== 'none' && symbols.length > 0) {
      const symbol = symbols[rng.int(symbols.length)];
      place(sym).push(symbol);
    }
    return parts.flatMap((w, i) => [w, ...after[i]]).join(sep);
  }

  return { make, finish };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Passphrase;
