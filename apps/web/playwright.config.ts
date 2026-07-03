import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for the editor's end-to-end suite. Boots the Vite dev
 * server on port 5199 and drives it in headless Chromium.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Pointer-driven drag tests are contention-sensitive against a single dev
  // server; cap parallelism and allow one retry so a rare pointer race self-heals.
  workers: 2,
  retries: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5199',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev --port 5199 --strictPort',
    url: 'http://localhost:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
