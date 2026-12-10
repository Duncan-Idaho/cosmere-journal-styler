import { defineConfig } from '@playwright/test';

// Banc pixel perfect (#20) : chaque bloc officiel sous son style officiel, puis converti sous le style du module,
// comparé au pixel. Sur le poste seulement (licence) : voir CLAUDE.md. Rouge tant que les styles du module manquent.
export default defineConfig({
  testDir: 'tests/e2e/pixel',
  globalSetup: './tests/e2e/pixel/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 1_800_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  // Captures et rapports : jamais dans le dépôt (test-results/ est ignoré).
  outputDir: 'test-results/pixel',
  use: {
    baseURL: process.env.E2E_BASE_URL,
    trace: 'off',
    actionTimeout: 30_000,
    // Un rendu déterministe : texte sans lissage sous-pixel, rastérisation logicielle, couleurs sRGB.
    launchOptions: {
      args: [
        '--disable-lcd-text',
        '--disable-gpu',
        '--disable-gpu-rasterization',
        '--force-color-profile=srgb',
        '--font-render-hinting=none',
        '--disable-checker-imaging',
      ],
    },
  },
});
