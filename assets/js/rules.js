/*
 * Rules: passwords that follow a site's rules. Pure: no DOM.
 *
 *   const plan = Rules.plan({ pools, min, max, startLetter, noTwice, unique, least });
 *   plan.count      how many passwords follow every rule, exactly, as a BigInt
 *   plan.problem    why there are none, or null
 *   Rules.make(plan, rng)
 *
 *   pools        { upper, lower, digits, symbols }: the characters of each allowed type
 *   min, max     the length
 *   startLetter  the first character is a letter
 *   noTwice      no character twice in a row
 *   unique       no character used more than once
 *   least        { upper, digits, symbols }: at least this many; every allowed type appears
 *                at least once anyway
 *
 * The passwords that follow the rules are numbered 0 to count - 1, and plan.at(number) builds
 * one directly. Drawing one uniform number therefore makes each of them equally likely, with no
 * retries however strict the rules are.
 */
const Rules = (function () {
  'use strict';

  const TYPES = ['upper', 'lower', 'digits', 'symbols'];
  const LETTERS = ['upper', 'lower'];
  const NAMES = {
    upper: ['capital', 'capitals'], lower: ['lowercase letter', 'lowercase letters'],
    digits: ['digit', 'digits'], symbols: ['symbol', 'symbols']
  };
  const amount = (n, type) => `${n} ${NAMES[type][n === 1 ? 0 : 1]}`;

  /* C(n, k): in how many ways k of n places can be chosen. */
  const pascal = [[1n]];
  function choose(n, k) {
    while (pascal.length <= n) {
      const last = pascal[pascal.length - 1];
      pascal.push(Array.from({ length: last.length + 1 }, (_, i) => (last[i - 1] || 0n) + (last[i] || 0n)));
    }
    return pascal[n][k] || 0n;
  }

  /*
   * Counting type by type, when neighbors don't matter (always the case when every character is
   * used once). For each type in turn: how many places it gets, which of the open places, and
   * which characters go there. rest[i][open] counts the ways for types i and later.
   */
  function byType(types, longest, startLetter, unique) {
    const table = (list) => {
      const ways = list.map(({ chars }) => {
        const w = [1n];
        for (let k = 1; k <= longest; k++) w.push(w[k - 1] * BigInt(Math.max(0, unique ? chars.length - k + 1 : chars.length)));
        return w;
      });
      const rest = [...list.map(() => []), Array.from({ length: longest + 1 }, (_, open) => (open === 0 ? 1n : 0n))];
      for (let i = list.length - 1; i >= 0; i--) {
        for (let open = 0; open <= longest; open++) {
          let sum = 0n;
          for (let k = list[i].need; k <= open; k++) sum += choose(open, k) * ways[i][k] * rest[i + 1][open - k];
          rest[i].push(sum);
        }
      }
      return { list, ways, rest };
    };

    /* Fills the open places of out with password number index of this table. */
    function fill({ list, ways, rest }, out, places, index) {
      let open = places;
      list.forEach(({ chars, need }, i) => {
        let k = need;
        for (;; k++) {
          const size = choose(open.length, k) * ways[i][k] * rest[i + 1][open.length - k];
          if (index < size) break;
          index -= size;
        }
        const after = rest[i + 1][open.length - k];
        let which = index / after;
        index %= after;
        let where = which / ways[i][k];
        which %= ways[i][k];
        const left = chars.slice();
        const stillOpen = [];
        let toPlace = k;
        open.forEach((place, j) => {
          const withThis = toPlace > 0 ? choose(open.length - j - 1, toPlace - 1) : 0n;
          if (where >= withThis) {
            where -= withThis;
            stillOpen.push(place);
            return;
          }
          const pick = Number(which % BigInt(left.length));
          which /= BigInt(left.length);
          out[place] = left[pick];
          if (unique) left.splice(pick, 1);
          toPlace--;
        });
        open = stillOpen;
      });
      return out.join('');
    }

    const places = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
    if (!startLetter) {
      const all = table(types);
      return { count: (n) => all.rest[0][n], at: (n, index) => fill(all, new Array(n), places(0, n), index) };
    }

    // The first letter is chosen on its own; what follows needs one less of its type.
    const starts = types.flatMap((type, i) => {
      if (!LETTERS.includes(type.name)) return [];
      const others = types.map((t, j) => (j === i ? { ...t, need: t.need - 1, chars: unique ? t.chars.slice(1) : t.chars } : t));
      return [{ i, chars: type.chars, after: table(others) }];
    });
    const size = (s, n) => (n < 1 ? 0n : BigInt(s.chars.length) * s.after.rest[0][n - 1]);
    return {
      count: (n) => starts.reduce((sum, s) => sum + size(s, n), 0n),
      at(n, index) {
        const start = starts.find((s) => {
          if (index < size(s, n)) return true;
          index -= size(s, n);
          return false;
        });
        const each = start.after.rest[0][n - 1];
        const first = Number(index / each);
        const list = start.after.list.map((t, j) => (
          unique && j === start.i ? { ...t, chars: start.chars.filter((_, c) => c !== first) } : t
        ));
        const out = new Array(n);
        out[0] = start.chars[first];
        return fill({ ...start.after, list }, out, places(1, n), index % each);
      }
    };
  }

  /*
   * Counting place by place, when no character may follow itself. All that matters about the
   * beginning is how many of each type are still needed (packed into one number, "needs") and
   * the type of the last character, which has one choice less.
   */
  function inOrder(types, longest, startLetter) {
    const steps = [];
    const states = types.reduce((size, { need }) => {
      steps.push(size);
      return size * (need + 1);
    }, 1);
    const digit = (needs, i) => Math.floor(needs / steps[i]) % (types[i].need + 1);
    const missing = Uint16Array.from({ length: states }, (_, needs) => types.reduce((sum, __, i) => sum + digit(needs, i), 0));
    const used = types.map((_, i) => Int32Array.from({ length: states }, (__, needs) => (digit(needs, i) > 0 ? needs - steps[i] : needs)));
    const sizes = types.map(({ chars }) => BigInt(chars.length));
    const totals = Array.from({ length: longest + 1 }, () => new Map());
    const afters = Array.from({ length: longest + 1 }, () => new Map());

    /* Ways to fill the open places when the character before them doesn't matter. */
    function total(open, needs) {
      if (missing[needs] > open) return 0n;
      if (open === 0) return 1n;
      let sum = totals[open].get(needs);
      if (sum === undefined) {
        sum = types.reduce((s, _, i) => s + sizes[i] * after(open - 1, used[i][needs], i), 0n);
        totals[open].set(needs, sum);
      }
      return sum;
    }

    /* The same after a character of type i: all ways, minus those that repeat that character. */
    function after(open, needs, i) {
      if (missing[needs] > open) return 0n;
      if (open === 0) return 1n;
      const key = needs * types.length + i;
      let ways = afters[open].get(key);
      if (ways === undefined) {
        ways = total(open, needs) - after(open - 1, used[i][needs], i);
        afters[open].set(key, ways);
      }
      return ways;
    }

    const all = states - 1; // every type still needs all of its characters
    const canStart = types.map(({ name }) => !startLetter || LETTERS.includes(name));
    return {
      count: (n) => (n < 1 ? 0n : types.reduce((s, _, i) => s + (canStart[i] ? sizes[i] * after(n - 1, used[i][all], i) : 0n), 0n)),
      at(n, index) {
        const out = [];
        let needs = all;
        for (let open = n - 1; open >= 0; open--) {
          const last = out[out.length - 1];
          const type = types.findIndex(({ chars }, i) => {
            if (out.length === 0 && !canStart[i]) return false;
            const choices = chars.filter((c) => c !== last);
            const each = after(open, used[i][needs], i);
            const size = BigInt(choices.length) * each;
            if (index >= size) {
              index -= size;
              return false;
            }
            out.push(choices[Number(index / each)]);
            index %= each;
            return true;
          });
          needs = used[type][needs];
        }
        return out.join('');
      }
    };
  }

  /* Why no password can follow the rules, or null. */
  function findProblem(types, { min, max, startLetter, unique, least = {} }) {
    if (min > max) return `The minimum length (${min}) is above the maximum (${max}).`;
    if (types.length === 0) return 'No characters are allowed. Choose at least one character type.';
    const absent = TYPES.find((name) => (least[name] || 0) > 0 && !types.some((t) => t.name === name));
    if (absent) return `At least ${amount(least[absent], absent)} must appear, but no ${NAMES[absent][1]} are allowed.`;
    if (startLetter && !types.some((t) => LETTERS.includes(t.name))) return 'It must start with a letter, but no letters are allowed.';
    const scarce = unique && types.find((t) => t.need > t.chars.length);
    if (scarce) return `At least ${scarce.need} different ${NAMES[scarce.name][1]} must appear, but only ${scarce.chars.length} ${scarce.chars.length === 1 ? 'is' : 'are'} allowed.`;
    const needed = types.reduce((sum, t) => sum + t.need, 0);
    if (needed > max) {
      return `At least ${types.map((t) => amount(t.need, t.name)).join(', ')} must appear. That is ${needed} characters, but the maximum length is ${max}.`;
    }
    const available = types.reduce((sum, t) => sum + t.chars.length, 0);
    if (unique && available < min) return `No character may be used twice, but only ${available} are allowed and the minimum length is ${min}.`;
    return null;
  }

  function plan(rules) {
    const { pools, min, max, startLetter = false, noTwice = false, unique = false, least = {} } = rules;
    const types = TYPES.filter((name) => (pools[name] || []).length > 0)
      .map((name) => ({ name, chars: pools[name], need: Math.max(1, least[name] || 0) }));
    let problem = findProblem(types, rules);
    const lengths = []; // { n, ways } for each possible length
    let count = 0n;
    let counter = null;
    if (!problem) {
      counter = noTwice && !unique ? inOrder(types, max, startLetter) : byType(types, max, startLetter, unique);
      for (let n = min; n <= max; n++) {
        const ways = counter.count(n);
        if (ways > 0n) lengths.push({ n, ways });
        count += ways;
      }
      if (count === 0n) problem = 'No character may come twice in a row, but there are too few different characters to put between the ones that must appear.';
    }
    return {
      count,
      problem,
      at(number) {
        if (number < 0n || number >= count) throw new RangeError(`no password number ${number}`);
        let index = number;
        const length = lengths.find(({ ways }) => {
          if (index < ways) return true;
          index -= ways;
          return false;
        });
        return counter.at(length.n, index);
      }
    };
  }

  function make(thePlan, rng) {
    return thePlan.at(rng.big(thePlan.count));
  }

  return { TYPES, plan, make };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
