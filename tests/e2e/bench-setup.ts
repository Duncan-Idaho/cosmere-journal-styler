// Mise en place du banc principal et du banc pixel par le service de bancs du poste : réserve une place, lie le module
// construit et le module d'essai dans l'instance fournie, active les modules, contrôle ce qui est actif ; la fonction rendue libère la place, même en
// échec. Sans service ou sans jeton : « banc en jeu non disponible », sans repli sur une instance locale.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ESSAIS_ID, GM, MODULE_ID, PLAYER } from './content';
import { miseEnPlace } from './kit/mise-en-place.mjs';
import { enableModules, whyInactive } from './seed';

/**
 * Les modules actifs sont ceux du banc, et eux seuls : un autre module officiel changerait la liste des styles. Un module
 * officiel que Foundry refuse d'activer (version incompatible avec le système de l'instance) est annoncé sans arrêter le
 * banc : l'essai de son contenu (real-content.spec.ts) échoue, les autres sont joués.
 */
async function checkModules(page: Page, modules: readonly string[]): Promise<void> {
  const active: Record<string, string> = await page.evaluate(() =>
    Object.fromEntries(
      game.modules.filter((m: any) => m.active).map((m: any) => [m.id, m.version] as const),
    ),
  );
  const expected = [MODULE_ID, ESSAIS_ID, ...modules];
  const extra = Object.keys(active).filter((id) => !expected.includes(id));
  if (extra.length) throw new Error(`modules actifs en trop : ${extra.join(', ')}`);
  // Le dossier lié prend la place d'une version publiée qui serait installée dans l'instance.
  const built = JSON.parse(readFileSync('dist/module.json', 'utf8')) as { version: string };
  if (active[MODULE_ID] !== built.version) {
    throw new Error(`${MODULE_ID} ${active[MODULE_ID]} actif, ${built.version} construit`);
  }
  console.log(`[banc] système ${await page.evaluate(() => game.system.version as string)}`);
  for (const id of modules) {
    console.log(`[banc] ${id} ${active[id] ?? 'INACTIF : ' + (await whyInactive(page, id))}`);
  }
}

/** La mise en place d'un banc où ces modules officiels sont actifs. */
export const benchSetup = (modules: readonly string[], generation = '13') =>
  miseEnPlace({
    module: MODULE_ID,
    generation,
    // dist/ : le module construit (`npm run build`, fait par le script npm du banc).
    liens: ['dist', 'tests/e2e/essais'],
    modules: [ESSAIS_ID],
    mj: GM,
    joueurs: [PLAYER],
    preparer: async (page) => {
      await enableModules(page, [...modules]);
      await checkModules(page, modules);
      await page.evaluate((id) => game.modules.get(id).api.relever(), ESSAIS_ID);
    },
  });
