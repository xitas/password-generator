'use strict';

/*
 * A fixed, repeatable random sequence for tests (mulberry32).
 * makeSequence(seed) returns a source with the same shape as crypto.getRandomValues:
 * it fills an integer typed array and returns it.
 *
 * makeSequence is self-contained so it can also be sent into a page as an init script.
 */
function makeSequence(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  function source(arr) {
    for (let i = 0; i < arr.length; i++) arr[i] = next();
    return arr;
  }
  source.reset = (s) => { state = s >>> 0; };
  return source;
}

/*
 * Init script for Playwright: replaces crypto.getRandomValues in the page with the
 * fixed sequence, and exposes window.__sequence.reset(seed) to the test.
 * The page itself never knows; this only exists inside test browsers.
 */
function sequenceInitScript(seed) {
  return `(function () {
  const source = (${makeSequence.toString()})(${seed >>> 0});
  Object.defineProperty(window.crypto, 'getRandomValues', { value: source, configurable: true, writable: true });
  window.__sequence = source;
})();`;
}

module.exports = { makeSequence, sequenceInitScript };
