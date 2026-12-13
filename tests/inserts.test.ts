import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BLOCKS, COMMON, COMMON_CLASSES } from '../src/blocks';
import {
  ACTIONS,
  addInserts,
  BLOCK_INSERTS,
  COLLAPSIBLE,
  INLINE_INSERTS,
  INSERTS,
  insertAction,
  insertHtml,
  PLACEHOLDERS,
  type DropDownConfig,
  type Insert,
} from '../src/inserts';
import { parse, semanticProblems } from './semantic';

const blockClasses = new Set(BLOCKS.flatMap((block) => block.classes));
const localize = (key: string) => `[${key}]`;
const html = (insert: Insert) => insertHtml(insert, localize);

const read = (lang: string) =>
  JSON.parse(readFileSync(`lang/${lang}.json`, 'utf8')) as Record<string, string>;

describe('gabarits des blocs du module', () => {
  it('un gabarit par classe commune, hors image centrée (déjà dans l’éditeur de Foundry)', () => {
    const classes = INSERTS.map((insert) => insert.className);
    expect(new Set(classes).size).toBe(classes.length);
    expect(classes.filter((c) => c !== COLLAPSIBLE).sort()).toEqual(
      [...COMMON_CLASSES].filter((c) => c !== 'centered').sort(),
    );
  });

  it('une section repliable : `details` natif, titre en `summary`, fermée à la lecture', () => {
    const details = INSERTS.find((insert) => insert.className === COLLAPSIBLE)!;
    const root = parse(html(details));
    expect(root.querySelector('details:not([open]) > summary + p')).not.toBeNull();
    expect(semanticProblems(html(details), blockClasses)).toEqual([]);
  });

  it.each(INSERTS.filter((insert) => !insert.inline && insert.className !== COLLAPSIBLE))(
    '$className : un bloc de la forme sémantique, sa classe en tête',
    (insert) => {
      const root = parse(html(insert));
      expect(root.children).toHaveLength(1);
      expect(root.firstElementChild!.classList.contains(insert.className)).toBe(true);
      expect(semanticProblems(html(insert), blockClasses)).toEqual([]);
    },
  );

  it.each(INSERTS.filter((insert) => insert.inline))(
    '$className : une pastille en ligne, dans le paragraphe où elle est insérée',
    (insert) => {
      const root = parse(`<p>${html(insert)}</p>`);
      expect(root.querySelector(`p > span.${insert.className}`)).not.toBeNull();
      expect(semanticProblems(`<p>${html(insert)}</p>`, blockClasses)).toEqual([]);
    },
  );

  it('un titre et un texte à remplacer, traduits', () => {
    const note = INSERTS.find((insert) => insert.className === COMMON.note)!;
    expect(html(note)).toBe(
      `<div class="cjs-note"><h4>[${PLACEHOLDERS.title}]</h4><p>[${PLACEHOLDERS.text}]</p></div>`,
    );
    const readAloud = INSERTS.find((insert) => insert.className === COMMON.readAloud)!;
    expect(html(readAloud)).toBe(`<div class="cjs-read-aloud"><p>[${PLACEHOLDERS.text}]</p></div>`);
    const character = INSERTS.find((insert) => insert.className === COMMON.character)!;
    expect(parse(html(character)).querySelector('div > h4 + img + p')).not.toBeNull();
  });

  it('les textes à remplacer sont échappés', () => {
    const note = INSERTS.find((insert) => insert.className === COMMON.note)!;
    expect(insertHtml(note, () => '<b>&')).toContain('<h4>&lt;b&gt;&amp;</h4>');
  });

  it('chaque action est propre au module et unique', () => {
    const actions = INSERTS.map(insertAction);
    expect(new Set(actions).size).toBe(actions.length);
    for (const action of actions) expect(action).toMatch(/^cjs-insert-/);
  });

  it('chaque nom et chaque texte à remplacer est traduit en anglais et en français', () => {
    const keys = [
      ...Object.values(PLACEHOLDERS),
      ...INSERTS.map((insert) => insert.label),
      ...Object.values(ACTIONS).map((entry) => entry.title),
    ];
    for (const lang of ['en', 'fr']) {
      const strings = read(lang);
      for (const key of keys) expect(strings, `${lang} ${key}`).toHaveProperty([key]);
    }
  });
});

/** Les menus de Foundry tels que `getProseMirrorMenuDropDowns` les reçoit (V13 ; en V14, Format → Tableau en plus). */
function foundryMenus(): Record<string, DropDownConfig<string>> {
  const entry = (action: string, group?: number) => ({ action, title: action, group, cmd: action });
  return {
    format: {
      title: 'EDITOR.Format',
      cssClass: 'format',
      entries: [
        { action: 'headings', title: 'EDITOR.Headings', children: [entry('h1')] },
        {
          action: 'block',
          title: 'EDITOR.Block',
          children: [entry('paragraph'), entry('blockquote'), entry('code-block'), entry('secret')],
        },
        { action: 'inline', title: 'EDITOR.Inline', children: [entry('bold'), entry('italic')] },
        { action: 'alignment', title: 'EDITOR.Alignment', children: [entry('align-left')] },
      ],
    },
    table: {
      title: 'EDITOR.Table',
      cssClass: 'tables',
      entries: [entry('insert-table', 1), entry('add-col-after', 2), entry('split-cell', 4)],
    },
  };
}

const commands = {
  insert: (insert: Insert) => insert.className,
  quoteSource: 'quote-source',
  headerRow: 'header-row',
  headerCell: 'header-cell',
};

const children = (menus: Record<string, DropDownConfig<string>>, action: string) =>
  menus.format!.entries.find((entry) => entry.action === action)!.children!;

// #37 : les blocs du module dans les menus natifs de l'éditeur ; plus de menu « Encarts ».
describe('entrées du module dans les menus de l’éditeur', () => {
  it('Format → Bloc : après les blocs de Foundry, section repliable et auteur de la citation, puis deux groupes', () => {
    const menus = foundryMenus();
    addInserts(menus, 'cjs-stormlight', commands);
    const block = children(menus, 'block');
    expect(block.map((entry) => [entry.action, entry.group ?? 0])).toEqual([
      ['paragraph', 0],
      ['blockquote', 0],
      ['code-block', 0],
      ['secret', 0],
      [insertAction(BLOCK_INSERTS[0]!), 0],
      [ACTIONS.quoteSource.action, 0],
      ...BLOCK_INSERTS.slice(1).map((insert) => [insertAction(insert), insert.group]),
    ]);
    // Encadrés sans image, puis encarts à portrait.
    expect(BLOCK_INSERTS.filter((insert) => insert.group === 1).map((i) => i.className)).toEqual([
      COMMON.readAloud,
      COMMON.note,
      COMMON.rules,
      COMMON.foundry,
      COMMON.sidebar,
      COMMON.timeSkipForward,
      COMMON.timeSkipBackward,
      COMMON.adversaryModule,
    ]);
    expect(BLOCK_INSERTS.filter((insert) => insert.group === 2).map((i) => i.className)).toEqual([
      COMMON.character,
      COMMON.spotlight,
      COMMON.antagonist,
    ]);
    expect(block.find((entry) => entry.action === insertAction(BLOCK_INSERTS[1]!))!.cmd).toBe(
      BLOCK_INSERTS[1]!.className,
    );
    expect(block.find((entry) => entry.action === ACTIONS.quoteSource.action)!.cmd).toBe(
      'quote-source',
    );
  });

  it('Format → En ligne : les pastilles, en un groupe après les marques de Foundry', () => {
    const menus = foundryMenus();
    addInserts(menus, 'cjs-mistborn', commands);
    expect(children(menus, 'inline').map((entry) => [entry.action, entry.group ?? 0])).toEqual([
      ['bold', 0],
      ['italic', 0],
      ...INLINE_INSERTS.map((insert) => [insertAction(insert), 1]),
    ]);
    expect(INLINE_INSERTS.every((insert) => insert.inline)).toBe(true);
    expect(BLOCK_INSERTS.some((insert) => insert.inline)).toBe(false);
  });

  it('Tableau : ligne d’en-tête et cellule d’en-tête, en un groupe à part', () => {
    const menus = foundryMenus();
    addInserts(menus, 'cjs-stormlight', commands);
    expect(menus.table!.entries.slice(-2)).toEqual([
      { ...ACTIONS.headerRow, group: 5, cmd: 'header-row' },
      { ...ACTIONS.headerCell, group: 5, cmd: 'header-cell' },
    ]);
  });

  it('le reste des menus de Foundry est inchangé ; plus de menu à part', () => {
    const menus = foundryMenus();
    addInserts(menus, 'cjs-stormlight', commands);
    const reference = foundryMenus();
    expect(Object.keys(menus)).toEqual(Object.keys(reference));
    expect(children(menus, 'headings')).toEqual(children(reference, 'headings'));
    expect(children(menus, 'alignment')).toEqual(children(reference, 'alignment'));
  });

  it('sous un autre style, ou Automatique : rien', () => {
    for (const style of ['sljhb', undefined]) {
      const menus = foundryMenus();
      addInserts(menus, style, commands);
      expect(menus).toEqual(foundryMenus());
    }
  });

  it('sans le sous-menu attendu (autre version de Foundry) : rien n’échoue', () => {
    const menus: Record<string, DropDownConfig<string> | undefined> = {};
    expect(() => addInserts(menus, 'cjs-stormlight', commands)).not.toThrow();
  });
});
