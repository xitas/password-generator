'use strict';

/* Site rules in password mode, and saved rule sets. */
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');

async function openRules(page, testInfo) {
  await openFresh(page, testInfo);
  await page.locator('#rulesOn').check();
  await expect(page.getByRole('group', { name: 'Site rules' })).toBeVisible();
}

test('site rules', async ({ page }, testInfo) => {
  await test.step('site rules replace the length and the symbol list, and every password follows them', async () => {
    await openFresh(page, testInfo);
    await expect(page.locator('#rulesPanel')).toBeHidden(); // off by default
    await page.locator('#rulesOn').check();
    await expect(page.locator('#length')).toBeHidden();
    await expect(page.locator('#symbolChars')).toBeHidden();

    await page.locator('#ruleMin').fill('10');
    await page.locator('#ruleMax').fill('12');
    await page.locator('#ruleSymbols').fill('#~x');
    await page.locator('#ruleUpper').fill('3');
    await page.locator('#ruleDigits').fill('2');
    await page.locator('#ruleSymbolsLeast').fill('2');
    await page.locator('#ruleStart').check();
    await page.locator('#ruleTwice').check();
    await expect(page.locator('#symbolsNote')).toHaveText(/^x is skipped/);
    for (let i = 0; i < 20; i++) {
      const pw = await page.locator('#outputText').textContent();
      expect(pw).toMatch(/^[A-Za-z][A-Za-z0-9#~]{9,11}$/);
      expect(pw.match(/[A-Z]/g).length).toBeGreaterThanOrEqual(3);
      expect(pw.match(/\d/g).length).toBeGreaterThanOrEqual(2);
      expect(pw.match(/[#~]/g).length).toBeGreaterThanOrEqual(2);
      expect(pw).not.toMatch(/(.)\1/);
      await page.locator('#generate').click();
    }
    await page.locator('#ruleUnique').check();
    const chars = Array.from(await page.locator('#outputText').textContent());
    expect(new Set(chars).size).toBe(chars.length);

    // Passphrases still have the shared symbol list, and turning the rules off brings everything back.
    await page.getByRole('tab', { name: 'Passphrase' }).click();
    await page.locator('#sym').selectOption('end');
    await expect(page.locator('#symbolChars')).toBeVisible();
    await page.getByRole('tab', { name: 'Password', exact: true }).click();
    await page.locator('#rulesOn').uncheck();
    await expect(page.locator('#outputText')).toHaveText(/^.{20}$/);
    await expect(page.locator('#length')).toBeVisible();
    await expect(page.locator('#symbolChars')).toBeVisible();
  });

  await test.step('the strength is the exact count: 20 digits, with and without repeats in a row', async () => {
    await openRules(page, testInfo);
    for (const id of ['upper', 'lower', 'symbols']) await page.locator('#' + id).uncheck();
    await page.locator('#ruleMin').fill('20');
    await page.locator('#ruleMax').fill('20');
    await expect(page.locator('#bits')).toHaveText('66 bits of entropy'); // 20 x log2(10) = 66.4
    await page.locator('#ruleTwice').check();
    await expect(page.locator('#bits')).toHaveText('64 bits of entropy'); // log2(10 x 9^19) = 63.6
  });

  await test.step('rules that can\'t be met say why, and work again once they can', async () => {
    await openRules(page, testInfo);
    await page.locator('#ruleMax').fill('8');
    await page.locator('#ruleSymbolsLeast').fill('10');
    const note = page.locator('#optsNote');
    await expect(note).toHaveText('At least 1 capital, 1 lowercase letter, 1 digit, 10 symbols must appear. That is 13 characters, but the maximum length is 8.');
    await expect(note).toHaveAttribute('role', 'alert');
    await expect(page.locator('#outputText')).toHaveText('No password can follow these rules.');
    await expect(page.locator('#copy')).toBeDisabled();
    await expect(page.locator('#generate')).toBeDisabled();
    await page.locator('#symbols').uncheck();
    await expect(note).toHaveText('At least 10 symbols must appear, but no symbols are allowed.');
    await page.locator('#ruleSymbolsLeast').fill('0');
    await expect(note).toBeHidden();
    await expect(page.locator('#outputText')).toHaveText(/^[A-Za-z0-9]{8}$/);
    await page.locator('#ruleMin').fill('12');
    await expect(note).toHaveText('The minimum length (12) is above the maximum (8).');
  });

  await test.step('number boxes stay within their limits', async () => {
    await openRules(page, testInfo);
    await page.locator('#ruleMax').fill('999');
    await expect(page.locator('#outputText')).toHaveText(/^.{8,64}$/); // used as 64 while typing
    await page.locator('#ruleMax').blur();
    await expect(page.locator('#ruleMax')).toHaveValue('64');
    await page.locator('#ruleDigits').fill('');
    await page.locator('#ruleDigits').blur();
    await expect(page.locator('#ruleDigits')).toHaveValue('0');
  });
});

test('saved rule sets', async ({ page }, testInfo) => {
  await test.step('rule sets: save, switch, update, delete, kept for the next visit, and never a password', async () => {
    await openRules(page, testInfo);
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')));
    const choice = page.getByLabel('Saved rules');
    const name = page.getByLabel('Name for these rules');
    const note = page.locator('#ruleSetNote');
    await expect(page.getByText('The names stay on this device.')).toBeVisible();

    await page.getByRole('button', { name: 'Save rules' }).click();
    await expect(note).toHaveText('Enter a name first, such as My bank.');
    await page.locator('#ruleMin').fill('6');
    await page.locator('#ruleMax').fill('6');
    await page.locator('#symbols').uncheck();
    await name.fill('My bank');
    await name.press('Enter');
    await expect(note).toHaveText('Saved the rules for My bank.');
    await expect(choice).toHaveValue('My bank');

    await page.locator('#ruleMax').fill('30');
    await expect(choice).toHaveValue(''); // changed, so no longer that set
    await page.locator('#ruleStart').check();
    await name.fill('Work <b>"mail"</b>');
    await page.getByRole('button', { name: 'Save rules' }).click();
    await expect(choice.locator('option')).toHaveText(['None chosen', 'My bank', 'Work <b>"mail"</b>']);

    await choice.selectOption('My bank');
    await expect(page.locator('#ruleMax')).toHaveValue('6');
    await expect(page.locator('#ruleStart')).not.toBeChecked();
    await expect(page.locator('#symbols')).not.toBeChecked();
    await expect(page.locator('#outputText')).toHaveText(/^[A-Za-z0-9]{6}$/);
    await page.locator('#ruleDigits').fill('2');
    await page.getByRole('button', { name: 'Save rules' }).click();
    await expect(note).toHaveText('Updated the rules for My bank.');

    const password = await page.locator('#outputText').textContent();
    const saved = await stored();
    expect(saved.ruleSets.map((s) => s.name)).toEqual(['My bank', 'Work <b>"mail"</b>']);
    expect(Object.keys(saved.ruleSets[0]).sort()).toEqual(['name', 'rules']);
    expect(saved.ruleSets[0].rules.ruleDigits).toBe('2');
    expect(JSON.stringify(saved)).not.toContain(password);

    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(note).toHaveText(/^Deleted the rules for My bank/);
    await expect(choice.locator('option')).toHaveCount(2);
    await expect(choice).toBeFocused();
    expect((await stored()).ruleSets).toHaveLength(1);
  });

  await test.step('rule sets saved earlier are there when the page opens', async () => {
    await openFresh(page, testInfo, {
      rulesOn: true, ruleSets: [{ name: 'My bank', rules: { ruleMin: '5', ruleMax: '5' } }]
    });
    await page.getByLabel('Saved rules').selectOption('My bank');
    await expect(page.locator('#outputText')).toHaveText(/^.{5}$/);
  });
});
