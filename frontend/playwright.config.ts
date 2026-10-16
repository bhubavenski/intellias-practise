import { defineConfig, devices } from '@playwright/test';
import { API_URL, BASE_URL } from './e2e/support/env';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/support/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // The API isn't started here: it needs its database, so run it with Docker Compose (see the readme).
  webServer: {
    command: `npm run dev -- --port ${new URL(BASE_URL).port || 5173}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    env: { VITE_API_URL: API_URL },
  },
});
