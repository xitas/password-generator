/*
 * App: the page UI. Reads the controls, calls the pure modules (Random, Charsets, Password,
 * Passphrase, Entropy, Settings, the word lists), renders the result and handles events.
 * The only script that touches the DOM. It starts as soon as it runs (deferred, so the
 * page is parsed by then).
 */
const App = (function () {
  'use strict';

  /* ---------- Data ---------- */
  // Enough words for about 80 bits from each list.
  const LISTS = { long: { words: WordlistLong, enough: 6 }, short: { words: WordlistShort, enough: 8 } };

  const RANDOM_CHARACTERS = 94; // every letter, digit and symbol on a keyboard, to compare with

  /* ---------- Secure randomness ---------- */
  const rng = Random.create(); // crypto.getRandomValues

  /* ---------- Elements ---------- */
  const $ = (id) => document.getElementById(id);
  const el = {
    output: $('output'), outputShown: $('outputShown'), outputText: $('outputText'), generate: $('generate'), copy: $('copy'), toggle: $('toggle'), copyNote: $('copyNote'),
    strength: document.querySelector('.strength'), meterSegments: Array.from(document.querySelectorAll('#meter span')), strengthLabel: $('strengthLabel'), bits: $('bits'), crackRows: $('crackRows'),
    crackTime: $('crackTime'), crackToggle: $('crackToggle'), crackTable: $('crackTable'),
    length: $('length'), lengthNum: $('lengthNum'), lengthOut: $('lengthOut'),
    upper: $('upper'), lower: $('lower'), digits: $('digits'), symbols: $('symbols'), symbolChars: $('symbolChars'), ambiguous: $('ambiguous'), optsNote: $('optsNote'), symbolsNote: $('symbolsNote'),
    checkBox: $('checkBox'), checkInput: $('checkInput'), checkShow: $('checkShow'), checkStatus: $('checkStatus'), checkSaid: $('checkSaid'), checkPieces: $('checkPieces'), checkAdvice: $('checkAdvice'),
    makeActions: $('makeActions'), makeOptions: $('makeOptions'), crackCaption: $('crackCaption'),
    qr: $('qr'), qrDialog: $('qrDialog'), qrTitle: $('qrTitle'), qrCode: $('qrCode'), qrCountdown: $('qrCountdown'),
    helpOpen: $('helpOpen'), helpDialog: $('helpDialog'), shortcuts: $('shortcuts'),
    lengthField: $('lengthField'), rulesOn: $('rulesOn'), rulesPanel: $('rulesPanel'), ruleMin: $('ruleMin'), ruleMax: $('ruleMax'),
    ruleSymbols: $('ruleSymbols'), ruleStart: $('ruleStart'), ruleTwice: $('ruleTwice'), ruleUnique: $('ruleUnique'),
    ruleUpper: $('ruleUpper'), ruleDigits: $('ruleDigits'), ruleSymbolsLeast: $('ruleSymbolsLeast'),
    ruleSet: $('ruleSet'), ruleSetDelete: $('ruleSetDelete'), ruleName: $('ruleName'), ruleSetSave: $('ruleSetSave'), ruleSetNote: $('ruleSetNote'),
    list: $('list'), words: $('words'), wordsOut: $('wordsOut'), sep: $('sep'), cap: $('cap'), num: $('num'), numDigits: $('numDigits'), numDigitsField: $('numDigitsField'), sym: $('sym'),
    pinLength: $('pinLength'), pinLengthOut: $('pinLengthOut'), pinAvoid: $('pinAvoid'), pinDates: $('pinDates'), pinDatesField: $('pinDatesField'), pinDatesForm: $('pinDatesForm'), pinNote: $('pinNote'),
    syllables: $('syllables'), syllablesOut: $('syllablesOut'), shape: $('shape'), prSep: $('prSep'), prCap: $('prCap'), prNum: $('prNum'),
    prNumDigits: $('prNumDigits'), prNumDigitsField: $('prNumDigitsField'), prSym: $('prSym'),
    pronounceableSymbols: $('pronounceableSymbols'), pronounceableNote: $('pronounceableNote'), pronounceableStrength: $('pronounceableStrength'),
    symbolField: $('symbolField'), passphraseSymbols: $('passphraseSymbols'), passphraseNote: $('passphraseNote'), wordlistNote: $('wordlistNote'),
    results: $('results'), listTools: $('listTools'), copyAll: $('copyAll'), downloadTxt: $('downloadTxt'), downloadCsv: $('downloadCsv'),
    clearList: $('clearList'), listNote: $('listNote'), howMany: $('howMany'), distinct: $('distinct'), distinctField: $('distinctField'), eachNote: $('eachNote'),
    clearClip: $('clearClip'), legend: $('legend'), legendSymbols: $('legendSymbols'), clipNote: $('clipNote'), clipCountdown: $('clipCountdown')
  };

  /* The modes, in the order of their tabs. plan() is defined with each mode's options below. */
  const MODES = {
    password: { tab: $('modePassword'), options: $('passwordOpts'), label: 'Generated password', plan: planPassword, file: 'passwords', heading: 'password' },
    passphrase: { tab: $('modePassphrase'), options: $('passphraseOpts'), label: 'Generated passphrase', plan: planPassphrase, file: 'passphrases', heading: 'passphrase' },
    pin: { tab: $('modePin'), options: $('pinOpts'), label: 'Generated PIN', plan: planPin, file: 'pins', heading: 'PIN' },
    pronounceable: { tab: $('modePronounceable'), options: $('pronounceableOpts'), label: 'Generated pronounceable password', plan: planPronounceable, file: 'pronounceable-passwords', heading: 'password' },
    check: { tab: $('modeCheck'), options: $('checkOpts') } // makes nothing: see Check mode below
  };
  let mode = 'password';
  let results = [];   // the real values, never saved anywhere
  let asList = false; // several at once: the list instead of the box
  let hidden = false;
  let ruleSets = []; // saved site rules: { name, rules }
  let crackOpen = null; // the user's choice for the crack-time table; null: none yet

  /* ---------- Settings (saved without the password itself) ---------- */
  /* A number box's value within its limits; while typing, the box itself may hold anything. */
  function numberIn(box) {
    return Math.min(Number(box.max), Math.max(Number(box.min), Math.round(Number(box.value)) || 0));
  }

  function valueOf(k) {
    if (el[k].type === 'checkbox') return el[k].checked;
    return el[k].type === 'number' ? String(numberIn(el[k])) : el[k].value;
  }

  function saveSettings() {
    const data = { mode };
    Settings.FIELDS.forEach((k) => { data[k] = valueOf(k); });
    data.crackOpen = crackOpen;
    data.ruleSets = ruleSets;
    Settings.save(data);
  }

  function loadSettings() {
    const data = Settings.load();
    if (!data) return;
    Settings.FIELDS.forEach((k) => {
      if (!(k in data)) return;
      if (el[k].type === 'checkbox') el[k].checked = !!data[k];
      else el[k].value = data[k];
    });
    mode = data.mode;
    crackOpen = data.crackOpen;
    ruleSets = data.ruleSets;
    el.lengthNum.value = el.length.value;
  }

  /* ---------- Generation ---------- */
  function symbolPool() {
    return Charsets.symbolPool(el.symbolChars.value);
  }

  function analyzePools(symbolChars) {
    return Charsets.analyze({
      upper: el.upper.checked, lower: el.lower.checked, digits: el.digits.checked, symbols: el.symbols.checked,
      symbolChars, ambiguous: el.ambiguous.checked
    });
  }

  /*
   * The symbol list for a passphrase or pronounceable password: shown when one is added, with a
   * note when there is none to add or when typed characters are skipped. Returns the symbols.
   */
  function useSymbols(place, slot, note, plural) {
    const { symbols, skipped } = Charsets.passphraseSymbols(el.symbolChars.value);
    let text = '';
    if (place !== 'none' && symbols.length === 0) {
      text = 'There is no symbol to add: enter at least one that isn\'t a letter or digit.';
    } else if (place !== 'none' && skipped.length > 0) {
      text = `${skipped.join(' ')} ${skipped.length === 1 ? 'is' : 'are'} skipped in ${plural}: letters and digits could be mistaken for part of a word or the number.`;
    }
    slot.hidden = place === 'none';
    note.textContent = text;
    note.hidden = text === '';
    return symbols;
  }

  /* ---------- Strength text ---------- */
  /* One table row per scenario; the last cell of each is its time. */
  const crackCells = Entropy.SCENARIOS.map((scenario) => {
    const cell = (tag, text) => {
      const node = document.createElement(tag);
      node.textContent = text;
      return node;
    };
    const row = document.createElement('tr');
    const attack = cell('th', scenario.name);
    attack.scope = 'row';
    attack.appendChild(cell('span', scenario.plain));
    const time = cell('td', '—');
    row.append(attack, cell('td', scenario.rateText), time);
    el.crackRows.appendChild(row);
    return time;
  });

  /* bits sets the level; text says it, and times are the crack times that go with it. */
  function renderStrength(bits, text, times = Entropy.crackTimes(bits)) {
    const strength = Entropy.describe(bits);
    el.strength.dataset.level = String(strength.level);
    el.strengthLabel.textContent = strength.label;
    el.bits.textContent = text || strength.bitsText;
    el.meterSegments.forEach((seg, i) => seg.classList.toggle('on', i <= strength.level));
    times.forEach(({ id, time }, i) => {
      crackCells[i].textContent = time;
      if (id === 'slow-hash') el.crackTime.textContent = time;
    });
  }

  /* The full table: open on wide windows and closed on narrow ones, until the user chooses. */
  const wideWindow = window.matchMedia('(min-width: 600px)');
  function showCrackTable() {
    const open = crackOpen === null ? wideWindow.matches : crackOpen;
    el.crackTable.hidden = !open;
    el.crackToggle.setAttribute('aria-expanded', String(open));
    el.crackToggle.textContent = open ? 'Hide attack types' : 'Show all attack types';
  }
  wideWindow.addEventListener('change', showCrackTable);
  el.crackToggle.addEventListener('click', () => {
    crackOpen = el.crackTable.hidden;
    showCrackTable();
    saveSettings();
  });

  /* ---------- Rendering ---------- */
  /* Sighted users see digits in bold and, in passwords, symbols underlined (separators in the
     other modes stay plain); screen readers get plain text. */
  function styled(value) {
    const fragment = document.createDocumentFragment();
    Array.from(value).forEach((ch) => {
      if (/[A-Za-z]/.test(ch) || (mode !== 'password' && !/[0-9]/.test(ch))) {
        fragment.append(ch);
      } else {
        const span = document.createElement('span');
        span.className = /[0-9]/.test(ch) ? 'd' : 's';
        span.textContent = ch;
        fragment.append(span);
      }
    });
    return fragment;
  }

  /* Fills a pair of elements: one to look at, and one to read out. */
  function show(value, shown, read) {
    shown.replaceChildren(hidden ? '•'.repeat(Array.from(value).length) : styled(value));
    read.textContent = hidden ? 'Hidden' : value;
  }

  function resultRow(value, i) {
    const item = document.createElement('li');
    item.innerHTML = '<div class="result-row"><span class="value" aria-hidden="true"></span><span class="sr-only"></span><button type="button">Copy</button><button type="button" data-qr aria-haspopup="dialog">QR</button></div>';
    const [shown, read, button, qr] = item.firstChild.children;
    show(value, shown, read);
    button.setAttribute('aria-label', `Copy number ${i + 1}`);
    qr.setAttribute('aria-label', `QR code for number ${i + 1}`);
    return item;
  }

  function renderOutput() {
    if (results.length === 0) return; // the placeholder stays
    if (asList) el.results.replaceChildren(...results.map(resultRow));
    else show(results[0], el.outputShown, el.outputText);
  }

  /* The box for one result, or the list with its own buttons. */
  function showAsList(list) {
    asList = list;
    el.output.hidden = list;
    el.results.hidden = !list;
    el.listTools.hidden = !list;
    el.eachNote.hidden = !list;
    el.copy.hidden = list;
    el.qr.hidden = list; // each result in the list has its own
    if (!list) el.results.replaceChildren();
  }

  function renderNoStrength() {
    el.strength.dataset.level = 'none';
    el.strengthLabel.textContent = '—';
    el.bits.textContent = '';
    el.meterSegments.forEach((seg) => seg.classList.remove('on'));
    [el.crackTime, ...crackCells].forEach((node) => { node.textContent = '—'; });
  }

  function showPlaceholder(text) {
    results = [];
    showAsList(false);
    el.outputShown.textContent = '';
    const p = document.createElement('span');
    p.className = 'ph';
    p.textContent = text;
    el.outputShown.appendChild(p);
    el.outputText.textContent = text;
    el.copy.disabled = true;
    el.qr.disabled = true;
    el.generate.disabled = true;
    renderNoStrength();
  }

  /*
   * What each mode makes with its options: { make, count }, where make() gives one of count equally
   * likely results, or { placeholder } when nothing can be made. Also updates the mode's notes.
   */
  function planPassword() {
    const byRules = el.rulesOn.checked;
    el.lengthField.hidden = byRules;
    el.rulesPanel.hidden = !byRules;
    if (byRules) {
      showRuleSets();
      return planSiteRules();
    }
    el.lengthOut.textContent = el.length.value;
    const { pools, repeated, onlyLookalikes } = analyzePools(el.symbolChars.value);
    el.symbolsNote.hidden = repeated.length === 0;
    el.symbolsNote.textContent = repeated.length === 0 ? '' :
      `${repeated.join(' ')} ${repeated.length === 1 ? 'is' : 'are'} already a letter or digit you chose, so ${repeated.length === 1 ? 'it counts' : 'they count'} once.`;

    if (el.symbols.checked && symbolPool().length === 0) {
      showProblem('Enter at least one symbol, or turn Symbols off.');
    } else if (onlyLookalikes) {
      showProblem('All your symbols look like letters or digits and are left out, so there are no symbols. Add others, or allow look-alikes.');
    }
    if (pools.length === 0) return { placeholder: 'Choose at least one character type.' };
    const length = Number(el.length.value);
    return { make: () => Password.make(length, pools, rng), count: Entropy.passwordCount(length, pools) };
  }

  /* ---------- Saved site rules ---------- */
  const currentRules = () => Object.fromEntries(Settings.RULE_FIELDS.map((k) => [k, valueOf(k)]));

  /* Lists the saved sets and chooses the one that matches the rules on the page, if any. */
  function showRuleSets() {
    const options = ruleSets.map(({ name }) => new Option(name, name));
    el.ruleSet.replaceChildren(new Option(ruleSets.length === 0 ? 'None saved' : 'None chosen', ''), ...options);
    const now = JSON.stringify(currentRules());
    const matching = ruleSets.filter(({ rules }) => JSON.stringify(rules) === now);
    // With several equal sets, the one whose name is in the name field.
    const match = matching.find(({ name }) => name === el.ruleName.value.trim()) || matching[0];
    el.ruleSet.value = match ? match.name : '';
    el.ruleSetDelete.disabled = !match;
  }

  el.ruleSet.addEventListener('change', () => {
    const set = ruleSets.find(({ name }) => name === el.ruleSet.value);
    if (!set) return;
    for (const [k, value] of Object.entries(set.rules)) {
      if (el[k].type === 'checkbox') el[k].checked = value;
      else el[k].value = value;
    }
    el.ruleName.value = set.name;
    el.ruleSetNote.textContent = `Using the rules for ${set.name}.`;
    generate();
    saveSettings();
  });

  function saveRuleSet() {
    const name = el.ruleName.value.trim();
    if (name === '') {
      el.ruleSetNote.textContent = 'Enter a name first, such as My bank.';
      el.ruleName.focus();
      return;
    }
    const set = { name, rules: currentRules() };
    const at = ruleSets.findIndex((s) => s.name === name);
    if (at === -1 && ruleSets.length === Settings.MAX_RULE_SETS) {
      el.ruleSetNote.textContent = `There are already ${Settings.MAX_RULE_SETS} saved rule sets. Delete one first.`;
      return;
    }
    ruleSets = at === -1 ? ruleSets.concat(set) : ruleSets.map((s, i) => (i === at ? set : s));
    el.ruleSetNote.textContent = at === -1 ? `Saved the rules for ${name}.` : `Updated the rules for ${name}.`;
    showRuleSets();
    saveSettings();
  }
  el.ruleSetSave.addEventListener('click', saveRuleSet);
  el.ruleName.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveRuleSet(); });

  el.ruleSetDelete.addEventListener('click', () => {
    const name = el.ruleSet.value;
    ruleSets = ruleSets.filter((s) => s.name !== name);
    el.ruleSetNote.textContent = `Deleted the rules for ${name}. They are still filled in here until you change them.`;
    showRuleSets();
    saveSettings();
    el.ruleSet.focus(); // the Delete button may just have been turned off
  });

  /* The counts for strict rules can take a moment, so the last plan is kept until the rules change. */
  let siteRules = { key: '', plan: null };

  function planSiteRules() {
    // Only real symbols count as symbols; which letters and digits may appear is set by the types.
    const { symbols, skipped } = Charsets.passphraseSymbols(el.ruleSymbols.value);
    el.symbolsNote.hidden = skipped.length === 0;
    el.symbolsNote.textContent = skipped.length === 0 ? '' : `${skipped.join(' ')} ${skipped.length === 1 ? 'is' : 'are'} skipped: the ticked types say which letters and digits are allowed.`;
    const pools = {};
    const lists = analyzePools(symbols.join('')).pools;
    for (const pool of lists) {
      const type = ['upper', 'lower', 'digits'].find((t) => Charsets.SETS[t].includes(pool[0])) || 'symbols';
      pools[type] = pool;
    }
    const rules = {
      pools, min: numberIn(el.ruleMin), max: numberIn(el.ruleMax),
      startLetter: el.ruleStart.checked, noTwice: el.ruleTwice.checked, unique: el.ruleUnique.checked,
      least: { upper: numberIn(el.ruleUpper), digits: numberIn(el.ruleDigits), symbols: numberIn(el.ruleSymbolsLeast) }
    };
    const key = JSON.stringify(rules);
    if (siteRules.key !== key) siteRules = { key, plan: Rules.plan(rules) };
    const { plan } = siteRules;
    if (plan.problem) {
      showProblem(plan.problem);
      return { placeholder: 'No password can follow these rules.' };
    }
    if (el.symbols.checked && symbols.length === 0) showProblem('Enter at least one symbol the site allows, or turn Symbols off.');
    return { make: () => Rules.make(plan, rng), count: plan.count };
  }

  function planPassphrase() {
    el.wordsOut.textContent = el.words.value;
    el.numDigitsField.hidden = el.num.value === 'none';
    const { words, enough } = LISTS[el.list.value];
    el.wordlistNote.textContent = `Words are picked at random from a list of ${words.length.toLocaleString('en-US')} by EFF (about ${Math.log2(words.length).toFixed(1)} bits per word). Use ${enough} or more words for important accounts.`;
    const options = {
      count: Number(el.words.value), sep: el.sep.value, cap: el.cap.value, num: el.num.value, digits: Number(el.numDigits.value),
      sym: el.sym.value, symbols: useSymbols(el.sym.value, el.passphraseSymbols, el.passphraseNote, 'passphrases')
    };
    return { make: () => Passphrase.make(words, options, rng), count: Entropy.passphraseCount(words.length, options) };
  }

  function planPin() {
    const length = Number(el.pinLength.value);
    el.pinLengthOut.textContent = el.pinLength.value;
    el.pinDatesField.hidden = !el.pinAvoid.checked || !Pin.DATE_LENGTHS.includes(length);
    el.pinDatesForm.textContent = { 4: 'MMDD DDMM 1900–2099', 6: 'DDMMYY MMDDYY YYMMDD', 8: 'DDMMYYYY MMDDYYYY YYYYMMDD' }[length] || '';
    const options = { length, avoid: el.pinAvoid.checked, dates: el.pinDates.checked };
    const count = Pin.count(options);
    el.pinNote.textContent = `${count.toLocaleString('en-US')} of ${(10n ** BigInt(length)).toLocaleString('en-US')} PINs are allowed, each equally likely.`;
    return { make: () => Pin.make(options, rng), count };
  }

  function planPronounceable() {
    el.syllablesOut.textContent = el.syllables.value;
    el.prNumDigitsField.hidden = el.prNum.value === 'none';
    const options = {
      syllables: Pronounceable.SYLLABLES[el.shape.value], count: Number(el.syllables.value),
      sep: el.prSep.value, cap: el.prCap.value, num: el.prNum.value, digits: Number(el.prNumDigits.value),
      sym: el.prSym.value, symbols: useSymbols(el.prSym.value, el.pronounceableSymbols, el.pronounceableNote, 'pronounceable passwords')
    };
    const count = Entropy.pronounceableCount(options, Pronounceable.chunkSizes(options.count).length);
    const asLong = Math.round(Entropy.countBits(count) / Math.log2(RANDOM_CHARACTERS));
    el.pronounceableStrength.textContent = `Pronounceable passwords need to be longer than random ones for the same strength. This one is about as strong as ${asLong} random letters, digits and symbols.`;
    return { make: () => Pronounceable.make(options, rng, Passphrase.finish), count };
  }

  function showProblem(text) {
    el.optsNote.textContent = text;
    el.optsNote.hidden = false;
  }

  function generate() {
    if (mode === 'check') return;
    el.copyNote.textContent = '';
    el.listNote.hidden = true;
    el.optsNote.hidden = true;
    el.symbolField.hidden = mode === 'password' && el.rulesOn.checked; // the rules have their own list
    const plan = MODES[mode].plan();
    if (plan.placeholder) {
      showPlaceholder(plan.placeholder);
      return;
    }
    const n = numberIn(el.howMany);
    const distinct = el.distinct.checked;
    el.distinctField.hidden = n === 1;
    results = Batch.make({ ...plan, n, distinct });
    showAsList(n > 1);
    if (results.length < n) {
      const possible = results.length === 1 ? 'Only 1 result is possible' : `Only ${results.length} different results are possible`;
      listMessage(`${possible} with these options, so the list has ${results.length} instead of ${n}.`);
    }
    el.copy.disabled = false;
    el.qr.disabled = false;
    el.generate.disabled = false;
    renderOutput();
    renderStrength(Entropy.countBits(plan.count));
  }

  function setMode(next) {
    clearCheck('');
    mode = next;
    const checking = next === 'check';
    el.checkBox.hidden = !checking;
    el.makeActions.hidden = checking;
    el.makeOptions.hidden = checking;
    el.crackCaption.textContent = checking ? 'Estimated time to crack: trying likely passwords first' : 'Average time to crack: when half of all possibilities have been tried';
    Object.entries(MODES).forEach(([name, { tab, options }]) => {
      tab.setAttribute('aria-selected', String(name === next));
      tab.tabIndex = name === next ? 0 : -1;
      options.hidden = name !== next;
    });
    el.legendSymbols.hidden = next !== 'password';
    el.legend.hidden = next === 'pin' || checking; // a PIN has only digits
    placeSymbolField();
    if (checking) {
      openCheck();
    } else {
      el.output.setAttribute('aria-label', MODES[next].label);
      generate();
    }
    saveSettings();
  }

  /* One symbol list for every mode: the field sits with the options in use. */
  function placeSymbolField() {
    const slot = { passphrase: el.passphraseSymbols, pronounceable: el.pronounceableSymbols }[mode];
    if (slot) slot.append(el.symbolField);
    else el.symbolsNote.before(el.symbolField);
  }

  /* ---------- Events ---------- */
  Object.entries(MODES).forEach(([name, { tab }], i, all) => {
    tab.addEventListener('click', () => setMode(name));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: all.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const [next, { tab: nextTab }] = all[(to + all.length) % all.length];
      nextTab.focus();
      setMode(next);
    });
  });
  el.generate.addEventListener('click', generate);

  const clampLength = (v) => Math.min(64, Math.max(8, Math.round(Number(v)) || 8));

  el.length.addEventListener('input', () => {
    el.lengthNum.value = el.length.value;
    generate();
    saveSettings();
  });
  el.lengthNum.addEventListener('input', () => {
    const n = Number(el.lengthNum.value);
    if (n >= 8 && n <= 64) {
      el.length.value = String(Math.round(n));
      generate();
      saveSettings();
    }
  });
  el.lengthNum.addEventListener('change', () => {
    el.lengthNum.value = String(clampLength(el.lengthNum.value));
    if (el.length.value === el.lengthNum.value) return; // already in use: keep the password shown
    el.length.value = el.lengthNum.value;
    generate();
    saveSettings();
  });

  el.clearClip.addEventListener('change', saveSettings);

  ['upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous',
    'rulesOn', 'ruleMin', 'ruleMax', 'ruleSymbols', 'ruleStart', 'ruleTwice', 'ruleUnique', 'ruleUpper', 'ruleDigits', 'ruleSymbolsLeast',
    'list', 'words', 'sep', 'cap', 'num', 'numDigits', 'sym', 'pinLength', 'pinAvoid', 'pinDates',
    'howMany', 'distinct', 'syllables', 'shape', 'prSep', 'prCap', 'prNum', 'prNumDigits', 'prSym'].forEach((k) => {
    el[k].addEventListener('input', () => { generate(); saveSettings(); });
    // Leaving a number box shows the value in use. It must not make new results: the click that
    // leaves it may be on a Copy or Download button.
    if (el[k].type === 'number') el[k].addEventListener('change', () => { el[k].value = String(numberIn(el[k])); });
  });

  // The result box counts as a text field, so shortcuts don't work in it: Escape leaves it.
  el.output.addEventListener('keydown', (e) => { if (e.key === 'Escape') el.output.blur(); });

  el.toggle.addEventListener('click', () => {
    hidden = !hidden;
    el.toggle.setAttribute('aria-pressed', String(hidden));
    el.toggle.textContent = hidden ? 'Show' : 'Hide';
    renderOutput();
  });

  /* ---------- Check mode ----------
     What is typed lives only in the field. It is not in Settings.FIELDS, so it can't be saved, and
     it is cleared when leaving Check and when the page is hidden, closed or left. */
  const CHECKER_FILES = ['core', 'language-common', 'language-en'].map((name) => `assets/js/vendor/zxcvbn-ts/${name}.js`);
  let sayTimer = 0;
  let checker = null; // a promise of Checker's check function, once Check mode was opened

  /* Adds scripts to the page, one after the other. */
  function loadScripts(files) {
    return files.reduce((before, src) => before.then(() => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error(src)); };
      document.head.append(script);
    })), Promise.resolve());
  }

  /* A connection that just came back may need a moment, so while online it tries four times. */
  async function loadChecker() {
    for (let left = 3; ; left--) {
      try {
        await loadScripts(CHECKER_FILES);
        return Checker.create(window.zxcvbnts);
      } catch (e) {
        if (left === 0 || !navigator.onLine) throw e;
        await new Promise((resolve) => { setTimeout(resolve, 1000); });
      }
    }
  }

  /* The word lists are large (1.8 MB), so they load when Check is opened for the first time. */
  function openCheck() {
    results = [];
    showAsList(false);
    el.output.hidden = true;
    el.listNote.hidden = true;
    showNoCheck(); // not the strength of the mode before
    PwaView.refresh();
    if (checker) return;
    el.checkStatus.textContent = 'Loading the word lists…';
    checker = loadChecker();
    checker.then(() => {
      el.checkStatus.textContent = '';
      runCheck();
      PwaView.refresh(); // they are kept now
    }, () => {
      checker = null; // try again next time
      el.checkStatus.textContent = navigator.onLine ? 'The word lists could not be loaded, so nothing can be checked. Reload the page to try again.' : Pwa.TEXT.noCheck;
    });
  }

  window.addEventListener('online', () => { if (mode === 'check' && !checker) openCheck(); });

  const listItems = (texts) => texts.map((text) => {
    const item = document.createElement('li');
    item.append(...[text].flat());
    return item;
  });

  /* The pieces found. Their text only shows while the password does. */
  function describePieces(pieces) {
    const known = pieces.filter((p) => p.what !== 'a separator');
    if (el.checkInput.type === 'text') {
      return known.map(({ text, what }) => {
        const code = document.createElement('code');
        code.textContent = text;
        return [code, `: ${what}`];
      });
    }
    const counts = new Map();
    known.forEach(({ what }) => counts.set(what, (counts.get(what) || 0) + 1));
    return Array.from(counts, ([what, n]) => `${what[0].toUpperCase()}${what.slice(1)}${n > 1 ? `, ${n} times` : ''}`);
  }

  async function runCheck() {
    if (!checker || mode !== 'check') return;
    const check = await checker;
    const password = el.checkInput.value;
    if (password === '' || mode !== 'check') {
      if (mode === 'check') showNoCheck();
      return;
    }
    const { bits, guesses, pieces, suggestions } = check(password);
    // The estimate is the number of guesses itself, not half of all possibilities.
    renderStrength(bits, Entropy.describeGuesses(guesses), Entropy.crackTimes(bits + 1));
    const { level, label } = Entropy.describe(bits);
    el.checkPieces.replaceChildren(...listItems(describePieces(pieces)));
    const advice = level >= 4 ? ['Use it for one account only, and keep it in a password manager.']
      : ['Make a random one instead, with the Password or Passphrase tab.'];
    el.checkAdvice.replaceChildren(...listItems(suggestions.concat(advice)));
    // Read out once typing stops, not at every character.
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { el.checkSaid.textContent = `${label}: ${el.crackTime.textContent} to crack with slow hashing.`; }, 700);
  }

  function showNoCheck() {
    clearTimeout(sayTimer);
    el.checkSaid.textContent = '';
    renderNoStrength();
    el.checkPieces.replaceChildren(...listItems(['Type a password to see what it is made of.']));
    el.checkAdvice.replaceChildren(...listItems(['Check a password before you keep using it.']));
  }

  function showTyped(visible) {
    el.checkInput.type = visible ? 'text' : 'password';
    el.checkShow.textContent = visible ? 'Hide' : 'Show';
    el.checkShow.setAttribute('aria-pressed', String(visible));
  }

  /* Forgets what was typed, and everything shown about it. */
  function clearCheck(message) {
    if (mode !== 'check') return;
    const had = el.checkInput.value !== '';
    el.checkInput.value = '';
    showTyped(false);
    showNoCheck();
    if (checker) el.checkStatus.textContent = had ? message : '';
  }

  el.checkInput.addEventListener('input', () => {
    el.checkStatus.textContent = '';
    el.checkSaid.textContent = '';
    runCheck();
  });
  el.checkShow.addEventListener('click', () => {
    showTyped(el.checkInput.type === 'password');
    runCheck();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearCheck('Cleared, because the page was hidden.'); });
  window.addEventListener('pagehide', () => clearCheck(''));

  /* ---------- QR code ----------
     Made when asked for, and gone when the dialog closes: by its button, Escape, after 60 seconds
     or when the page is left. */
  const QR_OPEN = 60; // seconds
  let qrLibrary = null; // a promise, once a code was asked for
  let qrOpen = null;    // { endsAt, ticker } while the dialog is open

  function showQr(text, title) {
    qrLibrary = qrLibrary || loadScripts(['assets/js/vendor/qrcode-generator/qrcode.js']).then(() => window.qrcode);
    qrLibrary.then((qrcode) => {
      if (document.querySelector('dialog[open]')) return;
      const matrix = Qr.matrix(qrcode, text);
      const size = matrix.length + 2 * Qr.QUIET;
      el.qrCode.setAttribute('viewBox', `${-Qr.QUIET} ${-Qr.QUIET} ${size} ${size}`);
      el.qrCode.firstElementChild.setAttribute('d', Qr.svgPath(matrix));
      el.qrCode.setAttribute('aria-label', title);
      el.qrTitle.textContent = title;
      el.qrDialog.showModal();
      qrOpen = { endsAt: Date.now() + QR_OPEN * 1000, ticker: setInterval(tickQr, 1000) };
      tickQr();
    }).catch(() => {
      qrLibrary = null; // try again next time
      el.copyNote.textContent = navigator.onLine ? 'The QR code could not be made. Reload the page to try again.' : Pwa.TEXT.noQr;
    });
  }

  function tickQr() {
    if (!qrOpen) return;
    const left = Math.ceil((qrOpen.endsAt - Date.now()) / 1000);
    if (left > 0) {
      el.qrCountdown.textContent = `${left} s left`;
      return;
    }
    el.qrDialog.close();
    el.copyNote.textContent = `The QR code closed after ${QR_OPEN} seconds.`;
  }

  el.qrDialog.addEventListener('close', () => {
    if (qrOpen) clearInterval(qrOpen.ticker);
    qrOpen = null;
    el.qrCode.firstElementChild.removeAttribute('d');
  });
  el.qr.addEventListener('click', () => showQr(results[0], 'QR code'));
  document.addEventListener('visibilitychange', tickQr); // timers of a hidden page can be late
  window.addEventListener('pagehide', () => el.qrDialog.close());
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });

  /* ---------- Clearing the clipboard ----------
     An option, off by default. Turning it on asks the browser, right then, to let the page read
     the clipboard; refused or impossible (Firefox, Safari), the option goes back off with a note.
     Copy itself never asks. The clipboard is cleared 30 s after copying only if it still holds
     the copied password, so nothing the user copied since is lost. */
  const CLEAR_AFTER = 30; // seconds
  let watch = null; // { value, endsAt, ticker }: the copy being watched, kept in memory only

  function clipMessage(text) {
    el.clipNote.textContent = text;
    el.clipCountdown.textContent = '';
  }

  function stopWatching() {
    if (watch) clearInterval(watch.ticker);
    watch = null;
    el.clipCountdown.textContent = '';
  }

  /* The clipboard-read permission, without asking: granted, prompt, denied, or unsupported
     where the browser has no such permission (Firefox, Safari). */
  async function clipboardPermission() {
    if (!navigator.clipboard || !navigator.clipboard.readText || !navigator.permissions) return 'unsupported';
    try {
      return (await navigator.permissions.query({ name: 'clipboard-read' })).state;
    } catch (e) {
      return 'unsupported';
    }
  }

  function turnClearingOff(note) {
    el.clearClip.checked = false;
    saveSettings();
    clipMessage(note);
  }

  /* Turning the option on: say why the browser will ask, then ask while the click still counts
     as the user's own action. */
  async function askForClipboard() {
    clipMessage('Your browser will ask to let this page read the clipboard, so it can check the clipboard still holds your password before clearing it.');
    const state = await clipboardPermission();
    if (!el.clearClip.checked) return; // turned off again meanwhile
    if (state === 'unsupported') {
      turnClearingOff('This browser doesn\'t let the page check the clipboard, so the option is off. Clear it yourself after pasting.');
      return;
    }
    if (state === 'denied') {
      turnClearingOff('Clipboard permission is blocked for this page, so the option is off.');
      return;
    }
    if (state === 'prompt') {
      try {
        await navigator.clipboard.readText();
      } catch (e) {
        if (el.clearClip.checked) turnClearingOff('Clipboard permission was refused, so the option is off.');
        return;
      }
    }
    if (el.clearClip.checked) clipMessage(`The clipboard will be cleared ${CLEAR_AFTER} seconds after each copy.`);
  }

  function clearIfUnchanged(w) {
    navigator.clipboard.readText()
      .then((text) => {
        if (watch !== w) return;
        if (text.replace(/\r\n/g, '\n') !== w.value) { // Windows may change the line ends of a list
          clipMessage('The clipboard was left as it is: it no longer holds the password.');
          return;
        }
        return navigator.clipboard.writeText('').then(() => { if (watch === w) clipMessage('Clipboard cleared.'); });
      })
      .catch(() => { if (watch === w) clipMessage('The clipboard could not be checked, so it was left as it is.'); })
      .finally(() => { if (watch === w) stopWatching(); });
  }

  function tick(w) {
    const left = Math.ceil((w.endsAt - Date.now()) / 1000);
    if (left > 0) {
      el.clipCountdown.textContent = `${left} s`;
      return;
    }
    clearInterval(w.ticker);
    el.clipCountdown.textContent = '';
    if (document.hasFocus()) {
      clearIfUnchanged(w);
    } else {
      // The browser only lets a focused page read the clipboard: check when the user is back.
      clipMessage('The clipboard will be cleared when you come back to this page.');
      window.addEventListener('focus', () => { if (watch === w) clearIfUnchanged(w); }, { once: true });
    }
  }

  function startWatching(value) {
    stopWatching();
    const w = { value };
    watch = w;
    clipMessage('');
    clipboardPermission().then((state) => {
      if (watch !== w) return;
      if (state !== 'granted') {
        // Never ask here: only turning the option on asks.
        clipMessage('The page can\'t check the clipboard any more, so it won\'t be cleared. Turn the option off and on again to allow it.');
        watch = null;
        return;
      }
      clipMessage(`The clipboard will be cleared in ${CLEAR_AFTER} seconds.`);
      w.endsAt = Date.now() + CLEAR_AFTER * 1000;
      tick(w);
      w.ticker = setInterval(() => tick(w), 1000);
    });
  }

  el.clearClip.addEventListener('change', () => {
    if (el.clearClip.checked) {
      askForClipboard();
      return;
    }
    stopWatching();
    clipMessage('');
  });

  /* ---------- Copying ---------- */
  let copied = null; // { button, timer } while a button says "Copied"

  function endCopied() {
    if (!copied) return;
    clearTimeout(copied.timer);
    copied.button.textContent = copied.label;
    copied = null;
  }

  /* Copies text and says so on the button and in the note; blocked() runs when the browser refuses. */
  function copyText(text, button, said, blocked) {
    const done = () => {
      if (el.clearClip.checked) startWatching(text);
      endCopied(); // a second copy gets its own full message
      el.copyNote.textContent = said;
      const label = button.textContent;
      button.textContent = 'Copied';
      copied = { button, label, timer: setTimeout(() => { endCopied(); el.copyNote.textContent = ''; }, 1800) };
    };
    try {
      navigator.clipboard.writeText(text).then(done, blocked);
    } catch (e) { blocked(); }
  }

  /* When copying is blocked: selects a result, so that Ctrl/Cmd + C copies it. */
  function select(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    el.copyNote.textContent = 'Press Ctrl/Cmd + C to copy';
  }

  el.copy.addEventListener('click', () => {
    if (results.length === 0) return;
    copyText(results[0], el.copy, 'Copied to clipboard', () => {
      if (hidden) el.toggle.click();
      select(el.outputShown);
    });
  });

  el.results.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const i = Array.from(el.results.children).indexOf(button.closest('li'));
    if ('qr' in button.dataset) {
      showQr(results[i], `QR code for number ${i + 1}`);
      return;
    }
    copyText(results[i], button, `Copied number ${i + 1}`, () => {
      if (hidden) el.toggle.click();
      select(el.results.children[i].querySelector('.value'));
    });
  });

  el.copyAll.addEventListener('click', () => {
    copyText(results.join('\n'), el.copyAll, `Copied all ${results.length}`, () => {
      el.copyNote.textContent = 'This browser blocked copying. Download the list instead.';
    });
  });

  /* ---------- Downloading and clearing the list ---------- */
  function listMessage(text) {
    el.listNote.textContent = text;
    el.listNote.hidden = text === '';
  }

  function download(text, type, extension) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${MODES[mode].file}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000); // after the browser has read it
  }

  el.downloadTxt.addEventListener('click', () => {
    download(Exporter.txt(results), 'text/plain;charset=utf-8', 'txt');
    listMessage('');
  });

  el.downloadCsv.addEventListener('click', () => {
    download(Exporter.csv(results, MODES[mode].heading), 'text/csv;charset=utf-8', 'csv');
    const risky = results.filter(Exporter.isRisky).length;
    if (risky > 0) {
      listMessage(`${risky} of them ${risky === 1 ? 'starts' : 'start'} with = + - or @. The .csv puts a ' in front, so a spreadsheet can't run them as formulas; leave it out when you use them.`);
    } else {
      listMessage(mode === 'pin' ? 'Spreadsheets may drop the zeros a PIN starts with. The .txt keeps them.' : '');
    }
  });

  el.clearList.addEventListener('click', () => {
    endCopied();
    showPlaceholder('Cleared. Press Generate new for more.');
    el.generate.disabled = false;
    el.copyNote.textContent = '';
    listMessage('');
    el.generate.focus(); // the Clear button is gone
  });

  /* ---------- Theme: System, Light or Dark ---------- */
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const themeButtons = Array.from(document.querySelectorAll('[data-theme-choice]'));
  let theme = Settings.loadTheme();

  function applyTheme() {
    const dark = theme === 'dark' || (theme === 'system' && darkQuery.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  function showTheme() {
    themeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === theme)));
  }

  themeButtons.forEach((button, i) => {
    button.addEventListener('click', () => {
      theme = button.dataset.themeChoice;
      Settings.saveTheme(theme);
      showTheme();
      applyTheme();
    });
    // Left and right arrows move between the three; Enter or Space chooses.
    button.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      themeButtons[(i + step + themeButtons.length) % themeButtons.length].focus();
    });
  });
  showTheme();
  darkQuery.addEventListener('change', applyTheme); // follow the system while on System

  /* ---------- Keyboard shortcuts ----------
     Each presses a button of the page, so it does just what the button does, and nothing while the
     button is hidden or disabled. index.html lists the same keys in the dialog. */
  const SHORTCUTS = [
    { keys: ['g', ' '], button: () => el.generate },
    { keys: ['c'], button: () => (asList ? el.copyAll : el.copy) },
    { keys: ['h'], button: () => (mode === 'check' ? el.checkShow : el.toggle) },
    { keys: ['q'], button: () => (asList ? focusedRowQr() : el.qr) },
    { keys: ['?'], button: () => el.helpOpen }
  ];
  const TIPS = [
    [el.generate, 'New result', 'G', 'Space'], [el.copy, 'Copy', 'C'], [el.copyAll, 'Copy all', 'C'], [el.qr, 'Show as QR code', 'Q'],
    [el.toggle, 'Hide or show', 'H'], [el.checkShow, 'Hide or show', 'H'], [el.helpOpen, 'Show this list', '?']
  ];

  /* In a list the key is for the row with the focus; without one, it says what to do. */
  function focusedRowQr() {
    const row = document.activeElement.closest('#results li');
    if (!row) el.copyNote.textContent = 'Each result in the list has its own QR button.';
    return row && row.querySelector('[data-qr]');
  }

  /* Where keys belong to what has the focus: typing, choosing from a list, and the result box,
     which screen readers treat as a text field. Space also belongs to anything it can press. */
  const TEXT_FIELDS = 'input:not([type="checkbox"], [type="range"]), select, textarea, [role="textbox"], [contenteditable]';
  const USES_SPACE = 'button, input, a[href], summary, [tabindex]';

  document.addEventListener('keydown', (e) => {
    if (!el.shortcuts.checked || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.shiftKey && e.key !== '?') return;
    const key = e.key.toLowerCase();
    const shortcut = SHORTCUTS.find(({ keys }) => keys.includes(key));
    if (!shortcut || document.querySelector('dialog[open]')) return;
    if (e.target.closest(TEXT_FIELDS) || (key === ' ' && e.target.closest(USES_SPACE))) return;
    const button = shortcut.button();
    if (!button || button.disabled || !button.checkVisibility()) return;
    e.preventDefault(); // Space would also scroll, and Firefox may search the page
    if (!e.repeat) button.click();
  });

  /* Tooltips and aria-keyshortcuts, only while the shortcuts are on. */
  function showShortcuts() {
    for (const [button, what, ...keys] of TIPS) {
      if (el.shortcuts.checked) {
        button.dataset.tip = `${what} (${keys.join(' or ')})`;
        button.setAttribute('aria-keyshortcuts', keys.join(' '));
      } else {
        delete button.dataset.tip;
        button.removeAttribute('aria-keyshortcuts');
      }
    }
  }
  el.shortcuts.addEventListener('change', () => { showShortcuts(); saveSettings(); });
  el.helpOpen.addEventListener('click', () => el.helpDialog.showModal());

  /* ---------- Start ---------- */
  applyTheme();
  loadSettings();
  showShortcuts();
  showCrackTable();
  setMode(mode);
  document.documentElement.dataset.ready = ''; // style.css shows the options now
  PwaView.init({ openMode: setMode });

  return Object.freeze({ generate, setMode });
})();
