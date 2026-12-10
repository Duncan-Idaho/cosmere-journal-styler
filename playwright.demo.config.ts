import { defineConfig } from '@playwright/test';

// Instance de feuilletage pour l'humain (`npm run demo`), sur le poste seulement (licence) : voir CLAUDE.md.
export default defineConfig({
  testDir: 'tests/e2e/demo',
  workers: 1,
  reporter: 'list',
  outputDir: 'test-results/demo',
});
