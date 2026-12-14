// Conversion de la forme datée des livres vers la forme sémantique (`blocks.ts`) : fonction pure sur le HTML d'une
// page. Ce qui n'est pas reconnu reste tel quel, et un HTML sans forme datée est rendu au caractère près.
// Structures relevées sur le contenu officiel (balises et classes seulement).
//
// Chaque bloc reconnu prend sa classe commune (`cjs-note`…, #34) à la place de sa classe officielle : sa sortie n'a
// plus de classe officielle, et chaque règle ne reconnaît que des classes officielles (idempotente).

import { BLOCKS, COMMON, RETIRED, toCommonClasses } from './blocks';

const FAMILIES = ['sl', 'mb'] as const;
const both = (name: string) => FAMILIES.map((family) => `${family}-${name}`);

/** Encadrés faits d'un tableau d'une seule colonne : la première rangée est le titre. */
const BOXES = [...both('blue'), ...both('red'), ...both('foundry'), ...both('sidebar'), 'mb-tsc'];
const NPC_MODULE = 'mb-npc-module';
/** Tableaux des encarts de personnage, et ceux dont la classe donne celle du bloc. */
const PORTRAIT_TABLES = [...both('rp-img'), 'mb-legacy-img', 'mb-gilded-img'];
const OWN_CLASS = ['mb-legacy-img', 'mb-gilded-img'];

/** Les classes officielles d'un élément converti remplacées par les classes communes de son bloc. */
function common<T extends Element>(element: T): T {
  toCommonClasses(element);
  return element;
}

const selector = (names: readonly string[], tag = '') =>
  names.map((name) => `${tag}.${name}`).join(', ');

const all = (root: ParentNode, query: string) => [...root.querySelectorAll<HTMLElement>(query)];

const isBlank = (node: Node): boolean =>
  node.nodeType === Node.TEXT_NODE
    ? !node.textContent?.trim()
    : node.nodeType === Node.COMMENT_NODE;

/** Paragraphe vide : ni texte, ni autre élément qu'un saut de ligne. */
const isEmptyParagraph = (element: Element): boolean =>
  element.tagName === 'P' &&
  !element.textContent?.trim() &&
  [...element.children].every((child) => child.tagName === 'BR');

const BLOCK_TAGS = new Set([
  'ADDRESS',
  'BLOCKQUOTE',
  'DIV',
  'DL',
  'FIGURE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HR',
  'IMG',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'UL',
]);

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

/** Les nœuds en blocs : les suites en ligne (texte nu, `span`…) vont dans un `p`, les blancs entre blocs partent. */
function blockify(document: Document, nodes: Iterable<Node>): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  let inline: Node[] = [];
  const flush = () => {
    if (inline.some((node) => !isBlank(node))) {
      const paragraph = document.createElement('p');
      paragraph.append(...inline);
      blocks.push(paragraph);
    }
    inline = [];
  };
  for (const node of [...nodes]) {
    if (isElement(node) && BLOCK_TAGS.has(node.tagName)) {
      flush();
      blocks.push(node);
    } else {
      inline.push(node);
    }
  }
  flush();
  return blocks.filter((block) => !isEmptyParagraph(block));
}

/** Coupe le contenu d'un élément à chaque `br`, les éléments en ligne traversés étant répétés de part et d'autre. */
function splitAtBreaks(element: Element): Node[][] {
  const lines: Node[][] = [[]];
  for (const child of [...element.childNodes]) {
    if (isElement(child) && child.tagName === 'BR') {
      lines.push([]);
    } else if (isElement(child) && child.querySelector('br')) {
      splitAtBreaks(child).forEach((part, index) => {
        if (index > 0) lines.push([]);
        if (!part.length) return;
        const copy = child.cloneNode(false) as Element;
        copy.append(...part);
        lines.at(-1)!.push(copy);
      });
    } else {
      lines.at(-1)!.push(child);
    }
  }
  return lines;
}

const hasContent = (node: Node) =>
  !isBlank(node) &&
  (node.textContent?.trim() !== '' ||
    (isElement(node) && (node.tagName === 'IMG' || node.querySelector('img') !== null)));

const isBreak = (node: Node | undefined): boolean =>
  !!node && isElement(node) && node.tagName === 'BR';

/**
 * Coupe le contenu d'un élément à chaque ligne vide (deux sauts de ligne de suite ou plus), les éléments en ligne
 * traversés étant répétés de part et d'autre ; un saut de ligne seul reste à sa place.
 */
function splitAtBlankLines(element: Element): Node[][] {
  const parts: Node[][] = [[]];
  const children = [...element.childNodes];
  for (let i = 0; i < children.length; i++) {
    const child = children[i]!;
    if (isBreak(child)) {
      let next = i + 1;
      while (next < children.length && isBlank(children[next]!)) next++;
      if (isBreak(children[next])) {
        while (next < children.length && (isBreak(children[next]) || isBlank(children[next]!)))
          next++;
        parts.push([]);
        i = next - 1;
        continue;
      }
    }
    const inner = isElement(child) && child.querySelector('br') ? splitAtBlankLines(child) : [];
    if (inner.length > 1) {
      inner.forEach((part, index) => {
        if (index > 0) parts.push([]);
        if (!part.length) return;
        const copy = child.cloneNode(false) as Element;
        copy.append(...part);
        parts.at(-1)!.push(copy);
      });
    } else {
      parts.at(-1)!.push(child);
    }
  }
  return parts;
}

/** Sans les sauts de ligne ni les blancs du début et de la fin. */
function trimBreaks(nodes: Node[]): Node[] {
  const edge = (node: Node | undefined) => !!node && (isBreak(node) || isBlank(node));
  const trimmed = [...nodes];
  while (edge(trimmed[0])) trimmed.shift();
  while (edge(trimmed.at(-1))) trimmed.pop();
  return trimmed;
}

/** Les morceaux d'un paragraphe en paragraphes ; une image sort de son paragraphe. */
function partsToBlocks(block: HTMLElement, parts: Node[][]): HTMLElement[] {
  return parts.flatMap((line) => {
    const out: HTMLElement[] = [];
    let text: Node[] = [];
    const flush = () => {
      const kept = trimBreaks(text);
      if (kept.some(hasContent)) {
        const paragraph = block.cloneNode(false) as HTMLElement;
        paragraph.append(...kept);
        out.push(paragraph);
      }
      text = [];
    };
    for (const node of line) {
      if (isElement(node) && node.tagName === 'IMG') {
        flush();
        out.push(node);
      } else {
        text.push(node);
      }
    }
    flush();
    return out;
  });
}

/** Une ligne vide sépare deux paragraphes ; un saut de ligne seul reste dans le sien. */
function paragraphsToBlocks(block: HTMLElement): HTMLElement[] {
  if (block.tagName !== 'P') return [block];
  return partsToBlocks(block, splitAtBlankLines(block));
}

/** Une ligne, un paragraphe ; une image sort de son paragraphe. */
function linesToBlocks(block: HTMLElement): HTMLElement[] {
  if (block.tagName !== 'P') return [block];
  const lines = splitAtBreaks(block).filter((line) => line.some(hasContent));
  return lines.flatMap((line) => {
    const out: HTMLElement[] = [];
    let text: Node[] = [];
    const flush = () => {
      if (text.some(hasContent)) {
        const paragraph = block.cloneNode(false) as HTMLElement;
        paragraph.append(...text);
        out.push(paragraph);
      }
      text = [];
    };
    for (const node of line) {
      if (isElement(node) && node.tagName === 'IMG') {
        flush();
        out.push(node);
      } else {
        text.push(node);
      }
    }
    flush();
    return out;
  });
}

/** Les rangées d'un tableau simple, sans `thead`, `caption` ni `colgroup`. */
function rowsOf(table: Element): Element[] | undefined {
  if (table.querySelector(':scope > thead, :scope > caption, :scope > colgroup, :scope > tfoot'))
    return undefined;
  const rows = [...table.querySelectorAll(':scope > tbody > tr, :scope > tr')];
  return rows.length ? rows : undefined;
}

const cellsOf = (row: Element) => [...row.querySelectorAll(':scope > td, :scope > th')];

/** Les cases uniques d'un tableau d'une colonne, ou rien. */
function singleCells(table: Element): Element[] | undefined {
  const cells = rowsOf(table)?.map(cellsOf);
  return cells?.every((row) => row.length === 1) ? cells.map((row) => row[0]!) : undefined;
}

/** Retire `limited`, que le CSS de la forme sémantique n'emploie plus. */
function dropLimited(element: Element): void {
  for (const node of [element, ...element.querySelectorAll('.limited')]) {
    node.classList.remove('limited');
    if (node.getAttribute('class') === '') node.removeAttribute('class');
  }
}

/** Contenu d'une case : des blocs ; un titre de rang 4 devient un sous-titre (le rang 4 est celui de l'encadré). */
function cellContent(document: Document, cell: Element): HTMLElement[] {
  return blockify(document, cell.childNodes).map((block) => {
    dropLimited(block);
    if (block.tagName !== 'H4') return block;
    const heading = document.createElement('h5');
    heading.append(...block.childNodes);
    return heading;
  });
}

/** Le contenu d'un titre, sans le gras qui l'enveloppe. */
function unwrapBold(element: Element): Node[] {
  const nodes = [...element.childNodes].filter((node) => !isBlank(node));
  const [only] = nodes;
  if (nodes.length === 1 && only && isElement(only) && /^(STRONG|B)$/.test(only.tagName))
    return unwrapBold(only);
  return [...element.childNodes];
}

function titleOf(document: Document, nodes: Node[]): HTMLElement {
  const title = document.createElement('h4');
  title.append(...nodes);
  return title;
}

/**
 * Titre (rang 4) et contenu d'une rangée de titre : son premier bloc s'il est un paragraphe ou un titre. Le gras qui
 * l'enveloppe part (le titre est déjà gras), sauf `keepBold` : le gras y a sa couleur (module d'adversaire).
 */
function titleRow(document: Document, cell: Element, keepBold = false): HTMLElement[] {
  const [first, ...rest] = blockify(document, cell.childNodes);
  if (!first) return [];
  if (!/^(P|H[1-6])$/.test(first.tagName)) return [first, ...rest];
  dropLimited(first);
  return [titleOf(document, keepBold ? [...first.childNodes] : unwrapBold(first)), ...rest];
}

/** Un encadré aux classes communes du bloc dont `classes` sont les classes officielles ; rien s'il n'y en a pas. */
function newBox(
  document: Document,
  classes: Iterable<string>,
  content: Node[],
): HTMLElement | undefined {
  const box = document.createElement('div');
  box.className = [...classes].join(' ');
  if (!toCommonClasses(box)) return undefined;
  box.append(...content);
  return box;
}

/** Titre et corps d'un tableau d'une colonne ; rien si le corps est vide (un encart a au moins un paragraphe). */
function titledContent(document: Document, table: Element): HTMLElement[] | undefined {
  const cells = singleCells(table.cloneNode(true) as Element);
  if (!cells) return undefined;
  const [first, ...others] = cells;
  const title = others.length ? titleRow(document, first!) : [];
  const body = (others.length ? others : [first!]).flatMap((cell) => cellContent(document, cell));
  return body.length ? [...title, ...body] : undefined;
}

function convertBoxes(document: Document, root: HTMLElement): void {
  for (const table of all(root, selector(BOXES, 'table'))) {
    const content = titledContent(document, table);
    const box = content && newBox(document, table.classList, content);
    if (box) table.replaceWith(box);
  }
}

/** Module d'adversaire : une rangée à case `th` titre une section, les autres en sont le texte. */
function convertNpcModules(document: Document, root: HTMLElement): void {
  for (const table of all(root, `table.${NPC_MODULE}`)) {
    const rows = rowsOf(table.cloneNode(true) as Element);
    if (!rows) continue;
    const content: HTMLElement[] = [];
    let recognized = true;
    let sections = 0;
    for (const row of rows) {
      const filled = cellsOf(row).filter((cell) => [...cell.childNodes].some(hasContent));
      if (filled.length > 1) recognized = false;
      const [cell] = filled;
      if (!cell) continue;
      if (cell.tagName === 'TH') {
        content.push(...titleRow(document, cell, true));
      } else {
        const body = cellContent(document, cell);
        sections += body.length;
        content.push(...body);
      }
    }
    const box = recognized && sections ? newBox(document, table.classList, content) : undefined;
    if (box) table.replaceWith(box);
  }
}

const PORTRAIT_WRAPPERS = selector(both('rp-wrapper'), 'div');
const IMAGE_CONTAINERS = ':scope > div.hex-img-container, :scope > div.circle-img-container';

/** Le portrait d'un conteneur : son image seule, sans autre contenu ; `null` s'il n'y en a pas. */
function portraitImage(document: Document, wrapper: Element): HTMLImageElement | null | undefined {
  const containers = [...wrapper.querySelectorAll(IMAGE_CONTAINERS)];
  if (!containers.length) return null;
  const images = containers.flatMap((container) => [...container.querySelectorAll('img')]);
  if (containers.length !== 1 || images.length !== 1 || containers[0]!.textContent?.trim())
    return undefined;
  const image = document.createElement('img');
  for (const name of ['src', 'alt']) {
    const value = images[0]!.getAttribute(name);
    if (value) image.setAttribute(name, value);
  }
  return image;
}

function portraitBox(
  document: Document,
  table: Element,
  image: HTMLImageElement | null,
): HTMLElement | undefined {
  const content = titledContent(document, table);
  if (!content) return undefined;
  const own = OWN_CLASS.find((name) => table.classList.contains(name));
  const family = [...table.classList].some((name) => name.startsWith('mb-')) ? 'mb' : 'sl';
  if (image) content.splice(content[0]!.tagName === 'H4' ? 1 : 0, 0, image);
  return newBox(document, [own ?? `${family}-rp-wrapper`], content);
}

/**
 * Un conteneur de personnage sans tableau : s'il n'a qu'un portrait hexagonal, il devient le portrait seul (le bloc
 * sans texte, posé sur ce qui précède) ; s'il n'a ni portrait ni encart, il est retiré et son contenu reste. Un
 * portrait rond, ou un conteneur déjà sémantique (titre ou image en enfant direct), reste tel quel.
 */
function convertWrapperWithoutTable(
  wrapper: HTMLElement,
  image: HTMLImageElement | null | undefined,
): void {
  if (wrapper.querySelector(selector(PORTRAIT_TABLES))) return;
  if (wrapper.querySelector(':scope > h4, :scope > img')) return;
  const others = [...wrapper.childNodes].filter(
    (node) =>
      !isBlank(node) &&
      !(
        isElement(node) &&
        (node.matches(IMAGE_CONTAINERS.replaceAll(':scope > ', '')) || isEmptyParagraph(node))
      ),
  );
  if (image === null) {
    wrapper.replaceWith(...others);
    return;
  }
  if (!image || others.length || !wrapper.querySelector(':scope > div.hex-img-container')) return;
  wrapper.replaceChildren(image);
  wrapper.className = COMMON.character;
}

function convertPortraits(document: Document, root: HTMLElement): void {
  for (const wrapper of all(root, PORTRAIT_WRAPPERS)) {
    const tables = [...wrapper.children].filter(
      (child) => child.tagName === 'TABLE' && child.matches(selector(PORTRAIT_TABLES)),
    );
    const image = portraitImage(document, wrapper);
    if (tables.length === 0) {
      convertWrapperWithoutTable(wrapper, image);
      continue;
    }
    if (tables.length !== 1 || image === undefined) continue;
    const box = portraitBox(document, tables[0]!, image);
    if (!box) continue;
    // Ce qui entoure le tableau dans le conteneur n'est pas dans l'encart : il reste autour du bloc, à sa place,
    // (les paragraphes vides, sans hauteur dans les livres, sont retirés de la page à la fin : #15).
    const nodes = [...wrapper.childNodes].filter(
      (node) =>
        !isBlank(node) &&
        !(isElement(node) && node.matches(IMAGE_CONTAINERS.replaceAll(':scope > ', ''))),
    );
    wrapper.replaceWith(...nodes.map((node) => (node === tables[0] ? box : node)));
  }
  // Tableaux de portrait hors de tout conteneur.
  for (const table of all(root, selector(PORTRAIT_TABLES, 'table'))) {
    if (table.closest(PORTRAIT_WRAPPERS)) continue;
    const box = portraitBox(document, table, null);
    if (box) table.replaceWith(box);
  }
}

/** Remplace le contenu d'un élément et lui donne ses classes communes, sauf si la conversion n'en laisse rien. */
function setContent(element: HTMLElement, blocks: HTMLElement[]): void {
  if (!blocks.length) return;
  element.replaceChildren(...blocks);
  toCommonClasses(element);
}

function convertReadAloud(document: Document, root: HTMLElement): void {
  const query = selector(both('ra'), 'div');
  for (const box of all(root, query)) {
    // Un même encart, ou l'enveloppe d'une page, collé dans l'encart : l'intérieur seul compte.
    for (const inner of all(box, `${query}, div.sl-journal, div.mb-journal`)) {
      const siblings = [...inner.parentElement!.childNodes].filter((node) => node !== inner);
      const repeated =
        inner.className === box.className || /^(sl|mb)-journal$/.test(inner.className);
      if (repeated && siblings.every(isBlank)) inner.replaceWith(...inner.childNodes);
    }
    const clone = box.cloneNode(true) as HTMLElement;
    setContent(box, blockify(document, clone.childNodes).flatMap(paragraphsToBlocks));
  }
}

/**
 * Citation en épigraphe : la citation native (`blockquote`, #37), un paragraphe par ligne. L'épigraphe de la forme
 * sémantique d'avant (`div.cjs-epigraph`, #34) le devient aussi : seul rattrapage, l'élément change avec la classe.
 */
function convertQuotes(document: Document, root: HTMLElement): void {
  for (const box of all(root, 'div.glyph-quote, div.cjs-epigraph')) {
    const quote = document.createElement('blockquote');
    quote.className = box.className;
    quote.classList.remove('cjs-epigraph');
    if (quote.getAttribute('class') === '') quote.removeAttribute('class');
    const clone = box.cloneNode(true) as HTMLElement;
    for (const paragraph of all(clone, ':scope > p')) {
      // L'italique de la citation vient du CSS.
      const nodes = [...paragraph.childNodes].filter((node) => !isBlank(node));
      const [only] = nodes;
      if (nodes.length === 1 && only && isElement(only) && only.tagName === 'EM')
        only.replaceWith(...only.childNodes);
    }
    setContent(quote, blockify(document, clone.childNodes).flatMap(linesToBlocks));
    if (quote.childNodes.length) box.replaceWith(quote);
  }
}

/** La première rangée d'un tableau est son en-tête : cases `th`, attributs gardés. */
function convertTables(document: Document, root: HTMLElement): void {
  for (const table of all(root, selector(both('table'), 'table'))) {
    common(table);
    const [first] = rowsOf(table) ?? [];
    if (!first) continue;
    for (const cell of cellsOf(first)) {
      if (cell.tagName !== 'TD') continue;
      const header = document.createElement('th');
      for (const name of cell.getAttributeNames())
        header.setAttribute(name, cell.getAttribute(name)!);
      header.append(...cell.childNodes);
      cell.replaceWith(header);
    }
  }
}

function convertChapterHeaders(document: Document, root: HTMLElement): void {
  for (const banner of all(root, selector(both('chapter-header'), 'div'))) {
    const text = banner.textContent?.replace(/\s+/g, ' ').trim();
    if (!text || banner.querySelector('img')) continue;
    const title = document.createElement('h1');
    title.className = banner.className;
    common(title);
    title.textContent = text;
    banner.replaceWith(title);
  }
}

/** Une image centrée seule dans son paragraphe est un bloc. */
function convertCenteredImages(root: HTMLElement): void {
  for (const image of all(root, 'p > img.centered')) {
    const paragraph = image.parentElement!;
    if ([...paragraph.childNodes].every((node) => node === image || isBlank(node)))
      paragraph.replaceWith(image);
  }
}

/**
 * Listes à losanges et pastilles : la forme datée est déjà la forme sémantique, seule la classe change, quel que soit
 * l'élément qui la porte (une pastille n'est pas toujours un `span` dans les livres).
 */
/**
 * Élément de liste sans paragraphe (HTML écrit hors de l'éditeur, dont le schéma veut un bloc dans chaque `li`) : ses
 * suites en ligne vont dans un `p`, comme ProseMirror les mettrait, et le texte prend le retrait de la forme des
 * livres. Un `li` qui n'a que des blocs reste tel quel.
 */
function convertListItems(document: Document, root: HTMLElement): void {
  for (const item of all(root, 'li')) {
    const nodes = [...item.childNodes];
    const inline = (node: Node) =>
      !isBlank(node) && !(isElement(node) && BLOCK_TAGS.has(node.tagName));
    if (!nodes.some(inline)) continue;
    item.replaceChildren(...blockify(document, nodes));
  }
}

const RENAMED = BLOCKS.filter((block) => block.kind === 'list' || block.kind === 'tag').map(
  (block) => selector(block.official),
);

function convertClasses(root: HTMLElement): void {
  for (const element of all(root, RENAMED.join(', '))) toCommonClasses(element);
  for (const [old, now] of Object.entries(RETIRED))
    for (const element of all(root, `.${old}`)) element.classList.replace(old, now);
}

/**
 * Les paragraphes vides (« <p></p> », sans rien, pas même un saut de ligne) : sans hauteur dans les livres, mais d'une
 * ligne sous les styles du module, comme dans l'éditeur (#15). Seul dans une case de tableau ou un élément de liste,
 * il reste (le schéma de l'éditeur y veut un bloc), sans hauteur comme dans les livres.
 */
export function removeEmptyParagraphs(root: HTMLElement): void {
  for (const paragraph of root.querySelectorAll('p')) {
    if (paragraph.textContent?.trim() || paragraph.children.length) continue;
    const parent = paragraph.parentElement;
    if (parent?.matches('td, th, li') && parent.children.length === 1) continue;
    paragraph.remove();
  }
}

/** Convertit sur place le contenu d'un élément (forme datée → forme sémantique). */
export function convertElement(root: HTMLElement): void {
  const document = root.ownerDocument;
  const before = root.innerHTML;
  convertPortraits(document, root);
  convertBoxes(document, root);
  convertNpcModules(document, root);
  convertReadAloud(document, root);
  convertQuotes(document, root);
  convertTables(document, root);
  convertChapterHeaders(document, root);
  convertCenteredImages(root);
  convertClasses(root);
  convertListItems(document, root);
  // Seulement dans une page de la forme datée : une page sans rien à convertir reste telle quelle.
  if (root.innerHTML !== before) removeEmptyParagraphs(root);
}

/** La page en forme sémantique ; `html` lui-même s'il n'y a rien à convertir. */
/** Un HTML sans ses paragraphes vides ; tel quel, au caractère près, s'il n'en a pas. */
export function withoutEmptyParagraphs(html: string): string {
  const root = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
  const before = root.innerHTML;
  removeEmptyParagraphs(root);
  return root.innerHTML === before ? html : root.innerHTML;
}

export function convertHtml(html: string): string {
  const document = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const root = document.body;
  const before = root.innerHTML;
  convertElement(root);
  return root.innerHTML === before ? html : root.innerHTML;
}
