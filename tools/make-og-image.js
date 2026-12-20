'use strict';

/*
 * Makes og-image.png, the 1200 x 630 picture shown when a link to the page is shared. It is
 * committed; run this again after changing the design.
 * Usage: node tools/make-og-image.js   (or: npm run og-image)
 *
 * The examples are made by the page itself, with the tests' fixed random sequence, so the same
 * picture comes out every time and nobody uses these passwords. The service worker doesn't keep
 * it: only other sites show it.
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('@playwright/test');
const { sequenceInitScript } = require('../tests/helpers/sequence.js');

const ROOT = path.join(__dirname, '..');
const SIZE = { width: 1200, height: 630 };
const TAGLINE = 'Strong passwords and passphrases, made and checked in your browser.';

/* One result of every mode with its strength, and the first one checked by Check mode. */
async function examples(page) {
  const read = async (name) => ({
    name,
    level: await page.locator('#strengthLabel').textContent(),
    bits: (await page.locator('#bits').textContent()).replace(/ of entropy|about /, ''),
    html: await page.locator('#outputShown').innerHTML()
  });
  const rows = [];
  for (const name of ['Password', 'Passphrase', 'PIN', 'Pronounceable']) {
    await page.getByRole('tab', { name, exact: true }).click();
    rows.push(await read(name));
  }
  await page.getByRole('tab', { name: 'Password', exact: true }).click();
  const made = { html: await page.locator('#outputShown').innerHTML(), text: await page.locator('#outputText').textContent() };
  await page.getByRole('tab', { name: 'Check' }).click();
  await page.locator('#checkInput').fill(made.text);
  await page.locator('#strengthLabel').filter({ hasText: /[a-z]/ }).waitFor();
  return [...rows, { ...await read('Check'), html: made.html }];
}

const picture = (rows, icon) => `<!doctype html><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; padding: 46px 60px; background: #f2f2f2; color: #1f1f1f; font-family: system-ui, "Segoe UI", sans-serif; }
  header { display: flex; align-items: center; gap: 26px; margin-bottom: 30px; }
  header svg { width: 104px; height: 104px; }
  h1 { font-size: 60px; font-weight: 650; letter-spacing: -0.02em; line-height: 1.1; }
  header p { margin-top: 6px; font-size: 27px; color: #5c5c5c; }
  table { width: 100%; border-collapse: separate; border-spacing: 0; background: #fff; border: 1px solid #d4d4d4; border-radius: 14px; }
  td { height: 76px; padding: 0 20px 0 24px; font-size: 25px; white-space: nowrap; }
  tr + tr td { border-top: 1px solid #d4d4d4; }
  td:first-child { width: 180px; color: #5c5c5c; }
  td:nth-child(2) { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 19px; }
  td:last-child { text-align: right; font-weight: 600; }
  td small { margin-left: 10px; font-size: 20px; font-weight: 400; color: #5c5c5c; }
  .d { font-weight: 700; }
  .s { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.18em; }
</style><header>${icon}<div><h1>Password Generator</h1><p>${TAGLINE}</p></div></header>
<table>${rows.map((r) => `<tr><td>${r.name}</td><td>${r.html}</td><td>${r.level}<small>${r.bits}</small></td></tr>`).join('')}</table>`;

async function main() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: SIZE, colorScheme: 'light', locale: 'en-US' });
    await context.addInitScript({ content: sequenceInitScript(2026) });
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    const rows = await examples(page);
    await page.setContent(picture(rows, fs.readFileSync(path.join(ROOT, 'assets/icons/favicon.svg'), 'utf8')));
    const size = await page.evaluate(() => [document.querySelector('table').getBoundingClientRect().right + 60, document.documentElement.scrollHeight]);
    if (size[0] > SIZE.width || size[1] > SIZE.height) throw new Error(`The examples don't fit the picture: they take ${size.join(' x ')}`);
    const png = await page.screenshot();
    fs.writeFileSync(path.join(ROOT, 'og-image.png'), png);
    console.log(`og-image.png: ${png.length} bytes`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
