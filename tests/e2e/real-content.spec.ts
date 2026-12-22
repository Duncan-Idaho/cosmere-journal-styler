// Essai 3 : contenu réel, importé tel quel. Les documents sont retrouvés par critères (paquet, type de document,
// premier identifiant) : aucun nom ni texte sous licence dans le dépôt ni dans le rapport.
import type { Page } from '@playwright/test';
import { ACTIVE_MODULES, STARTER_RULES_PACK, styleOfModule } from './content';
import { expect, test } from './fixtures';
import { whyInactive } from './seed';
import {
  chooseStyle,
  deleteCreated,
  importAdventure,
  importJournal,
  openJournal,
  styleClasses,
  type Created,
} from './journal';

/** Le premier document (par identifiant) d'un compendium. */
async function firstDocumentOf(page: Page, packId: string): Promise<string> {
  return page.evaluate(async (packId) => {
    const ids = [...(await game.packs.get(packId).getIndex())]
      .map((entry: any) => entry._id)
      .sort();
    if (!ids.length) throw new Error(`${packId} : vide`);
    return ids[0] as string;
  }, packId);
}

/** Les compendiums d'un module pour un type de document, triés. */
function packsOf(page: Page, moduleId: string, documentName: string): Promise<string[]> {
  return page.evaluate(
    ({ moduleId, documentName }) =>
      game.packs
        .filter(
          (pack: any) =>
            pack.metadata.packageType === 'module' &&
            pack.metadata.packageName === moduleId &&
            pack.documentName === documentName,
        )
        .map((pack: any) => pack.collection as string)
        .sort(),
    { moduleId, documentName },
  );
}

/**
 * Le contenu d'un module importé tel quel : un journal de son premier compendium de journaux, sinon sa première
 * aventure entière (dont on prend le premier journal par identifiant).
 */
async function importFromModule(
  gm: Page,
  moduleId: string,
): Promise<{ id: string; created: Created }> {
  if (!(await gm.evaluate((id) => game.modules.get(id).active as boolean, moduleId))) {
    throw new Error(`module inactif : ${await whyInactive(gm, moduleId)}`);
  }
  const [journals] = await packsOf(gm, moduleId, 'JournalEntry');
  if (journals) return importJournal(gm, journals, await firstDocumentOf(gm, journals));
  const [adventures] = await packsOf(gm, moduleId, 'Adventure');
  if (!adventures) throw new Error(`${moduleId} : ni journal ni aventure`);
  const created = await importAdventure(gm, adventures, await firstDocumentOf(gm, adventures));
  const id = [...(created.JournalEntry ?? [])].sort()[0];
  if (!id) {
    await deleteCreated(gm, created);
    throw new Error(`${moduleId} : l'aventure ne contient pas de journal`);
  }
  return { id, created };
}

/** Automatique garde le style d'origine ; un autre style l'emporte ; le retour à Automatique le rend. */
async function checkOriginalAndOverride(
  gm: Page,
  imported: { id: string; created: Created },
  original: string,
  other: string,
): Promise<void> {
  try {
    const journalSheet = await openJournal(gm, imported.id);
    await expect.poll(() => styleClasses(journalSheet)).toEqual([original]);
    await expect(journalSheet.locator('.cjs-chapter-header')).toHaveCount(0);

    await chooseStyle(gm, journalSheet, other);
    await expect.poll(() => styleClasses(journalSheet)).toEqual([other]);
    // Un seul bandeau de chapitre : celui du module remplace celui d'origine.
    await expect(journalSheet.locator('.journal-header .cjs-chapter-header')).toHaveCount(1);
    await expect(journalSheet.locator('.journal-header [class*="-chapter-header"]')).toHaveCount(1);

    await chooseStyle(gm, journalSheet, '');
    await expect.poll(() => styleClasses(journalSheet)).toEqual([original]);
    await expect(journalSheet.locator('.cjs-chapter-header')).toHaveCount(0);
  } finally {
    await deleteCreated(gm, imported.created);
  }
}

test('journal des Starter Rules importé : Automatique garde sljsr, un autre style l’emporte', async ({
  gm,
}) => {
  const imported = await importJournal(
    gm,
    STARTER_RULES_PACK,
    await firstDocumentOf(gm, STARTER_RULES_PACK),
  );
  await checkOriginalAndOverride(gm, imported, 'sljsr', 'sljwg');
});

for (const moduleId of ACTIVE_MODULES) {
  test(`contenu importé tel quel de ${moduleId} : Automatique garde son style, un autre l’emporte`, async ({
    gm,
  }) => {
    await checkOriginalAndOverride(
      gm,
      await importFromModule(gm, moduleId),
      styleOfModule(moduleId),
      'sljsr',
    );
  });
}
