/*
 * Exporter: a list of results as text files. Pure: no DOM.
 *
 *   Exporter.txt(values)            one per line
 *   Exporter.csv(values, heading)   numbered rows, safe to open in a spreadsheet
 *   Exporter.isRisky(value)         whether the .csv puts a ' in front of it
 *
 * A spreadsheet may run a cell that starts with = + - or @ as a formula, also after a tab or a
 * carriage return. A leading ' makes it plain text.
 */
const Exporter = (function () {
  'use strict';

  const isRisky = (value) => /^[=+\-@\t\r]/.test(value);

  function cell(value) {
    const safe = isRisky(value) ? `'${value}` : value;
    return /[",\r\n\t ]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  }

  function txt(values) {
    return values.map((v) => `${v}\n`).join('');
  }

  function csv(values, heading) {
    const rows = [['number', heading], ...values.map((v, i) => [String(i + 1), v])];
    // The mark at the start tells spreadsheets that the file is UTF-8.
    return '\uFEFF' + rows.map((row) => row.map(cell).join(',') + '\r\n').join('');
  }

  return { isRisky, txt, csv };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Exporter;
