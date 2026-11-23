import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000'
// Another Chrome can be used with E2E_CHROME=/path/to/chrome; by default Playwright's own Chromium (bunx playwright install chromium).
const executablePath = process.env.E2E_CHROME || undefined

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure', launchOptions: { executablePath } },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'bun run dev', url: `${baseURL}/login`, reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], storageState: 'e2e/.auth/admin.json' },
      dependencies: ['setup'],
      testIgnore: [/auth.setup.ts/, /anonymous.spec.ts/, /phone.spec.ts/],
    },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], storageState: 'e2e/.auth/admin.json' },
      dependencies: ['setup'],
      testMatch: /phone\.spec\.ts/,
    },
    {
      name: 'anonymous',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /anonymous\.spec\.ts/,
    },
  ],
})
