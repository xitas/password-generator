'use strict';

/*
 * Known bugs that need a page, recorded as expected failures: each test fails because of its
 * bug, and Playwright reports an error if one starts to pass. Once a bug is fixed, remove
 * its test.fail() line. Run with KNOWN_BUGS=show to see the failures themselves.
 */
const { test, expect } = require('@playwright/test');

const knownBug = () => test.fail(!process.env.KNOWN_BUGS, 'known bug');

async function openWithSaved(page, testInfo, saved) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((value) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('password-generator', value);
      sessionStorage.setItem('seeded', '1');
    }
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
