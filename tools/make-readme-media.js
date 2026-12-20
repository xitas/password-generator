'use strict';

/*
 * Takes the README's pictures from the page itself, in Playwright's own browser, with the tests'
 * fixed random sequence. They are committed, and are for the README only: the service worker
 * doesn't keep them.
 * Usage: node tools/make-readme-media.js   (or: npm run readme-media)
 *
 *   media/hero-light.png, media/hero-dark.png   the page in each theme
 *   media/demo.gif   a password, a passphrase, the crack-time table, Check with a weak password,
 *                    and a QR code
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('@playwright/test');
const { PNG } = require('pngjs');
const { sequenceInitScript } = require('../tests/helpers/sequence.js');
const { encode } = require('./gif.js');

const OUT = path.join(__dirname, '..', 'media');
const PAGE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const MAX_GIF = 4 * 1024 * 1024;

async function open(browser, options, settings) {
  const context = await browser.newContext({ locale: 'en-US', reducedMotion: 'reduce', ...options });
  await context.addInitScript({ content: sequenceInitScript(2026) });
  await context.addInitScript((saved) => localStorage.setItem('password-generator.settings', saved), JSON.stringify(settings));
  const page = await context.newPage();
  await page.goto(PAGE);
  return page;
}

async function hero(browser, theme) {
  const page = await open(browser, { viewport: { width: 880, height: 800 }, deviceScaleFactor: 2, colorScheme: theme }, { crackOpen: false }); // room for the options
  const png = await page.screenshot();
  await page.context().close();
  return png;
}

async function demo(browser) {
  const page = await open(browser, { viewport: { width: 800, height: 780 }, colorScheme: 'light' }, { crackOpen: false });
  const frames = [];
  const shot = async (hold) => {
    await page.mouse.move(0, 0); // no tooltips
    await page.evaluate(() => window.scrollTo(0, 0));
    frames.push({ pixels: PNG.sync.read(await page.screenshot({ caret: 'hide' })), hold });
  };
  const tab = (name) => page.getByRole('tab', { name, exact: true }).click();

  await shot(1300);
  for (const hold of [900, 1300]) { // two new passwords
    await page.locator('#generate').click();
    await shot(hold);
  }
  await tab('Passphrase');
  await shot(1800);
  await page.locator('#crackToggle').click();
  await shot(2600);
  await page.locator('#crackToggle').click();
  await tab('Check');
  await page.locator('#checkStatus').filter({ hasText: /^$/ }).waitFor({ state: 'attached' }); // the word lists are there
  await shot(900);
  await page.locator('#checkShow').click();
  for (const [text, hold] of [['Welc', 250], ['Welcome', 700], ['Welcome20', 250], ['Welcome2024', 500], ['Welcome2024!', 3000]]) {
    await page.locator('#checkInput').fill(text);
    await page.locator('#checkPieces code').first().waitFor();
    await shot(hold);
  }
  await tab('Password');
  await shot(1000);
  await page.locator('#qr').click();
  await page.locator('#qrDialog').waitFor();
  await shot(2800);
  await page.context().close();
  return encode(frames);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    const gif = await demo(browser);
    if (gif.length > MAX_GIF) throw new Error(`demo.gif has ${gif.length} bytes: more than 4 MB`);
    const files = { 'hero-light.png': await hero(browser, 'light'), 'hero-dark.png': await hero(browser, 'dark'), 'demo.gif': gif };
    for (const [name, data] of Object.entries(files)) {
      fs.writeFileSync(path.join(OUT, name), data);
      console.log(`media/${name}: ${data.length} bytes`);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
