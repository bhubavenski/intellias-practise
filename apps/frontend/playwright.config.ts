import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import { BASE_URL, GATEWAY_URL, STARTS_OWN_DEV_SERVER } from './e2e/support/env';

const config: PlaywrightTestConfig = {
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
};
// The API isn't started here: it needs its database, so run it with Docker Compose (see the readme).
if (STARTS_OWN_DEV_SERVER) {
  config.globalSetup = './e2e/support/global-setup.ts';
  config.webServer = {
    command: `pnpm run dev --port ${new URL(BASE_URL).port || 5173}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    env: { GATEWAY_URL },
  };
}

export default defineConfig(config);
