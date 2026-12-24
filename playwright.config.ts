import { defineConfig, devices } from '@playwright/test';

const port = process.env.PORT ?? '3000';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // One spec file at a time: several of them flip the personal-data switches in the one site_settings row.
  workers: 1,
  use: { baseURL: `http://127.0.0.1:${port}`, contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // The production build is what visitors get. Never reuse a server: it could be another worktree's.
    command: `npm run build && npm run start -- -p ${port}`,
    port: Number(port),
    timeout: 240_000,
    reuseExistingServer: false,
  },
});
