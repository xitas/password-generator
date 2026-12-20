'use strict';

/* Notes that explain what the options do to the password. */
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');

test('password and passphrase options, and the notes that explain them', async ({ page }, testInfo) => {
  await test.step('symbols that are all look-alikes, with look-alikes left out, show the symbols note', async () => {
    await openFresh(page, testInfo);
    await page.locator('#ambiguous').check();
    await page.locator('#symbolChars').fill('O0');
    await expect(page.locator('#outputText')).toHaveText(/^[^!@#$%^&*\-_+=?]{20}$/);
    await expect(page.locator('#optsNote')).toHaveText(/look like letters or digits/);
    // Typing a symbol that is no look-alike clears the note.
    await page.locator('#symbolChars').fill('O0#');
    await expect(page.locator('#optsNote')).toBeHidden();
  });

  await test.step('symbols that are already chosen letters or digits are named in a note', async () => {
    await openFresh(page, testInfo);
    await page.locator('#symbolChars').fill('#a1');
    await expect(page.locator('#symbolsNote')).toHaveText('a 1 are already a letter or digit you chose, so they count once.');
    await page.locator('#symbolChars').fill('#a');
    await expect(page.locator('#symbolsNote')).toHaveText('a is already a letter or digit you chose, so it counts once.');
    await page.locator('#symbolChars').fill('#');
    await expect(page.locator('#symbolsNote')).toBeHidden();
  });

  await test.step('passphrase options show on the page: list, capitals, number and symbol', async () => {
    await openFresh(page, testInfo);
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

  await test.step('a passphrase symbol comes from the shared symbol list, which skips letters and digits', async () => {
    await openFresh(page, testInfo);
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
});

test('the crack-time table', async ({ page }, testInfo) => {
  await test.step('the crack-time table: five scenarios with rate, explanation and time, and the two caveats', async () => {
    await openFresh(page, testInfo);
    const table = page.getByRole('table', { name: /Average time to crack: when half of all possibilities/ });
    await expect(table.getByRole('row')).toHaveCount(6);
    const row = table.getByRole('row', { name: /Stolen database, fast hashing/ });
    await expect(row.getByRole('rowheader')).toContainText('unsalted SHA-1 or MD5');
    await expect(row.getByRole('cell')).toHaveText(['10 billion per second', 'trillions of years or more']);
    await expect(page.getByText('rough estimates, and reusing a password anywhere makes them meaningless')).toBeVisible();

    // Lowercase only, 8 characters: 37.6 bits, or 1.04e11 guesses on average.
    for (const id of ['upper', 'digits', 'symbols']) await page.locator('#' + id).uncheck();
    await page.locator('#lengthNum').fill('8');
    const times = table.locator('tbody td:last-child');
    await expect(times).toHaveText(['about 119 thousand years', 'about 331 years', 'about 121 days', 'about 10 seconds', 'less than a second']);
    await page.locator('#lower').uncheck(); // no password, no times
    await expect(times).toHaveText(['—', '—', '—', '—', '—']);
  });

  await test.step('the crack-time table opens and closes: by width at first, then as chosen, and the line always shows', async () => {
    const table = page.locator('#crackTable');
    const toggle = page.locator('#crackToggle');
    const savedChoice = () => page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')).crackOpen);
    const isOpen = async (open) => {
      await expect(table).toBeVisible({ visible: open });
      await expect(toggle).toHaveAttribute('aria-expanded', String(open));
      await expect(toggle).toHaveText(open ? 'Hide attack types' : 'Show all attack types');
      // The line and the table agree.
      await expect(page.locator('#crackTime')).toBeVisible();
      await expect(page.locator('#crackTime')).toHaveText(await table.locator('tbody tr').nth(2).locator('td').last().textContent());
    };
    await openFresh(page, testInfo);
    await page.setViewportSize({ width: 599, height: 844 });
    await page.reload();
    await isOpen(false);
    await page.setViewportSize({ width: 600, height: 844 });
    await isOpen(true);
    expect(await savedChoice()).toBeNull(); // nothing chosen yet

    // By keyboard; the choice holds at any width, and the button names what it controls.
    await expect(toggle).toHaveAttribute('aria-controls', 'crackTable');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await isOpen(false);
    await expect(toggle).toBeFocused();
    await page.setViewportSize({ width: 1280, height: 844 });
    await isOpen(false);
    expect(await savedChoice()).toBe(false);
    await page.keyboard.press('Space');
    await page.setViewportSize({ width: 390, height: 844 });
    await isOpen(true);
    expect(await savedChoice()).toBe(true);
  });

  await test.step('a saved choice for the crack-time table is kept', async () => {
    for (const [crackOpen, width] of [[true, 390], [false, 1280]]) {
      await openFresh(page, testInfo, { crackOpen });
      await page.setViewportSize({ width, height: 844 });
      await page.reload(); // at this width from the start
      await expect(page.locator('#crackTable')).toBeVisible({ visible: crackOpen });
      await expect(page.locator('#crackToggle')).toHaveAttribute('aria-expanded', String(crackOpen));
    }
  });
});

test('nothing is wider than a 390 px phone, in every mode, with site rules and with a list', async ({ page }, testInfo) => {
  await openFresh(page, testInfo);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await page.locator('#modePassphrase').click();
  await page.locator('#sym').selectOption('between');
  await page.locator('#crackToggle').click(); // the table is closed on phones at first
  await expect(page.locator('#crackTable')).toBeVisible();
  expect(await overflow()).toBe(0);
  await page.locator('#howMany').fill('12');
  for (const id of ['#modeCheck', '#modePin', '#modePronounceable', '#modePassword']) {
    await page.locator(id).click();
    expect(await overflow(), id).toBe(0);
    if (id === '#modeCheck') { // nor the tooltip of the button at the edge
      await page.locator('#checkInput').focus();
      await page.keyboard.press('Tab');
      await expect(page.locator('#checkShow')).toBeFocused();
      expect(await overflow(), 'tooltip').toBe(0);
    }
  }
  await page.locator('#length').fill('64');
  await page.locator('#rulesOn').check();
  expect(await overflow()).toBe(0);
});

test('PIN and pronounceable options', async ({ page }, testInfo) => {
  await test.step('PINs: length, weak ones and dates left out, and the exact count', async () => {
    await openFresh(page, testInfo);
    await page.getByRole('tab', { name: 'PIN' }).click();
    const output = page.locator('#outputText');
    const note = page.locator('#pinNote');
    await expect(output).toHaveText(/^\d{6}$/);
    await expect(page.getByRole('textbox', { name: 'Generated PIN' })).toBeVisible();
    await expect(page.locator('#legend')).toBeHidden();
    await expect(page.locator('#pinDatesForm')).toHaveText('DDMMYY MMDDYY YYMMDD');
    await page.locator('#pinLength').fill('8');
    await expect(page.locator('#pinDatesForm')).toHaveText('DDMMYYYY MMDDYYYY YYYYMMDD');
    await page.locator('#pinLength').fill('7');
    await expect(page.locator('#pinDates')).toBeHidden(); // dates have 4, 6 or 8 digits

    await page.locator('#pinLength').fill('4');
    await expect(output).toHaveText(/^\d{4}$/);
    await expect(page.locator('#bits')).toHaveText('13 bits of entropy');
    const allowed = async () => Number((await note.textContent()).split(' ')[0].replace(',', ''));
    const withDates = await allowed();
    expect(withDates).toBeLessThan(9900);
    await page.locator('#pinDates').check();
    expect(await allowed()).toBeLessThan(withDates - 600);
    await page.locator('#pinAvoid').uncheck();
    await expect(page.locator('#pinDates')).toBeHidden();
    await expect(note).toHaveText('10,000 of 10,000 PINs are allowed, each equally likely.');
  });

  await test.step('pronounceable passwords: syllables, capitals, number, symbol and the note about length', async () => {
    await openFresh(page, testInfo);
    await page.getByRole('tab', { name: 'Pronounceable' }).click();
    const output = page.locator('#outputText');
    const note = page.locator('#pronounceableStrength');
    await expect(output).toHaveText(/^([^aeiou][aeiou]){3}(-([^aeiou][aeiou]){3}){3}-\d\d$/);
    await expect(page.locator('#bits')).toHaveText('84 bits of entropy'); // 12 x 6.4 + 6.6
    await expect(note).toHaveText(/need to be longer than random ones .* about as strong as 13 random/);
    await expect(page.locator('#outputShown .s')).toHaveCount(0); // separators aren't underlined

    await page.locator('#syllables').fill('4');
    await page.locator('#shape').selectOption('mixed');
    await page.locator('#prCap').selectOption('one');
    await page.locator('#prSep').selectOption('.');
    await page.locator('#prNum').selectOption('none');
    await expect(page.locator('#prNumDigits')).toBeHidden();
    await expect(output).toHaveText(/^([A-Z]+\.[a-z]+|[a-z]+\.[A-Z]+)$/);
    await expect(page.locator('#bits')).toHaveText('39 bits of entropy'); // 4 x 9.58 + 1
    await page.locator('#prSym').selectOption('end');
    await page.locator('#pronounceableOpts #symbolChars').fill('~7');
    await expect(output).toHaveText(/\.~$/);
    await expect(page.locator('#pronounceableNote')).toHaveText(/^7 is skipped in pronounceable passwords/);
  });
});
