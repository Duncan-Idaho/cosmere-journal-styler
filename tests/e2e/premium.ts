// Va de l'écran de configuration au monde et retour, pour installer des modules comme le fait l'humain (`demo`,
// `test:release`). Procédure de Duncan-Idaho/cosmere-encounter-hud (tests/e2e/premium.ts).
import type { Page } from '@playwright/test';

/** Rouvre un monde depuis l'écran de configuration et attend qu'il soit actif. */
export async function launchWorld(page: Page, world: string): Promise<void> {
  await page.evaluate(async (world) => {
    await game.post({ action: 'launchWorld', world });
  }, world);
  await page.waitForFunction(async () => (await (await fetch('/api/status')).json()).active, null, {
    timeout: 90_000,
    polling: 500,
  });
}

/** Ferme le monde ouvert depuis une session MJ (sans mot de passe d'administration) et attend `/setup`. */
export async function shutDownToSetup(page: Page): Promise<void> {
  // Fermer pendant la migration d'un monde neuf la casserait.
  await page.waitForFunction(
    () => game.settings.get('cosmere-rpg', 'latestVersion') === game.system.version,
    null,
    { timeout: 90_000 },
  );
  await page.evaluate(() => void game.shutDown());
  await page.waitForURL(/\/setup/, { timeout: 90_000 });
  await page.waitForFunction(
    () => typeof (globalThis as any).game?.getPackages === 'function' && !!game.i18n,
    null,
    { timeout: 90_000 },
  );
}
