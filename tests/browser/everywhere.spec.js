'use strict';

/*
 * The real page with the real random source, a service worker where there can be one, and nothing
 * replaced: every mode in both themes, without one error or warning. This is the only file that
 * also runs from file://, so it covers what can differ there: loading the scripts, Web Crypto,
 * storage, the clipboard, downloads, and having no service worker.
 */
const fs = require('node:fs');
const { test, expect } = require('@playwright/test');
const { readScreenshot } = require('../helpers/qr.js');

test.use({ serviceWorkers: 'allow' });

const MODES = { Password: /^.{20}$/, Passphrase: /^([A-Z][a-z]+(-[a-z]+)?-){6}\d{2}$/, PIN: /^\d{6}$/, Pronounceable: /^([a-z]{6}-){4}\d\d$/ };

function watch(page) {
  const messages = [];
  page.on('pageerror', (e) => messages.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) messages.push(`${m.type()}: ${m.text()}`); });
  return messages;
}

test('every mode works in both themes, with no console errors or warnings', async ({ page }, testInfo) => {
  const messages = watch(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(testInfo.project.metadata.url);
  const output = page.locator('#outputText');
  const first = await output.textContent();
  for (const type of [/[A-Z]/, /[a-z]/, /[0-9]/, /[!@#$%^&*\-_+=?]/]) expect(first).toMatch(type);
  // Screen readers get a named read-only text box holding the password as plain text;
  // the styled copy is hidden from them.
  await expect(page.getByRole('textbox', { name: 'Generated password' })).toHaveAttribute('aria-readonly', 'true');
  await expect(page.locator('#outputShown')).toHaveAttribute('aria-hidden', 'true');
  expect(await page.locator('#outputShown').textContent()).toBe(first);
  await expect(page.locator('#outputShown .d').first()).toBeVisible();

  for (const theme of ['Light theme', 'Dark theme']) {
    await page.getByRole('button', { name: theme }).click();
    for (const [name, shape] of Object.entries(MODES)) {
      await page.getByRole('tab', { name, exact: true }).click();
      await expect(output).toHaveText(shape);
      const before = await output.textContent();
      await page.locator('#generate').click();
      await expect(output).not.toHaveText(before);
      await expect(output).toHaveText(shape);
      await expect(page.getByRole('textbox', { name: `Generated ${{ PIN: 'PIN', Pronounceable: 'pronounceable password' }[name] || name.toLowerCase()}` })).toBeVisible();
    }
    await page.getByRole('tab', { name: 'Check' }).click();
    await page.locator('#checkInput').fill('Welcome2024!');
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
    await page.locator('#checkShow').click();
    await expect(page.locator('#checkPieces')).toContainText('2024: a year');
  }

  await page.getByRole('tab', { name: 'Password', exact: true }).click();
  const value = await output.textContent();
  await page.locator('#qr').click();
  await expect(page.locator('#qrDialog')).toBeVisible();
  expect(readScreenshot(await page.locator('#qrCode').screenshot())).toBe(value);
  await page.keyboard.press('Escape');
  await page.keyboard.press('g'); // a shortcut
  await expect(output).not.toHaveText(value);
  await page.getByLabel('How many').fill('3');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .txt' }).click()]);
  const made = await page.locator('#results .sr-only').allTextContents();
  expect(fs.readFileSync(await file.path(), 'utf8')).toBe(`${made.join('\n')}\n`);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')));
  expect(saved).toMatchObject({ mode: 'password', howMany: '3' });
  expect(messages).toEqual([]);
});

test('Copy copies, or selects the password when the browser blocks it', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  const value = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  const note = page.locator('#copyNote');
  await expect(note).toHaveText(/^(Copied to clipboard|Press Ctrl\/Cmd \+ C to copy)$/);
  if ((await note.textContent()).startsWith('Press')) expect(await page.evaluate(() => window.getSelection().toString())).toBe(value);
  // Blocked for certain.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
  await page.locator('#generate').click();
  await page.locator('#copy').click();
  await expect(note).toHaveText('Press Ctrl/Cmd + C to copy');
  expect(await page.evaluate(() => window.getSelection().toString())).toBe(await page.locator('#outputText').textContent());
});

test('from file:// there is no service worker, manifest or install button', async ({ page }, testInfo) => {
  const local = testInfo.project.metadata.url.startsWith('file:');
  await page.goto(testInfo.project.metadata.url);
  await page.getByRole('tab', { name: 'Check' }).click();
  await page.locator('#checkInput').fill('monkey');
  await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(local ? 0 : 1);
  for (const id of ['install', 'update']) await expect(page.locator(`#${id}`)).toBeHidden();
  await expect(page.locator('#offline')).toBeVisible({ visible: !local });
  // Chrome won't even list them from file://: there are none.
  expect(await page.evaluate(() => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistrations().then((r) => r.length, () => 0) : 0))).toBe(local ? 0 : 1);
});
