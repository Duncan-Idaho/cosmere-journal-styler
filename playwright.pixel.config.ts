import { defineConfig } from '@playwright/test';

// Banc pixel perfect (#20) : chaque bloc officiel sous son style officiel, puis converti sous le style du module,
// comparé au pixel. Sur le poste seulement (licence) : voir CLAUDE.md. Rouge tant que les styles du module manquent.
export default defineConfig({
  testDir: 'tests/e2e/pixel',
  globalSetup: './tests/e2e/pixel/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // Par source (1,4 min au plus observées) ; une étape bloquée échoue plus tôt (`timings.ts`).
  timeout: 300_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['./tests/e2e/kit/reporter.mjs']],
  // Captures et rapports : jamais dans le dépôt (test-results/ est ignoré).
  outputDir: 'test-results/pixel',
  use: {
    trace: 'off',
    actionTimeout: 30_000,
    // Un rendu déterministe : texte sans lissage sous-pixel, couleurs sRGB.
    launchOptions: {
      args: [
        '--disable-lcd-text',
        '--force-color-profile=srgb',
        '--font-render-hinting=none',
        '--disable-checker-imaging',
        // Les images se suivent sans attendre l'écran : le banc en attend plusieurs par bloc.
        '--disable-frame-rate-limit',
        '--disable-gpu-vsync',
        // PIXEL_CPU=1 : tout le rendu sur le processeur, pour savoir si un écart vient de la carte.
        ...(process.env.PIXEL_CPU
          ? ['--disable-gpu', '--disable-gpu-rasterization']
          : [
              '--use-angle=d3d11',
              '--enable-gpu',
              '--ignore-gpu-blocklist',
              // La carte compose les pages (flou, transparences, défilement) ; textes et images sont dessinés par le
              // processeur : sur la carte, ils varient de 1/255 d'une capture à l'autre, sans gain de temps (#56).
              '--disable-gpu-rasterization',
            ]),
      ],
    },
  },
});
