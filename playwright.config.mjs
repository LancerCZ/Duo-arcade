import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: { ...devices['Pixel 7'], browserName: 'chromium', baseURL: 'http://127.0.0.1:4175', reducedMotion: 'reduce', trace: 'retain-on-failure' },
  workers: 2,
  timeout: 65000,
  expect: { timeout: 9000 },
  webServer: { command: 'node tests/server.mjs', url: 'http://127.0.0.1:4175/fixture', reuseExistingServer: true },
});