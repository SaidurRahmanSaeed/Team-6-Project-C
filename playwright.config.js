import { defineConfig, devices } from '@playwright/test'
import { config } from 'dotenv'
config({ path: '.env.local' })

export default defineConfig({
  testDir: './tests',
  workers: 1,
  testMatch: [
    'e2e/**/*.spec.{js,ts}',
    'accessibility/**/*.spec.{js,ts}',
    'regression/**/*.spec.{js,ts}',
  ],
  baseURL: 'http://localhost:5173',
  globalSetup: './tests/helpers/globalSetup.js',
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'tests/regression/regression-log.json' }],
  ],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
})
