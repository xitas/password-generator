'use strict';

/* The page works offline: it asks nothing of any other site. */
const { test, expect } = require('@playwright/test');

test('the page makes no requests outside its own origin', async ({ page }, testInfo) => {
  const outside = [];
  const own = new URL(testInfo.project.metadata.url).origin;
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol !== 'file:' && url.protocol !== 'data:' && url.origin !== own) outside.push(url.origin);
  });
  await page.goto(testInfo.project.metadata.url, { waitUntil: 'load' });
  expect([...new Set(outside)]).toEqual([]);
});
