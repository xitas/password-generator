'use strict';

/*
 * Sardinas-Patterson test: is a set of words uniquely decodable, so that no two different
 * sequences of words ever join into the same text?
 *
 * It follows every way one sequence can be ahead of another that agrees with it so far. What
 * sticks out is a "dangling" end; if a dangling end is itself a word, both sequences can be
 * finished to the same text. There are finitely many dangling ends, so the test always ends.
 *
 * Returns { unique, prefixFree, example }: prefixFree when no word starts another one (then it
 * is always unique), example: two sequences that give the same text, when there are any.
 */
function decodable(words) {
  const code = new Set(words);
  const restsAfter = new Map(); // beginning -> what completes it to a word
  for (const w of code) {
    for (let i = 1; i < w.length; i++) {
      const start = w.slice(0, i);
      if (!restsAfter.has(start)) restsAfter.set(start, []);
      restsAfter.get(start).push(w.slice(i));
    }
  }
  const seen = new Set();
  const queue = [];
  // "ahead" and "behind" are sequences of words, with ahead's text = behind's text + dangling.
  const add = (ahead, behind, dangling) => {
    if (seen.has(dangling)) return;
    seen.add(dangling);
    queue.push({ ahead, behind, dangling });
  };
  for (const w of code) for (const rest of restsAfter.get(w) || []) add([w + rest], [w], rest);
  const prefixFree = queue.length === 0;
  for (let q = 0; q < queue.length; q++) {
    const { ahead, behind, dangling } = queue[q];
    if (code.has(dangling)) return { unique: false, prefixFree, example: [ahead, behind.concat(dangling)] };
    for (const rest of restsAfter.get(dangling) || []) add(behind.concat(dangling + rest), ahead, rest);
    for (let i = 1; i < dangling.length; i++) {
      if (code.has(dangling.slice(0, i))) add(ahead, behind.concat(dangling.slice(0, i)), dangling.slice(i));
    }
  }
  return { unique: true, prefixFree, example: null };
}

module.exports = { decodable };
