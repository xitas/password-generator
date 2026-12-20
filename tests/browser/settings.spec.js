'use strict';

/* Settings saved by the original app (key "password-generator") still load, under the new key. */
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');

const OLD_SAVED = {
  mode: 'passphrase', length: '33', upper: false, lower: true, digits: true, symbols: true,
  symbolChars: '#$', ambiguous: true, words: '7', sep: '.', cap: false, num: false
};

test('settings saved by the original app load', async ({ page }, testInfo) => {
  await page.addInitScript((saved) => {
    // Seed only an empty store, so a reload keeps what the page saved.
    if (localStorage.getItem('password-generator') === null && localStorage.getItem('password-generator.settings') === null) {
      localStorage.setItem('password-generator', saved);
    }
  }, JSON.stringify(OLD_SAVED));
  await page.goto(testInfo.project.metadata.url);

  await expect(page.locator('#modePassphrase')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#passphraseOpts')).toBeVisible();
  await expect(page.locator('#words')).toHaveValue('7');
  await expect(page.locator('#wordsOut')).toHaveText('7');
  await expect(page.locator('#sep')).toHaveValue('.');
  await expect(page.locator('#cap')).toHaveValue('none');
  await expect(page.locator('#num')).toHaveValue('none');
  await expect(page.locator('#numDigits')).toBeHidden(); // no number, no digits to choose
  const words = (await page.locator('#outputText').textContent()).split('.');
  expect(words).toHaveLength(7);
  words.forEach((w) => expect(w).toMatch(/^[a-z]+(-[a-z]+)?$/));
  await expect(page.locator('#list')).toHaveValue('long'); // saved before there was a choice

  await page.locator('#modePassword').click();
  await expect(page.locator('#length')).toHaveValue('33');
  await expect(page.locator('#lengthNum')).toHaveValue('33');
  await expect(page.locator('#upper')).not.toBeChecked();
  await expect(page.locator('#lower')).toBeChecked();
  await expect(page.locator('#ambiguous')).toBeChecked();
  await expect(page.locator('#symbolChars')).toHaveValue('#$');
  await expect(page.locator('#outputText')).toHaveText(/^[a-km-z2-9#$]{33}$/);

  // Changes are saved under the same key at once.
  await page.locator('#lengthNum').fill('41');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')));
  expect(await page.evaluate(() => localStorage.getItem('password-generator'))).toBeNull();
  expect(saved).toEqual({ ...await page.evaluate(() => Settings.DEFAULTS), ...OLD_SAVED, mode: 'password', length: '41', cap: 'none', num: 'none' });

  // And they survive a reload.
  await page.reload();
  await expect(page.locator('#length')).toHaveValue('41');
});

test('what is stored, and what damaged settings do', async ({ page }, testInfo) => {
  await test.step('every storage key the page writes starts with password-generator.', async () => {
    await openFresh(page, testInfo);
    await page.locator('#lengthNum').fill('30');
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await page.locator('#modePassphrase').click();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.sort()).toEqual(['password-generator.settings', 'password-generator.theme']);
    const session = await page.evaluate(() => Object.keys(sessionStorage));
    expect(session).toEqual([]);
  });

  await test.step('damaged saved settings: the page starts with its defaults', async () => {
    // Every kind of damage is tested on Settings.load (tests/unit/settings.test.js); this is the page.
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openFresh(page, testInfo, '[]');
    // Deferred scripts have run by the load event, so read the result at once.
    expect(await page.locator('#outputText').textContent()).toMatch(/^.{20}$/);
    expect(await page.locator('#length').inputValue()).toBe('20'); // not 8, as "[]" used to give
    await openFresh(page, testInfo, { mode: 'passphrase', sep: '%', cap: false, num: false });
    expect(await page.locator('#sep').evaluate((select) => select.selectedIndex)).toBe(0);
    await expect(page.locator('#outputText')).toHaveText(/^[a-z]+(-[a-z]+){5,}$/);
    expect(errors).toEqual([]);
  });
});
