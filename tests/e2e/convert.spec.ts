// Conversion (#19) sur un journal officiel : menu ⋮ → Style → fenêtre → conversion, et entrée « Convertir ».
// Le journal est trouvé par critères (forme datée d'un encart à lire, d'un encart de personnage et d'un encadré) : aucun
// nom ni texte sous licence dans le dépôt ni dans le rapport (les essais ne rendent que des booléens et des nombres).
import type { Locator, Page } from '@playwright/test';
import { ACTIVE_MODULES } from './content';
import { expect, test } from './fixtures';
import {
  chooseStyle,
  deleteJournal,
  flagOf,
  headerEntry,
  openHeaderMenu,
  openJournal,
} from './journal';

/** Crée dans le monde une copie du premier journal officiel qui a les trois formes datées ; rend son identifiant. */
function importDatedJournal(page: Page, moduleIds: readonly string[]): Promise<string> {
  return page.evaluate(
    async (moduleIds) => {
      const dated = [
        /class="sl-ra"/,
        /class="sl-rp-wrapper"/,
        /<table[^>]*class="sl-(blue|red|foundry)"/,
      ];
      const matches = (source: any) => {
        const html = (source.pages ?? []).map((p: any) => p.text?.content ?? '').join('');
        return dated.every((pattern) => pattern.test(html));
      };
      const packs = game.packs
        .filter(
          (pack: any) =>
            moduleIds.includes(pack.metadata.packageName) &&
            ['JournalEntry', 'Adventure'].includes(pack.documentName),
        )
        .sort((a: any, b: any) => a.collection.localeCompare(b.collection));
      for (const pack of packs) {
        const documents = (await pack.getDocuments()).sort((a: any, b: any) =>
          a.id.localeCompare(b.id),
        );
        for (const document of documents) {
          const sources =
            pack.documentName === 'Adventure' ? document.toObject().journal : [document.toObject()];
          const source = sources.find(matches);
          if (!source) continue;
          delete source._id;
          delete source.folder;
          const entry = await JournalEntry.create(source);
          return entry.id as string;
        }
      }
      throw new Error('aucun journal officiel avec les trois formes datées');
    },
    [...moduleIds],
  );
}

/** Le HTML des pages de texte, dans l'ordre. */
function contentsOf(page: Page, id: string): Promise<string[]> {
  return page.evaluate(
    (id) =>
      game.journal
        .get(id)
        .pages.filter((p: any) => p.type === 'text')
        .sort((a: any, b: any) => a.sort - b.sort)
        .map((p: any) => p.text.content as string),
    id,
  );
}

/** Ce qui reste de la forme datée, et ce que la conversion a produit : des nombres seulement. */
function structure(page: Page, html: string[]) {
  return page.evaluate((html) => {
    const root = document.createElement('template');
    root.innerHTML = html.join('');
    const count = (selector: string) => root.content.querySelectorAll(selector).length;
    const emptyIn = (selector: string) =>
      [...root.content.querySelectorAll(`${selector} p`)].filter(
        (p) => !p.textContent!.trim() && !p.querySelector('img'),
      ).length;
    return {
      dated: {
        boxTables: count('table.sl-blue, table.sl-red, table.sl-foundry, table.sl-sidebar'),
        portraitTables: count('table.sl-rp-img'),
        limited: count('.limited'),
        emptyInReadAloud: emptyIn(':is(.sl-ra, .cjs-read-aloud)'),
        // Une ligne vide sépare deux paragraphes ; un saut de ligne seul reste dans le sien.
        blankLinesInReadAloud: [
          ...root.content.querySelectorAll(':is(.sl-ra, .cjs-read-aloud) br'),
        ].filter((br) => {
          let next = br.nextSibling;
          while (next && next.nodeType === 3 && !next.textContent!.trim()) next = next.nextSibling;
          return next?.nodeName === 'BR';
        }).length,
        // Un tableau converti est natif, sans classe (#37), son en-tête en `th`.
        dataTablesWithoutHeader: count(
          ':is(table.sl-table, table:not([class]):has(th)) tr:first-child > td',
        ),
        // Classes officielles de blocs : la conversion les remplace toutes par les classes communes.
        officialBlocks: count(
          'div.sl-ra, div.sl-rp-wrapper, div.sl-blue, div.sl-red, div.sl-foundry',
        ),
        readAloudBoxes: count('div.sl-ra'),
      },
      blocks: {
        // Classes communes (#34) : la conversion ne laisse aucune classe officielle de bloc.
        readAloud: count('div.cjs-read-aloud'),
        portraits: count('div.cjs-character'),
        boxes: count('div.cjs-note, div.cjs-rules, div.cjs-foundry'),
      },
      // Le texte, sans blancs ni casse (le bandeau de chapitre peut être mis en capitales).
      text: root.content.textContent!.replace(/\s+/g, '').toLowerCase(),
    };
  }, html);
}

/** La fenêtre Oui / Non de la conversion. */
const conversionDialog = (page: Page) =>
  page.locator('.application.dialog').filter({ has: page.locator('button[data-action="yes"]') });

async function convertFromMenu(page: Page, journalSheet: Locator): Promise<void> {
  const entries = await openHeaderMenu(journalSheet);
  await headerEntry(entries, 'cjsConvert', 'fa-wand-magic-sparkles').click();
}

test('journal officiel : la fenêtre propose la conversion au choix d’un style cjs, qui réécrit les pages', async ({
  gm,
}) => {
  const id = await importDatedJournal(gm, ACTIVE_MODULES);
  try {
    const journalSheet = await openJournal(gm, id);
    const original = await contentsOf(gm, id);
    const before = await structure(gm, original);
    expect(before.dated.boxTables).toBeGreaterThan(0);
    expect(before.dated.emptyInReadAloud).toBeGreaterThan(0);

    // Non : le style est posé, le HTML reste tel quel.
    await chooseStyle(gm, journalSheet, 'cjs-stormlight');
    await conversionDialog(gm).locator('button[data-action="no"]').click();
    await expect(conversionDialog(gm)).toBeHidden();
    expect(await flagOf(gm, id)).toBe('cjs-stormlight');
    expect((await contentsOf(gm, id)).join('') === original.join(''), 'HTML inchangé').toBe(true);

    // Oui : les pages sont réécrites.
    await chooseStyle(gm, journalSheet, 'cjs-stormlight');
    await conversionDialog(gm).locator('button[data-action="yes"]').click();
    await expect
      .poll(async () => (await structure(gm, await contentsOf(gm, id))).dated.emptyInReadAloud)
      .toBe(0);
    await expect(gm.locator('#notifications .notification.info').last()).toBeVisible();

    const converted = await contentsOf(gm, id);
    const after = await structure(gm, converted);
    expect(after.dated).toEqual({
      boxTables: 0,
      portraitTables: 0,
      limited: 0,
      emptyInReadAloud: 0,
      blankLinesInReadAloud: 0,
      dataTablesWithoutHeader: 0,
      officialBlocks: 0,
      readAloudBoxes: 0,
    });
    expect(after.blocks.readAloud).toBeGreaterThanOrEqual(before.dated.readAloudBoxes);
    expect(after.blocks.portraits).toBeGreaterThan(0);
    expect(after.blocks.boxes).toBeGreaterThan(0);
    expect(after.text === before.text, 'texte gardé').toBe(true);

    // Le HTML converti passe le schéma de l'éditeur de Foundry sans perdre un bloc.
    const reparsed = await gm.evaluate(
      (pages) =>
        pages.map((html) => {
          const { parseString, serializeString } = foundry.prosemirror.dom;
          return serializeString(parseString(html).content) as string;
        }),
      converted,
    );
    const round = await structure(gm, reparsed);
    expect(round.blocks).toEqual(after.blocks);
    expect(round.text === after.text, 'texte gardé par le schéma').toBe(true);

    // Convertir deux fois : plus rien à proposer.
    await convertFromMenu(gm, journalSheet);
    await expect(gm.locator('#notifications .notification.info').last()).toContainText(/convert/i);
    await expect(conversionDialog(gm)).toHaveCount(0);
    expect((await contentsOf(gm, id)).join('') === converted.join(''), 'inchangé').toBe(true);
    await chooseStyle(gm, journalSheet, 'cjs-stormlight');
    await expect(conversionDialog(gm)).toHaveCount(0);
  } finally {
    await deleteJournal(gm, id);
  }
});
