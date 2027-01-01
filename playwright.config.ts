import { defineConfig } from '@playwright/test';
import { resolveTarget } from './tests/e2e/target';

const { baseURL } = resolveTarget();
const visual = process.env.E2E_VISUAL === '1';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: visual ? '**/visual.spec.ts' : '**/*.spec.ts',
  testIgnore: visual ? [] : ['**/visual.spec.ts'],
  snapshotPathTemplate: 'test-results/visual-baseline/{projectName}/{arg}{ext}',
  outputDir: 'test-results/e2e-artifacts',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 120_000,
  fullyParallel: true,
  workers: 6,
  retries: 0,
  reporter: [['list'], ['./tests/e2e/summary-reporter.ts']],
  use: { baseURL, browserName: 'chromium', deviceScaleFactor: 1 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
