'use strict';

/*
 * Helpers for reading what the page looks like in browser tests.
 */

/*
 * Resolves once nothing on the page is animating: two frames, so style changes made by the
 * last action have started their transitions, then every running animation and transition
 * has finished. Use before reading colors or sizes. No fixed sleep.
 */
async function settled(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
  });
}

/* WCAG contrast ratio of two CSS colors (rgb() strings), used inside page.evaluate too. */
function contrast(a, b) {
  const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

module.exports = { settled, contrast };
