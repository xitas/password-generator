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

test('passphrase options show on the page: list, capitals, number and symbol', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#modePassphrase').click();
  const output = page.locator('#outputText');
  const bits = page.locator('#bits');
  await expect(bits).toHaveText('84 bits of entropy'); // 6 long words and 2 digits

  await page.locator('#sep').selectOption('.');
  await page.locator('#cap').selectOption('one');
  await page.locator('#num').selectOption('between');
  await page.locator('#numDigits').selectOption('4');
  const parts = (await output.textContent()).split('.');
  expect(parts).toHaveLength(7);
  expect(parts.filter((p) => /^[A-Z-]+$/.test(p))).toHaveLength(1);
  expect(parts.slice(1, 6).filter((p) => /^\d{4}$/.test(p))).toHaveLength(1);
  await expect(bits).toHaveText('96 bits of entropy'); // 77.5 + log2(6 x 10,000 x 5) = 95.7

  // No separator and no capitals is fine: the lists can be read only one way.
  await page.locator('#sep').selectOption('');
  await page.locator('#cap').selectOption('none');
  await page.locator('#num').selectOption('none');
  await expect(page.locator('#numDigits')).toBeHidden();
  await expect(output).toHaveText(/^[a-z-]{18,}$/);
  await expect(bits).toHaveText('78 bits of entropy');
  await page.locator('#list').selectOption('short');
  await expect(bits).toHaveText('62 bits of entropy');
  await expect(page.locator('#wordlistNote')).toHaveText(/1,296 by EFF .* Use 8 or more words/);
});

test('a passphrase symbol comes from the shared symbol list, which skips letters and digits', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#modePassphrase').click();
  const field = page.locator('#symbolChars');
  const note = page.locator('#passphraseNote');
  await expect(field).toBeHidden(); // no symbol chosen yet
  await page.locator('#sym').selectOption('end');
  await expect(field).toBeVisible();
  await field.fill('~a1');
  await expect(page.locator('#outputText')).toHaveText(/-\d\d-~$/);
  await expect(note).toHaveText(/^a 1 are skipped in passphrases/);
  await field.fill('a');
  await expect(page.locator('#outputText')).toHaveText(/-\d\d$/);
  await expect(note).toHaveText(/^There is no symbol to add/);
  await field.fill('~');
  await expect(note).toBeHidden();
  // The same list, back in its place, in password mode.
  await page.locator('#modePassword').click();
  await expect(page.locator('#passwordOpts #symbolChars')).toHaveValue('~');
  await expect(field).toBeVisible();
});
