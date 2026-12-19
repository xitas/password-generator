/*
 * Batch: several results at once. Pure: no DOM.
 *
 *   Batch.make({ make, count, n, distinct })
 *   make()    one result, equally likely among count (a BigInt)
 *   n         how many results
 *   distinct  no result twice; then there can be at most count of them
 *
 * A result that is already in the list is drawn again, so each new one is equally likely among
 * those not used yet, and every list of different results is as likely as any other.
 */
const Batch = (function () {
  'use strict';

  function make({ make: one, count, n, distinct = false }) {
    if (!distinct) return Array.from({ length: n }, () => one());
    const size = count < BigInt(n) ? Number(count) : n;
    const results = new Set(); // keeps the order they were drawn in
    while (results.size < size) results.add(one());
    return Array.from(results);
  }

  return { make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Batch;
