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

async function openWithSaved(page, testInfo, saved) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((value) => {
    // Seed only an empty store, so a reload keeps what the page saved.
    if (localStorage.getItem('password-generator') === null) localStorage.setItem('password-generator', value);
  }, saved);
  await page.goto(testInfo.project.metadata.url);
  return errors;
}

test('the page starts when saved settings are not an object', async ({ page }, testInfo) => {
  knownBug(); // saved settings aren't checked: `'length' in 5` throws and the page never starts
  const errors = await openWithSaved(page, testInfo, '5');
  // Deferred scripts have run by the load event, so read the result at once.
  expect(errors).toEqual([]);
  expect(await page.locator('#output').textContent()).toMatch(/^.{20}$/);
});

test('an unknown saved separator falls back to one in the list', async ({ page }, testInfo) => {
  knownBug(); // saved settings aren't checked: the select shows nothing and words run together
  await openWithSaved(page, testInfo, JSON.stringify({ mode: 'passphrase', sep: '%', cap: false, num: false }));
  expect(await page.locator('#sep').evaluate((s) => s.selectedIndex)).toBeGreaterThanOrEqual(0);
});

test('digits and symbols differ from letters by more than color', async ({ page }, testInfo) => {
  knownBug(); // digits and symbols are told apart by color only
  await page.goto(testInfo.project.metadata.url);
  await expect(page.locator('#output .d').first()).toBeVisible();
  await expect(page.locator('#output .s').first()).toBeVisible();
  const differences = await page.evaluate(() => {
    // Letters are plain text in #output, so compare text properties only, and for the spans
    // also a border or outline of their own.
    const text = ['fontWeight', 'fontStyle', 'fontFamily', 'fontSize', 'fontVariantCaps', 'textDecorationLine',
      'textDecorationStyle', 'textTransform', 'textShadow', 'verticalAlign'];
    const own = ['borderBottomStyle', 'borderTopStyle', 'borderLeftStyle', 'outlineStyle'];
    const output = document.getElementById('output');
    const letter = getComputedStyle(output);
    const digit = getComputedStyle(output.querySelector('.d'));
    const symbol = getComputedStyle(output.querySelector('.s'));
    const marks = (s) => own.filter((p) => s[p] !== 'none');
    const differ = (a, b) => text.filter((p) => a[p] !== b[p]);
    return {
      digitVsLetter: differ(digit, letter).concat(marks(digit)),
      symbolVsLetter: differ(symbol, letter).concat(marks(symbol)),
      digitVsSymbol: differ(digit, symbol).concat(own.filter((p) => digit[p] !== symbol[p]))
    };
  });
  expect(differences.digitVsLetter.length, 'digit vs letter').toBeGreaterThan(0);
  expect(differences.symbolVsLetter.length, 'symbol vs letter').toBeGreaterThan(0);
  expect(differences.digitVsSymbol.length, 'digit vs symbol').toBeGreaterThan(0);
});

test('the page makes no requests outside its own origin', async ({ page }, testInfo) => {
  knownBug(); // Google Fonts is loaded from fonts.googleapis.com and fonts.gstatic.com
  const outside = [];
  const own = new URL(testInfo.project.metadata.url).origin;
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol !== 'file:' && url.protocol !== 'data:' && url.origin !== own) outside.push(url.origin);
  });
  await page.goto(testInfo.project.metadata.url, { waitUntil: 'load' });
  expect([...new Set(outside)]).toEqual([]);
});

test('a copied password does not stay on the clipboard', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromiumServer(browserName, testInfo), 'clipboard permissions: Chromium over HTTP');
  knownBug(); // nothing clears the clipboard after copying
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithPausedClock(page, testInfo);
  const password = await page.locator('#output').textContent();
  await page.locator('#copy').click();
  await expect(page.locator('#copyNote')).toHaveText('Copied to clipboard');
  await page.clock.fastForward('10:00');
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toBe(password);
});

test('symbols that are all look-alikes, with look-alikes left out, show the symbols note', async ({ page }, testInfo) => {
  knownBug(); // "O0" with look-alikes left out quietly gives no symbols at all
  await page.goto(testInfo.project.metadata.url);
  await page.locator('#ambiguous').check();
  await page.locator('#symbolChars').fill('O0');
  await expect(page.locator('#output')).toHaveText(/^[^!@#$%^&*\-_+=?]{20}$/);
  expect(await page.locator('#optsNote').isVisible()).toBe(true);
});

test('copying twice keeps "Copied" for the full time after the second copy', async ({ page, context, browserName }, testInfo) => {
  test.skip(!chromiumServer(browserName, testInfo), 'clipboard permissions: Chromium over HTTP');
  knownBug(); // the first copy's timer still runs and resets the button early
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
});
