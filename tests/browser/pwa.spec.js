'use strict';

/* Offline use, updates and installing, over a local server; and none of it from file://. */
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

test('the app\'s shortcuts open their mode, also on the first visit, and leave nothing in the address', async ({ page }, testInfo) => {
  needsServer(testInfo);
  // Stands in for the browser's launchQueue, which gets shortcuts used while the app is open.
  await page.addInitScript(() => { Object.defineProperty(window, 'launchQueue', { value: { setConsumer(f) { window.launch = f; } } }); });
  const { shortcuts } = JSON.parse(fs.readFileSync(path.join(build.ROOT, 'manifest.webmanifest'), 'utf8'));
  const opens = { 'Check a password': 'Check', 'New password': 'Password', 'New passphrase': 'Passphrase' };
  for (const [name, mode] of Object.entries(opens)) {
    await page.goto(new URL(shortcuts.find((s) => s.name === name).url, address(testInfo)).href);
    await expect(tab(page, mode)).toHaveAttribute('aria-selected', 'true');
    expect(new URL(page.url()).search).toBe('');
    if (mode === 'Check') { // loaded before the worker was there, and kept all the same
      await page.locator('#checkInput').fill('monkey');
      await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
      await expect.poll(async () => ((await kept(page))['password-generator.extras'] || []).length, { timeout: 20000 }).toBe(3);
    }
  }
  await page.evaluate((here) => window.launch({ targetURL: `${here}?mode=check` }), address(testInfo));
  await expect(tab(page, 'Check')).toHaveAttribute('aria-selected', 'true');
  await page.evaluate((here) => window.launch({ targetURL: here }), address(testInfo)); // just brought to the front
  await expect(tab(page, 'Check')).toHaveAttribute('aria-selected', 'true');
});

const offerInstall = (page) => page.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.prompted = true; };
  e.userChoice = Promise.resolve({ outcome: 'accepted' });
  window.dispatchEvent(e);
  return e.defaultPrevented;
});

test('Chrome reports the app as installable, with no error in the manifest', async ({ page, context, browserName }, testInfo) => {
  needsServer(testInfo);
  test.skip(browserName !== 'chromium', 'asks Chrome itself');
  await page.goto(address(testInfo));
  await ready(page);
  const chrome = await context.newCDPSession(page);
  const manifest = await chrome.send('Page.getAppManifest');
  expect(manifest.url).toBe(`${address(testInfo)}manifest.webmanifest`);
  expect(manifest.errors).toEqual([]);
  // A private window can't install anything; that is about the test's window, not the app.
  await expect.poll(async () => (await chrome.send('Page.getInstallabilityErrors')).installabilityErrors
    .filter((e) => e.errorId !== 'in-incognito'), { timeout: 15000 }).toEqual([]);
});

test('Install app: shown when the browser offers it, without moving the page, and gone once installed', async ({ page }, testInfo) => {
  needsServer(testInfo);
  const button = page.getByRole('button', { name: 'Install app' });
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(address(testInfo));
    await expect(button).toBeHidden();
    const height = () => page.locator('header').evaluate((h) => h.offsetHeight);
    const before = await height();
    expect(await offerInstall(page)).toBe(true); // instead of the browser's own message
    await expect(button).toBeVisible();
    expect(await height(), `${width} px`).toBe(before);
  }
  await button.focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.prompted)).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(button).toBeHidden();
  await expect(page.locator('#installNote')).toHaveText('Password Generator is installed.');

  // In the installed app there is no button, even if offered.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query.includes('standalone') ? { matches: true, addEventListener() {} } : real(query));
  });
  await page.reload();
  await offerInstall(page);
  await expect(button).toBeHidden();
});

test('on an iPhone, Install app says how', async ({ browser }, testInfo) => {
  needsServer(testInfo);
  const iphone = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  });
  const page = await iphone.newPage();
  await page.goto(address(testInfo));
  await page.getByRole('button', { name: 'Install app' }).click();
  await expect(page.locator('#installNote')).toHaveText('Tap Share, then Add to Home Screen.');
  await iphone.close();
});

test('from file:// there is no service worker, manifest or install button, and no error', async ({ page }, testInfo) => {
  test.skip(!address(testInfo).startsWith('file:'), 'file:// only');
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(address(testInfo));
  await checkWorks(page);
  await qrWorks(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  for (const id of ['install', 'update', 'offline']) await expect(page.locator(`#${id}`)).toBeHidden();
  // Chrome won't even list them from file://: there are none.
  expect(await page.evaluate(() => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistrations().then((r) => r.length, () => 0) : 0))).toBe(0);
  expect(errors).toEqual([]);
});
