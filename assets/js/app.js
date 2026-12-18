/*
 * App: the page UI. Reads the controls, calls the pure modules (Random, Charsets, Password,
 * Passphrase, Entropy, Settings, WordlistCurrent), renders the result and handles events.
 * The only script that touches the DOM. It starts as soon as it runs (deferred, so the
 * page is parsed by then).
 */
const App = (function () {
  'use strict';

  /* ---------- Data ---------- */
  const WORDS = WordlistCurrent;

  /* ---------- Secure randomness ---------- */
  const rng = Random.create(); // crypto.getRandomValues

  /* ---------- Elements ---------- */
  const $ = (id) => document.getElementById(id);
  const el = {
    modePassword: $('modePassword'), modePassphrase: $('modePassphrase'),
    output: $('output'), outputShown: $('outputShown'), outputText: $('outputText'), generate: $('generate'), copy: $('copy'), toggle: $('toggle'), copyNote: $('copyNote'),
    strength: document.querySelector('.strength'), meterSegments: Array.from(document.querySelectorAll('#meter span')), strengthLabel: $('strengthLabel'), bits: $('bits'), crack: $('crack'),
    passwordOpts: $('passwordOpts'), passphraseOpts: $('passphraseOpts'),
    length: $('length'), lengthNum: $('lengthNum'), lengthOut: $('lengthOut'),
    upper: $('upper'), lower: $('lower'), digits: $('digits'), symbols: $('symbols'), symbolChars: $('symbolChars'), ambiguous: $('ambiguous'), optsNote: $('optsNote'), symbolsNote: $('symbolsNote'),
    words: $('words'), wordsOut: $('wordsOut'), sep: $('sep'), cap: $('cap'), num: $('num'), wordlistNote: $('wordlistNote')
  };

  let mode = 'password';
  let current = '';   // the real value, never saved anywhere
  let hidden = false;

  /* ---------- Settings (saved without the password itself) ---------- */
  function saveSettings() {
    const data = { mode };
    Settings.FIELDS.forEach((k) => { data[k] = el[k].type === 'checkbox' ? el[k].checked : el[k].value; });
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
    if (data.mode === 'passphrase') mode = 'passphrase';
    el.lengthNum.value = el.length.value;
  }

  /* ---------- Generation ---------- */
  function symbolPool() {
    return Charsets.symbolPool(el.symbolChars.value);
  }

  function analyzePools() {
    return Charsets.analyze({
      upper: el.upper.checked, lower: el.lower.checked, digits: el.digits.checked, symbols: el.symbols.checked,
      symbolChars: el.symbolChars.value, ambiguous: el.ambiguous.checked
    });
  }

  /* Estimated entropy in bits for the current settings. */
  function entropyBits(pools) {
    if (mode === 'passphrase') return Entropy.passphraseBits(Number(el.words.value), WORDS.length, el.num.checked);
    return Entropy.passwordBits(Number(el.length.value), pools);
  }

  /* ---------- Strength text ---------- */
  function renderStrength(bits) {
    const strength = Entropy.describe(bits);
    el.strength.dataset.level = String(strength.level);
    el.strengthLabel.textContent = strength.label;
    el.bits.textContent = strength.bitsText;
    el.meterSegments.forEach((seg, i) => seg.classList.toggle('on', i <= strength.level));
    el.crack.textContent = strength.crackText;
  }

  /* ---------- Rendering ---------- */
  /* Sighted users see digits in bold and symbols underlined; screen readers get plain text. */
  function renderOutput() {
    el.outputShown.textContent = '';
    el.outputText.textContent = '';
    if (!current) return;
    if (hidden) {
      el.outputShown.textContent = '•'.repeat(Array.from(current).length);
      el.outputText.textContent = 'Hidden';
      return;
    }
    Array.from(current).forEach((ch) => {
      if (/[A-Za-z]/.test(ch)) {
        el.outputShown.appendChild(document.createTextNode(ch));
      } else {
        const span = document.createElement('span');
        span.className = /[0-9]/.test(ch) ? 'd' : 's';
        span.textContent = ch;
        el.outputShown.appendChild(span);
      }
    });
    el.outputText.textContent = current;
  }

  function showPlaceholder(text) {
    current = '';
    el.outputShown.textContent = '';
    const p = document.createElement('span');
    p.className = 'ph';
    p.textContent = text;
    el.outputShown.appendChild(p);
    el.outputText.textContent = text;
    el.copy.disabled = true;
    el.generate.disabled = true;
    el.strength.dataset.level = 'none';
    el.strengthLabel.textContent = '—';
    el.bits.textContent = '';
    el.meterSegments.forEach((seg) => seg.classList.remove('on'));
    el.crack.textContent = '';
  }

  function generate() {
    el.copyNote.textContent = '';
    el.optsNote.hidden = true;
    let bits;

    if (mode === 'password') {
      el.lengthOut.textContent = el.length.value;
      const { pools, repeated, onlyLookalikes } = analyzePools();
      el.symbolsNote.hidden = repeated.length === 0;
      el.symbolsNote.textContent = repeated.length === 0 ? '' :
        `${repeated.join(' ')} ${repeated.length === 1 ? 'is' : 'are'} already a letter or digit you chose, so ${repeated.length === 1 ? 'it counts' : 'they count'} once.`;

      if (el.symbols.checked && symbolPool().length === 0) {
        el.optsNote.textContent = 'Enter at least one symbol, or turn Symbols off.';
        el.optsNote.hidden = false;
      } else if (onlyLookalikes) {
        el.optsNote.textContent = 'All your symbols look like letters or digits and are left out, so there are no symbols. Add others, or allow look-alikes.';
        el.optsNote.hidden = false;
      }
      if (pools.length === 0) {
        showPlaceholder('Choose at least one character type.');
        return;
      }
      current = Password.make(Number(el.length.value), pools, rng);
      bits = entropyBits(pools);
    } else {
      el.wordsOut.textContent = el.words.value;
      current = Passphrase.make(WORDS, Number(el.words.value), el.sep.value, el.cap.checked, el.num.checked, rng);
      bits = entropyBits([]);
    }

    el.copy.disabled = false;
    el.generate.disabled = false;
    renderOutput();
    renderStrength(bits);
  }

  function setMode(next) {
    mode = next;
    el.modePassword.setAttribute('aria-pressed', String(next === 'password'));
    el.modePassphrase.setAttribute('aria-pressed', String(next === 'passphrase'));
    el.passwordOpts.hidden = next !== 'password';
    el.passphraseOpts.hidden = next !== 'passphrase';
    el.output.setAttribute('aria-label', next === 'password' ? 'Generated password' : 'Generated passphrase');
    generate();
    saveSettings();
  }

  /* ---------- Events ---------- */
  el.modePassword.addEventListener('click', () => setMode('password'));
  el.modePassphrase.addEventListener('click', () => setMode('passphrase'));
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
    el.length.value = el.lengthNum.value;
    generate();
    saveSettings();
  });

  ['upper', 'lower', 'digits', 'symbols', 'symbolChars', 'ambiguous', 'words', 'sep', 'cap', 'num'].forEach((k) => {
    el[k].addEventListener('input', () => { generate(); saveSettings(); });
    el[k].addEventListener('change', () => { generate(); saveSettings(); });
  });

  el.toggle.addEventListener('click', () => {
    hidden = !hidden;
    el.toggle.setAttribute('aria-pressed', String(hidden));
    el.toggle.textContent = hidden ? 'Show' : 'Hide';
    renderOutput();
  });

  let copiedTimer = 0;
  el.copy.addEventListener('click', () => {
    if (!current) return;
    const done = () => {
      el.copyNote.textContent = 'Copied to clipboard';
      el.copy.textContent = 'Copied';
      clearTimeout(copiedTimer); // a second copy gets its own full message
      copiedTimer = setTimeout(() => { el.copy.textContent = 'Copy'; el.copyNote.textContent = ''; }, 1800);
    };
    const fallback = () => {
      if (hidden) el.toggle.click();
      const range = document.createRange();
      range.selectNodeContents(el.outputShown);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      el.copyNote.textContent = 'Press Ctrl/Cmd + C to copy';
    };
    try {
      navigator.clipboard.writeText(current).then(done, fallback);
    } catch (e) { fallback(); }
  });

  /* ---------- Theme: System, Light or Dark ---------- */
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const themeRadios = Array.from(document.querySelectorAll('input[name="theme"]'));
  let theme = Settings.loadTheme();

  function applyTheme() {
    const dark = theme === 'dark' || (theme === 'system' && darkQuery.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  themeRadios.forEach((radio) => {
    radio.checked = radio.value === theme;
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      theme = radio.value;
      Settings.saveTheme(theme);
      applyTheme();
    });
  });
  darkQuery.addEventListener('change', applyTheme); // follow the system while on System

  /* ---------- Start ---------- */
  applyTheme();
  loadSettings();
  el.wordlistNote.textContent = 'Words are picked at random from a list of ' + WORDS.length + ' (about ' + Math.log2(WORDS.length).toFixed(1) + ' bits per word). Use 6 or more words for important accounts.';
  setMode(mode);

  return Object.freeze({ generate, setMode });
})();
