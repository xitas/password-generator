'use strict';

/* The QR code dialog. Codes are read from a screenshot of the page, as a phone would. */
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');
const { readScreenshot } = require('../helpers/qr.js');

const scan = async (page) => readScreenshot(await page.locator('#qrCode').screenshot());
const path = (page) => page.locator('#qrCode path');

test('one result: its QR code, and none without a result', async ({ page }, testInfo) => {
  await test.step('one result: a code that reads as exactly the result, in both themes, with a warning', async () => {
    await openFresh(page, testInfo);
    for (const [theme, tab] of [['light', 'Password'], ['dark', 'Passphrase']]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.getByRole('tab', { name: tab, exact: true }).click();
      const value = await page.locator('#outputText').textContent();
      const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
      const button = page.getByRole('button', { name: 'QR code', exact: true });
      await button.click();
      const dialog = page.getByRole('dialog', { name: 'QR code' });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription('Anyone who can see your screen can scan this.');
      await expect(dialog.getByRole('img', { name: 'QR code' })).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
      expect(await scan(page)).toBe(value);
      expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(stored); // nothing is saved

      // Both ways to close: the code is gone, and focus is back on the button.
      if (theme === 'light') await page.keyboard.press('Escape');
      else await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
      await expect(path(page)).not.toHaveAttribute('d');
      await expect(button).toBeFocused();
      await expect(page.locator('#outputText')).toHaveText(value); // and the result is still there
    }
  });

  await test.step('no result, no code', async () => {
    await openFresh(page, testInfo);
    for (const id of ['upper', 'lower', 'digits', 'symbols']) await page.locator('#' + id).uncheck();
    await expect(page.locator('#qr')).toBeDisabled();
    await page.locator('#digits').check();
    await expect(page.locator('#qr')).toBeEnabled();
  });
});

test('several results: each has its own code, also at 390 px', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(testInfo.project.metadata.url);
  await page.getByLabel('How many').fill('5');
  await expect(page.getByRole('button', { name: 'QR code', exact: true })).toBeHidden();
  const values = await page.locator('#results .sr-only').allTextContents();
  for (const n of [2, 5]) {
    await page.getByRole('button', { name: `QR code for number ${n}` }).click();
    await expect(page.getByRole('dialog', { name: `QR code for number ${n}` })).toBeVisible();
    expect(await scan(page)).toBe(values[n - 1]);
    const box = await page.locator('#qrDialog').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.keyboard.press('Escape');
    await expect(page.locator('#qrDialog')).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('it closes by itself after 60 seconds, with a countdown that is not read out', async ({ page }, testInfo) => {
  await page.clock.install();
  await page.goto(testInfo.project.metadata.url);
  await page.clock.pauseAt(Date.now() + 60000);
  const [dialog, countdown] = [page.locator('#qrDialog'), page.locator('#qrCountdown')];
  await page.locator('#qr').click();
  await expect(countdown).toHaveText('60 s left');
  await expect(page.locator('[aria-hidden="true"]').filter({ has: page.locator('#qrCountdown') })).toHaveCount(1);
  await page.clock.runFor(15000);
  await expect(countdown).toHaveText('45 s left');

  // Opened again, it starts over, and the first countdown is gone.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.clock.runFor(10000);
  await page.locator('#qr').click();
  await expect(countdown).toHaveText('60 s left');
  await page.clock.runFor(59000);
  await expect(countdown).toHaveText('1 s left');
  await expect(dialog).toBeVisible();
  await page.clock.runFor(1000);
  await expect(dialog).toBeHidden();
  await expect(path(page)).not.toHaveAttribute('d');
  await expect(page.locator('#copyNote')).toHaveText('The QR code closed after 60 seconds.');
});
