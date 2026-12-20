'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { defineConfig, devices } = require('@playwright/test');

const PORT = 4173;
const fileUrl = pathToFileURL(path.join(__dirname, 'index.html')).href;
const serverUrl = `http://127.0.0.1:${PORT}/password-generator/`;

/* Each browser gets the page over HTTP, and everywhere.spec.js also as a local file: it covers what can
   differ there, so the other tests don't run twice. */
const everywhere = /everywhere\.spec\.js$/;
module.exports = defineConfig({
  testDir: 'tests/browser',
  timeout: 30000,
  expect: { timeout: 5000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results',
  // A failed test leaves a trace and a screenshot in test-results/ (uploaded by CI).
  // No service worker, except in pwa.spec.js: installing it would only slow the other tests.
  use: { locale: 'en-US', serviceWorkers: 'block', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: `node tools/serve.js ${PORT}`,
    url: serverUrl,
    reuseExistingServer: !process.env.CI,
    timeout: 20000
  },
  projects: [
    { name: 'chromium-file', testMatch: everywhere, use: { ...devices['Desktop Chrome'] }, metadata: { url: fileUrl } },
    { name: 'chromium-server', use: { ...devices['Desktop Chrome'] }, metadata: { url: serverUrl } },
    { name: 'firefox-file', testMatch: everywhere, use: { ...devices['Desktop Firefox'] }, metadata: { url: fileUrl } },
    { name: 'firefox-server', use: { ...devices['Desktop Firefox'] }, metadata: { url: serverUrl } }
  ]
});
