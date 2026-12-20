import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
// Firefox and WebKit are opt-in: they need `pnpm exec playwright install firefox webkit` (not available in every environment).
// Set PW_CHROMIUM_PATH to use a pre-installed Chromium (e.g. /opt/pw-browsers/chromium) instead of Playwright's own download.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const allBrowsers = process.env.E2E_ALL_BROWSERS === '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL, trace: 'off', screenshot: 'only-on-failure', launchOptions: { executablePath, args: executablePath ? ['--no-sandbox'] : [] } },
  webServer: {
    command: 'pnpm start',
    url: `${baseURL}/login`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testIgnore: /(responsive|a11y|mobile)\.spec/ },
    { name: 'chromium-mobile', use: { ...devices['Pixel 5'] }, testMatch: /mobile\.spec/ },
    { name: 'chromium-responsive', use: { ...devices['Desktop Chrome'] }, testMatch: /(responsive|a11y)\.spec/ },
    ...(allBrowsers
      ? [
          { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] }, testIgnore: /(responsive|a11y|mobile)\.spec/ },
          { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] }, testIgnore: /(responsive|a11y|mobile)\.spec/ },
          { name: 'webkit-mobile', use: { ...devices['iPhone 13'] }, testMatch: /mobile\.spec/ },
        ]
      : []),
  ],
});
