'use strict';

/* Offline use and updates, over a local server; and none of it from file://. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const build = require('../../tools/build-sw.js');
const { startServer } = require('../../tools/serve.js');
const { readScreenshot } = require('../helpers/qr.js');

// Blocked in the other tests (playwright.config.js), where installing it would only take time.
test.use({ serviceWorkers: 'allow' });

const POLICY = "connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'";
const NO_CHECK = 'You\'re offline, and Check isn\'t saved on this device yet. Connect to the internet and it will load.';
const NO_QR = 'You\'re offline, and QR codes aren\'t saved on this device yet. Connect to the internet and try again.';

const address = (testInfo) => testInfo.project.metadata.url;
const needsServer = (testInfo) => test.skip(address(testInfo).startsWith('file:'), 'service workers need a server');
const ready = (page) => page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 });
const tab = (page, name) => page.getByRole('tab', { name, exact: true });

/* Errors, and requests to any other site, also the worker's own. While offline the browser itself
   may log a file it couldn't fetch. */
function watch(context, page) {
  const seen = { errors: [], outside: [] };
  const offline = /Failed to load resource|ERR_INTERNET_DISCONNECTED|NS_ERROR_OFFLINE|ServiceWorker.*(load|fetch)|Loading failed/i;
  page.on('console', (m) => { if (m.type() === 'error' && !offline.test(m.text())) seen.errors.push(m.text()); });
  page.on('pageerror', (e) => seen.errors.push(e.message));
  context.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1') seen.outside.push(r.url()); });
  return seen;
}

/* What is kept: { cache name without its version: files }. */
const kept = (page) => page.evaluate(async () => {
  const all = {};
  for (const name of await caches.keys()) {
    const files = (await (await caches.open(name)).keys()).map((r) => r.url.replace(`${location.origin}/password-generator/`, ''));
    all[name.replace(/-[0-9a-f]{12}$/, '')] = files.sort();
  }
  return all;
});
const APP = { 'password-generator.app': build.files().sort() };
const ALL = { ...APP, 'password-generator.extras': build.extras().sort() };

/* Really offline: the browser says so, and the server is gone. (Firefox's offline switch in
   Playwright doesn't reach what the worker fetches.) */
async function goOffline(context, site) {
  await site.close();
  await context.setOffline(true);
}

async function checkWorks(page) {
  await tab(page, 'Check').click();
  await page.locator('#checkInput').fill('Welcome2024!');
  await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
}

async function qrWorks(page) {
  await tab(page, 'Password').click();
  const value = await page.locator('#outputText').textContent();
  await page.locator('#qr').click();
  await expect(page.locator('#qrDialog')).toBeVisible();
  expect(readScreenshot(await page.locator('#qrCode').screenshot())).toBe(value);
  await page.keyboard.press('Escape');
}

test('offline after one visit: every mode works, and Check and QR codes once they were used', async ({ page, context, browserName }, testInfo) => {
  needsServer(testInfo);
  let site = await startServer();
  try {
    const seen = watch(context, page);
    await page.goto(site.url);
    await ready(page);
    expect(await kept(page)).toEqual(APP);

    // Offline before Check or a QR code was ever used: says so.
    await goOffline(context, site);
    await page.reload();
    for (const [name, shape] of [['Password', /^.{20}$/], ['Passphrase', /^([A-Z][a-z-]+-)+\d\d$/], ['PIN', /^\d{6}$/], ['Pronounceable', /^([a-z]{6}-){4}\d\d$/]]) {
      await tab(page, name).click();
      await expect(page.locator('#outputText')).toHaveText(shape);
      const before = await page.locator('#outputText').textContent();
      await page.locator('#generate').click();
      await expect(page.locator('#outputText')).not.toHaveText(before);
    }
    await page.locator('#qr').click();
    await expect(page.locator('#copyNote')).toHaveText(NO_QR);
    await tab(page, 'Check').click();
    await expect(page.locator('#checkStatus')).toHaveText(NO_CHECK);
    await page.locator('#checkInput').fill('Welcome2024!');
    await expect(page.locator('#strengthLabel')).toHaveText('—');

    // Back online: Check loads by itself, and both are kept for next time.
    site = await startServer({ port: new URL(site.url).port });
    await context.setOffline(false);
    // Firefox sends this event itself, but not when Playwright switches it back online.
    if (browserName === 'firefox') await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
    await expect(page.locator('#checkStatus')).toHaveText('');
    await qrWorks(page);
    await expect.poll(() => kept(page)).toEqual(ALL);
    await goOffline(context, site);
    await page.reload();
    await checkWorks(page);
    await qrWorks(page);
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLICY);
    expect(await kept(page)).toEqual(ALL); // nothing else was added
    expect(seen).toEqual({ errors: [], outside: [] });
  } finally {
    await site.close();
  }
});

test('Make Check available offline: the size, progress, Cancel, and then it works', async ({ page, context }, testInfo) => {
  needsServer(testInfo);
  const site = await startServer();
  try {
    const seen = watch(context, page);
    await page.goto(site.url);
    await ready(page);
    await checkWorks(page); // this keeps Check's own files
    await expect(page.locator('#offlineText')).toHaveText(/1\.9 MB, of which 1\.8 MB is already saved\.$/);
    // As if nothing was saved yet.
    await page.evaluate(async () => { for (const name of await caches.keys()) if (name.includes('.extras-')) await caches.delete(name); });
    await tab(page, 'PIN').click();
    await tab(page, 'Check').click();
    await expect(page.locator('#offlineText')).toHaveText('Saves Check\'s word lists and the QR code maker on this device: 1.9 MB.');

    site.slow = true;
    const save = page.getByRole('button', { name: 'Make Check available offline' });
    const cancel = page.getByRole('button', { name: 'Cancel' });
    await save.click();
    await expect(cancel).toBeFocused();
    await expect(page.getByRole('progressbar', { name: 'Saving for offline use' })).toBeVisible();
    await expect(page.locator('#offlineText')).toHaveText(/^Saving \d.* of 1\.9 MB…$/);
    await expect.poll(() => page.locator('#offlineProgress').evaluate((p) => p.value)).toBeGreaterThan(0);
    await cancel.click();
    await expect(page.locator('#offlineNote')).toHaveText('Cancelled. Files that were already complete stay saved.');
    await expect(save).toBeFocused();
    await expect(cancel).toBeHidden();

    site.slow = false;
    await save.click();
    await expect(page.locator('#offlineText')).toHaveText('Check and QR codes work offline on this device.');
    await expect(save).toBeHidden();
    expect(await kept(page)).toEqual(ALL);
    await goOffline(context, site);
    await page.reload();
    await checkWorks(page);
    await qrWorks(page);
    expect(seen).toEqual({ errors: [], outside: [] });
  } finally {
    await site.close();
  }
});

test('a new version is offered with Reload and Not now, never loads by itself, and settings stay', async ({ page, context }, testInfo) => {
  needsServer(testInfo);
  // A copy of the site, to publish a new version in.
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'password-generator-'));
  for (const file of [...build.files(), ...build.extras(), 'sw.js']) {
    fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
    fs.copyFileSync(path.join(build.ROOT, file), path.join(copy, file));
  }
  const site = await startServer({ root: copy });
  try {
    const seen = watch(context, page);
    await page.goto(site.url);
    await ready(page);
    await expect(page.locator('#update')).toBeHidden(); // not on the first visit
    await checkWorks(page); // large files that stay when they didn't change
    await tab(page, 'Password').click();
    await page.locator('#lengthNum').fill('33');
    const shown = await page.locator('#outputText').textContent();
    const names = () => page.evaluate(() => caches.keys());
    const [oldApp, extras] = (await names()).sort();

    fs.appendFileSync(path.join(copy, 'assets/js/app.js'), '\nwindow.newVersion = true;\n');
    expect(build.writeBlock(copy)).toBe(true);
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    const message = page.locator('#updateText');
    await expect(message).toHaveText('A new version is available. Reloading clears the passwords shown. Your settings stay.', { timeout: 15000 });
    await expect(page.locator('#outputText')).toHaveText(shown); // the page was left alone

    await page.locator('#length').focus();
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(page.locator('#update')).toBeHidden();
    await expect(page.locator('#length')).toBeFocused();
    await expect(page.locator('#outputText')).toHaveText(shown);

    // Opened again later it is still the old version, and the new one is offered again.
    await page.reload();
    await expect(message).toBeVisible({ timeout: 15000 });
    expect(await page.evaluate(() => window.newVersion)).toBeUndefined();
    await page.getByRole('button', { name: 'Reload' }).click();
    await page.waitForFunction(() => window.newVersion === true);
    await expect(page.locator('#update')).toBeHidden();
    await expect(page.locator('#length')).toHaveValue('33');
    await expect.poll(async () => (await names()).length).toBe(2);
    expect(await names()).toContain(extras);
    expect(await names()).not.toContain(oldApp);
    expect(seen).toEqual({ errors: [], outside: [] });
  } finally {
    await site.close();
    fs.rmSync(copy, { recursive: true, force: true });
  }
});

test('from file:// there is no service worker, and no error', async ({ page }, testInfo) => {
  test.skip(!address(testInfo).startsWith('file:'), 'file:// only');
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(address(testInfo));
  await checkWorks(page);
  await qrWorks(page);
  for (const id of ['update', 'offline']) await expect(page.locator(`#${id}`)).toBeHidden();
  // Chrome won't even list them from file://: there are none.
  expect(await page.evaluate(() => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistrations().then((r) => r.length, () => 0) : 0))).toBe(0);
  expect(errors).toEqual([]);
});
