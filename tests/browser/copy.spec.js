'use strict';

/* Copy, the "Copied" message and the clipboard. */
const { test, expect } = require('@playwright/test');

const chromiumServer = (browserName, testInfo) => browserName === 'chromium' && testInfo.project.name.endsWith('server');

/* Fake timers, paused after load: only clock.runFor and fastForward move time on. */

async function openWithPausedClock(page, testInfo) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(testInfo.project.metadata.url);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
}

test('copying twice keeps "Copied" for the full time after the second copy', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromiumServer(browserName, testInfo), 'clipboard permissions: Chromium over HTTP');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithPausedClock(page, testInfo);
  const note = page.locator('#copyNote');
  await page.locator('#copy').click();
  await expect(note).toHaveText('Copied to clipboard');
  await page.clock.runFor(1000);
  // Clear the note, so its return shows the second copy has finished.
  await note.evaluate((n) => { n.textContent = ''; });
  await page.locator('#copy').click();
  await expect(note).toHaveText('Copied to clipboard');
  await page.clock.runFor(1000); // 2000 ms after the first copy, 1000 ms after the second
  expect(await page.locator('#copy').textContent()).toBe('Copied');
  expect(await note.textContent()).toBe('Copied to clipboard');
  // And it ends 1.8 s after the second copy.
  await page.clock.runFor(800);
  expect(await page.locator('#copy').textContent()).toBe('Copy');
});
