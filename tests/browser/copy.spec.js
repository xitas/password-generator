'use strict';

/* Copy, the "Copied" message and the clipboard. */
const { test, expect } = require('@playwright/test');

const chromium = (browserName) => browserName === 'chromium';

test('Copy puts the password on the clipboard', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(testInfo.project.metadata.url);
  const text = await page.locator('#outputText').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await expect(page.locator('#copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  await expect(page.locator('#copy')).toHaveText('Copy', { timeout: 4000 });
});

/* Fake timers, paused after load: only clock.runFor and fastForward move time on. */

async function openWithPausedClock(page, testInfo) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(testInfo.project.metadata.url);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
}

test('copying twice keeps "Copied" for the full time after the second copy', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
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

/* Chromium over HTTP, allowed to read and write the clipboard, with a paused clock and the option on. */
async function openForClipboard(page, context, browserName, testInfo) {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithPausedClock(page, testInfo);
  await expect(page.locator('#clearClip')).not.toBeChecked(); // off by default
  await page.locator('#clearClip').check();
  await expect(page.locator('#clipNote')).toHaveText('The clipboard will be cleared 30 seconds after each copy.');
}
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

test('the clipboard is cleared 30 seconds after copying, with a visible countdown', async ({ page, context, browserName }, testInfo) => {
  await openForClipboard(page, context, browserName, testInfo);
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
  await expect(page.locator('#clipNote')).toHaveText('');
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

test('turning the option on explains, then asks; refused, the option goes back off', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  // Nothing granted: reading is "prompt", and the headless browser refuses it, as when the user says no.
  await openWithPausedClock(page, testInfo);
  await page.evaluate(() => {
    window.__notes = [];
    new MutationObserver(() => window.__notes.push(document.getElementById('clipNote').textContent))
      .observe(document.getElementById('clipNote'), { childList: true, characterData: true, subtree: true });
  });
  await page.locator('#clearClip').click(); // click: the page turns it back off
  await expect(page.locator('#clipNote')).toHaveText('Clipboard permission was refused, so the option is off.');
  await expect(page.locator('#clearClip')).not.toBeChecked();
  const notes = await page.evaluate(() => window.__notes);
  expect(notes[0]).toMatch(/^Your browser will ask to let this page read the clipboard, so it can check/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')));
  expect(saved.clearClip).toBe(false);

  // Blocked for the page already: no asking, the option goes back off with its own note.
  await context.grantPermissions(['clipboard-write']); // reading becomes "denied"
  await page.locator('#clearClip').click();
  await expect(page.locator('#clipNote')).toHaveText('Clipboard permission is blocked for this page, so the option is off.');
  await expect(page.locator('#clearClip')).not.toBeChecked();
});

test('Copy never asks for clipboard permission, even with the option saved on', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromium(browserName), 'clipboard permissions: Chromium only');
  // Nothing granted, so reading is "prompt": any read would make the browser ask.
  // Writing is stubbed to succeed, as it does in a real browser on a click.
  await page.addInitScript(() => {
    localStorage.setItem('password-generator.settings', JSON.stringify({ clearClip: true }));
    navigator.clipboard.writeText = () => Promise.resolve();
    window.__state = null;
    navigator.permissions.query({ name: 'clipboard-read' }).then((s) => { window.__state = s.state; });
    window.__reads = 0;
    const read = navigator.clipboard.readText.bind(navigator.clipboard);
    navigator.clipboard.readText = () => { window.__reads++; return read(); };
  });
  await openWithPausedClock(page, testInfo);
  await expect(page.locator('#clearClip')).toBeChecked();
  await page.locator('#copy').click();
  await expect(page.locator('#clipNote')).toHaveText(/can't check the clipboard any more, so it won't be cleared/);
  await page.clock.runFor(60000);
  expect(await page.evaluate(() => window.__state)).toBe('prompt');
  expect(await page.evaluate(() => window.__reads)).toBe(0);
});

test('where the page can\'t check the clipboard, the option turns itself off and Copy never clears', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'firefox', 'Firefox has no clipboard-read permission to check with');
  await openWithPausedClock(page, testInfo);
  await page.locator('#clearClip').click(); // click: the page turns it back off
  await expect(page.locator('#clipNote')).toHaveText(/doesn't let the page check the clipboard, so the option is off/);
  await expect(page.locator('#clearClip')).not.toBeChecked();
  await page.evaluate(() => {
    window.__writes = [];
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (t) => { window.__writes.push(t); return write(t); };
  });
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await page.clock.runFor(60000);
  expect(await page.evaluate(() => window.__writes)).toHaveLength(1); // the copy itself, never a clearing
  await expect(page.locator('#clipCountdown')).toHaveText('');
});
