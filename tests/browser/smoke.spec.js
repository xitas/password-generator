'use strict';

/* The real page with the real random source: it works, stays local and makes no errors. */
const { test, expect } = require('@playwright/test');

test('generates with the secure source, no errors, no requests but fonts', async ({ page }, testInfo) => {
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith('file:') && !url.startsWith('http://127.0.0.1') &&
        !url.startsWith('https://fonts.googleapis.com/') && !url.startsWith('https://fonts.gstatic.com/')) {
      external.push(url);
    }
  });
  await page.goto(testInfo.project.metadata.url);

  const output = page.locator('#output');
  await expect(output).toHaveText(/^.{20}$/);
  const first = await output.textContent();
  expect(first).toMatch(/[A-Z]/);
  expect(first).toMatch(/[a-z]/);
  expect(first).toMatch(/[0-9]/);
  expect(first).toMatch(/[!@#$%^&*\-_+=?]/);

  await page.locator('#generate').click();
  await expect(output).not.toHaveText(first);

  await page.locator('#modePassphrase').click();
  await expect(output).toHaveText(/^([A-Z][a-z]+-){5}\d{1,2}$/);

  await page.keyboard.press('Tab');
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('Copy puts the password on the clipboard', async ({ page, context, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium' || !testInfo.project.name.endsWith('server'), 'clipboard permissions: Chromium over HTTP');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(testInfo.project.metadata.url);
  const text = await page.locator('#output').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await expect(page.locator('#copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  await expect(page.locator('#copy')).toHaveText('Copy', { timeout: 4000 });
});
