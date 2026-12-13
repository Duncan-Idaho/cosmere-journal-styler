// Menu « Encarts » de l'éditeur ProseMirror (#15) : le gabarit de chaque bloc des styles du module, sous sa forme
// sémantique (src/blocks.ts), avec un titre et un texte à remplacer. Les deux styles sont des thèmes (#34) : chacun
// dessine toutes les classes communes, le menu les offre toutes sous l'un comme sous l'autre.
import {
  box,
  chapterHeader,
  COMMON,
  DEFAULT_PORTRAIT,
  list,
  portrait,
  quote,
  readAloud,
  table,
  tag,
} from './blocks';
import { isModuleStyle } from './conversion';

/** Clé du titre du menu. */
export const INSERTS_MENU = 'cosmere-journal-styler.inserts.menu';

/** Les textes à remplacer des gabarits (clés i18n). */
export const PLACEHOLDERS = {
  title: 'cosmere-journal-styler.inserts.placeholder.title',
  text: 'cosmere-journal-styler.inserts.placeholder.text',
  column: 'cosmere-journal-styler.inserts.placeholder.column',
  source: 'cosmere-journal-styler.inserts.placeholder.source',
  label: 'cosmere-journal-styler.inserts.placeholder.label',
  value: 'cosmere-journal-styler.inserts.placeholder.value',
  era: 'cosmere-journal-styler.inserts.placeholder.era',
} as const;

type Placeholder = keyof typeof PLACEHOLDERS;
type Text = (name: Placeholder) => string;

/** Un gabarit : la classe commune du bloc, son nom (clé i18n), son groupe dans le menu et sa forme. */
export interface Insert {
  className: string;
  label: string;
  /** Groupe du menu : encadrés, encarts de personnage, structure de la page, pastilles en ligne. */
  group: 1 | 2 | 3 | 4;
  /** Une pastille s'insère dans le paragraphe, au curseur ; un bloc, entre les blocs. */
  inline: boolean;
  html: (text: Text) => string;
}

const titledBox = (className: string) => (text: Text) =>
  box([className], [{ title: text('title'), content: [text('text')] }]);

const character = (className: string) => (text: Text) =>
  portrait([className], { title: text('title'), image: DEFAULT_PORTRAIT, content: [text('text')] });

const pill = (className: string, name: Placeholder) => (text: Text) => tag([className], text(name));

const insert = (
  className: string,
  group: Insert['group'],
  html: Insert['html'],
  inline = false,
): Insert => ({
  className,
  label: `cosmere-journal-styler.inserts.${className}`,
  group,
  inline,
  html,
});

/** Identifiant du gabarit de la section repliable (`details` natif, pas une classe). */
export const COLLAPSIBLE = 'cjs-details';

/** Les gabarits, dans l'ordre du menu. L'image centrée n'y est pas : l'éditeur de Foundry l'insère déjà. */
export const INSERTS: readonly Insert[] = [
  insert(COMMON.readAloud, 1, (text) => readAloud([COMMON.readAloud], [text('text')])),
  insert(COMMON.note, 1, titledBox(COMMON.note)),
  insert(COMMON.rules, 1, titledBox(COMMON.rules)),
  insert(COMMON.foundry, 1, titledBox(COMMON.foundry)),
  insert(COMMON.sidebar, 1, titledBox(COMMON.sidebar)),
  insert(COMMON.timeSkipForward, 1, titledBox(COMMON.timeSkipForward)),
  insert(COMMON.timeSkipBackward, 1, titledBox(COMMON.timeSkipBackward)),
  insert(COMMON.adversaryModule, 1, titledBox(COMMON.adversaryModule)),
  insert(COMMON.character, 2, character(COMMON.character)),
  insert(COMMON.spotlight, 2, character(COMMON.spotlight)),
  insert(COMMON.antagonist, 2, character(COMMON.antagonist)),
  insert(COMMON.chapter, 3, (text) => chapterHeader([COMMON.chapter], text('title'))),
  insert(COMMON.table, 3, (text) =>
    table([COMMON.table], {
      header: [text('column'), text('column')],
      rows: [[text('text'), text('text')]],
    }),
  ),
  insert(COMMON.list, 3, (text) => list([COMMON.list], [text('text'), text('text')])),
  insert(COMMON.epigraph, 3, (text) =>
    quote([COMMON.epigraph], { lines: [text('text')], source: text('source') }),
  ),
  // Section repliable : l'élément natif, sans classe ; les thèmes dessinent tout `details`.
  insert(
    COLLAPSIBLE,
    3,
    (text) => `<details><summary>${text('title')}</summary><p>${text('text')}</p></details>`,
  ),
  insert(COMMON.pillLabel, 4, pill(COMMON.pillLabel, 'label'), true),
  insert(COMMON.pillValue, 4, pill(COMMON.pillValue, 'value'), true),
  insert(COMMON.pillLabelAlt, 4, pill(COMMON.pillLabelAlt, 'label'), true),
  insert(COMMON.pillValueAlt, 4, pill(COMMON.pillValueAlt, 'value'), true),
  insert(COMMON.era1, 4, pill(COMMON.era1, 'era'), true),
  insert(COMMON.era2, 4, pill(COMMON.era2, 'era'), true),
];

const escapeText = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** Le HTML d'un gabarit, ses textes à remplacer traduits. */
export function insertHtml(insert: Insert, localize: (key: string) => string): string {
  return insert.html((name) => escapeText(localize(PLACEHOLDERS[name])));
}

/** L'action d'un gabarit dans le menu (`data-action`) : unique parmi toutes celles de l'éditeur. */
export const insertAction = (insert: Insert) => `cjs-insert-${insert.className}`;

/** Une entrée d'une liste déroulante de l'éditeur (`ProseMirrorDropDownEntry`, V13 et V14). */
export interface DropDownEntry<Command> {
  action: string;
  title: string;
  group: number;
  cmd: Command;
}

/** Une liste déroulante de l'éditeur (`ProseMirrorDropDownConfig`, V13 et V14). */
export interface DropDownConfig<Command> {
  title: string;
  cssClass: string;
  entries: DropDownEntry<Command>[];
}

/**
 * Le menu « Encarts » de l'éditeur d'une page d'un journal sous un style du module ; aucun sous un autre style : ses
 * feuilles ne dessinent pas ces blocs.
 */
export function insertsMenu<Command>(
  style: string | undefined,
  command: (insert: Insert) => Command,
): DropDownConfig<Command> | undefined {
  if (!isModuleStyle(style)) return undefined;
  return {
    title: INSERTS_MENU,
    cssClass: 'cjs-inserts',
    entries: INSERTS.map((insert) => ({
      action: insertAction(insert),
      title: insert.label,
      group: insert.group,
      cmd: command(insert),
    })),
  };
}
