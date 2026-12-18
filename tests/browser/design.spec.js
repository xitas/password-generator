'use strict';

/* The look: readable without color, in both themes. */
const { test, expect } = require('@playwright/test');

test('digits and symbols differ from letters by more than color', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await expect(page.locator('#outputShown .d').first()).toBeVisible();
  await expect(page.locator('#outputShown .s').first()).toBeVisible();
  const differences = await page.evaluate(() => {
    // Letters are plain text in #outputShown, so compare text properties only, and for the spans
    // also a border or outline of their own.
    const text = ['fontWeight', 'fontStyle', 'fontFamily', 'fontSize', 'fontVariantCaps', 'textDecorationLine',
      'textDecorationStyle', 'textTransform', 'textShadow', 'verticalAlign'];
    const own = ['borderBottomStyle', 'borderTopStyle', 'borderLeftStyle', 'outlineStyle'];
    const output = document.getElementById('outputShown');
    const letter = getComputedStyle(output);
    const digit = getComputedStyle(output.querySelector('.d'));
    const symbol = getComputedStyle(output.querySelector('.s'));
    const marks = (s) => own.filter((p) => s[p] !== 'none');
    const differ = (a, b) => text.filter((p) => a[p] !== b[p]);
    return {
      digitVsLetter: differ(digit, letter).concat(marks(digit)),
      symbolVsLetter: differ(symbol, letter).concat(marks(symbol)),
      digitVsSymbol: differ(digit, symbol).concat(own.filter((p) => digit[p] !== symbol[p]))
    };
  });
  expect(differences.digitVsLetter.length, 'digit vs letter').toBeGreaterThan(0);
  expect(differences.symbolVsLetter.length, 'symbol vs letter').toBeGreaterThan(0);
  expect(differences.digitVsSymbol.length, 'digit vs symbol').toBeGreaterThan(0);
});
