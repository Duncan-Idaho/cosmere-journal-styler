// Instance de feuilletage pour l'humain (`npm run demo`) : module construit lié, tous les modules officiels Cosmere
// (Stormlight et Mistborn) que la licence de l'instance donne, installés depuis la source et actifs, aventures
// importées, journal catalogue du module créé. L'instance reste en marche ; arrêt : `tests/e2e/lanceur/instance.ps1 arreter -Nom cjs-feuilletage` (par pid).
// Rien de ce contenu n'entre dans le dépôt : il est téléchargé dans l'instance, hors du dépôt.
import { chromium, test } from '@playwright/test';
import { GM, MODULE_ID, PLAYER, WORLD, withoutUrls } from '../content';
import { join, leave } from '../foundry';
import { startInstance } from '../instance';
import { launchWorld, shutDownToSetup } from '../premium';
import { enableModules, seedWorld } from '../seed';

const NAME = process.env.DEMO_INSTANCE ?? 'cjs-feuilletage';

test('instance de feuilletage : tous les modules officiels actifs', async () => {
  test.setTimeout(3_600_000);
  const instance = startInstance(['dist'], NAME);
  const browser = await chromium.launch();
  try {
    // 1. Modules officiels pour le système Cosmere que la licence donne, depuis la source.
    const gm = await join(browser, instance.url, GM);
    await shutDownToSetup(gm.page);
    gm.page.setDefaultTimeout(600_000);
    const ids = await gm.page.evaluate(async () => {
      const listed = [...(await game.getPackages({ type: 'module' })).values()] as any[];
      return listed
        .filter((pkg) => pkg.protected && pkg.owned && JSON.stringify(pkg).includes('cosmere-rpg'))
        .map((pkg) => pkg.id as string)
        .sort();
    });
    console.log(`Modules officiels donnés par la licence : ${ids.join(', ')}`);
    for (const id of ids) {
      try {
        const version = await gm.page.evaluate(async (id) => {
          const listed = (await game.getPackages({ type: 'module' })).get(id);
          const installed = await game.installPackage({
            type: 'module',
            id,
            manifest: listed.manifest,
            notify: false,
          });
          return installed.version as string;
        }, id);
        console.log(`Installé : ${id} ${version}`);
      } catch (error) {
        console.warn(
          `${id} : ${withoutUrls(error instanceof Error ? error.message : String(error))}`,
        );
      }
    }
    await launchWorld(gm.page, WORLD);
    await leave(gm);

    // 2. Tout activer (dépendances comprises), joueur sans mot de passe.
    const session = await join(browser, instance.url, GM);
    const installed = await session.page.evaluate(
      (ids) => ids.filter((id) => !!game.modules.get(id)),
      ids,
    );
    await enableModules(session.page, [MODULE_ID, ...installed]);
    await seedWorld(session.page);

    // 3. Aventures importées telles quelles (les journaux des compendiums restent dans les compendiums).
    const report = await session.page.evaluate(async () => {
      const lines: string[] = [];
      for (const pack of game.packs.filter((p: any) => p.documentName === 'Adventure')) {
        if (pack.metadata.packageType !== 'module') continue;
        const index = await pack.getIndex();
        for (const entry of index) {
          try {
            const adventure = await pack.getDocument(entry._id);
            await adventure.import({ dialog: false });
            lines.push(`importée : ${pack.collection} / ${entry._id}`);
          } catch (error) {
            lines.push(`échec : ${pack.collection} / ${entry._id} : ${String(error)}`);
          }
        }
      }
      return lines;
    });
    for (const line of report) console.log(line);

    // 4. Journal catalogue du module : chaque bloc des styles du module, texte écrit pour le module.
    const catalog = await session.page.evaluate(
      async (id) => (await game.modules.get(id).api.createCatalog()).name as string,
      MODULE_ID,
    );
    console.log(`Journal catalogue créé : ${catalog}`);
    await leave(session);

    console.log(
      `\nInstance « ${NAME} » en marche : ${instance.url}/join\n` +
        `Utilisateurs sans mot de passe : ${GM}, ${PLAYER}.\n`,
    );
  } catch (error) {
    instance.stop();
    throw error;
  } finally {
    await browser.close();
  }
});
