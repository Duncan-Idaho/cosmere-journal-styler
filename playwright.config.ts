import { defineConfig } from '@playwright/test';

// Banc e2e principal, sur le poste seulement : par le service de bancs (tests/e2e/kit/), voir CLAUDE.md, « Bancs ».
export default defineConfig({
  testDir: 'tests/e2e',
  // Ont leur configuration et leur propre instance.
  testIgnore: ['release/**', 'demo/**', 'pixel/**', 'v14/**'],
  globalSetup: './tests/e2e/global-setup.ts',
  // Un banc = un monde : les essais passent un par un.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  // Le reporter du kit envoie l'avancement au service.
  reporter: [['list'], ['./tests/e2e/kit/reporter.mjs']],
  outputDir: 'test-results',
  use: {
    trace: 'retain-on-failure',
    // Un geste qui n'aboutit pas échoue vite, au lieu d'attendre la fin de l'essai.
    actionTimeout: 30_000,
    // Le rendu sur la carte graphique du poste : sans écran, Chromium dessine sinon en logiciel, bien plus lentement.
    launchOptions:
      process.platform === 'win32'
        ? {
            args: [
              '--use-angle=d3d11',
              '--enable-gpu',
              '--ignore-gpu-blocklist',
              '--enable-gpu-rasterization',
            ],
          }
        : {},
  },
});
