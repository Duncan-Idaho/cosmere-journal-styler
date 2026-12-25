// Édition d'une page (#15, #37) : la fenêtre de l'éditeur a le style du journal (même rendu que la page lue) ; les
// menus natifs de l'éditeur insèrent le gabarit de chaque bloc (Format → Bloc, Format → En ligne), qui survit à
// l'enregistrement ; titres, tableaux, listes et citations natifs prennent le rendu des blocs du thème. Gestes réels :
// bouton d'édition de la page, menus de l'éditeur, souris, clavier.
import type { Locator, Page } from '@playwright/test';
import { chapterHeader, list, quote, table } from '../../src/blocks';
import {
  ACTIONS,
  BLOCK_INSERTS,
  COLLAPSIBLE,
  INLINE_INSERTS,
  INSERTS,
  insertAction,
} from '../../src/inserts';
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

/** Une entrée d'un sous-menu de Format (Titres : `headings`, Bloc : `block`, En ligne : `inline`), au geste réel. */
async function chooseFormat(
  page: Page,
  editor: Locator,
  submenu: string,
  action: string,
): Promise<void> {
  await editor.locator('.editor-menu .pm-dropdown.format').click();
  const parent = page.locator(`#prosemirror-dropdown li[data-action="${submenu}"]`);
  await parent.hover();
  await parent.locator(`li[data-action="${action}"]`).click();
}

/**
 * Une entrée du menu Format, où qu'elle soit dans ses sous-menus : chaque sous-menu qui la contient est survolé. En V14,
 * le menu Format reprend les menus que la barre de l'éditeur cache faute de place (Tableau, Listes).
 */
async function chooseInFormat(page: Page, editor: Locator, action: string): Promise<void> {
  await editor.locator('.editor-menu .pm-dropdown.format').click();
  const item = page.locator(`#prosemirror-dropdown li[data-action="${action}"]`).first();
  const parents = item.locator('xpath=ancestor::li');
  for (let i = 0; i < (await parents.count()); i++) await parents.nth(i).hover();
  await item.click();
}

/**
 * En V14, Format reprend les menus que la barre cache faute de place (Tableau, Listes), et les cache quand la barre les
 * montre : on lit le menu Format ouvert pour savoir où est l'entrée. Refermé ensuite.
 */
async function inFormat(page: Page, editor: Locator, submenu: string): Promise<boolean> {
  await editor.locator('.editor-menu .pm-dropdown.format').click();
  const dropdown = page.locator('#prosemirror-dropdown');
  await expect(dropdown.locator('li[data-action]:not([hidden])').first()).toBeVisible();
  const shown = await dropdown.evaluate(
    (element, submenu) =>
      element.querySelector(`li[data-action="${submenu}"]:not([hidden])`) !== null,
    submenu,
  );
  await dropdown.evaluate((element) => element.remove());
  return shown;
}

/** Le menu Tableau de la barre (V13, ou V14 assez large). */
const tableMenu = (editor: Locator) => editor.locator('.editor-menu .pm-dropdown.tables');

/** Une entrée du menu Tableau de l'éditeur. */
async function chooseTable(page: Page, editor: Locator, action: string): Promise<void> {
  if (await inFormat(page, editor, 'tables')) return chooseInFormat(page, editor, action);
  await tableMenu(editor).click();
  await page.locator(`#prosemirror-dropdown li[data-action="${action}"]`).click();
}

/** Les entrées d'un sous-menu de Format, menu ouvert puis refermé. */
async function formatEntries(page: Page, editor: Locator, submenu: string): Promise<string[]> {
  await editor.locator('.editor-menu .pm-dropdown.format').click();
  const actions = await page
    .locator(`#prosemirror-dropdown li[data-action="${submenu}"] li[data-action]`)
    .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.action!));
  await page.locator('#prosemirror-dropdown').evaluate((element) => element.remove());
  return actions;
}

/** Les entrées du menu Tableau (ou de Format → Tableau), menu ouvert puis refermé. */
async function tableEntries(page: Page, editor: Locator): Promise<string[]> {
  if (await inFormat(page, editor, 'tables')) return formatEntries(page, editor, 'tables');
  await tableMenu(editor).click();
  const actions = await page
    .locator('#prosemirror-dropdown li[data-action]')
    .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.action!));
  await page.locator('#prosemirror-dropdown').evaluate((element) => element.remove());
  return actions;
}

/** Le contenu enregistré de la première page d'un journal. */
const storedContent = (page: Page, id: string) =>
  page.evaluate((id) => game.journal.get(id).pages.contents[0].text.content as string, id);

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : l’éditeur a le style du journal, rendu comme la page lue`, async ({ gm }) => {
    const note = '<div class="cjs-note"><h4>Titre</h4><p>Texte.</p></div>';
    const native =
      '<h1>Chapitre</h1><table><tbody><tr><th><p>A</p></th></tr><tr><td><p>B</p></td></tr></tbody></table>' +
      '<ul><li><p>Point.</p></li></ul><blockquote><p>Citation.</p><p class="source">Auteur</p></blockquote>' +
      '<h5>Rang 5</h5><h6>Rang 6</h6>';
    const content = `<h2>Titre de section</h2><p>Un paragraphe.</p>${note}<div class="cjs-read-aloud"><p>À lire.</p></div>${native}`;
    const id = await styledJournal(gm, style, content);
    try {
      const journal = await openJournal(gm, id);
      const view = journal.locator('.journal-entry-page .journal-page-content').first();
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
      for (const selector of [
        'h2',
        'p',
        '.cjs-note',
        '.cjs-read-aloud',
        'h1',
        'table tbody',
        'table td',
        'table th',
        'ul',
        'blockquote',
        'blockquote .source',
        'h5',
        'h6',
      ]) {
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

test('Format → Bloc et En ligne : chaque gabarit s’insère, se remplit au clavier et survit à l’enregistrement', async ({
  gm,
}) => {
  const id = await styledJournal(gm, 'cjs-stormlight', '<p>Début.</p>');
  try {
    const journal = await openJournal(gm, id);
    const editor = await editFirstPage(gm, journal, id);
    const content = editor.locator('.editor-content');
    // Les entrées du module, à leur place : après celles de Foundry ; plus de menu « Encarts ».
    const block = await formatEntries(gm, editor, 'block');
    expect(block.slice(0, 4)).toEqual(['paragraph', 'blockquote', 'code-block', 'secret']);
    expect(block.slice(4)).toEqual([
      insertAction(BLOCK_INSERTS[0]!),
      ACTIONS.quoteSource.action,
      ...BLOCK_INSERTS.slice(1).map(insertAction),
    ]);
    const inline = await formatEntries(gm, editor, 'inline');
    expect(inline.slice(-INLINE_INSERTS.length)).toEqual(INLINE_INSERTS.map(insertAction));
    expect(inline[0]).toBe('bold');
    expect(await tableEntries(gm, editor)).toEqual(
      expect.arrayContaining([ACTIONS.headerRow.action, ACTIONS.headerCell.action]),
    );
    await expect(editor.locator('.editor-menu .pm-dropdown.cjs-inserts')).toHaveCount(0);

    const view = journal.locator('.journal-entry-page').first();
    for (const [index, insert] of INSERTS.entries()) {
      // Un gabarit par tour, dans un document vidé (tout sélectionner, effacer) : il reste un paragraphe vide, où
      // une pastille s'insère après le texte tapé, et qu'un bloc remplace.
      await content.click();
      await gm.keyboard.press('ControlOrMeta+a');
      await gm.keyboard.press('Delete');
      await expect(content).toHaveText('');
      if (insert.inline) await gm.keyboard.type('Avant ');
      await chooseFormat(gm, editor, insert.inline ? 'inline' : 'block', insertAction(insert));
      // Le premier texte à remplacer est sélectionné : la frappe le remplace.
      await gm.keyboard.type(`Saisie ${index}`);
      const typed = `Saisie ${index}`;
      // La section repliable est un `details` natif, sans classe.
      const collapsible = insert.className === COLLAPSIBLE;
      const selector = collapsible ? 'details' : `.${insert.className}`;
      await expect(content.locator(selector).filter({ hasText: typed })).toHaveCount(1);
      // Son contenu reste visible dans l'éditeur, section fermée comprise.
      if (collapsible)
        await expect(content.locator('details p'), 'contenu dans l’éditeur').toBeVisible();
      // Enregistrer (bouton de l'éditeur) : la classe survit, et la page lue dessine le bloc.
      await editor.locator('.editor-menu [data-action="save"]').click();
      await expect.poll(() => storedContent(gm, id), insert.className).toContain(typed);
      expect(await storedContent(gm, id), insert.className).toContain(
        collapsible ? '<summary>' : `class="${insert.className}"`,
      );
      const element = view.locator(selector).filter({ hasText: typed });
      await expect(element, insert.className).toHaveCount(1);
      if (insert.inline) await expect(element.locator('xpath=..')).toHaveText(`Avant ${typed}`);
    }
    await editor.locator('.window-header [data-action="close"]').click();
    await expect(editor).toBeHidden();
  } finally {
    await deleteJournal(gm, id);
  }
});

// Critère de l'humain (#37, 2026-12-13) : trois cases sélectionnées sur quatre → ces trois cases, et elles seules, en
// `th` ; « Ligne d'en-tête » sur une case active → toute sa rangée.
test('Tableau : « Cellule d’en-tête » sur les cases sélectionnées, « Ligne d’en-tête » sur la rangée de la case active', async ({
  gm,
}) => {
  const row = (texts: string[]) =>
    `<tr>${texts.map((text) => `<td><p>${text}</p></td>`).join('')}</tr>`;
  const id = await styledJournal(
    gm,
    'cjs-stormlight',
    `<p>Avant.</p><table><tbody>${row(['a1', 'a2', 'a3', 'a4'])}${row(['b1', 'b2', 'b3', 'b4'])}</tbody></table><p>Après.</p>`,
  );
  try {
    const journal = await openJournal(gm, id);
    const editor = await editFirstPage(gm, journal, id);
    const content = editor.locator('.editor-content');
    const cell = (text: string) => content.locator('td, th').filter({ hasText: text });
    const tags = (index: number) =>
      content
        .locator('table tr')
        .nth(index)
        .locator(':scope > *')
        .evaluateAll((cells) => cells.map((cell) => cell.tagName.toLowerCase()));

    // Trois cases sur quatre, à la souris (sélection de cases de `prosemirror-tables`).
    await cell('a1').hover();
    await gm.mouse.down();
    await cell('a2').hover();
    await cell('a3').hover();
    await gm.mouse.up();
    await expect(content.locator('.selectedCell')).toHaveCount(3);
    await chooseTable(gm, editor, ACTIONS.headerCell.action);
    await expect.poll(() => tags(0)).toEqual(['th', 'th', 'th', 'td']);
    expect(await tags(1)).toEqual(['td', 'td', 'td', 'td']);

    // Une case active de la seconde rangée : toute la rangée.
    await cell('b2').click();
    await chooseTable(gm, editor, ACTIONS.headerRow.action);
    await expect.poll(() => tags(1)).toEqual(['th', 'th', 'th', 'th']);
    expect(await tags(0)).toEqual(['th', 'th', 'th', 'td']);

    await editor.locator('.editor-menu [data-action="save"]').click();
    // Le contenu d'avant a déjà « b4 » : on attend l'enregistrement de l'en-tête.
    await expect.poll(() => storedContent(gm, id)).toContain('<th');
    const stored = await storedContent(gm, id);
    const rows = [...stored.matchAll(/<tr>(.*?)<\/tr>/g)].map((match) =>
      [...match[1]!.matchAll(/<(td|th)[\s>]/g)].map((cell) => cell[1]),
    );
    expect(rows).toEqual([
      ['th', 'th', 'th', 'td'],
      ['th', 'th', 'th', 'th'],
    ]);
  } finally {
    await deleteJournal(gm, id);
  }
});

// Critère d'acceptation (#37) : un journal écrit avec les seuls outils de Foundry a, sous chaque thème, le rendu des
// blocs correspondants (forme de src/blocks.ts).
for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : titre, tableau, liste et citation natifs, écrits dans l’éditeur, ont le rendu des blocs`, async ({
    gm,
  }) => {
    const id = await styledJournal(
      gm,
      style,
      '<p>Chapitre</p><p>Texte.</p><p>Point</p><p>Citation</p><p>Auteur</p>',
    );
    const reference = await styledJournal(
      gm,
      style,
      chapterHeader('Chapitre') +
        table({ header: ['A', 'B'], rows: [['c', 'd']] }) +
        list(['Point']) +
        quote([], { lines: ['Citation'], source: 'Auteur' }),
    );
    try {
      const journal = await openJournal(gm, id);
      const editor = await editFirstPage(gm, journal, id);
      const content = editor.locator('.editor-content');
      const paragraph = (text: string) => content.locator('p').filter({ hasText: text });
      // Titre de rang 1.
      await paragraph('Chapitre').click();
      await chooseFormat(gm, editor, 'headings', 'h1');
      // Liste à puces : le bouton de la barre.
      await paragraph('Point').click();
      const bullets = editor.locator('.editor-menu button[data-action="bullet-list"]');
      if (await inFormat(gm, editor, 'lists')) await chooseInFormat(gm, editor, 'bullet-list');
      else await bullets.click();
      // Citation, puis l'auteur de la citation.
      await paragraph('Citation').click();
      await paragraph('Auteur').click({ modifiers: ['Shift'] });
      await chooseFormat(gm, editor, 'block', 'blockquote');
      await paragraph('Auteur').click();
      await chooseFormat(gm, editor, 'block', ACTIONS.quoteSource.action);
      // Tableau de deux sur deux, après le texte, sa première rangée en en-tête.
      await paragraph('Texte.').click();
      await gm.keyboard.press('End');
      await chooseTable(gm, editor, 'insert-table');
      const dialog = gm.locator('.menu-dialog.prosemirror form');
      await dialog.locator('[name="cols"]').fill('2');
      await dialog.locator('[name="rows"]').fill('2');
      await dialog.locator('[name="save"]').click();
      await content.locator('table td').first().click();
      await chooseTable(gm, editor, ACTIONS.headerRow.action);
      await expect(content.locator('table tr').first().locator('th')).toHaveCount(2);

      await editor.locator('.editor-menu [data-action="save"]').click();
      await expect.poll(() => storedContent(gm, id)).toContain('class="source"');
      const stored = await storedContent(gm, id);
      expect(stored).toContain('<h1>Chapitre</h1>');
      expect(stored).toMatch(/<ul><li><p>Point<\/p><\/li><\/ul>/);
      expect(stored).toMatch(
        /<blockquote><p>Citation<\/p><p class="source">Auteur<\/p><\/blockquote>/,
      );
      expect(stored).toMatch(/<table>.*<th/);
      expect(stored).not.toMatch(/cjs-/);
      await editor.locator('.window-header [data-action="close"]').click();

      // Même rendu que les blocs du module, page lue.
      const written = journal.locator('.journal-page-content').first();
      const blocks = (await openJournal(gm, reference)).locator('.journal-page-content').first();
      for (const selector of [
        'h1',
        'table',
        'table th',
        'table td',
        'ul',
        'ul li',
        'blockquote',
        'blockquote .source',
      ])
        expect(await signature(written.locator(selector).first()), selector).toEqual(
          await signature(blocks.locator(selector).first()),
        );
      // Le thème dessine ces éléments : le titre a ses volutes, l'en-tête du tableau sa couleur.
      expect(
        await written
          .locator('h1')
          .evaluate((h1) => getComputedStyle(h1, '::before').backgroundImage),
      ).toMatch(/header-left/);
      expect(
        await written
          .locator('table th')
          .first()
          .evaluate((th) => getComputedStyle(th).backgroundColor),
      ).not.toBe('rgba(0, 0, 0, 0)');
    } finally {
      await deleteJournal(gm, id);
      await deleteJournal(gm, reference);
    }
  });
}

test('sans style du module : ni style dans l’éditeur, ni entrée du module dans les menus', async ({
  gm,
}) => {
  for (const style of [undefined, 'sljsr']) {
    const id = await styledJournal(gm, style, '<p>Texte.</p>');
    try {
      const journal = await openJournal(gm, id);
      const editor = await editFirstPage(gm, journal, id);
      await expect(editor).not.toHaveClass(/(^|\s)cjs-/);
      await expect(editor.locator('.editor-menu .pm-dropdown').first()).toBeVisible();
      const ours = (actions: string[]) => actions.filter((action) => action.startsWith('cjs-'));
      expect(ours(await formatEntries(gm, editor, 'block'))).toEqual([]);
      expect(ours(await formatEntries(gm, editor, 'inline'))).toEqual([]);
      expect(ours(await tableEntries(gm, editor))).toEqual([]);
      await editor.locator('.window-header [data-action="close"]').click();
    } finally {
      await deleteJournal(gm, id);
    }
  }
});

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : en-tête de l’éditeur lisible, paragraphe vide d’une ligne comme dans l’éditeur`, async ({
    gm,
  }) => {
    const id = await styledJournal(gm, style, '<p>Avant.</p><p></p><p>Après.</p>');
    try {
      const journal = await openJournal(gm, id);
      const view = journal.locator('.journal-entry-page').first();
      const editor = await editFirstPage(gm, journal, id);
      // Le titre de la page : dessiné comme le titre de page lu.
      const title = (locator: Locator) =>
        locator.evaluate((element) => {
          const style = getComputedStyle(element);
          return [
            style.fontFamily,
            style.fontSize,
            style.fontWeight,
            style.color,
            style.borderBottom,
          ].join(' | ');
        });
      expect(await title(editor.locator('.journal-header input.title'))).toBe(
        await title(view.locator('.journal-page-header h1')),
      );
      // Les réglages de la page sur un fond sombre, texte clair : lisibles.
      const luminance = (rgb: string) => {
        const [r, g, b] = rgb.match(/\d+(\.\d+)?/g)!.map(Number);
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const metadata = editor.locator('.page-metadata');
      const [background, color] = await metadata.evaluate((element) => [
        getComputedStyle(element).backgroundColor,
        getComputedStyle(element.querySelector('.show-title label')!).color,
      ]);
      expect(luminance(color!) - luminance(background!)).toBeGreaterThan(100);
      // Un paragraphe vide : même hauteur à la lecture et dans l'éditeur.
      const emptyHeight = (root: Locator) =>
        root
          .locator('p')
          .nth(1)
          .evaluate((element) => element.getBoundingClientRect().height);
      const edited = await emptyHeight(editor.locator('.editor-content'));
      expect(edited).toBeGreaterThan(10);
      expect(await emptyHeight(view.locator('.journal-page-content'))).toBeCloseTo(edited, 0);
    } finally {
      await deleteJournal(gm, id);
    }
  });
}

test('cjs-mistborn : un encart à portrait commence sous le portrait du précédent', async ({
  gm,
}) => {
  const box = (className: string) =>
    `<div class="${className}"><h4>Titre</h4><img src="icons/svg/mystery-man-black.svg"><p>Texte.</p></div>`;
  const id = await styledJournal(
    gm,
    'cjs-mistborn',
    `${box('cjs-spotlight')}<p></p>${box('cjs-antagonist')}`,
  );
  try {
    const journal = await openJournal(gm, id);
    const view = journal.locator('.journal-entry-page').first();
    const [firstImageBottom, secondTop] = await view.evaluate((root) => [
      root.querySelector('.cjs-spotlight > img')!.getBoundingClientRect().bottom,
      root.querySelector('.cjs-antagonist')!.getBoundingClientRect().top,
    ]);
    expect(secondTop).toBeGreaterThanOrEqual(firstImageBottom - 4);
  } finally {
    await deleteJournal(gm, id);
  }
});

test('double clic sur une image de l’éditeur : la fenêtre « Image » de Foundry s’ouvre, remplie', async ({
  gm,
}) => {
  const id = await styledJournal(
    gm,
    undefined,
    '<p>Texte.</p><img src="icons/svg/castle.svg"><p>Fin.</p>',
  );
  try {
    const journal = await openJournal(gm, id);
    const editor = await editFirstPage(gm, journal, id);
    await editor.locator('.editor-content img').dblclick();
    const dialog = gm.locator('.menu-dialog.prosemirror');
    await expect(dialog.locator('file-picker[name="src"] input')).toHaveValue(
      'icons/svg/castle.svg',
    );
  } finally {
    // La petite fenêtre du menu n'est pas une application : la remise à zéro ne la ferme pas, et en V14 elle reste
    // par-dessus la page pour les essais suivants.
    await gm.evaluate(() => document.querySelector('.menu-dialog.prosemirror')?.remove());
    await deleteJournal(gm, id);
  }
});
