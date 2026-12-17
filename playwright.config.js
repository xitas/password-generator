'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { defineConfig, devices } = require('@playwright/test');

const PORT = 4173;
const fileUrl = pathToFileURL(path.join(__dirname, 'index.html')).href;
const serverUrl = `http://127.0.0.1:${PORT}/index.html`;

/* Each browser runs the page twice: opened as a local file, and served over HTTP. */
module.exports = defineConfig({
  testDir: 'tests/browser',
  timeout: 30000,
  expect: { timeout: 5000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results',
  use: { locale: 'en-US' },
  webServer: {
    command: `node tools/serve.js ${PORT}`,
    url: serverUrl,
    reuseExistingServer: !process.env.CI,
    timeout: 20000
  },
  projects: [
    { name: 'chromium-file', use: { ...devices['Desktop Chrome'] }, metadata: { url: fileUrl } },
    { name: 'chromium-server', use: { ...devices['Desktop Chrome'] }, metadata: { url: serverUrl } },
    { name: 'firefox-file', use: { ...devices['Desktop Firefox'] }, metadata: { url: fileUrl } },
    { name: 'firefox-server', use: { ...devices['Desktop Firefox'] }, metadata: { url: serverUrl } }
  ]
});
