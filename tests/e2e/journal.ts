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

/** Importe un document d'un compendium de journaux tel quel (source de compendium gardée) ; rend l'identifiant. */
export function importJournal(page: Page, packId: string, documentId: string): Promise<string> {
  return page.evaluate(
    async ({ packId, documentId }) => {
      const pack = game.packs.get(packId);
      const entry = await game.journal.importFromCompendium(
        pack,
        documentId,
        {},
        { renderSheet: false },
      );
      return entry.id as string;
    },
    { packId, documentId },
  );
}

/** La fiche d'un journal, telle que Foundry la nomme (`…-JournalEntry-<id>`). */
export const sheet = (page: Page, id: string): Locator =>
  page.locator(`.application.sheet.journal-entry[id$="${id}"]`);

/** Ouvre le journal comme un utilisateur : onglet Journal de la barre latérale, clic sur son nom. */
export async function openJournal(page: Page, id: string): Promise<Locator> {
  await page.locator('#sidebar-tabs [data-action="tab"][data-tab="journal"]').click();
  const entry = page.locator(`#journal .directory-item.entry[data-entry-id="${id}"] .entry-name`);
  await entry.click();
  const opened = sheet(page, id);
  await expect(opened).toBeVisible();
  await expect(opened.locator('.journal-entry-page').first()).toBeVisible();
  return opened;
}

/** Déplie le menu d'en-tête (⋮) de la fiche et rend ses entrées. */
export async function openHeaderMenu(journalSheet: Locator): Promise<Locator> {
  await journalSheet.locator('.window-header [data-action="toggleControls"]').click();
  const menu = journalSheet.locator('.window-header .controls-dropdown');
  await expect(menu).toBeVisible();
  return menu.locator('li.header-control');
}

/** Le dialogue « Style » ouvert depuis le menu d'en-tête d'une fiche. */
export async function openStyleDialog(page: Page, journalSheet: Locator): Promise<Locator> {
  const entries = await openHeaderMenu(journalSheet);
  await entries.and(page.locator('[data-action="cjsStyle"]')).click();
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
