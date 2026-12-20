'use strict';

/* The page works offline: it asks nothing of any other site, and its policy forbids it. */
const { test, expect } = require('@playwright/test');
const { openFresh } = require('../helpers/page.js');

const POLICY = "connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'";

test('nothing leaves the page', async ({ page }, testInfo) => {
  await test.step('the page makes no requests outside its own origin', async () => {
    const outside = [];
    const own = new URL(testInfo.project.metadata.url).origin;
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.protocol !== 'file:' && url.protocol !== 'data:' && url.origin !== own) outside.push(url.origin);
    });
    await openFresh(page, testInfo);
    await page.locator('#generate').click();
    await page.locator('#modePassphrase').click();
    await page.locator('#modeCheck').click(); // loads its word lists from the page's own folder
    await page.locator('#checkInput').fill('monkey');
    await expect(page.locator('#strengthLabel')).toHaveText('Very weak');
    expect([...new Set(outside)]).toEqual([]);
  });

  await test.step('the Content-Security-Policy and referrer policy are in place and enforced', async () => {
    await openFresh(page, testInfo);
    const head = await page.evaluate(() => ({
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content,
      cspIsFirst: document.head.children[1]?.getAttribute('http-equiv'),
      referrer: document.querySelector('meta[name="referrer"]')?.content
    }));
    expect(head).toEqual({ csp: POLICY, cspIsFirst: 'Content-Security-Policy', referrer: 'no-referrer' });

    // Normal use breaks no rule ...
    await page.evaluate(() => {
      window.__violations = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(e.violatedDirective));
    });
    await page.locator('#generate').click();
    await page.locator('#modePassphrase').click();
    // ... and a request is refused before it leaves the page.
    const fetched = await page.evaluate(() => fetch('https://example.com/').then(() => 'sent', () => 'refused'));
    expect(fetched).toBe('refused');
    await expect.poll(() => page.evaluate(() => window.__violations)).toEqual([expect.stringMatching(/^connect-src/)]);
  });
});
