'use strict';

/* Settings saved by the original app (key "password-generator") still load, under the new key. */
const { test, expect } = require('@playwright/test');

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

  // And they survive a reload. Chromium from file:// on Linux can lose a localStorage write
  // made just before a reload (the page did save it, as checked above), so not there.
  if (testInfo.project.name === 'chromium-file') return;
  await page.reload();
  await expect(page.locator('#length')).toHaveValue('41');
});

test('every storage key the page writes starts with password-generator.', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#lengthNum').fill('30');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.locator('#modePassphrase').click();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.sort()).toEqual(['password-generator.settings', 'password-generator.theme']);
  const session = await page.evaluate(() => Object.keys(sessionStorage));
  expect(session).toEqual([]);
});

async function openWithSaved(page, testInfo, saved) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((value) => {
    // Seed only an empty store, so a reload keeps what the page saved.
    if (localStorage.getItem('password-generator.settings') === null) localStorage.setItem('password-generator.settings', value);
  }, saved);
  await page.goto(testInfo.project.metadata.url);
  return errors;
}

for (const saved of ['5', '"x"', 'true', '[]']) {
  test(`the page starts with its defaults when saved settings are ${saved}`, async ({ page }, testInfo) => {
    const errors = await openWithSaved(page, testInfo, saved);
    // Deferred scripts have run by the load event, so read the result at once.
    expect(errors).toEqual([]);
    expect(await page.locator('#outputText').textContent()).toMatch(/^.{20}$/);
    expect(await page.locator('#length').inputValue()).toBe('20'); // not 8, as "[]" used to give
  });
}

test('an unknown saved separator falls back to one in the list', async ({ page }, testInfo) => {
  await openWithSaved(page, testInfo, JSON.stringify({ mode: 'passphrase', sep: '%', cap: false, num: false }));
  expect(await page.locator('#sep').evaluate((s) => s.selectedIndex)).toBe(0);
  await expect(page.locator('#outputText')).toHaveText(/^[a-z]+(-[a-z]+){5,}$/);
});

test('the defaults in Settings match the page as it is written', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  const page_ = await page.evaluate(() => {
    const v = (id) => document.getElementById(id);
    const out = { mode: document.querySelector('[role="tab"][aria-selected="true"]').id.slice(4).toLowerCase() };
    for (const k of Settings.FIELDS) out[k] = v(k).type === 'checkbox' ? v(k).defaultChecked : (v(k).tagName === 'SELECT' ? ([...v(k).options].find((o) => o.defaultSelected) || v(k).options[0]).value : v(k).defaultValue);
    out.ruleSets = [];
    out.crackOpen = null; // not on the page: it follows the width until the user chooses
    return { page: out, defaults: { ...Settings.DEFAULTS }, maxlength: ['symbolChars', 'ruleSymbols', 'ruleName'].map((id) => v(id).maxLength), max: [Settings.MAX_SYMBOL_CHARS, Settings.MAX_SYMBOL_CHARS, Settings.MAX_NAME] };
  });
  expect(page_.page).toEqual(page_.defaults);
  expect(page_.maxlength).toEqual(page_.max);
});
