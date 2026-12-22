// Essai 5 : conversion de l'ancien réglage `journalStyles` au chargement d'une session MJ, jamais d'un joueur seul.
import { ESSAIS_ID, MODULE_ID } from './content';
import { benchTest as test, expect } from './fixtures';
import { createJournal, deleteJournal, flagOf } from './journal';
import { attendrePret, attendreRepos } from './kit/foundry.mjs';

const LEGACY = 'journalStyles';

test('l’ancien réglage devient des drapeaux au chargement du MJ, pas du joueur seul', async ({
  mj,
  joueur,
  reglages,
}) => {
  const legacyOf = (page: typeof mj.page) =>
    page.evaluate(({ scope, key }) => game.settings.get(scope, key), {
      scope: MODULE_ID,
      key: LEGACY,
    });
  // Le joueur en est propriétaire (niveau OWNER) : rien d'autre que le module ne l'empêche de poser le drapeau.
  const id = await createJournal(mj.page, { name: 'Essai conversion', defaultOwnership: 3 });
  try {
    const legacy = JSON.stringify([{ journalId: `JournalEntry.${id}`, cssClass: 'sljwg' }]);
    await reglages.poser(`${MODULE_ID}.${LEGACY}`, legacy);

    // La session du MJ reste ouverte pour les essais suivants : sa page va ailleurs, ce qui le déconnecte.
    await mj.page.goto('about:blank');
    try {
      await joueur.page.waitForFunction((name) => !game.users.getName(name).active, mj.utilisateur);
      // Joueur seul : il recharge sans aucun MJ actif, rien n'est converti.
      await joueur.page.reload();
      await attendrePret(joueur.page);
      expect(await joueur.page.evaluate(() => game.users.activeGM?.id ?? null)).toBeNull();
      // `ready` est passé, et tout ce qu'il a lancé est fini : une conversion serait faite.
      await joueur.page.waitForFunction((id) => game.modules.get(id).api.pret, ESSAIS_ID);
      expect(await attendreRepos(joueur.page)).toBe(true);
      expect(await legacyOf(joueur.page)).toBe(legacy);
      expect(await flagOf(joueur.page, id)).toBeNull();
    } finally {
      await mj.page.goto('/game');
      await attendrePret(mj.page);
    }

    // Le MJ est revenu : drapeau posé, réglage vidé.
    await expect.poll(() => flagOf(mj.page, id)).toBe('sljwg');
    await expect.poll(() => legacyOf(mj.page)).toBe('[]');
  } finally {
    await deleteJournal(mj.page, id);
  }
});
