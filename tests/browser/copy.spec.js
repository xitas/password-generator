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

/* Chromium over HTTP, allowed to read and write the clipboard, with a paused clock. */
async function openForClipboard(page, context, browserName, testInfo) {
  test.skip(!chromiumServer(browserName, testInfo), 'clipboard permissions: Chromium over HTTP');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithPausedClock(page, testInfo);
}
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

test('the clipboard is cleared 30 seconds after copying, with a visible countdown', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
  await expect(page.locator('#clearClip')).toBeChecked(); // on by default
  const password = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#clipNote')).toHaveText('The clipboard will be cleared in 30 seconds.');
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await expect(page.locator('#clipCountdown')).toHaveAttribute('aria-hidden', 'true'); // shown, not read out each second
  expect(await clipboard(page)).toBe(password);
  await page.clock.runFor(10000);
  await expect(page.locator('#clipCountdown')).toHaveText('20 s');
  await page.clock.runFor(20000);
  await expect(page.locator('#clipNote')).toHaveText('Clipboard cleared.');
  await expect(page.locator('#clipCountdown')).toHaveText('');
  expect(await clipboard(page)).toBe('');
});

test('something else copied in the meantime is left alone', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
  await page.locator('#copy').click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.evaluate(() => navigator.clipboard.writeText('my notes'));
  await page.clock.runFor(30000);
  await expect(page.locator('#clipNote')).toHaveText('The clipboard was left as it is: it no longer holds the password.');
  expect(await clipboard(page)).toBe('my notes');
});

test('a second copy starts the 30 seconds again, for the new password', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
  await page.locator('#copy').click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.clock.runFor(20000);
  await page.locator('#generate').click();
  const second = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.clock.runFor(20000); // 40 s after the first copy
  expect(await clipboard(page)).toBe(second);
  await page.clock.runFor(10000);
  await expect(page.locator('#clipNote')).toHaveText('Clipboard cleared.');
  expect(await clipboard(page)).toBe('');
});

test('when the page is not in focus, the clipboard is checked once the user is back', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
  await page.locator('#copy').click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.evaluate(() => { document.hasFocus = () => false; });
  await page.clock.runFor(30000);
  await expect(page.locator('#clipNote')).toHaveText('The clipboard will be cleared when you come back to this page.');
  await page.evaluate(() => { delete document.hasFocus; window.dispatchEvent(new Event('focus')); });
  await expect(page.locator('#clipNote')).toHaveText('Clipboard cleared.');
  expect(await clipboard(page)).toBe('');
});

test('with the option off, nothing is cleared and no countdown shows', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
  await page.locator('#clearClip').uncheck();
  const password = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await page.clock.runFor(60000);
  await expect(page.locator('#clipNote')).toHaveText('');
  expect(await clipboard(page)).toBe(password);
  // Turning it off during a countdown stops it.
  await page.locator('#clearClip').check();
  await page.locator('#copy').click();
  await expect(page.locator('#clipCountdown')).toHaveText('30 s');
  await page.locator('#clearClip').uncheck();
  await expect(page.locator('#clipCountdown')).toHaveText('');
  await page.clock.runFor(60000);
  expect(await clipboard(page)).toBe(password);
});

test('where the page can\'t check the clipboard, it says so and never clears it', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'firefox', 'Firefox has no clipboard-read permission to check with');
  await openWithPausedClock(page, testInfo);
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await expect(page.locator('#clipNote')).toHaveText(/doesn't let the page check the clipboard later, so it won't be cleared/);
  await expect(page.locator('#clipCountdown')).toHaveText('');
  await page.evaluate(() => {
    window.__writes = [];
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (t) => { window.__writes.push(t); return write(t); };
  });
  await page.clock.runFor(60000);
  expect(await page.evaluate(() => window.__writes)).toEqual([]);
});
