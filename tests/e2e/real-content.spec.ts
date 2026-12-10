// Essai 3 : contenu réel, importé tel quel. Les documents sont retrouvés par critères (paquet, type de document,
// premier identifiant) : aucun nom ni texte sous licence dans le dépôt ni dans le rapport.
import type { Page } from '@playwright/test';
import { ACTIVE_MODULES, STARTER_RULES_PACK, styleOfModule } from './content';
import { expect, test } from './fixtures';
import { chooseStyle, deleteJournal, importJournal, openJournal, styleClasses } from './journal';

/** Le premier journal (par identifiant) d'un compendium de journaux. */
async function firstJournalOf(page: Page, packId: string): Promise<string> {
  return page.evaluate(async (packId) => {
    const pack = game.packs.get(packId);
    if (pack?.documentName !== 'JournalEntry')
      throw new Error(`${packId} : pas un compendium de journaux`);
    const ids = [...(await pack.getIndex())].map((entry: any) => entry._id as string).sort();
    if (!ids.length) throw new Error(`${packId} : vide`);
    return ids[0];
  }, packId);
}

/** Les compendiums de journaux d'un module, triés. */
function journalPacksOf(page: Page, moduleId: string): Promise<string[]> {
  return page.evaluate(
    (moduleId) =>
      game.packs
        .filter(
          (pack: any) =>
            pack.metadata.packageType === 'module' &&
            pack.metadata.packageName === moduleId &&
            pack.documentName === 'JournalEntry',
        )
        .map((pack: any) => pack.collection as string)
        .sort(),
    moduleId,
  );
}

/** Automatique garde le style d'origine ; un autre style l'emporte ; le retour à Automatique le rend. */
async function checkOriginalAndOverride(
  gm: Page,
  packId: string,
  original: string,
  other: string,
): Promise<void> {
  const id = await importJournal(gm, packId, await firstJournalOf(gm, packId));
  try {
    const journalSheet = await openJournal(gm, id);
    await expect.poll(() => styleClasses(journalSheet)).toEqual([original]);
    await expect(journalSheet.locator('.cjs-chapter-header')).toHaveCount(0);

    await chooseStyle(gm, journalSheet, other);
    await expect.poll(() => styleClasses(journalSheet)).toEqual([other]);
    // Un seul bandeau de chapitre : celui du module remplace celui d'origine.
    await expect(journalSheet.locator('.journal-header .cjs-chapter-header')).toHaveCount(1);
    await expect(journalSheet.locator('.journal-header [class$="-chapter-header"]')).toHaveCount(1);

    await chooseStyle(gm, journalSheet, '');
    await expect.poll(() => styleClasses(journalSheet)).toEqual([original]);
    await expect(journalSheet.locator('.cjs-chapter-header')).toHaveCount(0);
  } finally {
    await deleteJournal(gm, id);
  }
}

test('journal des Starter Rules importé : Automatique garde sljsr, un autre style l’emporte', async ({
  gm,
}) => {
  await checkOriginalAndOverride(gm, STARTER_RULES_PACK, 'sljsr', 'sljwg');
});

for (const moduleId of ACTIVE_MODULES) {
  test(`journal importé tel quel de ${moduleId} : Automatique garde son style, un autre l’emporte`, async ({
    gm,
  }) => {
    const packs = await journalPacksOf(gm, moduleId);
    test.skip(packs.length === 0, `${moduleId} n’a pas de compendium de journaux`);
    await checkOriginalAndOverride(gm, packs[0], styleOfModule(moduleId), 'sljsr');
  });
}
