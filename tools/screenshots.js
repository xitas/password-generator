'use strict';

/*
 * Captures the page in Playwright's own Chromium (never the desktop): light and dark,
 * desktop and 390 px phone width, every mode, site rules, a list and the dialogs, with a fixed random
 * sequence so two runs of an unchanged page are pixel for pixel identical.
 * Usage: node tools/screenshots.js <out-dir> [url]   (default: index.html as a file)
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('@playwright/test');
const { sequenceInitScript } = require('../tests/helpers/sequence.js');

const outDir = path.resolve(process.argv[2] || 'screenshots');
const url = process.argv[3] || pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;
const sizes = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  // Software rendering with fixed color and text settings, so runs are repeatable.
  const browser = await chromium.launch({ args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--num-raster-threads=1', '--disable-partial-raster', '--disable-skia-runtime-opts'] });
  try {
    for (const scheme of ['light', 'dark']) {
      for (const [sizeName, viewport] of Object.entries(sizes)) {
        const context = await browser.newContext({ viewport, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 1 });
        await context.addInitScript({ content: sequenceInitScript(4242) });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const shoot = async (name, fullPage = true) => {
          const file = path.join(outDir, `${name}-${scheme}-${sizeName}.png`);
          await page.mouse.move(0, 0);
          await page.screenshot({ path: file, fullPage, animations: 'disabled', caret: 'hide' });
          console.log(path.relative(process.cwd(), file));
        };
        const check = (id) => page.locator(id).check();
        const choose = (id, value) => page.locator(id).selectOption(value);
        // Each state starts from the fixed sequence and leaves the page ready for the next one.
        const states = {
          password: async () => {},
          passphrase: async () => {
            await page.locator('#modePassphrase').click();
            await choose('#sym', 'between'); // show every option, the symbol list too
          },
          pin: async () => {
            await page.locator('#modePin').click();
            await page.locator('#pinLength').fill('4'); // with the dates option
          },
          pronounceable: () => page.locator('#modePronounceable').click(),
          rules: async () => {
            await page.locator('#modePassword').click();
            await check('#rulesOn');
            await page.locator('#ruleMax').fill('16');
            await page.locator('#ruleDigits').fill('3');
            await check('#ruleStart');
            await page.locator('#ruleName').fill('My bank');
            await page.locator('#ruleSetSave').click();
          },
          'rules-impossible': async () => {
            await page.locator('#ruleMax').fill('8');
            await page.locator('#ruleSymbolsLeast').fill('10');
          },
          list: async () => {
            await page.locator('#rulesOn').uncheck();
            await page.locator('#howMany').fill('12');
          }
        };
        for (const [name, show] of Object.entries(states)) {
          await show();
          await page.evaluate(() => { window.__sequence.reset(4242); });
          if (name !== 'rules-impossible') await page.locator('#generate').click();
          await shoot(name);
        }
        await page.locator('#howMany').fill('1');
        await page.evaluate(() => { window.__sequence.reset(4242); });
        await page.locator('#generate').click();
        for (const [name, button] of [['qr', '#qr'], ['shortcuts', '#helpOpen']]) {
          await page.locator(button).click();
          await page.locator('dialog[open]').waitFor();
          await shoot(name, false);
          await page.keyboard.press('Escape');
        }
        await page.locator('#modeCheck').click();
        await shoot('check-empty');
        for (const [name, password] of [['check-weak', 'Welcome2024!'], ['check-strong', 'kT9#vLq2!xWm7$Rb4&Zp']]) {
          await page.locator('#checkInput').fill(password);
          await page.locator('#checkSaid:not(:empty)').waitFor({ state: 'attached' }); // read out after typing stops
          if (name === 'check-weak') await page.locator('#checkShow').click();
          await shoot(name);
        }
        await page.locator('#modePassword').click();
        if (sizeName === 'phone') { // closed at first on a phone
          await page.locator('#crackToggle').click();
          await shoot('crack-table-open');
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
