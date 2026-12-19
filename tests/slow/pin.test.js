'use strict';

/* Every allowed PIN comes up equally often, and the count holds for 7 digits too. 2-minute timeout each. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Random = require('../../assets/js/random.js');
const Pin = require('../../assets/js/pin.js');
const { bufferedSecureSource } = require('../helpers/stats.js');
const { checkWords } = require('../helpers/checks.js');

const TIMEOUT = { timeout: 120000 };

for (const options of [{ length: 4, avoid: false }, { length: 4, avoid: true }, { length: 4, avoid: true, dates: true }]) {
  test(`every allowed PIN equally often: ${JSON.stringify(options)}`, TIMEOUT, () => {
    const rng = Random.create(bufferedSecureSource());
    const allowed = [];
    for (let n = 0; n < 10000; n++) {
      const pin = String(n).padStart(4, '0');
      if (!options.avoid || !Pin.isWeak(pin, options)) allowed.push(pin);
    }
    checkWords(() => Pin.make(options, rng), allowed, 3000000);
  });
}

test('the count matches brute force for 7 digits', TIMEOUT, () => {
  const options = { length: 7, avoid: true };
  let allowed = 0n;
  for (let n = 0; n < 1e7; n++) if (!Pin.isWeak(String(n).padStart(7, '0'), options)) allowed++;
  assert.equal(Pin.count(options), allowed);
});
