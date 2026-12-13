// Édition d'une page (#15) : la fenêtre de l'éditeur a le style du journal (même rendu que la page lue), et le menu
// « Encarts » insère le gabarit de chaque bloc, qui survit à l'enregistrement. Gestes réels : bouton d'édition de la
// page, menu de l'éditeur, clavier.
import type { Locator, Page } from '@playwright/test';
import { INSERTS, insertAction } from '../../src/inserts';
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';

const PROPERTIES = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-top-width',
  'font-family',
  'font-style',
  'font-weight',
  'font-size',
];

/** Crée un journal d'une page, sous un style (drapeau posé par l'API : préparation de l'essai). */
async function styledJournal(page: Page, style: string | undefined, content: string) {
  const id = await createJournal(page, { name: `Éditeur ${style ?? 'automatique'}`, content });
  if (style)
    await page.evaluate(
      ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
      { id, scope: MODULE_ID, style },
    );
  return id;
}

/** Ouvre l'éditeur de la première page comme un utilisateur : survol de la page, bouton « Modifier la page ». */
async function editFirstPage(page: Page, journal: Locator, id: string): Promise<Locator> {
  const article = journal.locator('.journal-entry-page').first();
  await article.hover();
  await article.locator('[data-action="editPage"]').click();
  const pageId = await page.evaluate((id) => game.journal.get(id).pages.contents[0].id, id);
  const editor = page.locator(`.application.sheet.journal-entry-page[id$="${pageId}"]`);
  await expect(
    editor.locator('prose-mirror .editor-content[contenteditable="true"]'),
  ).toBeVisible();
  return editor;
}

/** Les propriétés calculées d'un élément, de ses pseudo-éléments et de son titre. */
function signature(element: Locator): Promise<Record<string, string>> {
  return element.evaluate((element, properties) => {
    const of = (target: Element | null, pseudo?: string) =>
      target
        ? Object.fromEntries(
            properties.map((name) => [
              `${target === element ? '' : target.tagName}${pseudo ?? ''} ${name}`,
              getComputedStyle(target, pseudo).getPropertyValue(name),
            ]),
          )
        : {};
    return {
      ...of(element),
      ...of(element, '::before'),
      ...of(element.querySelector(':scope > :first-child')),
    };
  }, PROPERTIES);
}

/** Insère un gabarit par le menu « Encarts » de l'éditeur. */
async function insertFromMenu(page: Page, editor: Locator, action: string): Promise<void> {
  await editor.locator('.editor-menu .pm-dropdown.cjs-inserts').click();
  await page.locator(`#prosemirror-dropdown li[data-action="${action}"]`).click();
}

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : l’éditeur a le style du journal, rendu comme la page lue`, async ({ gm }) => {
    const note = '<div class="cjs-note"><h4>Titre</h4><p>Texte.</p></div>';
    const content = `<h2>Titre de section</h2><p>Un paragraphe.</p>${note}<div class="cjs-read-aloud"><p>À lire.</p></div>`;
    const id = await styledJournal(gm, style, content);
    try {
      const journal = await openJournal(gm, id);
      const view = journal.locator('.journal-entry-page').first();
      const editor = await editFirstPage(gm, journal, id);
      await expect(editor).toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));
      await expect(editor).toHaveClass(/(^|\s)cjs-editor(\s|$)/);
      // Fond de fenêtre et fond de page, comme la fiche du journal.
      const background = (locator: Locator) =>
        locator.evaluate((element) => getComputedStyle(element).backgroundImage);
      expect(await background(editor)).toBe(await background(journal));
      expect(await background(editor.locator('.window-content'))).toBe(
        await background(journal.locator('.journal-entry-content')),
      );
      // Chaque bloc : même rendu dans l'éditeur que dans la page lue.
      const content_ = editor.locator('.editor-content');
      for (const selector of ['h2', 'p', '.cjs-note', '.cjs-read-aloud']) {
        expect(await signature(content_.locator(selector).first()), selector).toEqual(
          await signature(view.locator(selector).first()),
        );
      }
      // Le style change pendant que l'éditeur est ouvert : la fenêtre suit.
      const other = style === 'cjs-stormlight' ? 'cjs-mistborn' : 'cjs-stormlight';
      await gm.evaluate(
        ({ id, scope, other }) => game.journal.get(id).setFlag(scope, 'style', other),
        { id, scope: MODULE_ID, other },
      );
      await expect(editor).toHaveClass(new RegExp(`(^|\\s)${other}(\\s|$)`));
      await expect(editor).not.toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));
    } finally {
      await deleteJournal(gm, id);
    }
  });
}

test('menu « Encarts » : chaque gabarit s’insère, se remplit au clavier et survit à l’enregistrement', async ({
  gm,
}) => {
  const id = await styledJournal(gm, 'cjs-stormlight', '<p>Début.</p>');
  try {
    const journal = await openJournal(gm, id);
    const editor = await editFirstPage(gm, journal, id);
    const content = editor.locator('.editor-content');
    const entries = gm.locator('#prosemirror-dropdown li[data-action^="cjs-insert-"]');
    await editor.locator('.editor-menu .pm-dropdown.cjs-inserts').click();
    await expect(entries).toHaveCount(INSERTS.length);
    await gm.keyboard.press('Escape');
    await gm.locator('#prosemirror-dropdown').evaluate((element) => element.remove());

    for (const [index, insert] of INSERTS.entries()) {
      // Le curseur en fin de document, dans un paragraphe neuf : une pastille s'y insère, un bloc après lui.
      await content.click();
      await gm.keyboard.press('Control+End');
      await gm.keyboard.press('Enter');
      if (insert.inline) await gm.keyboard.type('Avant ');
      await insertFromMenu(gm, editor, insertAction(insert));
      // Le premier texte à remplacer est sélectionné : la frappe le remplace.
      await gm.keyboard.type(`Saisie ${index}`);
      await expect(
        content.locator(`.${insert.className}`).filter({ hasText: `Saisie ${index}` }),
      ).toHaveCount(1);
    }
    // Enregistrer (bouton de l'éditeur), puis fermer.
    await editor.locator('.editor-menu [data-action="save"]').click();
    await expect
      .poll(() =>
        gm.evaluate((id) => game.journal.get(id).pages.contents[0].text.content as string, id),
      )
      .toContain(`Saisie ${INSERTS.length - 1}`);
    await editor.locator('.window-header [data-action="close"]').click();
    await expect(editor).toBeHidden();

    const saved = await gm.evaluate(
      (id) => game.journal.get(id).pages.contents[0].text.content as string,
      id,
    );
    const view = journal.locator('.journal-entry-page').first();
    for (const [index, insert] of INSERTS.entries()) {
      const element = view.locator(`.${insert.className}`).filter({ hasText: `Saisie ${index}` });
      await expect(element, insert.className).toHaveCount(1);
      expect(saved, insert.className).toContain(`class="${insert.className}"`);
      if (insert.inline) await expect(element.locator('xpath=..')).toHaveText(/^Avant /);
    }
  } finally {
    await deleteJournal(gm, id);
  }
});

test('sans style du module : ni style dans l’éditeur, ni menu « Encarts »', async ({ gm }) => {
  for (const style of [undefined, 'sljsr']) {
    const id = await styledJournal(gm, style, '<p>Texte.</p>');
    try {
      const journal = await openJournal(gm, id);
      const editor = await editFirstPage(gm, journal, id);
      await expect(editor).not.toHaveClass(/(^|\s)cjs-/);
      await expect(editor.locator('.editor-menu .pm-dropdown').first()).toBeVisible();
      await expect(editor.locator('.editor-menu .pm-dropdown.cjs-inserts')).toHaveCount(0);
      await editor.locator('.window-header [data-action="close"]').click();
    } finally {
      await deleteJournal(gm, id);
    }
  }
});
