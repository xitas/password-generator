'use strict';

/* Notes that explain what the options do to the password. */
const { test, expect } = require('@playwright/test');

test('symbols that are all look-alikes, with look-alikes left out, show the symbols note', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#ambiguous').check();
  await page.locator('#symbolChars').fill('O0');
  await expect(page.locator('#outputText')).toHaveText(/^[^!@#$%^&*\-_+=?]{20}$/);
  await expect(page.locator('#optsNote')).toHaveText(/look like letters or digits/);
  // Typing a symbol that is no look-alike clears the note.
  await page.locator('#symbolChars').fill('O0#');
  await expect(page.locator('#optsNote')).toBeHidden();
});

test('symbols that are already chosen letters or digits are named in a note', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#symbolChars').fill('#a1');
  await expect(page.locator('#symbolsNote')).toHaveText('a 1 are already a letter or digit you chose, so they count once.');
  await page.locator('#symbolChars').fill('#a');
  await expect(page.locator('#symbolsNote')).toHaveText('a is already a letter or digit you chose, so it counts once.');
  await page.locator('#symbolChars').fill('#');
  await expect(page.locator('#symbolsNote')).toBeHidden();
});
