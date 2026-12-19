/*
 * Qr: a text as a QR code. Pure: no DOM. The library (vendor/qrcode-generator) is passed in.
 *
 *   Qr.matrix(qrcode, text)  rows of true (dark) and false, as small as the text allows, level M
 *                            (readable with up to 15 % damaged). Text is stored as UTF-8 bytes.
 *   Qr.svgPath(matrix)       the dark modules as an SVG path, one unit per module
 *   Qr.QUIET                 the light border that readers need, in modules
 */
const Qr = (function () {
  'use strict';

  const QUIET = 4;

  function matrix(qrcode, text) {
    const code = qrcode(0, 'M'); // 0: the smallest size that fits
    // The library stores one byte per character, so it gets the UTF-8 bytes as characters.
    code.addData(String.fromCharCode(...new TextEncoder().encode(text)), 'Byte');
    code.make();
    const size = code.getModuleCount();
    return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => code.isDark(row, col)));
  }

  /* One rectangle per run of dark modules in a row, so no thin lines show between them. */
  function svgPath(rows) {
    let path = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        const start = x;
        while (row[x + 1]) x++;
        const run = x - start + 1;
        path += `M${start} ${y}h${run}v1h-${run}z`;
      }
    });
    return path;
  }

  return Object.freeze({ matrix, svgPath, QUIET });
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Qr;
