// Essai 5 : conversion de l'ancien réglage `journalStyles` au chargement d'une session MJ, jamais d'un joueur seul.
import { expect, test } from '@playwright/test';
import { GM, MODULE_ID, moduleErrors, PLAYER } from './content';
import { join, leave } from './foundry';
import { createJournal, deleteJournal, flagOf } from './journal';

const LEGACY = 'journalStyles';

test('l’ancien réglage devient des drapeaux au chargement du MJ, pas du joueur seul', async ({
  browser,
  baseURL,
}) => {
  let gm = await join(browser, baseURL!, GM);
  const id = await createJournal(gm.page, { name: 'Essai conversion' });
  try {
    const uuid = `JournalEntry.${id}`;
    const legacy = JSON.stringify([{ journalId: uuid, cssClass: 'sljwg' }]);
    await gm.page.evaluate(async ({ scope, key, value }) => game.settings.set(scope, key, value), {
      scope: MODULE_ID,
      key: LEGACY,
      value: legacy,
    });
    expect(moduleErrors(gm.errors, MODULE_ID)).toEqual([]);
    await leave(gm);

    // Joueur seul : aucun MJ actif, rien n'est converti.
    const player = await join(browser, baseURL!, PLAYER);
    try {
      await expect
        .poll(() => player.page.evaluate(() => game.users.activeGM?.id ?? null))
        .toBeNull();
      // Laisser passer `ready` et ce qui suit : une conversion aurait le temps de se faire.
      await player.page.waitForTimeout(3_000);
      expect(
        await player.page.evaluate(({ scope, key }) => game.settings.get(scope, key), {
          scope: MODULE_ID,
          key: LEGACY,
        }),
      ).toBe(legacy);
      expect(await flagOf(player.page, id)).toBeNull();
      expect(moduleErrors(player.errors, MODULE_ID)).toEqual([]);
    } finally {
      await leave(player);
    }

    // Le MJ se connecte : drapeau posé, réglage vidé.
    gm = await join(browser, baseURL!, GM);
    await expect.poll(() => flagOf(gm.page, id)).toBe('sljwg');
    await expect
      .poll(() =>
        gm.page.evaluate(({ scope, key }) => game.settings.get(scope, key), {
          scope: MODULE_ID,
          key: LEGACY,
        }),
      )
      .toBe('[]');
    expect(moduleErrors(gm.errors, MODULE_ID)).toEqual([]);
  } finally {
    await gm.page
      .evaluate(({ scope, key }) => game.settings.set(scope, key, '[]'), {
        scope: MODULE_ID,
        key: LEGACY,
      })
      .catch(() => undefined);
    await deleteJournal(gm.page, id).catch(() => undefined);
    await leave(gm);
  }
});
