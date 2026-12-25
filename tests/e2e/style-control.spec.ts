// Essais 1 et 2 : le geste du MJ (menu d'en-tête → « Style » → dialogue), vu par le joueur ; l'entrée n'apparaît qu'à qui
// peut modifier le journal (décision de l'humain, recette #7) : le joueur propriétaire l'a, le joueur observateur non.
import { box, COMMON, readAloud } from '../../src/blocks';
import { expect, test } from './fixtures';
import {
  chooseStyle,
  createJournal,
  deleteJournal,
  flagOf,
  headerEntry,
  openHeaderMenu,
  openJournal,
  styleClasses,
} from './journal';

/** `CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER` : tous les utilisateurs propriétaires, le joueur compris. */
const CONST_OWNER = 3;

test('le MJ choisit un style depuis la fiche ; le joueur le voit ; retour à Automatique', async ({
  gm,
  player,
}) => {
  const id = await createJournal(gm, { name: 'Essai style' });
  try {
    const gmSheet = await openJournal(gm, id);
    expect(await styleClasses(gmSheet)).toEqual([]);

    await chooseStyle(gm, gmSheet, 'sljwg');
    await expect(gmSheet).toHaveClass(/(^|\s)sljwg(\s|$)/);
    await expect(gmSheet.locator('.journal-header .cjs-chapter-header')).toHaveCount(1);
    expect(await flagOf(gm, id)).toBe('sljwg');

    // Le joueur ouvre le journal après le choix, puis voit le changement suivant sans rien faire.
    const playerSheet = await openJournal(player, id);
    await expect(playerSheet).toHaveClass(/(^|\s)sljwg(\s|$)/);
    await expect(playerSheet.locator('.journal-header .cjs-chapter-header')).toHaveCount(1);

    await chooseStyle(gm, gmSheet, 'sljsr');
    await expect(playerSheet).toHaveClass(/(^|\s)sljsr(\s|$)/);
    await expect.poll(() => styleClasses(playerSheet)).toEqual(['sljsr']);
    expect(await styleClasses(gmSheet)).toEqual(['sljsr']);

    await chooseStyle(gm, gmSheet, '');
    await expect.poll(() => styleClasses(gmSheet)).toEqual([]);
    await expect.poll(() => styleClasses(playerSheet)).toEqual([]);
    await expect(gmSheet.locator('.cjs-chapter-header')).toHaveCount(0);
    await expect(playerSheet.locator('.cjs-chapter-header')).toHaveCount(0);
    expect(await flagOf(gm, id)).toBeNull();
  } finally {
    await deleteJournal(gm, id);
  }
});

test('le joueur observateur n’a pas l’entrée « Style » dans le menu d’en-tête', async ({
  gm,
  player,
}) => {
  const id = await createJournal(gm, { name: 'Essai joueur' });
  try {
    // Le MJ l'a : la même fiche, le même menu.
    const gmEntries = await openHeaderMenu(await openJournal(gm, id));
    await expect(headerEntry(gmEntries, 'cjsStyle', 'fa-palette')).toHaveCount(1);

    // Chez le joueur, Foundry cache le bouton ⋮ quand le menu n'a aucune entrée visible : l'entrée est absente
    // du menu, qu'il soit montré ou non.
    const playerSheet = await openJournal(player, id);
    await expect(
      playerSheet.locator('.window-header [data-action="toggleControls"]'),
    ).toBeAttached();
    await expect(playerSheet.locator('.controls-dropdown [data-action="cjsStyle"]')).toHaveCount(0);
    const toggle = playerSheet.locator('.window-header [data-action="toggleControls"]');
    if (await toggle.isVisible()) {
      const entries = await openHeaderMenu(playerSheet);
      await expect(headerEntry(entries, 'cjsStyle', 'fa-palette')).toHaveCount(0);
    }
  } finally {
    await deleteJournal(gm, id);
  }
});

test('le joueur propriétaire de son journal choisit son style', async ({ gm, player }) => {
  const id = await createJournal(gm, {
    name: 'Essai propriétaire',
    defaultOwnership: CONST_OWNER,
  });
  try {
    const playerSheet = await openJournal(player, id);
    await chooseStyle(player, playerSheet, 'sljsw');
    await expect(playerSheet).toHaveClass(/(^|\s)sljsw(\s|$)/);
    await expect.poll(() => flagOf(gm, id)).toBe('sljsw');
    await chooseStyle(player, playerSheet, '');
    await expect.poll(() => styleClasses(playerSheet)).toEqual([]);
    await expect.poll(() => flagOf(gm, id)).toBeNull();
  } finally {
    await deleteJournal(gm, id);
  }
});

test('le joueur propriétaire choisit Cosmere Journal Styler — Stormlight : ses encarts en prennent le rendu', async ({
  gm,
  player,
}) => {
  const content =
    box([COMMON.note], [{ title: 'Titre d’essai', content: ['Texte d’essai.'] }]) +
    readAloud([COMMON.readAloud], ['Première ligne.', 'Seconde ligne.']);
  const id = await createJournal(gm, {
    name: 'Essai propriétaire Stormlight',
    defaultOwnership: CONST_OWNER,
    content,
  });
  try {
    const playerSheet = await openJournal(player, id);
    await chooseStyle(player, playerSheet, 'cjs-stormlight');
    await expect(playerSheet).toHaveClass(/(^|\s)cjs-stormlight(\s|$)/);
    await expect.poll(() => flagOf(gm, id)).toBe('cjs-stormlight');
    // Forme sémantique : rien à convertir, aucune fenêtre.
    await expect(player.locator('.application.dialog')).toHaveCount(0);
    // Le soleil vient d'un module officiel actif, référencé.
    await expect(playerSheet).toHaveClass(/(^|\s)cjs-sl-glyph(\s|$)/);
    const rendered = await playerSheet.evaluate((sheet) => {
      const title = sheet.querySelector('.cjs-note > h4')!;
      const ra = sheet.querySelector('.cjs-read-aloud')!;
      return {
        title: getComputedStyle(title).backgroundColor,
        glyph: getComputedStyle(ra, '::before').backgroundImage,
        width: ra.getBoundingClientRect().width,
        page: ra.parentElement!.getBoundingClientRect().width,
      };
    });
    expect(rendered.title).toBe('rgb(30, 60, 96)');
    expect(rendered.glyph).toMatch(
      /\/modules\/cosmere-rpg-stormlight-[a-z-]+\/assets\/journal\/ra-glyph\.webp/,
    );
    expect(rendered.page - rendered.width).toBeCloseTo(22, 0);
  } finally {
    await deleteJournal(gm, id);
  }
});

test('le joueur propriétaire choisit Cosmere Journal Styler — Mistborn : ses encarts en prennent le rendu', async ({
  gm,
  player,
}) => {
  const content =
    box([COMMON.note], [{ title: 'Titre d’essai', content: ['Texte d’essai.'] }]) +
    readAloud([COMMON.readAloud], ['Première ligne.', 'Seconde ligne.']);
  const id = await createJournal(gm, {
    name: 'Essai propriétaire Mistborn',
    defaultOwnership: CONST_OWNER,
    content,
  });
  try {
    const playerSheet = await openJournal(player, id);
    await chooseStyle(player, playerSheet, 'cjs-mistborn');
    await expect(playerSheet).toHaveClass(/(^|\s)cjs-mistborn(\s|$)/);
    await expect.poll(() => flagOf(gm, id)).toBe('cjs-mistborn');
    await expect(player.locator('.application.dialog')).toHaveCount(0);
    await expect(playerSheet.locator('.journal-header .mb-chapter-header')).toHaveCount(1);
    const rendered = await playerSheet.evaluate((sheet) => {
      const title = sheet.querySelector('.cjs-note > h4')!;
      const ra = sheet.querySelector('.cjs-read-aloud')!;
      return {
        title: getComputedStyle(title).backgroundColor,
        glyph: getComputedStyle(ra, '::before').backgroundImage,
        width: ra.getBoundingClientRect().width,
        page: ra.parentElement!.getBoundingClientRect().width,
      };
    });
    // Gris du bandeau des livres Mistborn (mb-journal.scss du système).
    expect(rendered.title).toMatch(/^oklab\(0\.45492 0\.02942 0\.00468\)$/);
    // Le soleil Mistborn vient du système, référencé.
    expect(rendered.glyph).toMatch(
      /\/systems\/cosmere-rpg\/assets\/journal\/mistborn\/ra-glyph\.webp/,
    );
    expect(rendered.page - rendered.width).toBeCloseTo(22, 0);
  } finally {
    await deleteJournal(gm, id);
  }
});
