import { defineConfig } from '@playwright/test';

// Banc e2e sur une instance de l'atelier, sur le poste seulement (licence) : voir CLAUDE.md.
export default defineConfig({
  testDir: 'tests/e2e',
  // A sa configuration : l'essai d'une release publiée.
  testIgnore: ['release/**', 'demo/**', 'pixel/**', 'v14/**'],
  globalSetup: './tests/e2e/global-setup.ts',
  // Un seul monde partagé : les essais passent un par un, chacun remet le monde en état.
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
    // Un geste qui n'aboutit pas échoue vite, au lieu d'attendre la fin de l'essai.
    actionTimeout: 30_000,
  },
});
