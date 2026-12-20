# Password Generator

A password and passphrase generator built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/password-generator/](https://xitas.github.io/password-generator/)

## Features

- **Four modes:** random passwords, word-based passphrases, PINs and pronounceable passwords
- **Password options:** length from 8 to 64, uppercase, lowercase, numbers and symbols, a custom symbol list, and an option to leave out look-alike characters (`I`, `l`, `1`, `O`, `0`)
- **Passphrase options:** 3 to 10 words from EFF's long or short word list, choice of separator (or none), capitals (none, each first letter, or one whole word), and an optional number of 1 to 4 digits and symbol, each at the end or between two random words
- **Site rules** for passwords: length range, allowed symbols, at least N capitals, digits or symbols, starting with a letter, and no character twice in a row or more than once. Rules can be saved under a name, such as "My bank"
- **PIN options:** 4 to 12 digits, leaving out easily guessed PINs such as `1234`, `1212` or `2580`, and dates (in PINs of 4, 6 and 8 digits)
- **Pronounceable options:** 4 to 20 syllables, simple or mixed, with a separator, capitals, a number and a symbol, such as `bakomi-tefuro-42`
- **Check a password you already have:** how many guesses it would take, how long each kind of attack needs, what it is made of (a common password, a name, a keyboard pattern, a year and so on) and what to do about it. It all happens in the page, and what you type is never stored
- **Up to 500 at once**, as a numbered list to copy one by one or all together, or to download as `.txt` or `.csv`, with an option for no repeats
- **QR code** of any result, to move it to a phone or TV without typing. It closes by itself after 60 seconds
- **Keyboard shortcuts** for everything you do often
- **Exact strength:** entropy in bits, a level word with a segmented meter, and the average time to crack for five kinds of attack, in a table that opens and closes
- **Readable output:** digits are bold and, in passwords, symbols are underlined, so they stand out without relying on color; screen readers get the password as plain text
- **Copy** with one click, with an option to clear the clipboard 30 seconds later; **Hide** the result when someone is looking over your shoulder
- Every selected character type appears in the password, and in every mode, every result the options allow is equally likely
- Remembers your settings (never the passwords)
- **System, light and dark** themes in soft grays, chosen with three icon buttons (monitor, sun, moon)
- **Works offline and can be installed** as an app on computers and phones. Nothing is loaded from or sent to any other site

## Keyboard shortcuts

| Key | What it does |
| --- | --- |
| `G` or `Space` | New result |
| `C` | Copy, or copy all in a list |
| `H` | Hide or show |
| `Q` | QR code; in a list, for the result you are on |
| `?` | List the shortcuts |

They work when you aren't in a text field, number box, drop-down or the result box, and never with Ctrl, Alt, Shift or Cmd held. `Space` keeps its usual job on buttons, checkboxes and sliders. Press `Esc` to leave the result box. If they get in the way of a screen reader or voice control, turn them off in the list that `?` or the **Keyboard shortcuts** button opens.

## Install and offline use

After your first visit, the [live site](https://xitas.github.io/password-generator/) works without an internet connection.

- **Check and QR codes** use larger files (1.9 MB), which are saved when you first use them. To save them all at once, open **Check** and press **Make Check available offline**. If you are offline and they aren't saved yet, the page says so.
- **Install:** press **Install app** at the top of the page, where the browser offers it (Chrome, Edge and other Chromium browsers). On an iPhone or iPad, tap **Share**, then **Add to Home Screen**. The installed app has shortcuts for a new password, a new passphrase and Check: right-click its icon, or hold it on a phone.
- **Updates:** when a new version is ready, the page says so, with **Reload** and **Not now**. It never reloads by itself. Reloading clears the passwords shown; your settings stay.
- **Privacy:** only the app's own files are saved for offline use, never a password. Other apps can't share text or files with it.

**To remove the app:** in Chrome or Edge on a computer, open it and choose **Uninstall** in its three-dot menu. On a phone, hold its icon and choose **Uninstall** or **Remove app**.

**To clear its saved files:** remove the data of `xitas.github.io` in your browser's settings, under cookies and site data. This also removes the settings saved here, and the data of my other apps, because they share that address. To clear only this app, open its page in Chrome or Edge, press `F12`, open **Application**, and delete the entries that start with `password-generator.` under **Cache storage** and **Local storage**.

When you open `index.html` from disk, everything works offline anyway, but it can't be installed.

## Project structure

```
.
├── index.html                  # Page markup; lists the script load order
├── manifest.webmanifest        # Name, icons and shortcuts of the installed app
├── sw.js                       # Service worker: keeps the app's files for offline use
├── assets/
│   ├── css/style.css           # Styles
│   ├── icons/                  # App icons, drawn by tools/make-icons.js
│   └── js/                     # Plain scripts, loaded in this order, one global each
│       ├── random.js           # Random: uniform random integers
│       ├── charsets.js         # Charsets: character sets and look-alike filtering
│       ├── password.js         # Password: random passwords from character pools
│       ├── rules.js            # Rules: passwords that follow a site's rules
│       ├── passphrase.js       # Passphrase: random words, with capitals, a number and a symbol
│       ├── pronounceable.js    # Pronounceable: passwords made of syllables
│       ├── pin.js              # Pin: random PINs without the easily guessed ones
│       ├── batch.js            # Batch: several results at once, with or without repeats
│       ├── check.js            # Checker: how strong an existing password is
│       ├── entropy.js          # Entropy: strength, bits and time to crack
│       ├── export.js           # Exporter: a list of results as .txt and .csv
│       ├── qr.js               # Qr: a text as a QR code
│       ├── settings.js         # Settings: saves and loads the options, never a password
│       ├── pwa.js              # Pwa: offline use, updates and installing: the decisions
│       ├── wordlists/
│       │   ├── eff-long.js     # WordlistLong: EFF's long word list, 7,776 words
│       │   ├── eff-short.js    # WordlistShort: EFF's short word list, 1,296 words
│       │   └── LICENSE.txt     # Credit and license of the word lists (CC BY 4.0)
│       ├── vendor/             # Other people's code, unchanged, each with its license; loaded when first used
│       │   ├── zxcvbn-ts/      # Password strength estimator and its dictionaries (1.8 MB)
│       │   └── qrcode-generator/ # QR codes (57 KB)
│       ├── pwa-view.js         # PwaView: the same on the page: messages and buttons
│       └── app.js              # App: the page UI
├── .github/workflows/test.yml  # CI: unit, statistical and browser tests
├── tests/
│   ├── unit/                   # Node unit tests (npm test), and known bugs as todo tests
│   ├── slow/                   # Statistical checks with millions of samples (npm run test:slow)
│   ├── browser/                # Playwright tests in Chromium and Firefox (npm run test:browser)
│   ├── fixtures/               # Recorded outputs for a fixed random sequence
│   └── helpers/
├── tools/                      # Dev scripts: icons, service worker file list, local server, golden recorder, screenshots, word lists
├── LICENSE
└── README.md
```

Everything except `app.js` and `pwa-view.js` is plain logic with no DOM, so it runs in Node for the unit tests. The random source is passed in as a parameter: the page always uses `crypto.getRandomValues`, and tests can use a fixed sequence.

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
- After changing any file of the app, run `npm run build-sw`. It writes each file's hash into `sw.js`, so visitors get the new version. `npm test` fails until then.
- After changing the icon's design in `tools/make-icons.js`, run `npm run icons`, then `npm run build-sw`.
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
- With **No repeats in the list**, a result that is already in the list is thrown away and drawn again, so each one is equally likely among those not used yet. When fewer results are possible than you asked for, the list has all of them and says so.
- **Check** uses [zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn) to find common passwords, dictionary words, names, keyboard patterns, sequences, repeats, dates, look-alike swaps and reversed words. The page adds up the guesses for those pieces itself: separators count once, random characters count in full, and a famous phrase counts as one guess. A long password made of predictable pieces stays weak. It is an estimate: the dictionaries are mostly English, so words in other languages may be rated too high, and a few random passwords are rated too low, because Check has to guess how a password was made. The generator knows exactly.
- A Content-Security-Policy forbids the page to fetch, post or embed anything, and no referrer is sent.

## Notes

- Each word from the long list adds about 12.9 bits, and from the short list about 10.3. For important accounts, use 6 or more long words or 8 or more short ones.
- Passwords are only kept in memory while the page is open. Only your settings and theme are saved in `localStorage`, under `password-generator.settings` and `password-generator.theme`.
- What you type in **Check** is never saved, and is cleared when you leave Check, hide the page or close it. The page can't tell whether a password has leaked, because that would mean asking another site.
- Anyone who can see your screen can scan a QR code, so check who is around first.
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

### Bundled code

These files are unchanged, and `npm test` checks their SHA-256. The project's own license does not cover them.

| What | Version | License |
| --- | --- | --- |
| [zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn): core, common and English dictionaries | 4.3.0, 4.2.0, 4.1.2 | MIT; see [LICENSE.txt](assets/js/vendor/zxcvbn-ts/LICENSE.txt) for the sources of the dictionaries |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 2.0.4 | MIT; see [LICENSE.txt](assets/js/vendor/qrcode-generator/LICENSE.txt) |

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.
