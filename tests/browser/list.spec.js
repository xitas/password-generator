'use strict';

/* Several results at once: the list, copying, downloading, hiding and clearing. */
const fs = require('node:fs');
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');

const chromium = (browserName) => browserName === 'chromium';
const values = (page) => page.locator('#results .sr-only').allTextContents();

async function download(page, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
  return { name: file.suggestedFilename(), text: fs.readFileSync(await file.path(), 'utf8') };
}

test('every mode: a numbered list, with both downloads', async ({ page }, testInfo) => {
  for (const [tab, shape, file, heading] of [
    ['Password', /^.{20}$/, 'passwords', 'password'],
    ['Passphrase', /^[A-Z][a-z-]+.*-\d\d$/, 'passphrases', 'passphrase'],
    ['PIN', /^\d{6}$/, 'pins', 'PIN'],
    ['Pronounceable', /^([a-z]{6}-){4}\d\d$/, 'pronounceable-passwords', 'password']
  ]) {
    await openFresh(page, testInfo);
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.locator('#results')).toBeHidden();
    await page.getByLabel('How many').fill('25');
    await expect(page.locator('#results > li')).toHaveCount(25);
    await expect(page.locator('#output')).toBeHidden();
    await expect(page.locator('#copy')).toBeHidden();
    await expect(page.getByText('The strength and the times are for each result.')).toBeVisible();
    const made = await values(page);
    made.forEach((v) => expect(v).toMatch(shape));
    expect(new Set(made).size).toBeGreaterThan(20);
    expect(await page.locator('#results .value').allTextContents()).toEqual(made); // what is shown is what is read out

    expect(await download(page, 'Download .txt')).toEqual({ name: `${file}.txt`, text: made.join('\n') + '\n' });
    const csv = await download(page, 'Download .csv');
    expect(csv.name).toBe(`${file}.csv`);
    const rows = csv.text.replace('\uFEFF', '').split('\r\n');
    expect(rows[0]).toBe(`number,${heading}`);
    expect(rows).toHaveLength(27);
    expect(rows[25].startsWith('25,')).toBe(true);
    if (tab === 'PIN') {
      expect(rows.slice(1, 26)).toEqual(made.map((v, i) => `${i + 1},${v}`));
      await expect(page.locator('#listNote')).toHaveText(/may drop the zeros/);
    }

    // Back to one: the box returns.
    await page.getByLabel('How many').fill('1');
    await expect(page.locator('#results')).toBeHidden();
    await expect(page.locator('#outputText')).toHaveText(shape);
  }
});

test('what is in the list', async ({ page }, testInfo) => {
  await test.step('the .csv protects results that a spreadsheet could run as a formula, and the page says so', async () => {
    await openFresh(page, testInfo);
    for (const id of ['upper', 'lower', 'digits']) await page.locator('#' + id).uncheck();
    await page.locator('#symbolChars').fill('=+-@",');
    await page.getByLabel('How many').fill('40');
    const made = await values(page);
    const risky = made.filter((v) => /^[=+\-@]/.test(v));
    expect(risky.length).toBeGreaterThan(10);
    const { text } = await download(page, 'Download .csv');
    const cells = text.replace('\uFEFF', '').split('\r\n').slice(1, 41).map((row) => {
      const cell = row.slice(row.indexOf(',') + 1);
      return cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
    });
    expect(cells).toEqual(made.map((v) => (risky.includes(v) ? `'${v}` : v)));
    await expect(page.locator('#listNote')).toHaveText(new RegExp(`^${risky.length} of them start`));
    expect((await download(page, 'Download .txt')).text).toBe(made.join('\n') + '\n'); // the .txt stays exact
  });

  await test.step('no repeats in the list, and a clear message when there are not enough different results', async () => {
    await openFresh(page, testInfo);
    const option = page.getByLabel('No repeats in the list');
    const note = page.locator('#listNote');
    await expect(option).toBeHidden(); // it makes no difference for one result
    for (const id of ['upper', 'lower', 'digits']) await page.locator('#' + id).uncheck();
    await page.locator('#symbolChars').fill('#!');
    await page.locator('#length').fill('8'); // 2^8 = 256 passwords
    await page.getByLabel('How many').fill('500');
    expect(new Set(await values(page)).size).toBeLessThanOrEqual(256);
    await expect(note).toBeHidden();

    await option.check();
    await expect(note).toHaveText('Only 256 different results are possible with these options, so the list has 256 instead of 500.');
    const all = await values(page);
    expect(all).toHaveLength(256);
    expect(new Set(all).size).toBe(256);
    await page.getByLabel('How many').fill('200');
    await expect(note).toBeHidden();
    expect(new Set(await values(page)).size).toBe(200);
    await page.locator('#symbolChars').fill('#');
    await expect(note).toHaveText('Only 1 result is possible with these options, so the list has 1 instead of 200.');
    await expect(page.locator('#results > li')).toHaveCount(1);
  });

  await test.step('at most 500, numbered to the end', async () => {
    await openFresh(page, testInfo);
    const many = page.getByLabel('How many');
    await many.fill('9999');
    await many.blur();
    await expect(many).toHaveValue('500');
    await expect(page.locator('#results > li')).toHaveCount(500);
    await expect(page.getByRole('button', { name: 'Copy number 500' })).toHaveCount(1);
    expect(await page.locator('#results').evaluate((ol) => getComputedStyle(ol.firstElementChild).listStyleType)).toBe('decimal');
  });
});

test('copying one and copying all', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(testInfo.project.metadata.url);
  await page.getByLabel('How many').fill('5');
  const made = await values(page);
  const clipboard = async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  for (const i of [0, 2, 4]) {
    const button = page.getByRole('button', { name: `Copy number ${i + 1}`, exact: true });
    await button.click();
    await expect(page.locator('#copyNote')).toHaveText(`Copied number ${i + 1}`);
    await expect(button).toHaveText('Copied');
    await expect(page.locator('#results button', { hasText: 'Copied' })).toHaveCount(1); // the last one only
    expect(await clipboard()).toBe(made[i]);
  }
  await page.getByRole('button', { name: 'Copy all' }).click();
  await expect(page.locator('#copyNote')).toHaveText('Copied all 5');
  expect(await clipboard()).toBe(made.join('\n'));
});

test('a copied list is cleared from the clipboard too, when that option is on', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(testInfo.project.metadata.url);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  await page.locator('#clearClip').check();
  await page.getByLabel('How many').fill('3');
  await page.getByRole('button', { name: 'Copy all' }).click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.clock.runFor(30000);
  await expect(page.locator('#clipNote')).toHaveText('Clipboard cleared.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('');
});

test('hiding, clearing and leaving a box', async ({ page }, testInfo) => {
  await test.step('Hide hides every result, Clear empties the list, and nothing in it is saved', async () => {
    await openFresh(page, testInfo);
    await page.getByLabel('How many').fill('4');
    const made = await values(page);
    await page.locator('#toggle').click();
    await expect(page.locator('#results .value')).toHaveText(new Array(4).fill('•'.repeat(20)));
    expect(await values(page)).toEqual(new Array(4).fill('Hidden'));
    await page.locator('#generate').click(); // new ones stay hidden
    expect(await values(page)).toEqual(new Array(4).fill('Hidden'));
    await page.locator('#toggle').click();
    const second = await values(page);
    second.forEach((v) => expect(v).toMatch(/^.{20}$/));

    const everything = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie + location.href);
    for (const v of [...made, ...second]) expect(everything).not.toContain(JSON.stringify(v).slice(1, -1));

    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(page.locator('#results > li')).toHaveCount(0);
    await expect(page.locator('#listTools')).toBeHidden();
    await expect(page.locator('#outputText')).toHaveText('Cleared. Press Generate new for more.');
    await expect(page.locator('#generate')).toBeFocused();
    await page.locator('#toggle').click(); // hiding nothing leaves the message
    await expect(page.locator('#outputText')).toHaveText('Cleared. Press Generate new for more.');
    await page.locator('#toggle').click();
    await page.keyboard.press('Shift+Tab');
    await page.locator('#generate').click();
    await expect(page.locator('#results > li')).toHaveCount(4);
  });

  await test.step('leaving a box makes no new results: what was shown is what gets copied', async () => {
    await openFresh(page, testInfo);
    const output = page.locator('#outputText');
    for (const [id, value] of [['#lengthNum', '30'], ['#symbolChars', '#!']]) {
      await page.locator(id).fill(value);
      const shown = await output.textContent();
      await page.locator(id).blur();
      expect(await output.textContent(), id).toBe(shown);
    }
    await page.getByLabel('How many').fill('3');
    const shown = await values(page);
    await page.getByLabel('How many').blur();
    expect(await values(page)).toEqual(shown);
  });
});
