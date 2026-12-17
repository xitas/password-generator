'use strict';

/*
 * Records tests/fixtures/golden.json: what the page shows for many settings with a
 * fixed random sequence. Run once, before the step 0 restructure, against the original
 * app; the tests then check that nothing changed. Re-record only for an intended change.
 * Usage: node tools/record-golden.js
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('@playwright/test');
const { sequenceInitScript } = require('../tests/helpers/sequence.js');
const { combos, runCombosInPage, readExtrasInPage } = require('../tests/helpers/golden.js');

const LOAD_SEED = 4242;

async function open(browser) {
  const context = await browser.newContext({ locale: 'en-US' });
  await context.addInitScript({ content: sequenceInitScript(LOAD_SEED) });
  const page = await context.newPage();
  await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded' });
  return { context, page };
}

(async () => {
  const browser = await chromium.launch();
  try {
    let { context, page } = await open(browser);
    const extras = await page.evaluate(readExtrasInPage);
    await context.close();

    ({ context, page } = await open(browser));
    const list = combos();
    const results = await page.evaluate(runCombosInPage, list);
    await context.close();

    const golden = { loadSeed: LOAD_SEED, extras, combos: list.map((input, i) => ({ input, expected: results[i] })) };
    const file = path.resolve(__dirname, '..', 'tests', 'fixtures', 'golden.json');
    fs.writeFileSync(file, JSON.stringify(golden, null, 1) + '\n');
    console.log(`Wrote ${list.length} combos to ${path.relative(process.cwd(), file)}`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
