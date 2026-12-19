'use strict';

/*
 * Captures the page in Playwright's own Chromium (never the desktop): light and dark,
 * desktop and 390 px phone width, password and passphrase mode, with a fixed random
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
        for (const mode of ['password', 'passphrase']) {
          if (mode === 'passphrase') {
            await page.evaluate(() => { window.__sequence.reset(4242); });
            await page.locator('#modePassphrase').click();
            await page.locator('#sym').selectOption('between'); // show every option, the symbol list too
            await page.evaluate(() => document.fonts.ready);
          }
          const shoot = async (name) => {
            const file = path.join(outDir, `${name}-${scheme}-${sizeName}.png`);
            await page.screenshot({ path: file, fullPage: true, animations: 'disabled', caret: 'hide' });
            console.log(path.relative(process.cwd(), file));
          };
          await shoot(mode);
          if (mode === 'passphrase' && sizeName === 'phone') { // closed at first on a phone
            await page.locator('#crackToggle').click();
            await page.mouse.move(0, 0);
            await shoot('crack-table-open');
          }
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
