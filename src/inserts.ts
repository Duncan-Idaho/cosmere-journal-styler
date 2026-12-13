// Les blocs du module dans les menus natifs de l'éditeur ProseMirror (#37, qui remplace le menu « Encarts » de #15) :
// le gabarit de chaque bloc, sous sa forme sémantique (src/blocks.ts), avec un titre et un texte à remplacer. Format →
// Bloc : les blocs de Foundry (et ce que le module y ajoute), les encadrés sans image, les encarts à portrait ; Format
// → En ligne : les pastilles. Titre de chapitre, tableau, liste et épigraphe sont les éléments natifs (`h1`, `table`,
// `ul`, `blockquote`) : les menus de Foundry les insèrent déjà. Le menu Tableau gagne « Ligne d'en-tête » et « Cellule
// d'en-tête ». Les deux styles sont des thèmes (#34) : chacun dessine toutes les classes communes, les menus les
// offrent toutes sous l'un comme sous l'autre.
import { box, COMMON, DEFAULT_PORTRAIT, portrait, readAloud, tag } from './blocks';
import { isModuleStyle } from './conversion';

/** Les textes à remplacer des gabarits (clés i18n). */
export const PLACEHOLDERS = {
  title: 'cosmere-journal-styler.inserts.placeholder.title',
  text: 'cosmere-journal-styler.inserts.placeholder.text',
  label: 'cosmere-journal-styler.inserts.placeholder.label',
  value: 'cosmere-journal-styler.inserts.placeholder.value',
  era: 'cosmere-journal-styler.inserts.placeholder.era',
} as const;

type Placeholder = keyof typeof PLACEHOLDERS;
type Text = (name: Placeholder) => string;

/**
 * Groupe d'une entrée dans son sous-menu : 0, celui des entrées de Foundry ; dans Format → Bloc, 1 pour les encadrés
 * sans image, 2 pour les encarts à portrait ; dans Format → En ligne, 1 pour les pastilles.
 */
export type Group = 0 | 1 | 2;

/** Un gabarit : son identifiant (la classe commune du bloc), son nom (clé i18n), son groupe et sa forme. */
export interface Insert {
  className: string;
  label: string;
  group: Group;
  /** Une pastille s'insère dans le paragraphe, au curseur (Format → En ligne) ; un bloc, entre les blocs. */
  inline: boolean;
  html: (text: Text) => string;
}

const titledBox = (className: string) => (text: Text) =>
  box([className], [{ title: text('title'), content: [text('text')] }]);

const character = (className: string) => (text: Text) =>
  portrait([className], { title: text('title'), image: DEFAULT_PORTRAIT, content: [text('text')] });

const pill = (className: string, name: Placeholder) => (text: Text) => tag([className], text(name));

const insert = (className: string, group: Group, html: Insert['html'], inline = false): Insert => ({
  className,
  label: `cosmere-journal-styler.inserts.${className}`,
  group,
  inline,
  html,
});

/** Identifiant du gabarit de la section repliable (`details` natif, pas une classe). */
export const COLLAPSIBLE = 'cjs-details';

/** Les gabarits de Format → Bloc, dans l'ordre du menu. L'image centrée n'y est pas : l'éditeur l'insère déjà. */
export const BLOCK_INSERTS: readonly Insert[] = [
  // Section repliable : l'élément natif, sans classe ; les thèmes dessinent tout `details`.
  insert(
    COLLAPSIBLE,
    0,
    (text) => `<details><summary>${text('title')}</summary><p>${text('text')}</p></details>`,
  ),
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
];

/** Les gabarits de Format → En ligne : les pastilles, par paires (libellé puis valeur). */
export const INLINE_INSERTS: readonly Insert[] = [
  insert(COMMON.pillLabel, 1, pill(COMMON.pillLabel, 'label'), true),
  insert(COMMON.pillValue, 1, pill(COMMON.pillValue, 'value'), true),
  insert(COMMON.pillLabelAlt, 1, pill(COMMON.pillLabelAlt, 'label'), true),
  insert(COMMON.pillValueAlt, 1, pill(COMMON.pillValueAlt, 'value'), true),
  insert(COMMON.era1, 1, pill(COMMON.era1, 'era'), true),
  insert(COMMON.era2, 1, pill(COMMON.era2, 'era'), true),
];

/** Tous les gabarits. */
export const INSERTS: readonly Insert[] = [...BLOCK_INSERTS, ...INLINE_INSERTS];

const escapeText = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** Le HTML d'un gabarit, ses textes à remplacer traduits. */
export function insertHtml(insert: Insert, localize: (key: string) => string): string {
  return insert.html((name) => escapeText(localize(PLACEHOLDERS[name])));
}

/** L'action d'un gabarit dans le menu (`data-action`) : unique parmi toutes celles de l'éditeur. */
export const insertAction = (insert: Insert) => `cjs-insert-${insert.className}`;

/** Les entrées que le module ajoute aux menus de Foundry, hors gabarits (actions et noms). */
export const ACTIONS = {
  quoteSource: {
    action: 'cjs-quote-source',
    title: 'cosmere-journal-styler.inserts.quote-source',
  },
  headerRow: { action: 'cjs-header-row', title: 'cosmere-journal-styler.inserts.header-row' },
  headerCell: { action: 'cjs-header-cell', title: 'cosmere-journal-styler.inserts.header-cell' },
} as const;

/** Une entrée d'une liste déroulante de l'éditeur (`ProseMirrorDropDownEntry`, V13 et V14). */
export interface DropDownEntry<Command> {
  action: string;
  title: string;
  group?: number;
  cmd?: Command;
  children?: DropDownEntry<Command>[];
}

/** Une liste déroulante de l'éditeur (`ProseMirrorDropDownConfig`, V13 et V14). */
export interface DropDownConfig<Command> {
  title: string;
  cssClass: string;
  entries: DropDownEntry<Command>[];
}

/** Les commandes des entrées du module : un gabarit, l'auteur de la citation, l'en-tête d'un tableau. */
export interface MenuCommands<Command> {
  insert: (insert: Insert) => Command;
  quoteSource: Command;
  headerRow: Command;
  headerCell: Command;
}

/** Le sous-menu `action` du menu Format (Bloc : `block`, En ligne : `inline`), s'il y est. */
const formatChildren = <Command>(
  menus: Record<string, DropDownConfig<Command> | undefined>,
  action: string,
) => menus.format?.entries.find((entry) => entry.action === action)?.children;

/**
 * Ajoute les entrées du module aux menus de l'éditeur d'une page d'un journal sous un style du module ; aucune sous un
 * autre style : ses feuilles ne dessinent pas ces blocs. Format → Bloc : la section repliable et l'auteur de la
 * citation parmi les blocs de Foundry, puis les encadrés sans image, puis les encarts à portrait ; Format → En ligne :
 * les pastilles ; Tableau : « Ligne d'en-tête » (la rangée de chaque case sélectionnée) et « Cellule d'en-tête »
 * (les cases sélectionnées), en un groupe à part. En V14, le sous-menu Format → Tableau est la même liste que le menu
 * Tableau : il les reçoit aussi.
 */
export function addInserts<Command>(
  menus: Record<string, DropDownConfig<Command> | undefined>,
  style: string | undefined,
  commands: MenuCommands<Command>,
): void {
  if (!isModuleStyle(style)) return;
  const entry = (insert: Insert): DropDownEntry<Command> => ({
    action: insertAction(insert),
    title: insert.label,
    group: insert.group,
    cmd: commands.insert(insert),
  });
  const block = formatChildren(menus, 'block');
  if (block) {
    const [collapsible, ...rest] = BLOCK_INSERTS.map(entry);
    block.push(
      collapsible!,
      { ...ACTIONS.quoteSource, group: 0, cmd: commands.quoteSource },
      ...rest,
    );
  }
  formatChildren(menus, 'inline')?.push(...INLINE_INSERTS.map(entry));
  const group = Math.max(0, ...(menus.table?.entries.map((item) => item.group ?? 0) ?? [])) + 1;
  menus.table?.entries.push(
    { ...ACTIONS.headerRow, group, cmd: commands.headerRow },
    { ...ACTIONS.headerCell, group, cmd: commands.headerCell },
  );
}
