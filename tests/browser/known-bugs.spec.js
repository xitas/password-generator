'use strict';

/*
 * Known bugs that need a page, recorded as expected failures: each test fails because of its
 * bug, and Playwright reports an error if one starts to pass. Once a bug is fixed, remove
 * its test.fail() line. Run with KNOWN_BUGS=show to see the failures themselves.
 */
const { test, expect } = require('@playwright/test');

const knownBug = () => test.fail(!process.env.KNOWN_BUGS, 'known bug');
const chromiumServer = (browserName, testInfo) => browserName === 'chromium' && testInfo.project.name.endsWith('server');

/* Fake timers, paused after load: only clock.runFor and fastForward move time on. */

async function openWithPausedClock(page, testInfo) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(testInfo.project.metadata.url);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
}

test('a copied password does not stay on the clipboard', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromiumServer(browserName, testInfo), 'clipboard permissions: Chromium over HTTP');
  knownBug(); // nothing clears the clipboard after copying
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithPausedClock(page, testInfo);
  const password = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await page.clock.fastForward('10:00');
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toBe(password);
});

