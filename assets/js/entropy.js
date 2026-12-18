/*
 * Entropy: how strong a password or passphrase is. Pure: no DOM.
 *
 *   Entropy.passwordBits(length, pools)
 *   Entropy.passphraseBits(wordCount, listSize, withNumber)
 *   Entropy.describe(bits) -> { level, label, bitsText, crackText }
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

  /* log2 of a BigInt, accurate to about 1e-15 relative. */
  function log2Big(n) {
    const bits = n.toString(2).length;
    if (bits <= 52) return Math.log2(Number(n));
    return Math.log2(Number(n >> BigInt(bits - 52))) + (bits - 52);
  }

  /*
   * Exact: log2 of the number of passwords of this length that use every pool, which
   * Password.make picks from uniformly. Counted by inclusion-exclusion: all strings, minus
   * those missing one pool, plus those missing two, and so on. Pools must not share characters.
   */
  function passwordBits(length, pools) {
    const sizes = pools.map((p) => p.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    if (total === 0) return 0;
    let count = 0n;
    for (let subset = 0; subset < 1 << sizes.length; subset++) {
      let left = total;
      let sign = 1n;
      sizes.forEach((s, i) => { if (subset & (1 << i)) { left -= s; sign = -sign; } });
      count += sign * BigInt(left) ** BigInt(length);
    }
    return count > 0n ? log2Big(count) : 0;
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

  /* "1 minute", "2 minutes". */
  function count(n, one, many) {
    return n.toLocaleString() + ' ' + (n === 1 ? one : many);
  }

  function describeTime(bits) {
    const seconds = Math.pow(2, bits - 1) / GUESSES_PER_SECOND; // on average half the space is searched
    if (seconds < 1) return 'less than a second';
    if (seconds < 60) return count(Math.round(seconds), 'second', 'seconds');
    if (seconds < 3600) return count(Math.round(seconds / 60), 'minute', 'minutes');
    if (seconds < 86400) return count(Math.round(seconds / 3600), 'hour', 'hours');
    const years = seconds / 31557600;
    if (years < 1) return count(Math.round(seconds / 86400), 'day', 'days');
    if (years < 1000) return count(Math.round(years), 'year', 'years');
    if (years < 1e6) return Math.round(years / 1e3).toLocaleString() + ' thousand years';
    if (years < 1e9) return Math.round(years / 1e6).toLocaleString() + ' million years';
    if (years < 1e12) return Math.round(years / 1e9).toLocaleString() + ' billion years';
    return 'trillions of years or more';
  }

  /* Everything the strength meter shows for a number of bits. */
  function describe(bits) {
    const lvl = level(bits);
    const time = describeTime(bits);
    return {
      level: lvl,
      label: LEVELS[lvl].label,
      bitsText: count(Math.round(bits), 'bit', 'bits') + ' of entropy',
      crackText: 'Time to crack: ' + (time === 'less than a second' ? '' : 'about ') + time + ', at 10 billion guesses per second.'
    };
  }

  return { GUESSES_PER_SECOND, LEVELS, passwordBits, passphraseBits, level, describeTime, describe };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Entropy;
