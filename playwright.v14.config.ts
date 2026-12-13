import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Banc V14 (sur le poste seulement) : les essais qui ne demandent ni le système ni les modules officiels, rejoués sur
// Foundry 14 avec une doublure de système (tests/e2e/v14/global-setup.ts).
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: ['editor.spec.ts', 'semantic-form.spec.ts', 'v14/**/*.spec.ts'],
  globalSetup: './tests/e2e/v14/global-setup.ts',
});
