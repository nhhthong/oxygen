import {defineConfig, devices} from '@playwright/test';

const API_PORT = 3001;
const WEB_PORT = 3002;
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://oxygen:oxygen@localhost:5432/oxygen';
const BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'oxygen-real-e2e-secret-32-chars-min';

export default defineConfig({
  testDir: './e2e-real',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'off',
    // Cloud sessions ship a preinstalled Chromium; CI installs its own.
    launchOptions: process.env.PW_CHROMIUM_PATH ? {executablePath: process.env.PW_CHROMIUM_PATH} : {},
  },
  projects: [{name: 'chromium', use: {...devices['Desktop Chrome']}}],
  webServer: [
    {
      command: 'pnpm --filter @oxygen-pm/api build && pnpm --filter @oxygen-pm/api exec tsx dist/main.js',
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...process.env,
        PORT: String(API_PORT),
        DATABASE_URL,
        STORAGE_DRIVER: process.env.STORAGE_DRIVER ?? 'local',
        BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: `http://localhost:${WEB_PORT}`,
      },
    },
    {
      command: `pnpm build && pnpm start --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        ...process.env,
        NEXT_PUBLIC_API_MOCKING: 'disabled',
        API_URL: `http://localhost:${API_PORT}`,
      },
    },
  ],
});
