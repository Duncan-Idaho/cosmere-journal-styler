import { defineConfig } from '@playwright/test';

// Lu par tests/e2e/fixtures.ts : les essais partagés avec le banc principal prennent les fixtures d'une instance locale.
process.env.E2E_LOCAL_INSTANCE = '1';

// Banc V14 (sur le poste seulement) : les essais qui ne demandent ni le système ni les modules officiels, rejoués sur
// Foundry 14 avec une doublure de système (tests/e2e/v14/global-setup.ts). Sa propre instance, par le lanceur.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: ['editor.spec.ts', 'semantic-form.spec.ts', 'v14/**/*.spec.ts'],
  globalSetup: './tests/e2e/v14/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: 'test-results',
  use: {
    // Posée par global-setup avant le démarrage des processus d'essai.
    baseURL: process.env.E2E_BASE_URL,
    trace: 'retain-on-failure',
    actionTimeout: 30_000,
  },
});
