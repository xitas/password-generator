/*
 * Checker: how strong an existing password really is. Pure: no DOM, and nothing is kept.
 *
 *   const check = Checker.create(zxcvbnts);   // the zxcvbn-ts files in vendor/zxcvbn-ts
 *   check(password) -> {
 *     guesses      about how many guesses an attacker needs who tries likely passwords first
 *     bits         log2 of that
 *     pieces       what the password is made of: [{ kind, text, what }]
 *     suggestions  what to do about it
 *   }
 *
 * zxcvbn-ts finds the pieces (words, names, keyboard patterns, dates and so on) and how many
 * guesses each takes. Three things are done differently here, as they made its total misleading:
 * - Order: it multiplies by every order of the pieces, also of six words and the five hyphens
 *   between them. Here only the order of different kinds counts, and a separator counts once.
 * - Years inside an unrecognized part, as in 2024!, are taken out and count as years.
 * - Random characters: it counts 10 guesses for every character it doesn't recognize. That is
 *   right for words it doesn't know, but far too few for random ones; see randomness.
 */
const Checker = (function () {
  'use strict';

  const CLASSES = [[/\p{Ll}/u, 26], [/\p{Lu}/u, 26], [/[0-9]/, 10], [/[^\p{Ll}\p{Lu}0-9]/u, 33]];
  const [LOWER, UPPER] = [0, 1];
  const classOf = (c) => CLASSES.findIndex(([test]) => test.test(c));
  const SWAPS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
  const SEPARATOR = /^[ _.,;:|/\\-]$/;
  const SEPARATORS = /([ _.,;:|/\\-])/;
  const RANDOM = 4; // how much evidence it takes, and what one odd change of characters adds
  const ODD = 2.5;
  const YEAR = /(?:19|20)\d\d/;
  const YEARS = 120; // guesses for a year from 1900 to 2099, the likely ones first

  /* How much less likely than chance each pair of letters is in real words: log(1/26) - log(p). */
  function letterPairs(words) {
    const counts = Array.from({ length: 26 }, () => new Array(26).fill(0));
    for (const word of words) {
      for (let i = 1; i < word.length; i++) {
        const [a, b] = [word.charCodeAt(i - 1) - 97, word.charCodeAt(i) - 97];
        if (a >= 0 && a < 26 && b >= 0 && b < 26) counts[a][b]++;
      }
    }
    return counts.map((row) => {
      const all = row.reduce((x, y) => x + y, 0);
      return row.map((n) => Math.log(1 / 26) - Math.log((n + 0.002 * all) / (1.052 * all))); // no pair counts as impossible
    });
  }

  /*
   * Does this look like random characters, rather than like words the dictionaries don't have?
   * Adds up the evidence, after undoing look-alike swaps: pairs of letters that real words rarely
   * have, capitals in the middle of a word, and digits or symbols next to letters. Unknown words
   * stay below RANDOM, also in most other languages. A few random passwords do too, less than 1 in
   * 100 of those with 20 characters; they are then rated too low, never too high.
   */
  function randomness(password, pairs) {
    const chars = Array.from(password, (c) => SWAPS[c] || c);
    const classes = chars.map(classOf);
    const letter = (c) => c.toLowerCase().charCodeAt(0) - 97;
    let evidence = 0;
    for (let i = 1; i < chars.length; i++) {
      if (SEPARATOR.test(chars[i]) || SEPARATOR.test(chars[i - 1])) continue;
      const [before, now] = [classes[i - 1], classes[i]];
      const nextWord = before === LOWER && now === UPPER && classes[i + 1] === LOWER && classes[i + 2] === LOWER; // as in MyDogRex
      const capital = before === UPPER && now === LOWER && classes[i - 2] !== UPPER; // Ti, unlike KTi
      if (nextWord) continue;
      if (before !== now && !capital) evidence += ODD;
      if (before <= UPPER && now <= UPPER) evidence += (pairs[letter(chars[i - 1])] || [])[letter(chars[i])] || 0;
    }
    return evidence;
  }

  const unknown = (token) => (token === '' ? [] : [{ pattern: 'bruteforce', token, log: Array.from(token).length }]);
  const sum = (parts) => parts.reduce((log, part) => log + part.log, 0);

  /*
   * The pieces of a text, with their guesses as log10. zxcvbn-ts would rather call several words in
   * a row one unrecognized part than count them all, so each part between separators is also
   * checked alone, and so is what is left unrecognized. The cheaper reading wins.
   */
  function pieces(find, text) {
    const whole = find(text).flatMap((match) => {
      if (match.pattern !== 'bruteforce') return [{ ...match, log: Math.log10(match.guesses) }];
      const year = match.token.match(YEAR);
      if (year) {
        return [
          ...unknown(match.token.slice(0, year.index)),
          { pattern: 'regex', token: year[0], log: Math.log10(YEARS) },
          ...unknown(match.token.slice(year.index + 4))
        ];
      }
      return match.token.length < text.length ? pieces(find, match.token) : unknown(match.token);
    });
    const split = text.split(SEPARATORS).filter((part) => part !== '');
    if (split.length < 2) return whole;
    const apart = split.flatMap((part) => (SEPARATOR.test(part) ? [{ pattern: 'separator', token: part, log: 1 }] : pieces(find, part)));
    const once = apart.filter((part, i) => part.pattern !== 'separator' || apart.findIndex((p) => p.token === part.token) === i);
    return sum(once) < sum(whole) ? apart : whole;
  }

  /* log10 of the guesses for all pieces together. */
  function total(parts, random) {
    let log = 0;
    const separators = new Set();
    const kinds = new Map();
    const rest = parts.filter((m) => m.pattern === 'bruteforce').map((m) => m.token).join('');
    const perCharacter = Math.log10(CLASSES.reduce((all, [test, size]) => all + (test.test(rest) ? size : 0), 0) || 1);
    for (const part of parts) {
      if (SEPARATOR.test(part.token) && parts.length > 1) {
        if (!separators.has(part.token)) log += 1;
        separators.add(part.token);
        continue;
      }
      const isUnknown = part.pattern === 'bruteforce';
      log += isUnknown && random ? Math.max(part.log, Array.from(part.token).length * perCharacter) : part.log;
      const kind = isUnknown ? 'unknown' : explain(part)[0];
      kinds.set(kind, (kinds.get(kind) || 0) + 1);
    }
    // In how many orders these kinds can come: n! / (a! b! ...).
    const factorial = (n) => (n < 2 ? 0 : Math.log10(n) + factorial(n - 1));
    const counts = Array.from(kinds.values());
    return log + factorial(counts.reduce((a, b) => a + b, 0)) - counts.reduce((all, n) => all + factorial(n), 0);
  }

  /* Famous phrases, as letters only: to an attacker each is one guess, not many words. */
  const PHRASES = new Set(('thequickbrownfoxjumpsoverthelazydog correcthorsebatterystaple tobeornottobe tobeornottobethatisthequestion ' +
    'maytheforcebewithyou loremipsum loremipsumdolorsitamet onceuponatime winteriscoming ithinkthereforeiam inthebeginning ' +
    'iloveyoutothemoonandback thisismypassword youshallnotpass allyourbasearebelongtous hastalavistababy').split(' '));
  const PHRASE_GUESSES = 1000;

  const DICTIONARIES = [
    ['passwords', 'common password', 'a common password'],
    ['firstnames', 'name', 'a first name'],
    ['lastnames', 'name', 'a last name'],
    ['', 'word', 'a common word']
  ];

  /* What a piece is, in words. */
  function explain(match) {
    switch (match.pattern) {
      case 'dictionary': {
        const [, kind, what] = DICTIONARIES.find(([name]) => match.dictionaryName.startsWith(name));
        const how = [match.reversed && 'spelled backwards', match.l33t && 'with look-alike swaps'].filter(Boolean);
        return [kind, how.length ? `${what}, ${how.join(' and ')}` : what];
      }
      case 'phrase': return ['word', 'a famous phrase'];
      case 'wordSequence': return ['word', 'words that often go together'];
      case 'spatial': return ['keyboard', /^keypad/.test(match.graph) ? 'a pattern on the number pad' : 'a keyboard pattern'];
      case 'repeat': return ['repeat', match.baseToken.length === 1 ? 'one character repeated' : 'a piece repeated'];
      case 'sequence': return ['sequence', 'characters in order'];
      case 'regex': return ['date', 'a year'];
      case 'date': return ['date', 'a date'];
      case 'separator': return ['other', 'a separator'];
      default: return ['other', 'no known pattern'];
    }
  }

  const ADVICE = [
    ['common password', 'Attackers try common passwords first, also with capitals, swaps such as @ for a, or digits added.'],
    ['word', 'One or two words are quick to guess. Use six or more that were picked at random.'],
    ['name', 'Leave out names: they are in every attacker\'s list.'],
    ['keyboard', 'Leave out patterns on the keyboard, however long they are.'],
    ['sequence', 'Leave out sequences such as abc or 789.'],
    ['repeat', 'Repeating a piece makes a password longer, but hardly stronger.'],
    ['date', 'Leave out dates and years, above all ones that mean something to you.']
  ];

  function create({ core, 'language-common': common, 'language-en': english }) {
    const estimator = new core.ZxcvbnFactory({
      dictionary: { ...common.dictionary, ...english.dictionary },
      graphs: common.adjacencyGraphs
    });

    const pairs = letterPairs(english.dictionary['commonWords-en'].concat(english.dictionary['lastnames-en']));

    return function check(password) {
      const phrase = PHRASES.has(password.toLowerCase().replace(/[^a-z]/g, ''));
      const parts = phrase ? [{ pattern: 'phrase', token: password, log: Math.log10(PHRASE_GUESSES) }]
        : pieces((text) => estimator.check(text).sequence, password);
      const bits = total(parts, randomness(password, pairs) >= RANDOM) * Math.log2(10);
      const found = parts.map((match) => {
        const [kind, what] = explain(match);
        return { kind, what, text: match.token };
      });
      const suggestions = ADVICE.filter(([kind]) => found.some((p) => p.kind === kind)).map(([, text]) => text);
      return { guesses: 2 ** bits, bits, pieces: found, suggestions };
    };
  }

  return { create };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Checker;
