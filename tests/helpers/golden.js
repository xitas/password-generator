'use strict';

/*
 * Golden outputs: for a fixed random sequence, what the page shows for many settings.
 * Recorded once from the original single-file app (tools/record-golden.js) into
 * tests/fixtures/golden.json, and checked against the page and the pure modules since.
 */

const TYPES = ['upper', 'lower', 'digits', 'symbols'];
const DEFAULT_SYMBOLS = '!@#$%^&*-_+=?';

function combos() {
  const list = [];
  let seed = 1;

  // Every type combination (including none), look-alikes on and off, three lengths.
  for (let mask = 0; mask < 16; mask++) {
    for (const ambiguous of [false, true]) {
      for (const length of [8, 20, 64]) {
        const c = { mode: 'password', length, ambiguous, symbolChars: DEFAULT_SYMBOLS, seed: seed++ };
        TYPES.forEach((t, i) => { c[t] = Boolean(mask & (1 << i)); });
        list.push(c);
      }
    }
  }

  // Custom symbols, including empty, spaces, repeats, letters, digits and non-ASCII.
  const customSymbols = ['', '   ', '!!!', '#', '~`|\\/<>', 'a b c', 'O0Il1', '§€£', '😀🔒', '-_.', ' ! ? '];
  for (const symbolChars of customSymbols) {
    for (const ambiguous of [false, true]) {
      for (const onlySymbols of [false, true]) {
        list.push({
          mode: 'password', length: 20, ambiguous, symbolChars,
          upper: !onlySymbols, lower: !onlySymbols, digits: !onlySymbols, symbols: true, seed: seed++
        });
      }
    }
  }

  // Every separator, capitalization and number, at three word counts.
  for (const sep of ['-', ' ', '.', '_', '']) {
    for (const cap of ['none', 'first', 'one']) {
      for (const num of ['none', 'end', 'between']) {
        for (const words of [3, 10]) {
          const sym = ['none', 'end', 'between'][Math.floor(seed / 2) % 3];
          const numDigits = (seed % 4) + 1;
          list.push({ mode: 'passphrase', list: words === 3 ? 'short' : 'long', words, sep, cap, num, numDigits, sym, symbolChars: DEFAULT_SYMBOLS, seed: seed++ });
        }
      }
    }
  }

  // Letters and digits typed as symbols are skipped in a passphrase; with nothing left, no symbol.
  for (const symbolChars of ['a1#', 'abc']) {
    list.push({ mode: 'passphrase', list: 'long', words: 6, sep: '-', cap: 'first', num: 'end', numDigits: 2, sym: 'end', symbolChars, seed: seed++ });
  }

  // PINs: every length, with and without weak ones, and dates where they matter.
  for (const pinLength of [4, 5, 6, 8, 12]) {
    for (const [pinAvoid, pinDates] of [[false, false], [true, false], [true, true]]) {
      list.push({ mode: 'pin', pinLength, pinAvoid, pinDates, seed: seed++ });
    }
  }

  // Pronounceable: every separator, capitalization, number and symbol place, both kinds of syllable.
  for (const prSep of ['-', ' ', '.', '_']) {
    for (const prCap of ['none', 'first', 'one']) {
      for (const prNum of ['none', 'end', 'between']) {
        const prSym = ['none', 'end', 'between'][seed % 3];
        list.push({
          mode: 'pronounceable', syllables: 4 + (seed % 17), shape: seed % 2 ? 'simple' : 'mixed', prSep, prCap, prNum,
          prNumDigits: (seed % 4) + 1, prSym, symbolChars: DEFAULT_SYMBOLS, seed: seed++
        });
      }
    }
  }

  // Site rules, last, as they stay on: one rule at a time, all together, and rules that can't be met.
  const site = {
    mode: 'password', rulesOn: true, upper: true, lower: true, digits: true, symbols: true, ambiguous: false,
    ruleMin: 8, ruleMax: 12, ruleSymbols: '!#$a', ruleStart: false, ruleTwice: false, ruleUnique: false, ruleUpper: 0, ruleDigits: 0, ruleSymbolsLeast: 0
  };
  for (const change of [
    {}, { ruleStart: true }, { ruleTwice: true }, { ruleUnique: true }, { ruleUpper: 3 }, { ruleDigits: 4 }, { ruleSymbolsLeast: 5 }, { symbols: false },
    { ambiguous: true, ruleTwice: true }, { ruleStart: true, ruleTwice: true, ruleUpper: 2, ruleDigits: 2, ruleSymbolsLeast: 2 },
    { ruleMin: 64, ruleMax: 64, ruleStart: true, ruleTwice: true, ruleDigits: 20 }, { ruleMax: 8, ruleSymbolsLeast: 10 }, { ruleMin: 12, ruleMax: 8 }
  ]) list.push({ ...site, ...change, seed: seed++ });
  // Dates left out of 8-digit PINs, with the rules off again.
  list.push({ mode: 'pin', pinLength: 8, pinAvoid: true, pinDates: true, seed: seed++ });
  return list;
}

/*
 * Runs in the page (sent by Playwright, so it must be self-contained).
 * For each combo: set the controls like a user would (input and change events),
 * reset the fixed sequence, press Generate and read everything the page shows.
 */
function runCombosInPage(list) {
  const $ = (id) => document.getElementById(id);
  const fire = (node) => {
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const setCheck = (id, value) => { $(id).checked = value; fire($(id)); };
  const setValue = (id, value) => { $(id).value = String(value); fire($(id)); };

  function read() {
    let saved = null;
    try { saved = localStorage.getItem('password-generator.settings') ?? localStorage.getItem('password-generator'); } catch (e) { saved = 'unavailable'; }
    return {
      // The password as read out: #outputText when the page has it, else the box's text.
      text: ($('outputText') || $('output')).textContent,
      outputHTML: $('output').innerHTML,
      outputLabel: $('output').getAttribute('aria-label'),
      level: document.querySelector('.strength').dataset.level,
      label: $('strengthLabel').textContent,
      bits: $('bits').textContent,
      crack: [...document.querySelectorAll('#crackRows td:last-child')].map((td) => td.textContent),
      segments: document.querySelectorAll('#meter span.on').length,
      note: $('optsNote').hidden ? null : $('optsNote').textContent,
      symbolsNote: !$('symbolsNote') || $('symbolsNote').hidden ? null : $('symbolsNote').textContent,
      passphraseNote: $('passphraseNote').hidden ? null : $('passphraseNote').textContent,
      copyDisabled: $('copy').disabled,
      generateDisabled: $('generate').disabled,
      lengthOut: $('lengthOut').textContent,
      wordsOut: $('wordsOut').textContent,
      saved
    };
  }

  const results = [];
  for (const c of list) {
    $('mode' + c.mode[0].toUpperCase() + c.mode.slice(1)).click();
    // The other keys of a combo are the ids of the controls to set.
    for (const [id, value] of Object.entries(c)) {
      if (id === 'mode' || id === 'seed') continue;
      if (typeof value === 'boolean') setCheck(id, value);
      else setValue(id, value);
    }
    window.__sequence.reset(c.seed);
    $('generate').click();
    results.push(read());
  }
  return results;
}

/* Runs in the page: the state right after load, and a few interactions that are not generation. */
function readExtrasInPage() {
  const $ = (id) => document.getElementById(id);
  const out = {};
  out.initial = {
    outputHTML: $('output').innerHTML,
    label: $('strengthLabel').textContent,
    bits: $('bits').textContent,
    crack: $('crackRows').textContent,
    modePassword: $('modePassword').getAttribute('aria-selected'),
    passwordOptsHidden: $('passwordOpts').hidden,
    passphraseOptsHidden: $('passphraseOpts').hidden
  };

  // Typing in the number box: valid values follow live, invalid ones are clamped on change.
  const num = $('lengthNum');
  const lengths = [];
  for (const typed of ['30', '7', '65', 'abc', '12.6', '']) {
    num.value = typed;
    num.dispatchEvent(new Event('input', { bubbles: true }));
    const afterInput = { range: $('length').value, out: $('lengthOut').textContent, box: num.value };
    num.dispatchEvent(new Event('change', { bubbles: true }));
    lengths.push({ typed, afterInput, afterChange: { range: $('length').value, out: $('lengthOut').textContent, box: num.value } });
  }
  out.lengths = lengths;

  // Hide and Show.
  window.__sequence.reset(999);
  $('generate').click();
  $('toggle').click();
  const plain = () => ($('outputText') || $('output')).textContent;
  out.hidden = { text: plain(), shown: $('output').textContent.replace(plain(), ''), button: $('toggle').textContent, pressed: $('toggle').getAttribute('aria-pressed') };
  $('modePassphrase').click();
  out.wordlistNote = $('wordlistNote').textContent;
  out.hiddenPassphrase = { text: plain(), label: $('output').getAttribute('aria-label') };
  $('toggle').click();
  out.shown = { button: $('toggle').textContent, pressed: $('toggle').getAttribute('aria-pressed'), html: $('output').innerHTML };
  return out;
}

module.exports = { combos, runCombosInPage, readExtrasInPage };
