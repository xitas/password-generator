'use strict';

/*
 * Uniformity checks shared by the quick samples (npm test, fixed sequence), the full runs
 * (test:slow, secure source) and the power tests (biased generators that must fail).
 * Each check throws when a chi-square statistic is over its limit (see stats.js).
 */
const { chiSquareUniform, chiSquareHomogeneity, assertFair } = require('./stats.js');

/* rng.int(max) gives every value equally often. Large ranges are grouped into 1000 equal bins. */
function checkInt(rng, max, n) {
  const bins = Math.min(max, 1000);
  const counts = new Array(bins).fill(0);
  for (let i = 0; i < n; i++) counts[Math.floor(rng.int(max) * bins / max)]++;
  assertFair(chiSquareUniform(counts), `int(${max})`);
}

/* shuffle(array) gives every order of `size` items equally often. */
function checkShuffle(shuffle, size, n) {
  const index = new Map();
  for (let i = 0; i < n; i++) {
    const key = shuffle(Array.from({ length: size }, (_, k) => k)).join(',');
    index.set(key, (index.get(key) || 0) + 1);
  }
  let orders = 1;
  for (let k = 2; k <= size; k++) orders *= k;
  if (index.size !== orders) throw new Error(`shuffle of ${size}: ${index.size} of ${orders} orders seen`);
  assertFair(chiSquareUniform(Array.from(index.values())), `shuffle of ${size}`);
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

/*
 * Passwords from make() use the characters of `pools`:
 * - within each pool, every character is equally likely at every position;
 * - the share of each pool is the same at every position (the shuffle leaves no trace).
 * With one pool, or pools of equal size, that means every character is equally likely at every
 * position. With pools of different sizes it does not: one character of each type is always
 * included, so characters of small types are more likely than those of large ones.
 */
function checkPositions(make, pools, length, n, what) {
  const counts = countPositions(make, length, n);
  const distinct = new Set(pools.flat());
  for (const ch of counts.keys()) {
    if (!distinct.has(ch)) throw new Error(`${what}: unexpected character ${ch}`);
  }
  const zeros = new Array(length).fill(0);
  pools.forEach((pool, p) => {
    const cells = [...new Set(pool)].flatMap((ch) => counts.get(ch) || zeros);
    assertFair(chiSquareUniform(cells), `${what}: characters of pool ${p} by position`);
  });
  if (pools.length > 1) {
    const table = zeros.map((_, pos) => pools.map((pool) => [...new Set(pool)].reduce((a, ch) => a + (counts.get(ch) || zeros)[pos], 0)));
    assertFair(chiSquareHomogeneity(table), `${what}: share of each pool by position`);
  }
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

module.exports = { checkInt, checkShuffle, checkPositions, checkWords, countPositions };
