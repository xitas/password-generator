'use strict';

/* The look: readable without color, in both themes. */
const { test, expect } = require('@playwright/test');

test('digits and symbols differ from letters by more than color', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await expect(page.locator('#outputShown .d').first()).toBeVisible();
  await expect(page.locator('#outputShown .s').first()).toBeVisible();
  const differences = await page.evaluate(() => {
    // Letters are plain text in #outputShown, so compare text properties only, and for the spans
    // also a border or outline of their own.
    const text = ['fontWeight', 'fontStyle', 'fontFamily', 'fontSize', 'fontVariantCaps', 'textDecorationLine',
      'textDecorationStyle', 'textTransform', 'textShadow', 'verticalAlign'];
    const own = ['borderBottomStyle', 'borderTopStyle', 'borderLeftStyle', 'outlineStyle'];
    const output = document.getElementById('outputShown');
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

/*
 * Runs in the page: every visible piece of text (and every input's value) against the
 * background it is drawn on. AA: 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold).
 * Disabled controls are exempt, as WCAG allows.
 */
function contrastFailures() {
  const rgb = (c) => c.match(/[\d.]+/g).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const background = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c.length < 4 || c[3] > 0) return c.slice(0, 3);
    }
    return rgb(getComputedStyle(document.documentElement).backgroundColor);
  };
  const failures = [];
  const seen = [];
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el);
    if (!el.checkVisibility() || el.closest('.sr-only') || el.closest(':disabled')) continue;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const isField = el.matches('input[type="text"], input[type="number"], select');
    if (!ownText && !isField) continue;
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const r = ratio(rgb(style.color), background(el));
    seen.push(el.id || el.className || el.tagName);
    if (r < (large ? 3 : 4.5)) failures.push(`${el.id || el.className || el.tagName} "${(el.textContent || el.value).trim().slice(0, 30)}": ${r.toFixed(2)}`);
  }
  return { failures, checked: seen.length };
}

for (const scheme of ['light', 'dark']) {
  test(`all text meets WCAG AA contrast, ${scheme} theme`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(testInfo.project.metadata.url);
    // Show the options note too: Symbols on with none to use.
    await page.locator('#symbolChars').fill('');
    await expect(page.locator('#optsNote')).toBeVisible();
    let result = await page.evaluate(contrastFailures);
    expect(result.failures).toEqual([]);
    expect(result.checked).toBeGreaterThan(20);
    await page.locator('#modePassphrase').click();
    result = await page.evaluate(contrastFailures);
    expect(result.failures).toEqual([]);
  });
}

for (const scheme of ['light', 'dark']) {
  test(`the strength meter is gray segments that follow the level, ${scheme} theme`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(testInfo.project.metadata.url);
    for (const length of ['8', '20']) {
      await page.locator('#lengthNum').fill(length);
      const state = await page.evaluate(() => {
        const segments = [...document.querySelectorAll('#meter span')];
        const colors = segments.map((s) => getComputedStyle(s).backgroundColor);
        return {
          level: Number(document.querySelector('.strength').dataset.level),
          on: segments.filter((s) => s.classList.contains('on')).length,
          total: segments.length,
          onColor: colors[0],
          offColor: colors[colors.length - 1],
          panel: getComputedStyle(document.querySelector('.result')).backgroundColor
        };
      });
      expect(state.total).toBe(6);
      expect(state.on).toBe(state.level + 1);
      for (const c of [state.onColor, state.offColor]) {
        const [r, g, b] = c.match(/\d+/g).map(Number);
        expect(r === g && g === b, `${c} is gray`).toBe(true);
      }
      // A filled segment stands out from the panel at 3:1 at least (non-text contrast).
      const lum = (c) => c.match(/\d+/g).slice(0, 3).map(Number).map((v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const [hi, lo] = [lum(state.onColor), lum(state.panel)].sort((x, y) => y - x);
      expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(3);
    }
  });
}

/* Records the theme at the moment <body> is first parsed, and any policy violation. */
async function watchFirstPaint(page, savedTheme) {
  await page.addInitScript((saved) => {
    if (saved && localStorage.getItem('password-generator.theme') === null) localStorage.setItem('password-generator.theme', saved);
    window.__violations = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(e.violatedDirective));
    new MutationObserver((_, observer) => {
      if (document.body) {
        window.__themeAtBody = document.documentElement.getAttribute('data-theme');
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  }, savedTheme);
}

test('the saved theme, else the system one, is set before the page is drawn', async ({ page }, testInfo) => {
  const cases = [[null, 'light', 'light'], [null, 'dark', 'dark'], ['dark', 'light', 'dark'], ['light', 'dark', 'light'], ['system', 'dark', 'dark']];
  for (const [saved, system, expected] of cases) {
    const fresh = await page.context().browser().newContext();
    const p = await fresh.newPage();
    await p.emulateMedia({ colorScheme: system });
    await watchFirstPaint(p, saved);
    await p.goto(testInfo.project.metadata.url);
    expect(await p.evaluate(() => window.__themeAtBody), `saved ${saved}, system ${system}`).toBe(expected);
    expect(await p.locator(`input[name="theme"][value="${saved || 'system'}"]`).isChecked()).toBe(true);
    expect(await p.evaluate(() => window.__violations)).toEqual([]); // the inline script is allowed
    await fresh.close();
  }
});

test('the theme switch: System, Light and Dark, by mouse and keyboard, saved under its own key', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(testInfo.project.metadata.url);
  const html = page.locator('html');
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const stored = () => page.evaluate(() => localStorage.getItem('password-generator.theme'));

  await expect(html).toHaveAttribute('data-theme', 'light');
  const lightBg = await bg();
  await page.getByLabel('Dark', { exact: true }).check();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await bg()).not.toBe(lightBg);
  expect(await stored()).toBe('dark');

  // System follows the system setting as it changes.
  await page.getByLabel('System', { exact: true }).check();
  expect(await stored()).toBe('system');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // Keyboard: the choices are one radio group; arrows move through it.
  await page.getByLabel('System', { exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByLabel('Light', { exact: true })).toBeChecked();
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await stored()).toBe('light');
  await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
});

test('in a passphrase only the number is marked: separators are not underlined', async ({ page }, testInfo) => {
  await page.goto(testInfo.project.metadata.url);
  await expect(page.locator('#legendSymbols')).toBeVisible();
  await page.locator('#modePassphrase').click();
  await expect(page.locator('#legendSymbols')).toBeHidden();
  for (const sep of ['-', ' ', '.', '_']) {
    await page.locator('#sep').selectOption(sep);
    const marks = await page.evaluate(() => {
      const shown = document.getElementById('outputShown');
      return {
        symbols: shown.querySelectorAll('.s').length,
        underlined: [...shown.querySelectorAll('*')].filter((e) => getComputedStyle(e).textDecorationLine.includes('underline')).length,
        boldDigits: [...shown.querySelectorAll('.d')].map((e) => e.textContent).join(''),
        text: document.getElementById('outputText').textContent
      };
    });
    expect(marks.symbols, sep).toBe(0);
    expect(marks.underlined, sep).toBe(0);
    expect(marks.text.endsWith(marks.boldDigits) && marks.boldDigits.length > 0, sep).toBe(true);
  }
  await page.locator('#modePassword').click();
  await expect(page.locator('#legendSymbols')).toBeVisible();
  await expect(page.locator('#outputShown .s').first()).toBeVisible();
});
