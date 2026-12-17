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

module.exports = { listSource, typeCombinations, TYPES };
