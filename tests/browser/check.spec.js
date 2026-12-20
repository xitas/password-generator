'use strict';

/* Check mode: the rating, and that what is typed stays private. */
const { test, expect } = require('@playwright/test');

const SECRET = 'Zebra-Tango-7391-q';

/* Check mode, empty. The word lists take a moment, so a page that has them is used again. */
async function openCheck(page, testInfo) {
  if (page.url() === 'about:blank') await page.goto(testInfo.project.metadata.url);
  await page.getByRole('tab', { name: 'PIN' }).click();
  await page.getByRole('tab', { name: 'Check' }).click();
  return page.getByLabel('Password to check');
}

test('Check mode: the word lists, the rating and the field', async ({ page }, testInfo) => {
  await test.step('the word lists load only when Check is opened, and then once', async () => {
    // From the script tags: Firefox doesn't report requests for file:// scripts.
    const loaded = () => page.evaluate(() => Array.from(document.querySelectorAll('script[src*="vendor/"]'), (s) => s.src.split('/').pop()));
    await page.goto(testInfo.project.metadata.url);
    for (const name of ['Passphrase', 'PIN', 'Pronounceable']) await page.getByRole('tab', { name }).click();
    expect(await loaded()).toEqual([]);
    await page.getByRole('tab', { name: 'Check' }).click();
    await page.getByLabel('Password to check').fill('monkey');
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
    await page.getByRole('tab', { name: 'PIN' }).click();
    await page.getByRole('tab', { name: 'Check' }).click();
    expect(await loaded()).toEqual(['core.js', 'language-common.js', 'language-en.js']);
  });

  await test.step('rates a password: level, guesses, times, why and what to do', async () => {
    const field = await openCheck(page, testInfo);
    await expect(page.locator('#output')).toBeHidden();
    await expect(page.getByText('Passwords made here can score lower in Check, because Check has to guess how a password was made. The generator knows exactly.')).toBeVisible();
    await expect(page.locator('#generate')).toBeHidden();
    await field.fill('Welcome2024!');
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
    await expect(page.locator('#bits')).toHaveText(/^about [\d,.]+( million)? guesses$/);
    await expect(page.getByRole('table', { name: /Estimated time to crack: trying likely passwords first/ }).getByRole('row')).toHaveCount(6);
    await expect(page.locator('#crackTime')).toHaveText(/minute|second/);
    // Hidden, so the reasons don't give the password away.
    await expect(page.locator('#checkPieces li')).toHaveText(['A common password', 'A year', 'No known pattern']);
    await expect(page.locator('#checkAdvice')).toContainText('Make a random one instead');
    await expect(page.locator('#checkSaid')).toHaveText(/^Very weak: about \d+ \w+ to crack/); // read out after typing
    const height = (id) => page.locator(id).evaluate((n) => n.offsetHeight);
    expect(await height('#checkInput')).toBe(await height('#checkShow'));

    await page.getByRole('button', { name: 'Show', exact: true }).click();
    await expect(page.locator('#checkPieces li')).toHaveText(['Welcome: a common password', '2024: a year', '!: no known pattern']);
    await field.fill('kT9#vLq2!xWm7$Rb4&Zp');
    await expect(page.locator('#strengthLabel')).toHaveText('Excellent');
    await field.fill('<img src=x onerror=alert(1)>');
    await expect(page.locator('#checkPieces img')).toHaveCount(0);
    await field.fill('');
    await expect(page.locator('#strengthLabel')).toHaveText('—');

    await page.getByRole('tab', { name: 'Password', exact: true }).click();
    await expect(page.locator('#outputText')).toHaveText(/^.{20}$/);
    await expect(page.getByRole('table', { name: /Average time to crack/ })).toBeVisible();
  });

  await test.step('the field: a password field with Show and Hide that browsers and spell checkers leave alone', async () => {
    const field = await openCheck(page, testInfo);
    await expect(field).toHaveAttribute('type', 'password');
    for (const [name, value] of [['autocomplete', 'off'], ['spellcheck', 'false'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) await expect(field).toHaveAttribute(name, value);
    expect(await field.evaluate((f) => [f.name, f.form])).toEqual(['', null]); // nothing to submit or remember
    const button = page.locator('#checkShow');
    await button.click();
    await expect(field).toHaveAttribute('type', 'text');
    await expect(button).toHaveText('Hide');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await button.click();
    await expect(field).toHaveAttribute('type', 'password');
  });
});

test('privacy: what is typed is never stored, and cleared when leaving or hiding the page', async ({ page, context }, testInfo) => {
  await test.step('what is typed is never stored, and never in the settings, the address or the history', async () => {
    const field = await openCheck(page, testInfo);
    const history = await page.evaluate(() => window.history.length);
    const address = page.url();
    await field.pressSequentially(SECRET);
    await field.press('Enter');
    await expect(page.locator('#strengthLabel')).not.toHaveText('—');
    await page.locator('#checkShow').click();
    await page.locator('#crackToggle').click(); // saves the settings
    await page.getByRole('button', { name: 'Dark theme' }).click();
    const stores = await page.evaluate(async () => ({
      local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, state: window.history.state, name: window.name,
      databases: indexedDB.databases ? await indexedDB.databases().catch(() => []) : []
    }));
    for (const part of [SECRET, 'Zebra', '7391']) expect(JSON.stringify(stores)).not.toContain(part);
    expect(JSON.parse(stores.local['password-generator.settings']).mode).toBe('check'); // the mode is remembered
    expect(page.url()).toBe(address);
    expect(await page.evaluate(() => window.history.length)).toBe(history);
    expect(JSON.stringify(await context.storageState())).not.toContain('Zebra');
    // Nor anywhere in the page but the field itself.
    await page.locator('#checkShow').click();
    expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain('Zebra');
  });

  await test.step('it is cleared when leaving Check mode', async () => {
    const field = await openCheck(page, testInfo);
    await field.fill(SECRET);
    await page.locator('#checkShow').click();
    await expect(page.locator('#checkPieces')).toContainText('Zebra');
    await page.getByRole('tab', { name: 'PIN' }).click();
    await expect(field).toHaveValue('');
    await page.getByRole('tab', { name: 'Check' }).click();
    await isCleared(page);
    await field.focus();
    await page.keyboard.press('ControlOrMeta+z'); // undo doesn't bring it back
    await expect(field).toHaveValue('');
  });

  await test.step('it is cleared when the page is hidden', async () => {
    const field = await openCheck(page, testInfo);
    await field.fill(SECRET);
    await page.locator('#checkShow').click();
    await expect(page.locator('#checkPieces')).toContainText('Zebra');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    await isCleared(page);
    await expect(page.locator('#checkStatus')).toHaveText('Cleared, because the page was hidden.');
    await field.fill('monkey'); // and it goes on working
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
  });

  await test.step('it is gone after a reload, and after leaving the page and coming back', async () => {
    const field = await openCheck(page, testInfo);
    await field.fill(SECRET);
    await page.reload();
    await page.locator('#modeCheck').click();
    await isCleared(page);
    await field.fill(SECRET);
    await page.goto('about:blank');
    await page.goBack();
    await page.locator('#modeCheck').click();
    await isCleared(page);
  });
});

const isCleared = async (page) => {
  const field = page.locator('#checkInput');
  await expect(field).toHaveValue('');
  await expect(field).toHaveAttribute('type', 'password');
  await expect(page.locator('#strengthLabel')).toHaveText('—');
  expect(await page.evaluate(() => document.body.innerText)).not.toContain('Zebra');
};
