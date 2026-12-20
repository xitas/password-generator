'use strict';

/* Keyboard shortcuts: every key, where they stay away, the dialog, and turning them off. */
const { test, expect } = require('@playwright/test');
const { settled } = require('../helpers/page.js');

const blur = (page) => page.evaluate(() => document.activeElement.blur());
const value = (page) => page.locator('#outputText').textContent();

/* Notes what is copied instead of touching the real clipboard, which the tests share. */
const fakeClipboard = (page) => page.addInitScript(() => {
  window.__copied = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.__copied.push(text); } } });
});
const copied = (page) => page.evaluate(() => window.__copied);

test('every shortcut does what its button does', async ({ page }, testInfo) => {
  await fakeClipboard(page);
  await page.goto(testInfo.project.metadata.url);
  let last = await value(page);
  for (const key of ['g', 'Space']) {
    await page.keyboard.press(key);
    expect(await value(page)).not.toBe(last);
    last = await value(page);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0); // Space didn't scroll
  await page.keyboard.press('c');
  await expect(page.locator('#copy')).toHaveText('Copied');
  expect(await copied(page)).toEqual([last]);

  await page.keyboard.press('h');
  await expect(page.locator('#outputText')).toHaveText('Hidden');
  await page.keyboard.press('h');
  await expect(page.locator('#outputText')).toHaveText(last);

  await page.keyboard.press('q');
  await expect(page.locator('#qrDialog')).toBeVisible();
  await page.keyboard.press('g'); // nothing behind an open dialog changes
  await page.keyboard.press('Escape');
  await expect(page.locator('#qrDialog')).toBeHidden();
  await expect(page.locator('#outputText')).toHaveText(last);

  await page.keyboard.press('?');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toBeVisible();
  await expect(help.locator('kbd')).toHaveText(['G', 'Space', 'C', 'H', 'Q', '?', 'Esc']);
  await expect(help).toContainText('Press Esc to leave the result box.');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
});

test('in a list: C copies all, Q is for the row with the focus', async ({ page }, testInfo) => {
  await fakeClipboard(page);
  await page.goto(testInfo.project.metadata.url);
  await page.getByLabel('How many').fill('3');
  await blur(page);
  await page.keyboard.press('c');
  expect(await copied(page)).toEqual([(await page.locator('#results .sr-only').allTextContents()).join('\n')]);
  await page.keyboard.press('q');
  await expect(page.locator('#copyNote')).toHaveText('Each result in the list has its own QR button.');
  await page.getByRole('button', { name: 'Copy number 2' }).focus();
  await page.keyboard.press('q');
  await expect(page.getByRole('dialog', { name: 'QR code for number 2' })).toBeVisible();
});

test('in Check mode: H shows and hides, and the others do nothing', async ({ page }, testInfo) => {
  await fakeClipboard(page);
  await page.goto(testInfo.project.metadata.url);
  await page.getByRole('tab', { name: 'Check' }).click();
  const field = page.locator('#checkInput');
  await field.pressSequentially('ghcq ?'); // typed, not shortcuts
  await expect(field).toHaveValue('ghcq ?');
  await expect(field).toHaveAttribute('type', 'password');
  await blur(page);
  for (const key of ['g', 'c', 'q']) await page.keyboard.press(key);
  await expect(field).toHaveAttribute('type', 'password');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await copied(page)).toEqual([]);
  await page.keyboard.press('h');
  await expect(field).toHaveAttribute('type', 'text');
  await page.keyboard.press('h');
  await expect(field).toHaveAttribute('type', 'password');
});

test('they stay away from text fields, from keys other things use, and from key combinations', async ({ page }, testInfo) => {
  await fakeClipboard(page);
  await page.goto(testInfo.project.metadata.url);
  let before = await value(page);
  const unchanged = async (where) => {
    expect(await value(page), where).toBe(before);
    expect(await copied(page), where).toEqual([]);
    await expect(page.locator('dialog[open]'), where).toHaveCount(0);
  };
  // The result box is a text field to a screen reader.
  await page.locator('#output').focus();
  for (const key of ['g', 'Space', 'c', 'h', 'q', '?']) await page.keyboard.press(key);
  await unchanged('result box');
  await page.keyboard.press('Escape'); // leaves it, so the shortcuts work again
  await expect(page.locator('#output')).not.toBeFocused();
  await page.keyboard.press('h');
  await expect(page.locator('#outputText')).toHaveText('Hidden');
  await page.keyboard.press('h');
  await page.locator('#howMany').focus();
  for (const key of ['g', 'c', 'h', 'q', '?']) await page.keyboard.press(key);
  before = await value(page); // Firefox lets letters into a number box, and any input makes a new result
  expect(before).toMatch(/^.{20}$/); // not hidden
  await unchanged('number box');
  await blur(page);
  // Combinations belong to the browser or the screen reader. (Sent to the page only: the browser would act on them.)
  await page.evaluate(() => {
    for (const key of ['g', ' ', 'c', 'h', 'q', '?']) {
      for (const held of ['ctrlKey', 'altKey', 'metaKey']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, [held]: true, bubbles: true }));
    }
    for (const key of ['G', 'C', 'H', 'Q', ' ']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', repeat: true, bubbles: true })); // a key held down
  });
  await unchanged('combinations');
  // Space still does its usual job.
  await page.locator('#crackToggle').focus();
  const open = await page.locator('#crackToggle').getAttribute('aria-expanded');
  await page.keyboard.press('Space');
  await expect(page.locator('#crackToggle')).not.toHaveAttribute('aria-expanded', open);
  await unchanged('Space on a button');
  // Letters have no job on a button, so there the shortcuts work.
  await page.keyboard.press('g');
  expect(await value(page)).not.toBe(before);
});

test('tooltips name the keys, the buttons keep their names, and it can all be turned off', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  const tip = (id) => page.locator(id).evaluate((b) => {
    const style = getComputedStyle(b, '::after');
    return style.display === 'none' || style.content === 'none' ? '' : style.content;
  });
  expect(await tip('#copy')).toBe('');
  for (const [id, text] of [['#generate', 'New result (G or Space)'], ['#copy', 'Copy (C)'], ['#qr', 'Show as QR code (Q)'], ['#toggle', 'Hide or show (H)'], ['#helpOpen', 'Show this list (?)']]) {
    await page.locator(id).hover();
    await settled(page);
    expect(await tip(id)).toContain(text);
  }
  await expect(page.locator('#generate')).toHaveAttribute('aria-keyshortcuts', 'G Space');
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toHaveCount(1);

  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await page.getByLabel('Use these shortcuts').uncheck();
  await page.getByRole('button', { name: 'Close' }).click();
  for (let visit = 1; visit <= 2; visit++) { // remembered after a reload
    await blur(page);
    const before = await value(page);
    for (const key of ['g', 'Space', 'h', '?']) await page.keyboard.press(key);
    expect(await value(page)).toBe(before);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('#generate')).not.toHaveAttribute('aria-keyshortcuts');
    await page.locator('#copy').hover();
    expect(await tip('#copy')).toBe('');
    if (visit === 1) {
      const saved = await page.evaluate(() => localStorage.getItem('password-generator.settings'));
      expect(JSON.parse(saved).shortcuts).toBe(false);
      // Put back before the page loads: Chromium from file:// on Linux can lose a write made just before.
      await page.addInitScript((settings) => localStorage.setItem('password-generator.settings', settings), saved);
      await page.goto(testInfo.project.metadata.url);
    }
  }
});
