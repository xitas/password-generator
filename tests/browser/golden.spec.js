'use strict';

/* The page shows exactly what was recorded from the original app, for a fixed random sequence. */
const { test, expect } = require('@playwright/test');
const { sequenceInitScript } = require('../helpers/sequence.js');
const { runCombosInPage, readExtrasInPage } = require('../helpers/golden.js');
const golden = require('../fixtures/golden.json');

async function open(page, testInfo) {
  await page.addInitScript({ content: sequenceInitScript(golden.loadSeed) });
  await page.goto(testInfo.project.metadata.url, { waitUntil: 'domcontentloaded' });
}

test('every settings combination gives the recorded output', async ({ page }, testInfo) => {
  await open(page, testInfo);
  const inputs = golden.combos.map((c) => c.input);
  const results = await page.evaluate(runCombosInPage, inputs);
  expect(results.length).toBe(inputs.length);
  golden.combos.forEach((c, i) => {
    const what = `combo ${i}: ${JSON.stringify(c.input)}`;
    // Browsers round the inline width style differently in the last digit, so compare it as a number.
    const { meter, ...rest } = results[i];
    const { meter: expectedMeter, ...expectedRest } = c.expected;
    expect(rest, what).toEqual(expectedRest);
    expect(meter.replace(/[\d.]+/, ''), what).toBe(expectedMeter.replace(/[\d.]+/, ''));
    expect(parseFloat(meter), what).toBeCloseTo(parseFloat(expectedMeter), 3);
  });
});

test('load state, length box and hide/show match the recording', async ({ page }, testInfo) => {
  await open(page, testInfo);
  expect(await page.evaluate(readExtrasInPage)).toEqual(golden.extras);
});
