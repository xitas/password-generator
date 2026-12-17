'use strict';

/*
 * Chi-square goodness of fit against a uniform distribution.
 * Returns the statistic and an upper limit that a fair source exceeds with probability
 * about 1e-6 (Wilson-Hilferty approximation), so a real failure is a real bias.
 */
function chiSquareUniform(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  let chi = 0;
  for (const c of counts) chi += (c - expected) ** 2 / expected;
  const df = counts.length - 1;
  const z = 4.753; // one-sided z for p = 1e-6
  const limit = df * (1 - 2 / (9 * df) + z * Math.sqrt(2 / (9 * df))) ** 3;
  return { chi, limit, df };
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

module.exports = { chiSquareUniform, bufferedSecureSource };
