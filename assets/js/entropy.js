/*
 * Entropy: how strong a password or passphrase is. Pure: no DOM.
 *
 *   Entropy.passwordBits(length, pools)
 *   Entropy.passphraseBits(wordCount, listSize, withNumber)
 *   Entropy.describe(bits) -> { level, label, bitsText, meterPercent, crackText }
 */
const Entropy = (function () {
  'use strict';

  const GUESSES_PER_SECOND = 1e10; // an attacker with fast hardware and a leaked hash

  const LEVELS = [
    { max: 28, label: 'Very weak' },
    { max: 40, label: 'Weak' },
    { max: 60, label: 'Fair' },
    { max: 80, label: 'Good' },
    { max: 100, label: 'Strong' },
    { max: Infinity, label: 'Excellent' }
  ];

  /* length × log2(number of different characters); 0 when only one character is possible. */
  function passwordBits(length, pools) {
    const size = new Set([].concat(...pools)).size;
    return size > 1 ? length * Math.log2(size) : 0;
  }

  /* words × log2(list size), plus log2(100) for the number. */
  function passphraseBits(wordCount, listSize, withNumber) {
    let bits = wordCount * Math.log2(listSize);
    if (withNumber) bits += Math.log2(100);
    return bits;
  }

  function level(bits) {
    return LEVELS.findIndex((l) => bits < l.max);
  }

  function describeTime(bits) {
    const seconds = Math.pow(2, bits - 1) / GUESSES_PER_SECOND; // on average half the space is searched
    if (seconds < 1) return 'less than a second';
    if (seconds < 60) return Math.round(seconds) + ' seconds';
    if (seconds < 3600) return Math.round(seconds / 60) + ' minutes';
    if (seconds < 86400) return Math.round(seconds / 3600) + ' hours';
    const years = seconds / 31557600;
    if (years < 1) return Math.round(seconds / 86400) + ' days';
    if (years < 1000) return Math.round(years).toLocaleString() + ' years';
    if (years < 1e6) return Math.round(years / 1e3).toLocaleString() + ' thousand years';
    if (years < 1e9) return Math.round(years / 1e6).toLocaleString() + ' million years';
    if (years < 1e12) return Math.round(years / 1e9).toLocaleString() + ' billion years';
    return 'trillions of years or more';
  }

  /* Everything the strength meter shows for a number of bits. */
  function describe(bits) {
    const lvl = level(bits);
    return {
      level: lvl,
      label: LEVELS[lvl].label,
      bitsText: Math.round(bits) + ' bits of entropy',
      meterPercent: Math.min(bits / 128, 1) * 100,
      crackText: 'Time to crack: about ' + describeTime(bits) + ', at 10 billion guesses per second.'
    };
  }

  return { GUESSES_PER_SECOND, LEVELS, passwordBits, passphraseBits, level, describeTime, describe };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Entropy;
