'use strict';

/*
 * Statistics for the randomness tests.
 *
 * Every check is a chi-square test with a fixed false-alarm rate: ALPHA = 1e-6.
 * The limit is the exact chi-square critical value for that rate, so a fair generator
 * fails one check in a million runs. A whole test:slow run has a few dozen checks, so it
 * fails by chance about once in 30,000 runs. Sample sizes are chosen so the biases we care
 * about (modulo bias, a duplicated character or word, the old password method) push the statistic
 * far past the limit; tests/slow/power.test.js proves that for each check.
 * Quick samples in npm test use the fixed sequence, so they give the same result every run.
 */

const ALPHA = 1e-6;

/* log Γ(x), Lanczos approximation (|error| < 2e-10). */
function logGamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}

/* Regularized upper incomplete gamma Q(a, x) (series or continued fraction). */
function gammaQ(a, x) {
  if (x <= 0) return 1;
  const lead = -x + a * Math.log(x) - logGamma(a);
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 10000; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(lead);
  }
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 10000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(lead) * h;
}

/* P(chi-square with df degrees of freedom > x). */
function chiSquareTail(x, df) {
  return gammaQ(df / 2, x / 2);
}

/* The value a fair chi-square statistic exceeds with probability alpha (bisection). */
const criticalCache = new Map();
function chiSquareCritical(df, alpha = ALPHA) {
  const key = df + ':' + alpha;
  if (!criticalCache.has(key)) {
    let lo = 0;
    let hi = df + 100 * Math.sqrt(2 * df) + 100;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (chiSquareTail(mid, df) > alpha) lo = mid; else hi = mid;
    }
    criticalCache.set(key, hi);
  }
  return criticalCache.get(key);
}

/* Chi-square goodness of fit of counts against probabilities (uniform when left out). */
function chiSquare(counts, probabilities, alpha = ALPHA) {
  const total = counts.reduce((a, b) => a + b, 0);
  let chi = 0;
  counts.forEach((c, i) => {
    const expected = total * (probabilities ? probabilities[i] : 1 / counts.length);
    chi += (c - expected) ** 2 / expected;
  });
  const df = counts.length - 1;
  return { chi, df, limit: chiSquareCritical(df, alpha) };
}

const chiSquareUniform = (counts) => chiSquare(counts);

/* Chi-square test that the rows of a table (for example positions) share one distribution. */
function chiSquareHomogeneity(table) {
  const rows = table.length;
  const cols = table[0].length;
  const rowSums = table.map((r) => r.reduce((a, b) => a + b, 0));
  const colSums = table[0].map((_, j) => table.reduce((a, r) => a + r[j], 0));
  const total = rowSums.reduce((a, b) => a + b, 0);
  let chi = 0;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const expected = rowSums[i] * colSums[j] / total;
      chi += (table[i][j] - expected) ** 2 / expected;
    }
  }
  const df = (rows - 1) * (cols - 1);
  return { chi, df, limit: chiSquareCritical(df) };
}

/* Fails with a readable message when the statistic is over the limit. */
function assertFair(result, what) {
  if (!(result.chi < result.limit)) {
    throw new Error(`${what}: chi-square ${result.chi.toFixed(1)} is over the limit ${result.limit.toFixed(1)} (df ${result.df})`);
  }
}

/*
 * crypto.getRandomValues, read in 64 KiB blocks and handed out value by value.
 * Same randomness as the page's source, but millions of draws cost thousands of calls
 * (node:test tracks each call, and runs out of room after about 16 million).
 */
function bufferedSecureSource() {
  const block = new Uint32Array(16384);
  let pos = block.length;
  return (buf) => {
    for (let i = 0; i < buf.length; i++) {
      if (pos === block.length) {
        globalThis.crypto.getRandomValues(block);
        pos = 0;
      }
      buf[i] = block[pos++];
    }
    return buf;
  };
}

module.exports = {
  ALPHA, chiSquareTail, chiSquareCritical, chiSquare, chiSquareUniform, chiSquareHomogeneity,
  assertFair, bufferedSecureSource
};
