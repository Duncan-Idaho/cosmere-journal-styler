import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BLOCKS, COMMON, COMMON_CLASSES } from '../src/blocks';
import {
  COLLAPSIBLE,
  INSERTS,
  INSERTS_MENU,
  insertAction,
  insertHtml,
  insertsMenu,
  PLACEHOLDERS,
  type Insert,
} from '../src/inserts';
import { parse, semanticProblems } from './semantic';

const blockClasses = new Set(BLOCKS.flatMap((block) => block.classes));
const localize = (key: string) => `[${key}]`;
const html = (insert: Insert) => insertHtml(insert, localize);

const read = (lang: string) =>
  JSON.parse(readFileSync(`lang/${lang}.json`, 'utf8')) as Record<string, string>;

describe('gabarits du menu « Encarts »', () => {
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
      INSERTS_MENU,
      ...Object.values(PLACEHOLDERS),
      ...INSERTS.map((insert) => insert.label),
    ];
    for (const lang of ['en', 'fr']) {
      const strings = read(lang);
      for (const key of keys) expect(strings, `${lang} ${key}`).toHaveProperty([key]);
    }
  });
});

describe('menu « Encarts »', () => {
  it('sous un style du module : les gabarits, groupés, dans l’ordre des groupes', () => {
    const menu = insertsMenu('cjs-mistborn', (insert) => () => insert.className)!;
    expect(menu.title).toBe(INSERTS_MENU);
    expect(menu.cssClass).toBe('cjs-inserts');
    expect(menu.entries.map((entry) => entry.action)).toEqual(INSERTS.map(insertAction));
    const groups = menu.entries.map((entry) => entry.group);
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
    expect(menu.entries[0]!.cmd()).toBe(INSERTS[0]!.className);
  });

  it('sous un autre style, ou Automatique : pas de menu', () => {
    const command = () => () => true;
    expect(insertsMenu('sljhb', command)).toBeUndefined();
    expect(insertsMenu(undefined, command)).toBeUndefined();
  });
});
