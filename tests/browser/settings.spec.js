'use strict';

/* Settings saved by the original app (key "password-generator") still load. */
const { test, expect } = require('@playwright/test');

const OLD_SAVED = {
  mode: 'passphrase', length: '33', upper: false, lower: true, digits: true, symbols: true,
  symbolChars: '#$', ambiguous: true, words: '7', sep: '.', cap: false, num: false
};

test('settings saved by the original app load', async ({ page }, testInfo) => {
  await page.addInitScript((saved) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('password-generator', saved);
      sessionStorage.setItem('seeded', '1');
    }
  }, JSON.stringify(OLD_SAVED));
  await page.goto(testInfo.project.metadata.url);

  await expect(page.locator('#modePassphrase')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#passphraseOpts')).toBeVisible();
  await expect(page.locator('#words')).toHaveValue('7');
  await expect(page.locator('#wordsOut')).toHaveText('7');
  await expect(page.locator('#sep')).toHaveValue('.');
  await expect(page.locator('#cap')).not.toBeChecked();
  await expect(page.locator('#num')).not.toBeChecked();
  const words = (await page.locator('#output').textContent()).split('.');
  expect(words).toHaveLength(7);
  words.forEach((w) => expect(w).toMatch(/^[a-z]+$/));

  await page.locator('#modePassword').click();
  await expect(page.locator('#length')).toHaveValue('33');
  await expect(page.locator('#lengthNum')).toHaveValue('33');
  await expect(page.locator('#upper')).not.toBeChecked();
  await expect(page.locator('#lower')).toBeChecked();
  await expect(page.locator('#ambiguous')).toBeChecked();
  await expect(page.locator('#symbolChars')).toHaveValue('#$');
  await expect(page.locator('#output')).toHaveText(/^[a-km-z2-9#$]{33}$/);

  // Changes are saved under the same key, and survive a reload.
  await page.locator('#lengthNum').fill('41');
  await page.reload();
  await expect(page.locator('#length')).toHaveValue('41');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('password-generator')));
  expect(saved).toEqual({ ...OLD_SAVED, mode: 'password', length: '41' });
});
