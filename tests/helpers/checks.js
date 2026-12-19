'use strict';

/*
 * Uniformity checks shared by the quick samples (npm test, fixed sequence), the full runs
 * (test:slow, secure source) and the power tests (biased generators that must fail).
 * Each check throws when a chi-square statistic is over its limit (see stats.js).
 */
const { ALPHA, chiSquare, chiSquareUniform, assertFair } = require('./stats.js');

/* rng.int(max) gives every value equally often. Large ranges are grouped into 1000 equal bins. */
function checkInt(rng, max, n) {
  const bins = Math.min(max, 1000);
  const counts = new Array(bins).fill(0);
  for (let i = 0; i < n; i++) counts[Math.floor(rng.int(max) * bins / max)]++;
  assertFair(chiSquareUniform(counts), `int(${max})`);
}

/* rng.big(max) gives every value equally often, seen in up to 1000 equal bins. */
function checkBig(rng, max, n) {
  const bins = max < 1000n ? Number(max) : 1000;
  const counts = new Array(bins).fill(0);
  for (let i = 0; i < n; i++) counts[Number(rng.big(max) * BigInt(bins) / max)]++;
  assertFair(chiSquareUniform(counts), `big(${max})`);
}

/* Counts, for passwords from make(), how often each character appears at each position. */
function countPositions(make, length, n) {
  const counts = new Map();
  for (let i = 0; i < n; i++) {
    const chars = Array.from(make());
    if (chars.length !== length) throw new Error(`length ${chars.length}, expected ${length}`);
    chars.forEach((ch, pos) => {
      if (!counts.has(ch)) counts.set(ch, new Array(length).fill(0));
      counts.get(ch)[pos]++;
    });
  }
  return counts;
}

/* Number of strings of the given length over the pools that use every pool (inclusion-exclusion). */
function countValid(sizes, length) {
  const total = sizes.reduce((a, b) => a + b, 0);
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
 * If every valid password (one that uses every pool) is equally likely, the chance that a given
 * position holds a given character c of pool i is N_i / N, where N counts valid passwords and
 * N_i counts the ways to fill the other positions so that every pool but i is used.
 * Returns that chance for one character of each pool. With one pool, or very long passwords,
 * it is 1 / (all characters); with pools of different sizes, characters of small pools are
 * a little more likely, because passwords that miss a small pool are the ones thrown away.
 */
function cellProbabilities(pools, length) {
  const sizes = pools.map((p) => p.length);
  const valid = countValid(sizes, length);
  return sizes.map((_, i) => {
    const others = sizes.filter((__, j) => j !== i);
    const rest = sizes[i] + others.reduce((a, b) => a + b, 0);
    // Fill length - 1 positions from all characters, using every pool other than i.
    let count = 0n;
    for (let subset = 0; subset < 1 << others.length; subset++) {
      let left = rest;
      let sign = 1n;
      others.forEach((s, j) => { if (subset & (1 << j)) { left -= s; sign = -sign; } });
      count += sign * BigInt(left) ** BigInt(length - 1);
    }
    return Number((count * 10n ** 18n) / valid) / 1e18;
  });
}

/*
 * Passwords from make() are uniform over all valid passwords, seen position by position:
 * at every position, each character comes up as often as cellProbabilities predicts.
 * One chi-square test per position (each password gives one sample per position); the
 * false-alarm rate 1e-6 is shared out between the positions.
 */
function checkPositions(make, pools, length, n, what) {
  const counts = countPositions(make, length, n);
  const chars = pools.flat();
  const known = new Set(chars);
  for (const ch of counts.keys()) {
    if (!known.has(ch)) throw new Error(`${what}: unexpected character ${ch}`);
  }
  const perPool = cellProbabilities(pools, length);
  const probabilities = pools.flatMap((pool, i) => pool.map(() => perPool[i]));
  const zeros = new Array(length).fill(0);
  for (let pos = 0; pos < length; pos++) {
    const cells = chars.map((ch) => (counts.get(ch) || zeros)[pos]);
    assertFair(chiSquare(cells, probabilities, ALPHA / length), `${what}: characters at position ${pos + 1}`);
  }
}

/*
 * Whole passwords: make() gives every valid password equally often. Only for small
 * alphabets, where every valid password can be listed.
 */
function checkWholePasswords(make, pools, length, n, what) {
  const chars = pools.flat();
  const poolOf = new Map();
  pools.forEach((pool, i) => pool.forEach((c) => poolOf.set(c, i)));
  const valid = [];
  const build = (prefix) => {
    if (prefix.length === length) {
      if (new Set(prefix.map((c) => poolOf.get(c))).size === pools.length) valid.push(prefix.join(''));
      return;
    }
    for (const c of chars) build(prefix.concat(c));
  };
  build([]);
  if (BigInt(valid.length) !== countValid(pools.map((p) => p.length), length)) throw new Error('count mismatch');
  const index = new Map(valid.map((v, i) => [v, i]));
  const counts = new Array(valid.length).fill(0);
  for (let i = 0; i < n; i++) {
    const pw = make();
    if (!index.has(pw)) throw new Error(`${what}: ${pw} is not a valid password`);
    counts[index.get(pw)]++;
  }
  assertFair(chiSquareUniform(counts), `${what}: ${valid.length} passwords`);
}

/* Turns a function that returns an array into one that hands out its items one at a time. */
function eachOf(makeArray) {
  let items = [];
  let next = 0;
  return () => {
    if (next === items.length) {
      items = makeArray();
      next = 0;
    }
    return items[next++];
  };
}

/* pick() returns one word of `words`; every word must come up equally often. */
function checkWords(pick, words, n) {
  const distinct = [...new Set(words)];
  const index = new Map(distinct.map((w, i) => [w, i]));
  const counts = new Array(distinct.length).fill(0);
  for (let i = 0; i < n; i++) {
    const w = pick();
    if (!index.has(w)) throw new Error(`unexpected word ${w}`);
    counts[index.get(w)]++;
  }
  assertFair(chiSquareUniform(counts), `words (${distinct.length})`);
}

module.exports = { checkInt, checkBig, checkPositions, checkWholePasswords, checkWords, eachOf, countPositions, countValid, cellProbabilities };
