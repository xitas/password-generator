/*
 * Entropy: how strong a password or passphrase is. Pure: no DOM.
 *
 *   Entropy.passwordBits(length, pools)
 *   Entropy.countBits(count)   for a BigInt number of equally likely results
 *   Each ...Bits has a ...Count: the number of equally likely results, as a BigInt
 *   Entropy.passphraseBits(listSize, options)   options as for Passphrase.make
 *   Entropy.pronounceableBits(options, chunks)   options as for Pronounceable.make
 *   Entropy.describe(bits) -> { level, label, bitsText }
 *   Entropy.crackTimes(bits) -> the SCENARIOS, each with its time, such as 'about 3 days'
 */
const Entropy = (function () {
  'use strict';

  /* Who is guessing, and how many guesses they make per second. Rough, round numbers. */
  const SCENARIOS = Object.freeze([
    {
      id: 'online-limited', rate: 100 / 3600, rateText: '100 per hour', name: 'Online login with limits',
      plain: 'The site slows down or blocks repeated wrong guesses.'
    },
    {
      id: 'online', rate: 10, rateText: '10 per second', name: 'Online login without limits',
      plain: 'The site lets anyone keep guessing.'
    },
    {
      id: 'slow-hash', rate: 1e4, rateText: '10,000 per second', name: 'Stolen database, slow hashing',
      plain: 'The site stored passwords well, with bcrypt, scrypt or Argon2.'
    },
    {
      id: 'fast-hash', rate: 1e10, rateText: '10 billion per second', name: 'Stolen database, fast hashing',
      plain: 'The site stored passwords badly, such as with unsalted SHA-1 or MD5.'
    },
    {
      id: 'very-large', rate: 1e12, rateText: '1 trillion per second', name: 'Very large attacker',
      plain: 'Someone with a huge number of machines, such as a government.'
    }
  ].map(Object.freeze));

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
    return countBits(passwordCount(length, pools));
  }

  function passwordCount(length, pools) {
    const sizes = pools.map((p) => p.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    if (total === 0) return 0n;
    let count = 0n;
    for (let subset = 0; subset < 1 << sizes.length; subset++) {
      let left = total;
      let sign = 1n;
      sizes.forEach((s, i) => { if (subset & (1 << i)) { left -= s; sign = -sign; } });
      count += sign * BigInt(left) ** BigInt(length);
    }
    return count;
  }

  /*
   * Exact: log2 of the number of passphrases Passphrase.make can give with these options. Each
   * random choice multiplies the number, because different choices always give different texts.
   */
  function passphraseBits(listSize, options) {
    return countBits(passphraseCount(listSize, options));
  }

  function passphraseCount(listSize, options) {
    return BigInt(listSize) ** BigInt(options.count) * finishes(options);
  }

  /* log2 of a number of equally likely results. */
  function countBits(count) {
    return count > 0n ? log2Big(count) : 0;
  }

  /* Exact, as above: log2 of the number of results of Pronounceable.make, with its number of chunks. */
  function pronounceableBits(options, chunks) {
    return countBits(pronounceableCount(options, chunks));
  }

  function pronounceableCount(options, chunks) {
    return BigInt(options.syllables.length) ** BigInt(options.count) * finishes({ ...options, count: chunks });
  }

  /* In how many ways Passphrase.finish can finish options.count parts. */
  function finishes(options) {
    const { count: wordCount, cap = 'none', num = 'none', digits = 2, sym = 'none', symbols = [] } = options;
    let total = 1n;
    if (cap === 'one') total *= BigInt(wordCount); // which word
    if (num !== 'none') total *= 10n ** BigInt(digits);
    if (num === 'between') total *= BigInt(wordCount - 1); // which gap
    if (sym !== 'none' && symbols.length > 0) {
      total *= BigInt(symbols.length);
      if (sym === 'between') total *= BigInt(wordCount - 1);
    }
    return total;
  }

  function level(bits) {
    return LEVELS.findIndex((l) => bits < l.max);
  }

  /* "1 minute", "2 minutes". */
  function count(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  const YEAR = 31557600; // 365.25 days
  const UNITS = [
    { size: 1, one: 'second', many: 'seconds' },
    { size: 60, one: 'minute', many: 'minutes' },
    { size: 3600, one: 'hour', many: 'hours' },
    { size: 86400, one: 'day', many: 'days' },
    { size: YEAR, one: 'year', many: 'years' },
    { size: 1e3 * YEAR, one: 'thousand years', many: 'thousand years' },
    { size: 1e6 * YEAR, one: 'million years', many: 'million years' },
    { size: 1e9 * YEAR, one: 'billion years', many: 'billion years' }
  ];
  const TRILLION_YEARS = 1e12 * YEAR;

  /*
   * Rounded in the largest unit that fits. A value that rounds up to a whole next unit is
   * said in that unit: 59.7 seconds is "1 minute", never "60 seconds"; 364.8 days is "1 year".
   */
  function describeTime(bits, guessesPerSecond) {
    const seconds = Math.pow(2, bits - 1) / guessesPerSecond; // on average half the space is searched
    if (seconds < 1) return 'less than a second';
    let i = UNITS.length - 1;
    while (i > 0 && seconds < UNITS[i].size) i--;
    let n = Math.round(seconds / UNITS[i].size);
    const next = i + 1 < UNITS.length ? UNITS[i + 1].size : TRILLION_YEARS;
    if (n >= Math.floor(next / UNITS[i].size)) {
      if (i + 1 === UNITS.length) return 'trillions of years or more';
      i++;
      n = 1;
    }
    return count(n, UNITS[i].one, UNITS[i].many);
  }

  /* A number of guesses in words: "about 840 guesses", "about 12 million guesses", "about 10^23 guesses". */
  function describeGuesses(guesses) {
    const exponent = Math.round(Math.log10(guesses));
    if (exponent >= 15) return `about 10^${exponent} guesses`; // small raised digits can't be read at this size
    const rounded = Number(Math.max(1, guesses).toPrecision(2));
    const [size, name] = [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1, '']].find(([s]) => rounded >= s);
    return `about ${(rounded / size).toLocaleString('en-US')}${name} ${rounded === 1 ? 'guess' : 'guesses'}`;
  }

  /* Everything the strength meter shows for a number of bits. */
  function describe(bits) {
    // The level comes from the same rounded number that is shown, so they always agree:
    // 59.54 bits shows as 60 and is Good, like 60.
    const lvl = level(Math.round(bits));
    return {
      level: lvl,
      label: LEVELS[lvl].label,
      bitsText: count(Math.round(bits), 'bit', 'bits') + ' of entropy'
    };
  }

  /* The average time to crack in every scenario. */
  function crackTimes(bits) {
    return SCENARIOS.map((scenario) => {
      const time = describeTime(bits, scenario.rate);
      // "about" only before an amount: not before "less than a second" or "trillions of years or more".
      return { ...scenario, time: (/^\d/.test(time) ? 'about ' : '') + time };
    });
  }

  return { SCENARIOS, LEVELS, countBits, finishes,
    passwordCount, passwordBits, passphraseCount, passphraseBits, pronounceableCount, pronounceableBits, level, describeTime, describeGuesses, describe, crackTimes };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Entropy;
