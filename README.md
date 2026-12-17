# Password Generator

A password and passphrase generator built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/password-generator/](https://xitas.github.io/password-generator/)

## Features

- **Two modes:** random passwords and word-based passphrases
- **Password options:** length from 8 to 64, uppercase, lowercase, numbers and symbols, a custom symbol list, and an option to leave out look-alike characters (`I`, `l`, `1`, `O`, `0`)
- **Passphrase options:** 3 to 10 words, choice of separator, capitalized words and an optional number
- **Strength meter** with estimated entropy in bits and an estimated time to crack
- **Color-coded output:** letters, numbers and symbols are easy to tell apart
- **Copy** with one click, and **Hide** the result when someone is looking over your shoulder
- Every selected character type is guaranteed to appear in the password
- Remembers your settings (never the passwords)
- **Light and dark** themes that follow your system setting

## Project structure

```
.
├── index.html                  # Page markup; lists the script load order
├── assets/
│   ├── css/style.css           # Styles
│   └── js/                     # Plain scripts, loaded in this order, one global each
│       ├── random.js           # Random: uniform random integers and shuffles
│       ├── charsets.js         # Charsets: character sets and look-alike filtering
│       ├── password.js         # Password: random passwords from character pools
│       ├── passphrase.js       # Passphrase: random words joined by a separator
│       ├── entropy.js          # Entropy: strength, bits and time to crack
│       ├── settings.js         # Settings: saves and loads the options, never a password
│       ├── wordlists/
│       │   └── current.js      # WordlistCurrent: the passphrase word list
│       └── app.js              # App: the page UI
├── .github/workflows/test.yml  # CI: unit, statistical and browser tests
├── tests/
│   ├── unit/                   # Node unit tests (npm test), and known bugs as todo tests
│   ├── slow/                   # Statistical checks with millions of samples (npm run test:slow)
│   ├── browser/                # Playwright tests in Chromium and Firefox (npm run test:browser)
│   ├── fixtures/               # Recorded outputs for a fixed random sequence
│   └── helpers/
├── tools/                      # Dev scripts: local server, golden recorder, screenshots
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
npm run test:slow       # statistical checks with millions of samples, under a minute
npm run test:browser    # Chromium and Firefox, from file:// and over HTTP
npm run test:chromium   # Chromium only
```

- **Unit tests** (`tests/unit/`) use a fixed random sequence, so every result is exact and repeatable.
- **Statistical tests** (`tests/slow/`) check that characters, words, numbers and shuffles are uniform, using the browser-grade random source. Each check has a fixed false-alarm rate of one in a million, and `tests/slow/power.test.js` shows that the same checks catch real bias. `npm test` runs a small sample of each.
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
- A password takes one character from each chosen type, fills the rest from all chosen types, and then shuffles the result with a Fisher-Yates shuffle.
- Entropy is `length × log2(number of possible characters)` for passwords, and `words × log2(word list size)` for passphrases, plus about 6.6 bits when a number is added.
- Time to crack assumes an attacker making 10 billion guesses per second and finding the password after searching half of all possibilities. It is a rough guide, not a guarantee.

## Notes

- The passphrase word list has a few hundred words (about 9 bits per word), so a passphrase needs more words than you might expect. Use 6 or more for important accounts.
- Because every chosen type must appear, the real entropy is very slightly lower than the estimate shown.
- Passwords are only kept in memory while the page is open. Only your settings are saved in `localStorage`.
- If **Copy** is blocked when the page is opened as a local file, the page selects the text so you can press `Ctrl/Cmd + C`.

## Deploy with GitHub Pages

1. Push the project to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `master` and `/ (root)`, then save.
4. Your site will be live at `https://xitas.github.io/password-generator/`.

## License

Free for personal and other non-commercial use. Commercial use needs my permission: to ask, open an issue on GitHub. The full terms are in [LICENSE](LICENSE) (PolyForm Noncommercial License 1.0.0).

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.
