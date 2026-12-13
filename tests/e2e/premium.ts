// Installe des modules depuis la source en ligne de Foundry, comme le fait l'humain : écran de configuration, liste
// des paquets, installation. La licence de l'instance donne droit aux contenus achetés ; elle
// n'est jamais lue ici. Procédure de Duncan-Idaho/cosmere-encounter-hud (tests/e2e/premium.ts).
import type { Browser, Page } from '@playwright/test';
import { GM, withoutUrls } from './content';
import { join } from './foundry';

const TIMEOUT = 600_000;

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

/** Installe les modules dans leur dernière version, puis rouvre le monde. */
export async function installModules(
  browser: Browser,
  baseURL: string,
  ids: string[],
  world: string,
): Promise<void> {
  const { context, page } = await join(browser, baseURL, GM);
  try {
    await shutDownToSetup(page);
    page.setDefaultTimeout(TIMEOUT);
    for (const id of ids) {
      const version = await page.evaluate(async (id) => {
        // La liste de la source en ligne revient parfois incomplète au premier appel : on la redemande.
        let listed: any;
        let size = 0;
        for (let attempt = 0; attempt < 5 && !listed; attempt++) {
          if (attempt) await new Promise((resolve) => setTimeout(resolve, 5_000));
          const packages = await game.getPackages({ type: 'module', cache: attempt === 0 });
          size = packages.size;
          listed = packages.get(id);
        }
        if (!listed)
          throw new Error(
            `${id} : absent de la liste des paquets de Foundry (${size} paquets listés ; réseau ?)`,
          );
        if (listed.protected && !listed.owned) {
          throw new Error(`${id} : la licence de l'instance ne donne pas ce contenu`);
        }
        const installed = await game.installPackage({
          type: 'module',
          id,
          manifest: listed.manifest,
          notify: false,
        });
        return installed.version as string;
      }, id);
      console.log(`Installé depuis la source : ${id} ${version}`);
    }
    await launchWorld(page, world);
  } catch (error) {
    // Sans `cause` : l'erreur d'origine garderait les adresses.
    // eslint-disable-next-line preserve-caught-error
    throw new Error(withoutUrls(error instanceof Error ? error.message : String(error)));
  } finally {
    await context.close();
  }
}
