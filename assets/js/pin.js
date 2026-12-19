/*
 * Pin: random PINs, without the easily guessed ones. Pure: no DOM.
 *
 *   Pin.make(options, rng)    options: { length, avoid, dates }
 *   Pin.count(options)        how many PINs are allowed, exactly, as a BigInt
 *   Pin.isWeak(pin, options)  whether a PIN is left out
 *
 * avoid leaves out one digit repeated, any shorter block repeated (1212, 123123), straight runs
 * up or down (1234, 9876, and past 9 or 0 as in 7890), and COMMON. dates also leaves out 4-digit
 * PINs that read as MMDD, DDMM or a year from 1900 to 2099.
 * A PIN that is left out is drawn again, so every allowed PIN is equally likely.
 */
const Pin = (function () {
  'use strict';

  /* Well-known PINs that no other rule catches: keypad lines and shapes, doubled and mirrored
     digits, round numbers, and numbers such as pi. */
  const COMMON = Object.freeze((
    '0007 0852 1004 1122 1221 1230 1236 1342 1357 1379 1397 1470 1478 2000 2001 2112 2468 2580 3690 5683 7410 7531 8520 9630 ' +
    '10000 11223 12321 12344 13579 20000 24680 90210 ' +
    '000001 100000 102030 111222 112233 123321 123654 134679 142536 147258 147852 159357 159753 200000 246810 258456 332211 ' +
    '369258 456852 741852 789456 963852 ' +
    '1000000 1122334 1234321 5201314 8675309 ' +
    '10000000 10203040 11112222 11223344 11235813 12344321 12345679 20000000 31415926 ' +
    '100000000 111222333 123321123 123454321 123456987 147258369 314159265 741852963 789456123 987456321 ' +
    '1000000000 1029384756 1122334455 1234554321 1472583690 3141592653 ' +
    '10000000000 12345654321 31415926535 ' +
    '100000000000 111222333444 112233445566 123456654321 314159265358'
  ).split(' '));
  const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  /* Is the whole PIN one shorter block, repeated? Covers 0000, 1212 and 123123. */
  function isRepeated(pin) {
    for (let size = 1; size <= pin.length / 2; size++) {
      if (pin.length % size === 0 && pin.slice(0, size).repeat(pin.length / size) === pin) return true;
    }
    return false;
  }

  const two = (n) => String(n).padStart(2, '0');

  /* Every PIN of this length left out by a rule other than repeating: few enough to list. */
  function listed(length, dates) {
    const pins = new Set(COMMON.filter((p) => p.length === length));
    for (let first = 0; first < 10; first++) {
      for (const step of [1, 9]) { // 9 steps up is one step down
        pins.add(Array.from({ length }, (_, i) => (first + i * step) % 10).join(''));
      }
    }
    if (dates && length === 4) {
      DAYS.forEach((days, month) => {
        for (let day = 1; day <= days; day++) {
          pins.add(two(month + 1) + two(day));
          pins.add(two(day) + two(month + 1));
        }
      });
      for (let year = 1900; year <= 2099; year++) pins.add(String(year));
    }
    return pins;
  }

  const cache = new Map(); // the lists, by length and dates
  function listFor({ length, dates = false }) {
    const key = `${length} ${dates}`;
    if (!cache.has(key)) cache.set(key, listed(length, dates));
    return cache.get(key);
  }

  function isWeak(pin, options) {
    return isRepeated(pin) || listFor(options).has(pin);
  }

  /*
   * How many PINs repeat a shorter block. A PIN that doesn't is "primitive", and every PIN is
   * exactly one primitive block repeated, so 10^length is the sum of primitive(d) over the
   * divisors d of length. Taking away the smaller divisors leaves primitive(length).
   */
  function primitive(length) {
    let count = 10n ** BigInt(length);
    for (let d = 1; d <= length / 2; d++) if (length % d === 0) count -= primitive(d);
    return count;
  }

  function count(options) {
    if (!options.avoid) return 10n ** BigInt(options.length);
    const others = Array.from(listFor(options)).filter((p) => !isRepeated(p)).length;
    return primitive(options.length) - BigInt(others);
  }

  function make(options, rng) {
    for (;;) {
      const pin = Array.from({ length: options.length }, () => rng.int(10)).join('');
      if (!options.avoid || !isWeak(pin, options)) return pin;
    }
  }

  return { COMMON, isWeak, count, make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pin;
