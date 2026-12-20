'use strict';

/* The tabs that choose what to generate. */
const { test, expect } = require('@playwright/test');

const TABS = [['Password', 'passwordOpts'], ['Passphrase', 'passphraseOpts'], ['PIN', 'pinOpts'], ['Pronounceable', 'pronounceableOpts'], ['Check', 'checkOpts']];

test('the modes are a tab list: one tab stop, arrows, Home and End, and each tab shows its options', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  const list = page.getByRole('tablist', { name: 'What to generate' });
  const tabs = list.getByRole('tab');
  await expect(tabs).toHaveText(TABS.map(([name]) => name));

  const isChosen = async (chosen) => {
    for (const [i, [name, panel]] of TABS.entries()) {
      const tab = tabs.nth(i);
      await expect(tab).toHaveAttribute('aria-selected', String(i === chosen));
      await expect(tab).toHaveAttribute('tabindex', i === chosen ? '0' : '-1');
      await expect(tab).toHaveAttribute('aria-controls', panel);
      await expect(page.locator('#' + panel)).toBeVisible({ visible: i === chosen });
      if (i === chosen) {
        await expect(page.getByRole('tabpanel', { name, exact: true })).toBeVisible();
        if (name !== 'Check') await expect(page.locator('#outputText')).toHaveText(/./);
      }
    }
  };
  await isChosen(0);
  await tabs.nth(0).focus();
  const last = TABS.length - 1;
  for (const [key, chosen] of [['ArrowRight', 1], ['End', last], ['ArrowRight', 0], ['ArrowLeft', last], ['Home', 0]]) {
    await page.keyboard.press(key);
    await isChosen(chosen);
    await expect(tabs.nth(chosen)).toBeFocused();
  }
  // One Tab leaves the list for the result.
  await page.keyboard.press('Tab');
  await expect(page.locator('#output')).toBeFocused();
});

test('every tab fits on one line at 390 px, and the chosen one is remembered', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(testInfo.project.metadata.url);
  const boxes = await page.getByRole('tab').evaluateAll((tabs) => tabs.map((t) => {
    const { left, right, top } = t.getBoundingClientRect();
    return { left, right, top, cut: t.scrollWidth > t.clientWidth };
  }));
  expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(390);
    expect(b.cut).toBe(false);
  }
  for (const [name] of TABS) {
    await page.getByRole('tab', { name, exact: true }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('password-generator.settings')).mode)).toBe(name.toLowerCase());
  }
});

for (const [name] of TABS.slice(1)) {
  test(`the page opens in the mode that was used last: ${name}`, async ({ page }, testInfo) => {
    await page.addInitScript((mode) => localStorage.setItem('password-generator.settings', JSON.stringify({ mode })), name.toLowerCase());
    await page.goto(testInfo.project.metadata.url);
    await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
  });
}
