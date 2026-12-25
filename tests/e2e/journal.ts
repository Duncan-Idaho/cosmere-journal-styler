// Gestes sur les journaux : ouverture depuis la barre latérale, menu d'en-tête, dialogue « Style ».
import { expect, type Locator, type Page } from '@playwright/test';
import { MODULE_ID } from './content';
import { STYLES } from '../../src/styles';

export const KNOWN_STYLES = STYLES.map((style) => style.id);

export interface NewJournal {
  name: string;
  /** HTML de l'unique page de texte. */
  content?: string;
  /** Droit par défaut (niveau de `CONST.DOCUMENT_OWNERSHIP_LEVELS`) ; Observateur : le joueur le voit. */
  defaultOwnership?: number;
}

/** Crée un journal (préparation de l'essai, par l'API) ; rend son identifiant. */
export function createJournal(page: Page, journal: NewJournal): Promise<string> {
  return page.evaluate(async ({ name, content, defaultOwnership }) => {
    const entry = await JournalEntry.create({
      name,
      ownership: { default: defaultOwnership ?? CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
      pages: [{ name, type: 'text', text: { content: content ?? '<p>Texte d’essai.</p>' } }],
    });
    return entry.id as string;
  }, journal);
}

/** Supprime un journal du monde (fin d'essai), en fermant d'abord sa fiche. */
export async function deleteJournal(page: Page, id: string): Promise<void> {
  await page.evaluate(async (id) => {
    const entry = game.journal.get(id);
    if (!entry) return;
    await entry.sheet?.close({ animate: false });
    await entry.delete();
  }, id);
}

/** Documents créés par un import, à supprimer en fin d'essai : nom du type → identifiants. */
export type Created = Record<string, string[]>;

/**
 * Importe un journal d'un compendium tel quel (source de compendium gardée), comme le bouton « Importer » du
 * compendium ; rend son identifiant et ce qui a été créé (dossiers compris).
 */
export function importJournal(
  page: Page,
  packId: string,
  documentId: string,
): Promise<{ id: string; created: Created }> {
  return page.evaluate(
    async ({ packId, documentId }) => {
      const before = new Set(game.folders.map((folder: any) => folder.id));
      const pack = game.packs.get(packId);
      const entry = await game.journal.importFromCompendium(pack, documentId);
      const folders = game.folders.filter((folder: any) => !before.has(folder.id));
      return {
        id: entry.id as string,
        created: { JournalEntry: [entry.id], Folder: folders.map((folder: any) => folder.id) },
      };
    },
    { packId, documentId },
  );
}

/**
 * Importe les journaux d'une aventure d'un compendium tels quels (`Adventure#import`, sans le dialogue
 * d'écrasement) ; rend ce qui a été créé.
 */
export function importAdventure(page: Page, packId: string, documentId: string): Promise<Created> {
  return page.evaluate(
    async ({ packId, documentId }) => {
      const before = new Set(game.folders.map((folder: any) => folder.id));
      const adventure = await game.packs.get(packId).getDocument(documentId);
      // Les journaux et leurs dossiers seuls : l'essai ne porte que sur eux, et l'import des scènes d'une aventure ne
      // s'achève pas en V14 sans canvas (#42).
      const { created } = await adventure.import({
        dialog: false,
        importFields: ['folders', 'journal'],
      });
      const result: Record<string, string[]> = {};
      for (const [name, documents] of Object.entries(created)) {
        result[name] = (documents as any[]).map((document) => document.id);
      }
      const folders = game.folders.filter((folder: any) => !before.has(folder.id));
      result.Folder = [...new Set([...(result.Folder ?? []), ...folders.map((f: any) => f.id)])];
      return result;
    },
    { packId, documentId },
  );
}

/** Supprime ce qu'un import a créé (fiches fermées d'abord, dossiers en dernier). */
export async function deleteCreated(page: Page, created: Created): Promise<void> {
  await page.evaluate(async (created) => {
    const names = Object.keys(created).sort(
      (a, b) => Number(a === 'Folder') - Number(b === 'Folder'),
    );
    for (const name of names) {
      const collection = game.collections.get(name);
      const ids = created[name].filter((id) => collection?.get(id));
      for (const id of ids) await collection.get(id).sheet?.close?.({ animate: false });
      if (ids.length) await CONFIG[name].documentClass.deleteDocuments(ids);
    }
  }, created);
}

/** La fiche d'un journal, telle que Foundry la nomme (`…-JournalEntry-<id>`). */
export const sheet = (page: Page, id: string): Locator =>
  page.locator(`.application.sheet.journal-entry[id$="${id}"]`);

/** Ouvre le journal comme un utilisateur : onglet Journal de la barre latérale, dossiers dépliés, clic sur son nom. */
export async function openJournal(page: Page, id: string): Promise<Locator> {
  // Un clic sur l'onglet déjà actif replie la barre latérale : cliquer seulement s'il le faut.
  const shown = await page.evaluate(
    () => ui.sidebar.expanded && ui.sidebar.tabGroups?.primary === 'journal',
  );
  if (!shown) await page.locator('#sidebar-tabs [data-action="tab"][data-tab="journal"]').click();
  await expect
    .poll(() => page.evaluate(() => ui.sidebar.expanded && ui.sidebar.tabGroups?.primary))
    .toBe('journal');
  const folders: string[] = await page.evaluate((id) => {
    const chain: string[] = [];
    for (let folder = game.journal.get(id)?.folder; folder; folder = folder.folder) {
      chain.unshift(folder.id);
    }
    return chain;
  }, id);
  for (const folderId of folders) {
    const folder = page.locator(`#journal li.directory-item.folder[data-folder-id="${folderId}"]`);
    if (!(await folder.evaluate((element) => element.classList.contains('expanded')))) {
      await folder.locator(':scope > .folder-header').click();
    }
    await expect(folder).toHaveClass(/(^|\s)expanded(\s|$)/);
  }
  const entry = page.locator(`#journal .directory-item.entry[data-entry-id="${id}"] .entry-name`);
  await entry.click();
  const opened = sheet(page, id);
  await expect(opened).toBeVisible();
  await expect(opened.locator('.journal-entry-page').first()).toBeVisible();
  return opened;
}

/** Déplie le menu d'en-tête (⋮) de la fiche et rend ses entrées. */
export async function openHeaderMenu(journalSheet: Locator): Promise<Locator> {
  const page = journalSheet.page();
  await journalSheet.locator('.window-header [data-action="toggleControls"]').click();
  // V13 : liste dans la fiche ; V14 : menu contextuel, hors de la fiche.
  const menu = journalSheet
    .locator('.controls-dropdown.expanded')
    .or(page.locator('#context-menu'));
  await expect(menu).toBeVisible();
  return menu.locator('li.header-control, li.context-item');
}

/** Une entrée du menu d'en-tête, par son action (V13) ou son icône (V14, dont les entrées n'ont pas d'action). */
export const headerEntry = (entries: Locator, action: string, icon: string): Locator => {
  const page = entries.page();
  return entries
    .and(page.locator(`[data-action="${action}"]`))
    .or(entries.filter({ has: page.locator(`.${icon}`) }));
};

/** Le dialogue « Style » ouvert depuis le menu d'en-tête d'une fiche. */
export async function openStyleDialog(page: Page, journalSheet: Locator): Promise<Locator> {
  const entries = await openHeaderMenu(journalSheet);
  await headerEntry(entries, 'cjsStyle', 'fa-palette').click();
  const dialog = page
    .locator('.application.dialog')
    .filter({ has: page.locator('#cjs-style-select') });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Choisit un style dans le dialogue et valide ; `''` : Automatique. */
export async function chooseStyle(page: Page, journalSheet: Locator, style: string): Promise<void> {
  const dialog = await openStyleDialog(page, journalSheet);
  await dialog.locator('select[name="style"]').selectOption(style);
  await dialog.locator('button[data-action="ok"]').click();
  await expect(dialog).toBeHidden();
}

/** Le style enregistré sur le journal (drapeau), vu depuis cette page. */
export function flagOf(page: Page, id: string): Promise<string | null> {
  return page.evaluate(({ id, scope }) => game.journal.get(id)?.getFlag(scope, 'style') ?? null, {
    id,
    scope: MODULE_ID,
  });
}

/** Les classes de style connues posées sur la fiche. */
export async function styleClasses(journalSheet: Locator): Promise<string[]> {
  const classes = (await journalSheet.getAttribute('class'))?.split(/\s+/) ?? [];
  return KNOWN_STYLES.filter((style) => classes.includes(style));
}
