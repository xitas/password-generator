<div align="center">

<img src="assets/icons/icon-192.png" width="96" height="96" alt="">

# Password Generator

Strong random passwords, passphrases and PINs, made and checked entirely in your browser.

**[Try it live](https://xitas.github.io/password-generator/)**

[![Tests](https://github.com/xitas/password-generator/actions/workflows/test.yml/badge.svg)](https://github.com/xitas/password-generator/actions/workflows/test.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-555555)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/hero-dark.png">
  <img src="media/hero-light.png" width="720" alt="The page with a generated 20-character password, its strength, and the options below it.">
</picture>

</div>

## See it in action

![A password is made, then a passphrase. The crack-time table opens. Check shows why Welcome2024! is very weak. Last, a QR code of a new password.](media/demo.gif)

## Features

**Passwords**
- 8 to 64 characters, with uppercase, lowercase, numbers and your own choice of symbols
- Can leave out characters that look alike (`I`, `l`, `1`, `O`, `0`)
- **Site rules:** a length range, allowed symbols, at least so many capitals, digits or symbols, a letter first, and no character twice in a row or used twice. Save rules under a name, such as "My bank"

**Passphrases**
- 3 to 10 words from EFF's long or short word list
- A separator or none, capitals, a number of 1 to 4 digits, and a symbol

**PINs**
- 4 to 12 digits, without easily guessed ones such as `1234`, `1212` or `2580`
- Can leave out dates, in PINs of 4, 6 and 8 digits

**Pronounceable passwords**
- 4 to 20 syllables, simple or mixed, such as `bakomi-tefuro-42`

**Check**
- Shows how strong a password you already have is: about how many guesses it takes, how long five kinds of attack need, what it is made of, and what to do about it

**In every mode**
- **Exact strength** for everything generated: bits, a level word, and the time to crack for five kinds of attack
- **Several at once:** up to 500 in a list, with or without repeats, to copy or download as `.txt` or `.csv`
- **QR code** of any result, to move it to a phone or TV without typing. It closes after 60 seconds
- **Copy**, with an option to clear the clipboard 30 seconds later, and **Hide** for when someone is looking
- **[Keyboard shortcuts](#keyboard-shortcuts)** for what you do often
- **[Works offline and can be installed](#install-and-offline-use)** as an app
- **System, light and dark themes**, readable without relying on color, and made for keyboards and screen readers

## How the randomness works

- **A secure source.** All random numbers come from `crypto.getRandomValues`, the browser's generator for security. `Math.random` is never used.
- **No modulo bias.** Squeezing a random number into a smaller range with a division favors some values a little. Here, numbers that would cause that are thrown away and drawn again, so each choice is exactly as likely as the others.
- **Every valid result is equally likely.** A password is drawn as a whole. If a type you chose is missing, all of it is drawn again, instead of forcing a character in, which would make some passwords more likely. With site rules, all passwords that follow them are counted and numbered, and one random number picks one.
- **The strength is exact, not a guess.** For everything made here, it comes from counting all the results your options allow. Different choices never give the same text, so nothing is counted twice: in both word lists, no word is the start of another.

Statistical tests with millions of samples check all of this.

## Privacy

- **Nothing is stored except your settings** and the theme. Passwords, the list and what you type in Check are only in memory while the page is open. What you type in Check is cleared when you leave Check or hide the page.
- **The page can't make network requests.** Its security policy (`connect-src 'none'`) makes the browser refuse them. When you use the site online, a service worker downloads the app's own files for offline use, and nothing else.
- **No breach checking.** Finding out whether a password has leaked means asking another site about it. This page never contacts one, so Check can't tell you. A password that is rated strong may still have leaked: never use one twice.
- The settings stay on your device, under `password-generator.settings` and `password-generator.theme` in the browser's `localStorage`. Saved site rules hold only the rules and their name.

## Limitations

- **Check is an estimate.** Its dictionaries are mostly English, so words in other languages may be rated too high. Some random passwords are rated too low, because Check has to guess how a password was made. The generator knows exactly.
- **Crack times are rough estimates.** They are the average case for five assumed speeds, from 100 guesses per hour to 1 trillion per second. Using a password in two places makes them meaningless.
- **PINs are only safe where wrong guesses are limited**, such as on a phone or a bank card.
- **Clearing the clipboard** only works in Chrome, Edge and other Chromium browsers, and only if you allow the page to read the clipboard. It is off by default.
- **Anyone who can see your screen can scan a QR code.**
- **Spreadsheets** may drop the zeros a PIN starts with. In the `.csv`, results that a spreadsheet could run as a formula get a `'` in front. The `.txt` is always exact.

## Keyboard shortcuts

| Key | What it does |
| --- | --- |
| `G` or `Space` | New result |
| `C` | Copy, or copy all in a list |
| `H` | Hide or show |
| `Q` | QR code; in a list, for the result you are on |
| `?` | List the shortcuts |
| `Esc` | Leave the result box, or close a dialog |

They work when you aren't in a text field, number box, drop-down or the result box, and never with Ctrl, Alt, Shift or Cmd held. `Space` keeps its usual job on buttons, checkboxes and sliders. If they get in the way of a screen reader or voice control, turn them off in the list that `?` or the **Keyboard shortcuts** button opens.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari (17.4 or later), on computers and phones. Every change is tested in Chromium and Firefox. Safari isn't tested automatically.

| | Chrome, Edge | Firefox | Safari |
| --- | --- | --- | --- |
| Everything else | Yes | Yes | Yes |
| Clear the clipboard | Yes, if you allow it | No | No |
| Install app button | Yes | No | No; on iPhone and iPad, use Share, then Add to Home Screen |

## Install and offline use

After your first visit, the [live site](https://xitas.github.io/password-generator/) works without an internet connection.

- **Check and QR codes** use larger files (1.9 MB), which are saved when you first use them. To save them all at once, open **Check** and press **Make Check available offline**. If you are offline and they aren't saved yet, the page says so.
- **Install:** press **Install app** at the top of the page, where the browser offers it (Chrome, Edge and other Chromium browsers). On an iPhone or iPad, tap **Share**, then **Add to Home Screen**. The installed app has shortcuts for a new password, a new passphrase and Check: right-click its icon, or hold it on a phone.
- **Updates:** when a new version is ready, the page says so, with **Reload** and **Not now**. It never reloads by itself. Reloading clears the passwords shown; your settings stay.
- **Privacy:** only the app's own files are saved for offline use, never a password. Other apps can't share text or files with it.

**To remove the app:** in Chrome or Edge on a computer, open it and choose **Uninstall** in its three-dot menu. On a phone, hold its icon and choose **Uninstall** or **Remove app**.

**To clear its saved files:** remove the data of `xitas.github.io` in your browser's settings, under cookies and site data. This also removes the settings saved here, and the data of my other apps, because they share that address. To clear only this app, open its page in Chrome or Edge, press `F12`, open **Application**, and delete the entries that start with `password-generator.` under **Cache storage** and **Local storage**.

You can also download this project and open `index.html` from disk. Everything works offline that way too, but it can't be installed.

## Development

The page is plain HTML, CSS and JavaScript, with no framework and no build step. The tests need [Node.js](https://nodejs.org/) 22 or later, and Playwright's browsers:

```bash
npm ci
npx playwright install chromium firefox
```

| Command | What it does | Time limit |
| --- | --- | --- |
| `npm test` | Unit tests | 15 seconds |
| `npm run test:slow` | Statistical checks with millions of samples | 5 minutes |
| `npm run test:browser` | Browser tests in Chromium and Firefox | 3 minutes |
| `npm run test:chromium` | The same in Chromium only | |
| `npm run build-sw` | Writes the app's file list and hashes into `sw.js` | |
| `npm run icons` | Draws the app icons | |
| `npm run og-image` | Makes the picture for link previews | |
| `npm run readme-media` | Takes the pictures in this README | |
| `npm run screenshots` | Takes screenshots of every mode, in both themes and two widths | |
| `npm run serve` | Serves the page at `http://127.0.0.1:4173/password-generator/` | |

**Run `npm run build-sw` after changing any file of the app.** Otherwise visitors would stay on the old version, so `npm test` fails until you do.

- The statistical checks use the browser-grade random source, with a false-alarm rate of one in a million. Others show that the same checks catch flawed generators.
- The browser tests run over a local server. One broad file also runs from `file://`, for what can differ there.
- A failed browser test leaves a trace and a screenshot in `test-results/`. Open a trace with `npx playwright show-trace <file>`.
- On GitHub, [test.yml](.github/workflows/test.yml) runs everything on every push and pull request, with at most 5 minutes per job.

<details>
<summary>Running the browser tests on Linux with Docker</summary>

This is the image GitHub uses. Keep its tag in step with `@playwright/test` in `package-lock.json`.

```bash
docker run --rm --ipc=host -e CI=1 -e HOME=/root \
  -v "$PWD":/work -v /work/node_modules -w /work \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  bash -c "npm ci && npx playwright test"
```

In PowerShell, use `${PWD}` in place of `"$PWD"` and a backtick in place of `\`. In Git Bash, put `MSYS_NO_PATHCONV=1` before the command.

</details>

## Project structure

```
.
├── index.html                  # Page markup; lists the script load order
├── manifest.webmanifest        # Name, icons and shortcuts of the installed app
├── sw.js                       # Service worker: keeps the app's files for offline use
├── og-image.png, robots.txt, sitemap.xml   # For link previews and search engines
├── assets/
│   ├── css/style.css           # Styles
│   ├── icons/                  # App icons, drawn by tools/make-icons.js
│   └── js/                     # Plain scripts, one global each
│       ├── app.js              # The page
│       ├── pwa-view.js         # Offline use, updates and installing, on the page
│       ├── ...                 # Everything else is plain logic, also tested in Node
│       ├── wordlists/          # EFF's word lists
│       └── vendor/             # zxcvbn-ts and qrcode-generator, loaded when first used
├── media/                      # The pictures in this README
├── tests/                      # unit/, slow/ and browser/, with fixtures/ and helpers/
└── tools/                      # The scripts behind the commands above
```

## Credits

These parts are other people's work, under their own licenses. `npm test` checks that they are unchanged.

| What | Used for | License |
| --- | --- | --- |
| [EFF's word lists](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases), by the Electronic Frontier Foundation | Passphrases. Only the words are kept, without the dice numbers | [CC BY 4.0](assets/js/wordlists/LICENSE.txt) |
| [zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn) 4.3.0, with its common and English dictionaries | Check | [MIT, and the sources of its dictionaries](assets/js/vendor/zxcvbn-ts/LICENSE.txt) |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4, by Kazuhiko Arase | QR codes | [MIT](assets/js/vendor/qrcode-generator/LICENSE.txt) |

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.

## License

Free for personal and other non-commercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE). Commercial use needs my permission: to ask, open an issue on GitHub.
