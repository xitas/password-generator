'use strict';

/* A random source that returns the given values, in order, and counts how many it gave. */
function listSource(values) {
  let i = 0;
  const source = (buf) => {
    for (let k = 0; k < buf.length; k++) {
      if (i >= values.length) throw new Error('source ran out of values');
      buf[k] = values[i++];
    }
    return buf;
  };
  source.used = () => i;
  return source;
}

/*
 * Runs make(rng) once for every possible outcome of its draws, in order, and returns each
 * text with how many equally likely ways there are to draw such an outcome (the product of the
 * ranges drawn from). With equal "ways" everywhere, every outcome is equally likely.
 */
function everyOutcome(make) {
  const outcomes = [];
  const draws = []; // { value, max } of the outcome being run
  do {
    let next = 0;
    const int = (max) => {
      if (!Number.isInteger(max) || max < 1) throw new RangeError(`int(${max})`);
      if (next === draws.length) draws.push({ value: 0, max });
      return draws[next++].value;
    };
    const text = make({ int, big: (max) => BigInt(int(Number(max))) });
    outcomes.push({ text, ways: draws.reduce((a, d) => a * d.max, 1) });
    while (draws.length && ++draws[draws.length - 1].value === draws[draws.length - 1].max) draws.pop();
  } while (draws.length);
  return outcomes;
}

/* Every type combination: 16 option sets, from none to all four. */
const TYPES = ['upper', 'lower', 'digits', 'symbols'];
function typeCombinations(base) {
  const list = [];
  for (let mask = 0; mask < 16; mask++) {
    const options = { ...base };
    TYPES.forEach((t, i) => { options[t] = Boolean(mask & (1 << i)); });
    list.push(options);
  }
  return list;
}

module.exports = { listSource, everyOutcome, typeCombinations, TYPES };
