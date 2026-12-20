'use strict';

/* Reads QR codes with jsQR, which shares no code with the library that makes them. */
const jsQR = require('jsqr');
const { PNG } = require('pngjs');

/* The text in a matrix of modules, painted with scale pixels each; null when there is none. */
function readMatrix(rows, quiet, scale = 4) {
  const size = (rows.length + 2 * quiet) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dark = (rows[Math.floor(y / scale) - quiet] || [])[Math.floor(x / scale) - quiet];
      if (dark) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  const found = jsQR(pixels, size, size, { inversionAttempts: 'dontInvert' });
  return found && found.data;
}

/* The text in a screenshot (PNG). Like many phones, it only reads dark on light. */
function readScreenshot(buffer) {
  const { data, width, height } = PNG.sync.read(buffer);
  const found = jsQR(new Uint8ClampedArray(data), width, height, { inversionAttempts: 'dontInvert' });
  return found && found.data;
}

module.exports = { readMatrix, readScreenshot };
