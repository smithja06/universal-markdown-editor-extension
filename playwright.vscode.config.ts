import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/vscode',
  testMatch: process.env.FOLIO_BENCHMARK === '1' ? '**/*.bench.ts' : process.env.FOLIO_SCREENSHOTS === '1' ? '**/*.screens.ts' : '**/*.vscode.ts',
  outputDir: 'test-results/vscode',
  workers: 1,
  // Hosted CI runners are slower than a workstation, so CI allows more time per test and per expectation.
  timeout: process.env.CI ? 150_000 : 60_000,
  expect: { timeout: process.env.CI ? 25_000 : 10_000 },
  reporter: 'list',
})
