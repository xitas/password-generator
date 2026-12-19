# Password Generator

A password and passphrase generator built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/password-generator/](https://xitas.github.io/password-generator/)

## Features

- **Four modes:** random passwords, word-based passphrases, PINs and pronounceable passwords
- **Password options:** length from 8 to 64, uppercase, lowercase, numbers and symbols, a custom symbol list, and an option to leave out look-alike characters (`I`, `l`, `1`, `O`, `0`)
- **Passphrase options:** 3 to 10 words from EFF's long or short word list, choice of separator (or none), capitals (none, each first letter, or one whole word), and an optional number of 1 to 4 digits and symbol, each at the end or between two random words
- **Site rules** for passwords: length range, allowed symbols, at least N capitals, digits or symbols, starting with a letter, and no character twice in a row or more than once. Rules can be saved under a name, such as "My bank"
- **PIN options:** 4 to 12 digits, leaving out easily guessed PINs such as `1234`, `1212` or `2580`, and dates
- **Pronounceable options:** 4 to 20 syllables, simple or mixed, with a separator, capitals, a number and a symbol, such as `bakomi-tefuro-42`
- **Up to 500 at once**, as a numbered list to copy one by one or all together, or to download as `.txt` or `.csv`
- **Exact strength:** entropy in bits, a level word with a segmented meter, and the average time to crack for five kinds of attack, in a table that opens and closes
- **Readable output:** digits are bold and, in passwords, symbols are underlined, so they stand out without relying on color; screen readers get the password as plain text
- **Copy** with one click, with an option to clear the clipboard 30 seconds later; **Hide** the result when someone is looking over your shoulder
- Every selected character type appears in the password, and in every mode, every result the options allow is equally likely
- Remembers your settings (never the passwords)
- **System, light and dark** themes in soft grays, chosen with three icon buttons (monitor, sun, moon)
- Works offline: nothing is loaded from or sent to any other site

## Project structure

```
.
├── index.html                  # Page markup; lists the script load order
├── assets/
│   ├── css/style.css           # Styles
│   └── js/                     # Plain scripts, loaded in this order, one global each
│       ├── random.js           # Random: uniform random integers
│       ├── charsets.js         # Charsets: character sets and look-alike filtering
│       ├── password.js         # Password: random passwords from character pools
│       ├── rules.js            # Rules: passwords that follow a site's rules
│       ├── passphrase.js       # Passphrase: random words, with capitals, a number and a symbol
│       ├── pronounceable.js    # Pronounceable: passwords made of syllables
│       ├── pin.js              # Pin: random PINs without the easily guessed ones
│       ├── entropy.js          # Entropy: strength, bits and time to crack
│       ├── export.js           # Exporter: a list of results as .txt and .csv
│       ├── settings.js         # Settings: saves and loads the options, never a password
│       ├── wordlists/
│       │   ├── eff-long.js     # WordlistLong: EFF's long word list, 7,776 words
│       │   ├── eff-short.js    # WordlistShort: EFF's short word list, 1,296 words
│       │   └── LICENSE.txt     # Credit and license of the word lists (CC BY 4.0)
│       └── app.js              # App: the page UI
├── .github/workflows/test.yml  # CI: unit, statistical and browser tests
├── tests/
│   ├── unit/                   # Node unit tests (npm test), and known bugs as todo tests
│   ├── slow/                   # Statistical checks with millions of samples (npm run test:slow)
│   ├── browser/                # Playwright tests in Chromium and Firefox (npm run test:browser)
│   ├── fixtures/               # Recorded outputs for a fixed random sequence
│   └── helpers/
├── tools/                      # Dev scripts: local server, golden recorder, screenshots, word lists
├── LICENSE
└── README.md
```

Everything except `app.js` is plain logic with no DOM, so it runs in Node for the unit tests. The random source is passed in as a parameter: the page always uses `crypto.getRandomValues`, and tests can use a fixed sequence.

## Running tests

The page itself needs no installation. The tests need [Node.js](https://nodejs.org/) 22 or later, and Playwright's browsers for the browser tests:

```bash
npm ci
npx playwright install chromium firefox
npm test                # unit tests, a few seconds
npm run test:slow       # statistical checks with millions of samples, about a minute
npm run test:browser    # Chromium and Firefox, from file:// and over HTTP
npm run test:chromium   # Chromium only
```

- **Unit tests** (`tests/unit/`) use a fixed random sequence, so every result is exact and repeatable.
- **Statistical tests** (`tests/slow/`) check that numbers, characters, words and whole passwords are uniform, using the browser-grade random source. Each check has a fixed false-alarm rate of one in a million, and `tests/slow/power.test.js` shows that the same checks catch real bias. `npm test` runs a small sample of each.
- **Known bugs** are recorded as tests that fail because of the bug: todo tests in `tests/unit/known-bugs.test.js`, and expected failures in `tests/browser/known-bugs.spec.js`. They don't fail the run. To see the browser ones fail, run `KNOWN_BUGS=show npm run test:browser`.
- A failed browser test leaves a trace and a screenshot in `test-results/`. Open a trace with `npx playwright show-trace <file>`.

### In the Playwright Docker image (Linux)

The same image as CI, with the browsers already installed. Keep its tag in step with `@playwright/test` in `package-lock.json`. The extra `node_modules` volume keeps the container's Linux install apart from yours.

```bash
docker run --rm --ipc=host -e CI=1 -e HOME=/root \
  -v "$PWD":/work -v /work/node_modules -w /work \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  bash -c "npm ci && npx playwright test"
```

In PowerShell, use `${PWD}` in place of `"$PWD"` and a backtick in place of `\`. In Git Bash, put `MSYS_NO_PATHCONV=1` before the command.

### On GitHub

`.github/workflows/test.yml` runs on every push and pull request: unit tests on Node 22 and 24, the statistical tests, and the browser tests in Chromium and Firefox in the Playwright image, as parallel jobs of at most 5 minutes each. When a browser test fails, its trace and screenshot are kept as a build artifact for 14 days.

## Getting started

No installation needed. You can use the [live demo](https://xitas.github.io/password-generator/) or run it locally.

1. Clone the repository:
   ```bash
   git clone https://github.com/xitas/password-generator.git
   cd password-generator
   ```
2. Open `index.html` in your browser.

Optionally, serve it locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## How it works

- Random numbers come from `crypto.getRandomValues`, the browser's secure random number generator. `Math.random` is never used.
- Picking a character or word uses rejection sampling, so every option is equally likely and there is no modulo bias.
- A password draws every character from all chosen types together. If a chosen type is missing, it is thrown away and drawn again, so every password that has every chosen type is equally likely. A custom symbol that is also a chosen letter or digit counts once.
- Password entropy is exact: `log2` of the number of passwords that have every chosen type, counted by inclusion-exclusion. Passphrase entropy is exact too: `log2` of the number of different passphrases the options allow, counting the words, which word is in capitals, the number, the symbol, and where they go. This works because different choices never give the same text: in both word lists no word is the start of another, so even `None` as separator leaves only one way to read a passphrase. The tests check this with the Sardinas-Patterson algorithm. Letters and digits in the symbol list are skipped in passphrases, because they could be mistaken for part of a word or the number.
- With site rules, the passwords that follow every rule are counted exactly and numbered. One uniform random number then picks one of them, so strict rules are as fast and as fair as loose ones. If no password can follow the rules, the page says why.
- PINs are drawn digit by digit, and drawn again when they are left out: one digit, a repeated block, a run up or down, or one of a short list of common PINs. The strength counts exactly the PINs that remain.
- Pronounceable passwords are made of syllables that start with a consonant and have one vowel. A text can be split into such syllables in only one way, so different picks always give different passwords, and the strength is exact.
- Time to crack is the average case, when half of all possibilities have been tried, for five attackers: 100 guesses per hour (online login with limits), 10 per second (without limits), 10,000 per second (stolen database, slow hashing), 10 billion per second (fast hashing) and 1 trillion per second (a very large attacker). These are rough estimates, and reusing a password anywhere makes them meaningless.
- A Content-Security-Policy forbids the page to fetch, post or embed anything, and no referrer is sent.

## Notes

- Each word from the long list adds about 12.9 bits, and from the short list about 10.3. For important accounts, use 6 or more long words or 8 or more short ones.
- Passwords are only kept in memory while the page is open. Only your settings and theme are saved in `localStorage`, under `password-generator.settings` and `password-generator.theme`.
- The list of results is never saved. Saved site rules hold only the rules and their name, and stay on your device.
- In the `.csv`, results that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a `'` in front, so a spreadsheet can't run them as formulas. Leave it out when you use them. Spreadsheets may also drop the zeros a PIN starts with; the `.txt` is always exact.
- A PIN is only safe where wrong guesses are limited, such as on a phone or a bank card.
- **Clearing the clipboard** is off by default. It works only where the browser lets the page check that the clipboard still holds the password, so nothing you copied since is lost. When you turn it on in Chrome, Edge or another Chromium browser, the browser asks you to let the page read the clipboard; if you say no, the option turns itself off. In Firefox and Safari the page can't check, so the option stays off. Copying never asks for permission.
- If **Copy** is blocked when the page is opened as a local file, the page selects the text so you can press `Ctrl/Cmd + C`.

## Deploy with GitHub Pages

1. Push the project to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `master` and `/ (root)`, then save.
4. Your site will be live at `https://xitas.github.io/password-generator/`.

## License

Free for personal and other non-commercial use. Commercial use needs my permission: to ask, open an issue on GitHub. The full terms are in [LICENSE](LICENSE) (PolyForm Noncommercial License 1.0.0).

### Word lists

The passphrase word lists are the [long](https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt) and [short](https://www.eff.org/files/2016/09/08/eff_short_wordlist_1.txt) lists from [EFF's New Wordlists for Random Passphrases](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases) by the Electronic Frontier Foundation, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only the words are kept, without the dice numbers. The project's own license does not cover them.

| List | SHA-256 of EFF's file |
| --- | --- |
| Long | `addd35536511597a02fa0a9ff1e5284677b8883b83e986e43f15a3db996b903e` |
| Short | `8f5ca830b8bffb6fe39c9736c024a00a6a6411adb3f83a9be8bfeeb6e067ae69` |

`npm test` checks that the bundled words match these files.

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.
