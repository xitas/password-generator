'use strict';

/* The look: readable without color, in both themes. */
const { test, expect } = require('@playwright/test');
const { openFresh, settled, contrast } = require('../helpers/page.js');

test('digits, symbols and separators are told apart without color', async ({ page }, testInfo) => {
  await test.step('digits and symbols differ from letters by more than color', async () => {
    await openFresh(page, testInfo);
    await expect(page.locator('#outputShown .d').first()).toBeVisible();
    await expect(page.locator('#outputShown .s').first()).toBeVisible();
    await settled(page);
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

  await test.step('in a passphrase only the number is marked: separators are not underlined', async () => {
    await openFresh(page, testInfo);
    await expect(page.locator('#legendSymbols')).toBeVisible();
    await page.locator('#modePassphrase').click();
    await expect(page.locator('#legendSymbols')).toBeHidden();
    for (const sep of ['-', ' ', '.', '_']) {
      await page.locator('#sep').selectOption(sep);
      await settled(page);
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
    const isField = el.matches('input[type="text"], input[type="password"], input[type="number"], select');
    if (!ownText && !isField) continue;
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const r = ratio(rgb(style.color), background(el));
    seen.push(el.id || el.className || el.tagName);
    if (r < (large ? 3 : 4.5)) failures.push(`${el.id || el.className || el.tagName} "${(el.textContent || el.value).trim().slice(0, 30)}": ${r.toFixed(2)}`);
  }
  return { failures, checked: seen.length };
}

test('all text meets WCAG AA contrast, in both themes', async ({ page }, testInfo) => {
  await openFresh(page, testInfo);
  // The page's colors depend only on data-theme, so every state is read in both themes.
  const check = async () => {
    for (const theme of ['light', 'dark']) {
      await page.evaluate((name) => { document.documentElement.dataset.theme = name; }, theme);
      await settled(page);
      const { failures, checked } = await page.evaluate(contrastFailures);
      expect(failures, theme).toEqual([]);
      expect(checked).toBeGreaterThan(10);
    }
  };
  // Show the options note too: Symbols on with none to use.
  await page.locator('#symbolChars').fill('');
  await expect(page.locator('#optsNote')).toBeVisible();
  await check();
  // Every mode, the site rules and a list of results.
  const states = [
    () => page.evaluate(() => { // shown only with a service worker or an install offer
      document.getElementById('install').hidden = false;
      document.getElementById('update').hidden = false;
      document.getElementById('updateText').textContent = Pwa.TEXT.update;
      document.getElementById('installNote').textContent = Pwa.TEXT.ios;
      document.getElementById('offline').hidden = false;
      document.getElementById('offlineText').textContent = Pwa.TEXT.saved;
    }),
    async () => {
      await page.locator('#modeCheck').click();
      await page.locator('#checkInput').fill('Welcome2024!');
      await expect(page.locator('#checkPieces')).toContainText('A year');
      await page.locator('#checkShow').click();
    },
    () => page.locator('#modePassphrase').click(),
    () => page.locator('#modePin').click(),
    () => page.locator('#modePronounceable').click(),
    async () => {
      await page.locator('#modePassword').click();
      await page.locator('#rulesOn').check();
      await page.locator('#howMany').fill('3');
    },
    async () => {
      await page.getByRole('button', { name: 'QR code for number 1' }).click();
      await expect(page.locator('#qrDialog')).toBeVisible();
    },
    async () => {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    }
  ];
  for (const show of states) {
    await show();
    await check();
  }
});


/* Settings that give each meter level; bits in brackets. */
const LEVELS = [
  ['none', { digits: false, lower: false }, null], // no type chosen: no password
  [0, { digits: true, lower: false }, '8'], // 26.6 bits, Very weak
  [1, { digits: false, lower: true }, '8'], // 37.6, Weak
  [2, { digits: false, lower: true }, '10'], // 47.0, Fair
  [3, { digits: false, lower: true }, '14'], // 65.8, Good
  [4, { digits: false, lower: true }, '18'], // 84.6, Strong
  [5, { digits: false, lower: true }, '22'] // 103.4, Excellent
];

test('the strength meter: gray segments that follow every level, and stand out from the panel, in both themes', async ({ page }, testInfo) => {
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await openFresh(page, testInfo);
    for (const id of ['upper', 'symbols']) await page.locator('#' + id).uncheck();
    for (const [level, types, length] of LEVELS) {
      for (const [id, on] of Object.entries(types)) await page.locator('#' + id).setChecked(on);
      if (length) await page.locator('#lengthNum').fill(length);
      // The segments fade between colors: read them only once that is over.
      await settled(page);
      const state = await page.evaluate(() => {
        const segments = [...document.querySelectorAll('#meter span')];
        return {
          level: document.querySelector('.strength').dataset.level,
          colors: segments.map((s) => getComputedStyle(s).backgroundColor),
          on: segments.map((s) => s.classList.contains('on')),
          panel: getComputedStyle(document.querySelector('.result')).backgroundColor
        };
      });
      const what = `level ${level}`;
      expect(state.level, what).toBe(String(level));
      expect(state.colors, what).toHaveLength(6);
      const filled = level === 'none' ? 0 : level + 1;
      expect(state.on, what).toEqual(state.on.map((_, i) => i < filled));
      for (const c of state.colors) {
        const [r, g, b] = c.match(/\d+/g).map(Number);
        expect(r === g && g === b, `${what}: ${c} is gray`).toBe(true);
      }
      const onColors = new Set(state.colors.filter((_, i) => state.on[i]));
      const offColors = new Set(state.colors.filter((_, i) => !state.on[i]));
      expect(onColors.size, what).toBeLessThanOrEqual(1);
      expect(offColors.size, what).toBeLessThanOrEqual(1);
      // Filled segments meet the 3:1 rule for graphics, with margin: against the panel, and
      // against empty ones, so the level can be seen without the word.
      for (const on of onColors) {
        expect(contrast(on, state.panel), `${what}: filled vs panel`).toBeGreaterThanOrEqual(3.2);
        for (const off of offColors) expect(contrast(on, off), `${what}: filled vs empty`).toBeGreaterThanOrEqual(3.2);
      }
    }
  }
});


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

test('the theme is set before the page is drawn', async ({ page }, testInfo) => {
  // Every combination of saved and system theme is tested in tests/unit/scripts.test.js.
  await page.emulateMedia({ colorScheme: 'light' });
  await watchFirstPaint(page, 'dark');
  await page.goto(testInfo.project.metadata.url);
  expect(await page.evaluate(() => window.__themeAtBody)).toBe('dark');
  await expect(page.locator('[data-theme-choice="dark"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.__violations)).toEqual([]); // the inline script is allowed
});

test('the theme switch: three icon buttons, by mouse and keyboard, saved under its own key', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(testInfo.project.metadata.url);
  const html = page.locator('html');
  const system = page.getByRole('button', { name: 'Use the system theme' });
  const light = page.getByRole('button', { name: 'Light theme' });
  const dark = page.getByRole('button', { name: 'Dark theme' });
  const pressed = () => Promise.all([system, light, dark].map((b) => b.getAttribute('aria-pressed')));
  const bg = async () => {
    await settled(page);
    return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  };
  const stored = () => page.evaluate(() => localStorage.getItem('password-generator.theme'));

  await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
  expect(await pressed()).toEqual(['true', 'false', 'false']);
  await expect(html).toHaveAttribute('data-theme', 'light');
  const lightBg = await bg();
  await dark.click();
  expect(await pressed()).toEqual(['false', 'false', 'true']);
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await bg()).not.toBe(lightBg);
  expect(await stored()).toBe('dark');

  // System follows the system setting as it changes.
  await system.click();
  expect(await stored()).toBe('system');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // Keyboard: arrows move between the buttons, Enter chooses.
  await system.focus();
  await page.keyboard.press('ArrowRight');
  await expect(light).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(dark).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(await stored()).toBe('light');
});

test('theme buttons: icons in the theme\'s colors, a tooltip that matches the label, and a mark that isn\'t color only', async ({ page }, testInfo) => {
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await openFresh(page, testInfo);
    await page.keyboard.press('Tab'); // focus the first button by keyboard, so its tooltip shows
    await expect(page.getByRole('button', { name: 'Use the system theme' })).toBeFocused();
    await settled(page);
    const buttons = await page.evaluate(() => [...document.querySelectorAll('[data-theme-choice]')].map((b) => {
      const svg = b.querySelector('svg');
      let back = b;
      while (getComputedStyle(back).backgroundColor === 'rgba(0, 0, 0, 0)') back = back.parentElement;
      const tip = getComputedStyle(b, '::after');
      return {
        label: b.getAttribute('aria-label'),
        pressed: b.getAttribute('aria-pressed'),
        stroke: getComputedStyle(svg).stroke,
        color: getComputedStyle(b).color,
        background: getComputedStyle(back).backgroundColor,
        svgHidden: svg.getAttribute('aria-hidden'),
        tooltip: tip.content,
        tooltipShown: tip.visibility === 'visible',
        bar: getComputedStyle(b, '::before').content
      };
    }));
    expect(buttons.map((b) => b.label)).toEqual(['Use the system theme', 'Light theme', 'Dark theme']);
    for (const b of buttons) {
      expect(b.svgHidden).toBe('true');
      expect(b.stroke, b.label).toBe(b.color); // drawn in the button's text color, which follows the theme
      expect(contrast(b.stroke, b.background), `${b.label}: icon vs background`).toBeGreaterThanOrEqual(3.2);
      expect(b.tooltip, b.label).toBe(`"${b.label}"`);
    }
    expect(buttons[0].tooltipShown).toBe(true); // focused by keyboard
    expect(buttons[1].tooltipShown).toBe(false);
    // The chosen one has a bar under its icon; the others have none.
    expect(buttons.map((b) => b.pressed)).toEqual(['true', 'false', 'false']);
    expect(buttons[0].bar).not.toBe('none');
    expect(buttons[1].bar).toBe('none');
    expect(buttons[2].bar).toBe('none');
  }
});

test('nothing jumps while the page loads', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'only Chromium measures layout shifts');
  await page.addInitScript(() => {
    window.__shift = 0;
    new PerformanceObserver((list) => list.getEntries().forEach((e) => { window.__shift += e.value; })).observe({ type: 'layout-shift', buffered: true });
  });
  for (const [width, height] of [[390, 844], [412, 823], [1350, 940]]) {
    await page.setViewportSize({ width, height });
    await page.goto(testInfo.project.metadata.url);
    await expect(page.locator('#length')).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => window.__shift), `${width} px`).toBeLessThan(0.01);
  }
});
