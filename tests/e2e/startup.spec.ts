// Démarrage sans le module d'essai (kit/BANCS.md) : chez l'utilisateur, ni son suivi des hooks ni son API n'existent.
import { ESSAIS_ID, MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';
import { attendrePret } from './kit/foundry.mjs';

test('le module démarre sans le module d’essai', async ({ mj }) => {
  const { page } = mj;
  /** Seule cette page est rechargée : la session du joueur garde le module d'essai. */
  const setTestModule = async (active: boolean) => {
    await page.evaluate(
      async ({ id, active }) => {
        const configuration = {
          ...(game.settings.get('core', 'moduleConfiguration') as Record<string, boolean>),
          [id]: active,
        };
        await game.settings.set('core', 'moduleConfiguration', configuration);
      },
      { id: ESSAIS_ID, active },
    );
    await page.reload();
    await attendrePret(page);
  };
  const seen = mj.erreurs.length;
  let id: string | undefined;
  try {
    await setTestModule(false);
    expect(await page.evaluate((id) => game.modules.get(id).active, ESSAIS_ID)).toBe(false);
    expect(
      await page.evaluate((id) => typeof game.modules.get(id).api?.createCatalog, MODULE_ID),
    ).toBe('function');
    // Le hook de rendu est posé à `ready` : le style du drapeau n'arrive sur la fiche que si le démarrage a réussi.
    id = await createJournal(page, { name: 'Essai démarrage' });
    await page.evaluate(({ id, scope }) => game.journal.get(id).setFlag(scope, 'style', 'sljwg'), {
      id,
      scope: MODULE_ID,
    });
    await expect(await openJournal(page, id)).toHaveClass(/(^|\s)sljwg(\s|$)/);
    expect(mj.erreurs.slice(seen)).toEqual([]);
  } finally {
    if (id) await deleteJournal(page, id);
    await setTestModule(true);
  }
});
