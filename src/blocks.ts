// Forme sémantique de chaque bloc des styles du module (cjs-stormlight, cjs-mistborn) : décision de #14, détail en #18.
//
// Une seule forme par bloc, la même en lecture et en édition : un élément qui porte la classe officielle du bloc
// (`sl-blue`, `mb-tsc`…) et un contenu libre fait de blocs (paragraphes, titres, listes, image). Ni paragraphe vide,
// ni tableau pour faire une boîte, ni `limited` : le CSS dessine le cadre, le soleil, le portrait.
//
// Chaque forme passe le schéma ProseMirror de Foundry V13 sans perte (`common/prosemirror/schema.mjs`) :
// - un `div` ne contient que des blocs (`block+`) : du texte s'y trouve toujours dans un `<p>`, un titre ou une liste ;
// - une image est un bloc : enfant direct du `div`, jamais dans un `<p>` ;
// - une case de tableau et un élément de liste contiennent des blocs : `<td><p>…</p></td>`, `<li><p>…</p></li>` ;
// - les classes posées sur les blocs, les cases et les `span` sont gardées.

/** Famille d'un bloc : chaque famille a son style (`cjs-stormlight`, `cjs-mistborn`). */
export type Family = 'stormlight' | 'mistborn';

/** Un contenu de bloc : un paragraphe (texte avec balises en ligne), une liste ou un titre de rang 5. */
export type Flow = string | { list: readonly string[] } | { subheading: string };

/** Une case de tableau : texte (avec balises en ligne), ou texte d'une case inversée (rangée de catégorie). */
export type Cell = string | { inverted: string };

/** Ce qui donne sa forme à un bloc : sa structure, au-delà de sa classe. */
export type Kind =
  | 'chapter-header'
  | 'box'
  | 'read-aloud'
  | 'portrait'
  | 'table'
  | 'list'
  | 'quote'
  | 'tag'
  | 'image';

export interface Block {
  /** Identifiant du bloc dans sa famille : ses classes, jointes par des points (`sl-blue`, `mb-tsc.forward`). */
  id: string;
  family: Family;
  kind: Kind;
  /** Classes de l'élément du bloc, dans l'ordre où elles sont écrites. */
  classes: readonly string[];
  /** Nom du bloc dans le catalogue (texte du module, en anglais). */
  name: string;
  /** Sens du bloc, relevé sur son usage dans le contenu officiel (#14, « Sens des blocs »). */
  sense: string;
}

/** Image de portrait par défaut : le personnage anonyme de Foundry, référencé, jamais copié. */
export const DEFAULT_PORTRAIT = 'icons/svg/mystery-man.svg';

const classAttr = (classes: readonly string[]) => `class="${classes.join(' ')}"`;

/** Échappe un texte pour un attribut HTML. */
export function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Un contenu libre : paragraphes, listes (`<li><p>`), sous-titres. */
export function flow(content: readonly Flow[]): string {
  return content
    .map((item) => {
      if (typeof item === 'string') return `<p>${item}</p>`;
      if ('list' in item) return list([], item.list);
      return `<h5>${item.subheading}</h5>`;
    })
    .join('');
}

function requireContent(content: readonly unknown[], what: string): void {
  // L'éditeur impose au moins un bloc dans un `div` : un encart vide garderait un `<p>` vide.
  if (content.length === 0) throw new Error(`${what} : au moins un paragraphe`);
}

/**
 * En-tête de chapitre : un titre de rang 1 qui porte la classe ; volutes et trait dessinés par le CSS.
 * `<h1 class="sl-chapter-header">Titre</h1>`
 */
export function chapterHeader(classes: readonly string[], text: string): string {
  return `<h1 ${classAttr(classes)}>${text}</h1>`;
}

/**
 * Encadré titré (bleu, rouge, Foundry, sidebar, lien entre les ères, module d'adversaire…) : le titre est le premier
 * enfant, un titre de rang 4 (hors de la table des matières dès que la page a des titres de rang 2 ou 3) ; le reste
 * est libre. Plusieurs sections : un titre de rang 4 par section (module d'adversaire).
 * `<div class="sl-blue"><h4>Titre</h4><p>…</p></div>`
 */
export function box(
  classes: readonly string[],
  sections: readonly { title?: string; content: readonly Flow[] }[],
): string {
  requireContent(sections, classes.join('.'));
  const body = sections
    .map(({ title, content }) => {
      requireContent(content, classes.join('.'));
      return `${title === undefined ? '' : `<h4>${title}</h4>`}${flow(content)}`;
    })
    .join('');
  return `<div ${classAttr(classes)}>${body}</div>`;
}

/**
 * Encart à lire aux joueurs : un ou plusieurs paragraphes, sans paragraphe vide ; un saut de ligne `<br>` reste dans
 * son paragraphe, le CSS met une ligne vide entre deux paragraphes ; le soleil est dessiné par le CSS.
 * `<div class="sl-ra"><p>…</p><p>…</p></div>`
 */
export function readAloud(classes: readonly string[], content: readonly Flow[]): string {
  requireContent(content, classes.join('.'));
  return `<div ${classAttr(classes)}>${flow(content)}</div>`;
}

/**
 * Encart de personnage (fiche de PNJ, moment de legacy, Gilded Few) : titre de rang 4, puis le portrait (facultatif,
 * image enfant direct du bloc), puis le texte, qui passe à côté du portrait. La forme du portrait (hexagone, cercle)
 * suit la classe du bloc.
 * `<div class="sl-rp-wrapper"><h4>Nom</h4><img src="…"><p>…</p></div>`
 */
export function portrait(
  classes: readonly string[],
  {
    title,
    image,
    alt,
    content,
  }: { title: string; image?: string; alt?: string; content: readonly Flow[] },
): string {
  requireContent(content, classes.join('.'));
  const img =
    image === undefined
      ? ''
      : `<img src="${escapeAttribute(image)}"${alt ? ` alt="${escapeAttribute(alt)}"` : ''}>`;
  return `<div ${classAttr(classes)}><h4>${title}</h4>${img}${flow(content)}</div>`;
}

const cell = (tag: 'th' | 'td', value: Cell) =>
  typeof value === 'string'
    ? `<${tag}><p>${value}</p></${tag}>`
    : `<${tag} class="inverted"><p>${value.inverted}</p></${tag}>`;

/**
 * Tableau : la classe sur le `table`, une rangée d'en-tête en `th`, des cases à paragraphes. Pas de `thead` : Foundry
 * ne rend éditable qu'un tableau sans `thead` (`schema/tables.mjs`). Case de catégorie : `td.inverted`.
 * `<table class="sl-table"><tbody><tr><th><p>…</p></th></tr><tr><td><p>…</p></td></tr></tbody></table>`
 */
export function table(
  classes: readonly string[],
  { header, rows }: { header: readonly Cell[]; rows: readonly (readonly Cell[])[] },
): string {
  const tr = (cells: string[]) => `<tr>${cells.join('')}</tr>`;
  const body = [
    tr(header.map((value) => cell('th', value))),
    ...rows.map((row) => tr(row.map((value) => cell('td', value)))),
  ];
  return `<table ${classAttr(classes)}><tbody>${body.join('')}</tbody></table>`;
}

/**
 * Liste à losanges : un `ul` qui porte la classe, chaque élément un paragraphe.
 * `<ul class="sl-ul"><li><p>…</p></li></ul>`
 */
export function list(classes: readonly string[], items: readonly string[]): string {
  requireContent(items, 'liste');
  const open = classes.length ? `<ul ${classAttr(classes)}>` : '<ul>';
  return `${open}${items.map((item) => `<li><p>${item}</p></li>`).join('')}</ul>`;
}

/**
 * Citation en épigraphe : un paragraphe par ligne (l'italique vient du CSS), l'auteur dans un `p.source`.
 * `<div class="glyph-quote center"><p>…</p><p class="source">…</p></div>`
 */
export function quote(
  classes: readonly string[],
  { lines, source }: { lines: readonly string[]; source?: string },
): string {
  requireContent(lines, classes.join('.'));
  const author = source === undefined ? '' : `<p class="source">${source}</p>`;
  return `<div ${classAttr(classes)}>${flow(lines)}${author}</div>`;
}

/**
 * Pastille (ère de Mistborn, pastilles `sl-pr-*` de Stormlight) : un `span` en ligne, dans un paragraphe ou un titre.
 * `<span class="mb-tag-grey">Era 1</span>`
 */
export function tag(classes: readonly string[], text: string): string {
  return `<span ${classAttr(classes)}>${text}</span>`;
}

/**
 * Image centrée : un bloc `img.centered`, hors de tout paragraphe (classe gérée par l'éditeur de Foundry).
 * `<img class="centered" src="…">`
 */
export function centeredImage(src: string, alt?: string): string {
  return `<img class="centered" src="${escapeAttribute(src)}"${alt ? ` alt="${escapeAttribute(alt)}"` : ''}>`;
}

const block = (
  family: Family,
  kind: Kind,
  classes: readonly string[],
  name: string,
  sense: string,
): Block => ({ id: classes.join('.'), family, kind, classes, name, sense });

const SENSE = {
  chapter: 'Chapter title, at the top of a page.',
  blue: 'Titled sidebar on a theme: GM advice, optional rule or clarification, adversary tactics, lore aside.',
  red: 'Rules checkpoint: the rule to apply at this point of the adventure.',
  foundry:
    'Foundry how-to: importing the adventure, what the sheet computes on its own, help with the VTT.',
  sidebar: 'Neutral sidebar, defined by the official styles.',
  table: 'Table with a header row and alternating rows.',
  list: 'Bulleted list with diamond markers.',
  readAloud:
    'Text to read (or paraphrase) to the players: arriving somewhere, a line from a character.',
  image: 'Centered image.',
  pillLabel: 'Inline pill, first half: a short filled label, followed by its value.',
  pillValue: 'Inline pill, second half: the value of the label that precedes it.',
} as const;

/** Les blocs du style Stormlight (`cjs-stormlight`). */
export const STORMLIGHT_BLOCKS: readonly Block[] = [
  block('stormlight', 'chapter-header', ['sl-chapter-header'], 'Chapter header', SENSE.chapter),
  block('stormlight', 'box', ['sl-blue'], 'Blue box', SENSE.blue),
  block('stormlight', 'box', ['sl-red'], 'Red box', SENSE.red),
  block('stormlight', 'box', ['sl-foundry'], 'Foundry box', SENSE.foundry),
  block('stormlight', 'box', ['sl-sidebar'], 'Sidebar', SENSE.sidebar),
  block('stormlight', 'table', ['sl-table'], 'Table', SENSE.table),
  block('stormlight', 'list', ['sl-ul'], 'List', SENSE.list),
  block('stormlight', 'read-aloud', ['sl-ra'], 'Read-aloud box', SENSE.readAloud),
  block(
    'stormlight',
    'portrait',
    ['sl-rp-wrapper'],
    'Character box',
    'Game profile of a non-player character: hexagonal portrait, traits, goal, appearance.',
  ),
  block('stormlight', 'tag', ['sl-pr-b1'], 'Pill label (blue)', SENSE.pillLabel),
  block('stormlight', 'tag', ['sl-pr-b2'], 'Pill value (blue)', SENSE.pillValue),
  block('stormlight', 'tag', ['sl-pr-y1'], 'Pill label (yellow)', SENSE.pillLabel),
  block('stormlight', 'tag', ['sl-pr-y2'], 'Pill value (yellow)', SENSE.pillValue),
  block('stormlight', 'image', ['centered'], 'Centered image', SENSE.image),
];

/** Les blocs du style Mistborn (`cjs-mistborn`). */
export const MISTBORN_BLOCKS: readonly Block[] = [
  block('mistborn', 'chapter-header', ['mb-chapter-header'], 'Chapter header', SENSE.chapter),
  block('mistborn', 'box', ['mb-blue'], 'Blue box', SENSE.blue),
  block('mistborn', 'box', ['mb-red'], 'Red box', SENSE.red),
  block('mistborn', 'box', ['mb-foundry'], 'Foundry box', SENSE.foundry),
  block('mistborn', 'box', ['mb-sidebar'], 'Sidebar', SENSE.sidebar),
  block(
    'mistborn',
    'table',
    ['mb-table'],
    'Table',
    `${SENSE.table} A category cell is inverted (td.inverted).`,
  ),
  block('mistborn', 'list', ['mb-ul'], 'List', SENSE.list),
  block('mistborn', 'read-aloud', ['mb-ra'], 'Read-aloud box', SENSE.readAloud),
  block(
    'mistborn',
    'portrait',
    ['mb-rp-wrapper'],
    'Character box',
    'Game profile of a non-player character: hexagonal portrait, traits, goal, appearance.',
  ),
  block(
    'mistborn',
    'portrait',
    ['mb-legacy-img'],
    'Legacy box',
    'Legacy moment: how to tie the past of one hero to the scene; round portrait.',
  ),
  block(
    'mistborn',
    'portrait',
    ['mb-gilded-img'],
    'Gilded Few box',
    'Resources and tactics of one of the Gilded Few antagonists.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-tsc', 'forward'],
    'Time skip connection (forward)',
    'What, in the first era, matters in the second.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-tsc', 'backward'],
    'Time skip connection (backward)',
    'What, in the second era, comes from the first.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-npc-module'],
    'Adversary module',
    'Additions (features, actions) to graft onto an adversary sheet; one title per section.',
  ),
  block(
    'mistborn',
    'quote',
    ['glyph-quote', 'center'],
    'Epigraph',
    'Quotation from a novel, centered, with its author in a source line.',
  ),
  block('mistborn', 'tag', ['mb-tag-grey'], 'Era tag (grey)', 'Era tag: Era 1.'),
  block('mistborn', 'tag', ['mb-tag-yellow'], 'Era tag (yellow)', 'Era tag: Era 2.'),
  block('mistborn', 'image', ['centered'], 'Centered image', SENSE.image),
];

export const BLOCKS: readonly Block[] = [...STORMLIGHT_BLOCKS, ...MISTBORN_BLOCKS];
