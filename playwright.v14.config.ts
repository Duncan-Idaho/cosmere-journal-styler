import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Banc V14 (sur le poste seulement) : tout le banc principal, plus les fenêtres détachées, sur Foundry 14.
export default defineConfig({
  ...base,
  testIgnore: ['release/**', 'demo/**', 'pixel/**'],
  globalSetup: './tests/e2e/v14/global-setup.ts',
});
