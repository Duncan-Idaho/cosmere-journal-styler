// Instance neuve, module construit lié, modules officiels téléchargés depuis la source, monde préparé.
// La fonction rendue arrête l'instance (par pid) ; E2E_KEEP=1 la laisse en marche, E2E_URL=<adresse> la reprend.
import { chromium } from '@playwright/test';
import { ACTIVE_MODULES, GM, MODULE_ID, OFFICIAL_MODULES, PLAYER, WORLD } from './content';
import { join, leave } from './foundry';
import { startInstance } from './instance';
import { installModules } from './premium';
import { enableModules, seedWorld } from './seed';

export default async function globalSetup(): Promise<() => void> {
  // Mise au point : rejouer sur une instance laissée en marche par E2E_KEEP=1, sans la refaire.
  if (process.env.E2E_URL) {
    process.env.E2E_BASE_URL = process.env.E2E_URL;
    return () => undefined;
  }
  // dist/ : le module construit (`npm run build`, fait par `npm run test:e2e`).
  const instance = startInstance(['dist']);
  try {
    // Lu par la configuration dans les processus des essais.
    process.env.E2E_BASE_URL = instance.url;
    const browser = await chromium.launch();
    try {
      await installModules(browser, instance.url, OFFICIAL_MODULES, WORLD);
      const gm = await join(browser, instance.url, GM);
      await enableModules(gm.page, [MODULE_ID, ...ACTIVE_MODULES]);
      await seedWorld(gm.page);
      await leave(gm);
    } finally {
      await browser.close();
    }
  } catch (error) {
    instance.stop();
    throw error;
  }

  return () => {
    if (process.env.E2E_KEEP) {
      console.log(
        `\nInstance « ${instance.name} » laissée en marche : ${instance.url}/join\n` +
          `Utilisateurs sans mot de passe : ${GM}, ${PLAYER}.\n`,
      );
    } else {
      instance.stop();
    }
  };
}
