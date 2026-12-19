'use strict';

/* The real page with the real random source: it works, stays local and makes no errors. */
const { test, expect } = require('@playwright/test');

test('generates with the secure source, with no errors', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(testInfo.project.metadata.url);

  const output = page.locator('#outputText');
  await expect(output).toHaveText(/^.{20}$/);
  const first = await output.textContent();
  expect(first).toMatch(/[A-Z]/);
  expect(first).toMatch(/[a-z]/);
  expect(first).toMatch(/[0-9]/);
  expect(first).toMatch(/[!@#$%^&*\-_+=?]/);

  // Screen readers get a named read-only text box holding the password as plain text;
  // the styled copy is hidden from them.
  await expect(page.getByRole('textbox', { name: 'Generated password' })).toHaveAttribute('aria-readonly', 'true');
  await expect(page.locator('#outputShown')).toHaveAttribute('aria-hidden', 'true');
  expect(await page.locator('#outputShown').textContent()).toBe(first);
  await expect(page.locator('#outputShown .d').first()).toBeVisible();

  await page.locator('#generate').click();
  await expect(output).not.toHaveText(first);

  await page.locator('#modePassphrase').click();
  await expect(output).toHaveText(/^([A-Z][a-z]+(-[a-z]+)?-){6}\d{1,2}$/);
  await expect(page.getByRole('textbox', { name: 'Generated passphrase' })).toBeVisible();

  await page.keyboard.press('Tab');
  expect(errors).toEqual([]);
});

test('Copy puts the password on the clipboard', async ({ page, context, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium' || !testInfo.project.name.endsWith('server'), 'clipboard permissions: Chromium over HTTP');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(testInfo.project.metadata.url);
  const text = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await expect(page.locator('#copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  await expect(page.locator('#copy')).toHaveText('Copy', { timeout: 4000 });
});
