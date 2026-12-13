// Forme sémantique de chaque bloc des styles du module (cjs-stormlight, cjs-mistborn) : décision de #14, détail en #18.
//
// Une seule forme par bloc, la même en lecture et en édition : un élément qui porte la classe commune du bloc
// (`cjs-note`, `cjs-read-aloud`…) et un contenu libre fait de blocs (paragraphes, titres, listes, image). Ni paragraphe
// vide, ni tableau pour faire une boîte, ni `limited` : le CSS dessine le cadre, le soleil, le portrait.
//
// Les classes communes sont des thèmes (#34) : sans préfixe de famille, nommées d'après le sens, chacune dessinée par
// les deux styles du module ; c'est la classe du style, sur la fiche, qui décide de l'apparence.
//
// Chaque forme passe le schéma ProseMirror de Foundry V13 sans perte (`common/prosemirror/schema.mjs`) :
// - un `div` ne contient que des blocs (`block+`) : du texte s'y trouve toujours dans un `<p>`, un titre ou une liste ;
// - une image est un bloc : enfant direct du `div`, jamais dans un `<p>` ;
// - une case de tableau et un élément de liste contiennent des blocs : `<td><p>…</p></td>`, `<li><p>…</p></li>` ;
// - les classes posées sur les blocs, les cases et les `span` sont gardées.

/** Famille des livres d'où vient un bloc : celle de ses classes officielles (`sl-`, `mb-`). */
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
  /** Identifiant du bloc dans sa famille : ses classes officielles, jointes par des points (`sl-blue`, `mb-tsc.forward`). */
  id: string;
  family: Family;
  kind: Kind;
  /**
   * Classes de l'élément du bloc, dans l'ordre où elles sont écrites : les classes communes (`cjs-note`) ; aucune pour
   * un bloc natif de l'éditeur (titre de chapitre `h1`, `table`, `ul`, `blockquote`, #37).
   */
  classes: readonly string[];
  /** Le sélecteur de l'élément du bloc, sous sa forme sémantique : ses classes (`.cjs-note`), ou l'élément natif. */
  selector: string;
  /** Classes officielles du bloc dans les livres de sa famille (`sl-blue`), que la conversion remplace. */
  official: readonly string[];
  /** Nom du bloc dans le catalogue (texte du module, en anglais). */
  name: string;
  /** Sens du bloc, relevé sur son usage dans le contenu officiel (#14, « Sens des blocs »). */
  sense: string;
}

/** Image de portrait par défaut : le personnage anonyme de Foundry, en noir (visible sur fond clair, #15), référencé. */
export const DEFAULT_PORTRAIT = 'icons/svg/mystery-man-black.svg';

/** L'attribut `class` d'un élément, précédé d'une espace ; rien sans classe (bloc natif : `h1`, `table`, `ul`…). */
const classAttr = (classes: readonly string[]) =>
  classes.length ? ` class="${classes.join(' ')}"` : '';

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
      if ('list' in item) return list(item.list);
      return `<h5>${item.subheading}</h5>`;
    })
    .join('');
}

function requireContent(content: readonly unknown[], what: string): void {
  // L'éditeur impose au moins un bloc dans un `div` : un encart vide garderait un `<p>` vide.
  if (content.length === 0) throw new Error(`${what} : au moins un paragraphe`);
}

/**
 * En-tête de chapitre : un titre de rang 1, natif, sans classe (#37) ; volutes et trait dessinés par le CSS.
 * `<h1>Titre</h1>`
 */
export function chapterHeader(text: string): string {
  return `<h1>${text}</h1>`;
}

/**
 * Encadré titré (bleu, rouge, Foundry, sidebar, lien entre les ères, module d'adversaire…) : le titre est le premier
 * enfant, un titre de rang 4 (hors de la table des matières dès que la page a des titres de rang 2 ou 3) ; le reste
 * est libre. Plusieurs sections : un titre de rang 4 par section (module d'adversaire).
 * `<div class="cjs-note"><h4>Titre</h4><p>…</p></div>`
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
  return `<div${classAttr(classes)}>${body}</div>`;
}

/**
 * Encart à lire aux joueurs : un ou plusieurs paragraphes, sans paragraphe vide ; un saut de ligne `<br>` reste dans
 * son paragraphe, le CSS met une ligne vide entre deux paragraphes ; le soleil est dessiné par le CSS.
 * `<div class="cjs-read-aloud"><p>…</p><p>…</p></div>`
 */
export function readAloud(classes: readonly string[], content: readonly Flow[]): string {
  requireContent(content, classes.join('.'));
  return `<div${classAttr(classes)}>${flow(content)}</div>`;
}

/**
 * Encart de personnage (fiche de PNJ, mise en avant d'un PJ, antagoniste) : titre de rang 4, puis le portrait (facultatif,
 * image enfant direct du bloc), puis le texte, qui passe à côté du portrait. La forme du portrait (hexagone, cercle)
 * suit la classe du bloc.
 * `<div class="cjs-character"><h4>Nom</h4><img src="…"><p>…</p></div>`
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
  return `<div${classAttr(classes)}><h4>${title}</h4>${img}${flow(content)}</div>`;
}

const cell = (tag: 'th' | 'td', value: Cell) =>
  typeof value === 'string'
    ? `<${tag}><p>${value}</p></${tag}>`
    : `<${tag} class="inverted"><p>${value.inverted}</p></${tag}>`;

/**
 * Tableau natif, sans classe (#37) : une rangée d'en-tête en `th`, des cases à paragraphes. Pas de `thead` : Foundry
 * ne rend éditable qu'un tableau sans `thead` (`schema/tables.mjs`). Case de catégorie : `td.inverted`.
 * `<table><tbody><tr><th><p>…</p></th></tr><tr><td><p>…</p></td></tr></tbody></table>`
 */
export function table({
  header,
  rows,
}: {
  header: readonly Cell[];
  rows: readonly (readonly Cell[])[];
}): string {
  const tr = (cells: string[]) => `<tr>${cells.join('')}</tr>`;
  const body = [
    tr(header.map((value) => cell('th', value))),
    ...rows.map((row) => tr(row.map((value) => cell('td', value)))),
  ];
  return `<table><tbody>${body.join('')}</tbody></table>`;
}

/**
 * Liste à losanges : un `ul` natif, sans classe (#37), chaque élément un paragraphe.
 * `<ul><li><p>…</p></li></ul>`
 */
export function list(items: readonly string[]): string {
  requireContent(items, 'liste');
  return `<ul>${items.map((item) => `<li><p>${item}</p></li>`).join('')}</ul>`;
}

/**
 * Citation en épigraphe : la citation native de l'éditeur (`blockquote`, Format → Bloc → Citation, #37), un
 * paragraphe par ligne (l'italique vient du CSS), l'auteur dans un `p.source` (Format → Bloc → Auteur de la
 * citation). À droite : `blockquote.right`.
 * `<blockquote><p>…</p><p class="source">…</p></blockquote>`
 */
export function quote(
  classes: readonly string[],
  { lines, source }: { lines: readonly string[]; source?: string },
): string {
  requireContent(lines, 'citation');
  const author = source === undefined ? '' : `<p class="source">${source}</p>`;
  return `<blockquote${classAttr(classes)}>${flow(lines)}${author}</blockquote>`;
}

/**
 * Pastille (ère de Mistborn, pastilles de First Step) : un `span` en ligne, dans un paragraphe ou un titre.
 * `<span class="cjs-era-1">Era 1</span>`
 */
export function tag(classes: readonly string[], text: string): string {
  return `<span${classAttr(classes)}>${text}</span>`;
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
  official: readonly string[],
  classes: readonly string[],
  name: string,
  sense: string,
): Block => ({
  id: official.join('.'),
  family,
  kind,
  classes,
  selector: classes.length ? classes.map((name) => `.${name}`).join('') : NATIVE[kind]!,
  official,
  name,
  sense,
});

/**
 * L'élément natif de l'éditeur d'un bloc sans classe (#37) : les thèmes dessinent tout titre de rang 1 en titre de
 * chapitre, tout tableau, toute liste à puces et toute citation en épigraphe.
 */
const NATIVE: Partial<Record<Kind, string>> = {
  'chapter-header': 'h1',
  table: 'table',
  list: 'ul',
  quote: 'blockquote',
};

/**
 * Les classes communes (#34), nommées d'après le sens : une par bloc, sans préfixe de famille, dessinée par chacun des
 * deux styles du module. `img.centered` garde la classe de l'éditeur de Foundry ; titre de chapitre, tableau, liste et
 * épigraphe sont les éléments natifs, sans classe (#37).
 */
export const COMMON = {
  note: 'cjs-note',
  rules: 'cjs-rules',
  foundry: 'cjs-foundry',
  sidebar: 'cjs-sidebar',
  readAloud: 'cjs-read-aloud',
  character: 'cjs-character',
  spotlight: 'cjs-spotlight',
  antagonist: 'cjs-antagonist',
  timeSkipForward: 'cjs-time-skip-forward',
  timeSkipBackward: 'cjs-time-skip-backward',
  adversaryModule: 'cjs-adversary-module',
  era1: 'cjs-era-1',
  era2: 'cjs-era-2',
  pillLabel: 'cjs-pill-label',
  pillValue: 'cjs-pill-value',
  pillLabelAlt: 'cjs-pill-label-alt',
  pillValueAlt: 'cjs-pill-value-alt',
} as const;

/**
 * Classes communes publiées par les v0.3.0-beta puis renommées d'après le sens (#38) : la conversion les remplace,
 * un journal qui en porte est donc encore proposé à la conversion.
 */
export const RETIRED: Readonly<Record<string, string>> = {
  'cjs-legacy': COMMON.spotlight,
  'cjs-gilded': COMMON.antagonist,
};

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
  character:
    'Game profile of a non-player character: hexagonal portrait, traits, goal, appearance.',
  image: 'Centered image.',
  pillLabel: 'Inline pill, first half: a short filled label, followed by its value.',
  pillValue: 'Inline pill, second half: the value of the label that precedes it.',
} as const;

/** Les blocs communs aux deux familles, de la classe officielle `<préfixe>-<nom>` à la classe commune. */
const common = (family: Family): Block[] => {
  const prefix = family === 'stormlight' ? 'sl' : 'mb';
  const of = (kind: Kind, name: string, common: string | undefined, label: string, sense: string) =>
    block(family, kind, [`${prefix}-${name}`], common ? [common] : [], label, sense);
  return [
    of('chapter-header', 'chapter-header', undefined, 'Chapter header', SENSE.chapter),
    of('box', 'blue', COMMON.note, 'Note', SENSE.blue),
    of('box', 'red', COMMON.rules, 'Rules', SENSE.red),
    of('box', 'foundry', COMMON.foundry, 'Foundry box', SENSE.foundry),
    of('box', 'sidebar', COMMON.sidebar, 'Sidebar', SENSE.sidebar),
    of(
      'table',
      'table',
      undefined,
      'Table',
      family === 'mistborn'
        ? `${SENSE.table} A category cell is inverted (td.inverted).`
        : SENSE.table,
    ),
    of('list', 'ul', undefined, 'List', SENSE.list),
    of('read-aloud', 'ra', COMMON.readAloud, 'Read-aloud box', SENSE.readAloud),
    of('portrait', 'rp-wrapper', COMMON.character, 'Character box', SENSE.character),
  ];
};

const centered = (family: Family) =>
  block(family, 'image', ['centered'], ['centered'], 'Centered image', SENSE.image);

/** Les blocs des livres Stormlight, sous leur forme commune. */
export const STORMLIGHT_BLOCKS: readonly Block[] = [
  ...common('stormlight'),
  block('stormlight', 'tag', ['sl-pr-b1'], [COMMON.pillLabel], 'Pill label', SENSE.pillLabel),
  block('stormlight', 'tag', ['sl-pr-b2'], [COMMON.pillValue], 'Pill value', SENSE.pillValue),
  block(
    'stormlight',
    'tag',
    ['sl-pr-y1'],
    [COMMON.pillLabelAlt],
    'Pill label (alternate)',
    SENSE.pillLabel,
  ),
  block(
    'stormlight',
    'tag',
    ['sl-pr-y2'],
    [COMMON.pillValueAlt],
    'Pill value (alternate)',
    SENSE.pillValue,
  ),
  centered('stormlight'),
];

/** Les blocs des livres Mistborn, sous leur forme commune. */
export const MISTBORN_BLOCKS: readonly Block[] = [
  ...common('mistborn'),
  block(
    'mistborn',
    'portrait',
    ['mb-legacy-img'],
    [COMMON.spotlight],
    'Player spotlight box',
    'Spotlight on one player character: how to tie their past (legacy) to the scene; round emblem.',
  ),
  block(
    'mistborn',
    'portrait',
    ['mb-gilded-img'],
    [COMMON.antagonist],
    'Antagonist box',
    'An antagonist for the GM: their tactics in a fight, or their resources.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-tsc', 'forward'],
    [COMMON.timeSkipForward],
    'Time skip connection (forward)',
    'What, in the first era, matters in the second.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-tsc', 'backward'],
    [COMMON.timeSkipBackward],
    'Time skip connection (backward)',
    'What, in the second era, comes from the first.',
  ),
  block(
    'mistborn',
    'box',
    ['mb-npc-module'],
    [COMMON.adversaryModule],
    'Adversary module',
    'Additions (features, actions) to graft onto an adversary sheet; one title per section.',
  ),
  block(
    'mistborn',
    'quote',
    ['glyph-quote', 'center'],
    [],
    'Epigraph',
    'Quotation from a novel, centered, with its author in a source line.',
  ),
  block(
    'mistborn',
    'tag',
    ['mb-tag-grey'],
    [COMMON.era1],
    'Era tag (first era)',
    'Era tag: Era 1.',
  ),
  block(
    'mistborn',
    'tag',
    ['mb-tag-yellow'],
    [COMMON.era2],
    'Era tag (second era)',
    'Era tag: Era 2.',
  ),
  centered('mistborn'),
];

export const BLOCKS: readonly Block[] = [...STORMLIGHT_BLOCKS, ...MISTBORN_BLOCKS];

/** Les classes communes de tous les blocs, chacune une fois : celles que chaque style du module dessine. */
export const COMMON_CLASSES: readonly string[] = [
  ...new Set(BLOCKS.flatMap((candidate) => candidate.classes)),
];

/**
 * Remplace les classes officielles d'un élément par les classes communes de son bloc : le bloc dont toutes les classes
 * officielles sont sur l'élément, le plus précis d'abord (`mb-tsc forward` avant tout autre) ; les autres classes
 * restent (un bloc natif n'en garde aucune). Une citation sans `center` (`glyph-quote right`) devient une épigraphe
 * qui garde son alignement. Rend
 * `false` si aucun bloc ne correspond.
 */
export function toCommonClasses(element: Element): boolean {
  const candidates = [
    ...BLOCKS.filter((candidate) => candidate.official.join() !== 'centered'),
    { official: ['glyph-quote'], classes: [] },
  ].sort((a, b) => b.official.length - a.official.length);
  const found = candidates.find((candidate) =>
    candidate.official.every((name) => element.classList.contains(name)),
  );
  if (!found) return false;
  element.classList.remove(...found.official);
  element.classList.add(...found.classes);
  // Un bloc natif (#37) n'a plus de classe : pas d'attribut vide.
  if (element.getAttribute('class') === '') element.removeAttribute('class');
  return true;
}
