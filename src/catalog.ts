// Journal « catalogue » : chaque bloc des deux styles, sous sa forme sémantique, avec un texte écrit pour le module
// (aucun texte des livres). Une page par famille ; chaque bloc avec un paragraphe, plusieurs paragraphes, et un
// exemple long. Créé par `game.modules.get('cosmere-journal-styler').api.createCatalog()`.
import {
  BLOCKS,
  COMMON,
  box,
  centeredImage,
  chapterHeader,
  DEFAULT_PORTRAIT,
  list,
  portrait,
  quote,
  readAloud,
  table,
  tag,
  type Block,
  type Cell,
  type Family,
  type Flow,
} from './blocks';

/** Les trois exemples de chaque bloc. */
export const VARIANTS = ['one', 'several', 'long'] as const;
export type Variant = (typeof VARIANTS)[number];

const VARIANT_TITLES: Record<Variant, string> = {
  one: 'One paragraph',
  several: 'Several paragraphs',
  long: 'Long example',
};

/** Image centrée du catalogue : une icône de Foundry, référencée, jamais copiée. */
export const CATALOG_IMAGE = 'icons/svg/castle.svg';

// Texte du module, écrit pour le catalogue : il décrit le bloc, sans rien reprendre des livres.
const SENTENCES = [
  'This text was written for the catalog of the module; it only shows how the block looks.',
  'A box can hold <strong>bold words</strong>, <em>italic words</em> and several paragraphs without any empty line.',
  'The same markup is used to read the journal and to edit it: what you type is what you see.',
  'Long paragraphs wrap around the picture when there is one, and run under it once it ends.',
  'Each paragraph keeps its own spacing, so the box grows with its content.',
  'Nothing here comes from the books: the words are placeholders that describe the layout.',
];

const sentences = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => SENTENCES[(start + i) % SENTENCES.length]!).join(' ');

/** Paragraphes d'un exemple : un court, trois moyens, ou cinq longs avec une liste au milieu. */
function paragraphs(variant: Variant): Flow[] {
  switch (variant) {
    case 'one':
      return [sentences(0, 1)];
    case 'several':
      return [sentences(1, 1), sentences(2, 2), sentences(4, 1)];
    case 'long':
      return [
        sentences(0, 3),
        sentences(3, 3),
        { list: ['A first item of a list inside the block.', 'A second item, a little longer.'] },
        sentences(1, 4),
        sentences(4, 3),
      ];
  }
}

/** Lignes d'une citation, sans balise : l'italique vient du CSS. */
const quoteLines = (variant: Variant) =>
  ({
    one: ['A short line quoted at the head of a chapter.'],
    several: ['A first line of a quotation,', 'a second line that follows it,', 'and a third.'],
    long: [
      'A long quotation runs over several lines, each one in its own paragraph.',
      'It stays centered on the page and keeps the width of its longest line.',
      'The source line below names the author of the quotation.',
      'Every line here was written for the catalog of the module.',
    ],
  })[variant];

function tableOf(block: Block, variant: Variant): string {
  const inverted = block.family === 'mistborn';
  const header: Cell[] = ['Column', 'Effect'];
  const rows: Cell[][] = {
    one: [['First', sentences(0, 1)]],
    several: [
      ['First', 'A short effect.'],
      ['Second', 'Another effect.'],
      ['Third', 'A third effect.'],
    ],
    long: [
      ['First', sentences(0, 2)],
      ['Second', sentences(2, 2)],
      ['Third', sentences(4, 2)],
      ['Fourth', sentences(1, 3)],
      ['Fifth', sentences(3, 1)],
    ],
  }[variant];
  // Mistborn : une rangée de catégorie, sa première case inversée.
  if (inverted && variant !== 'one')
    rows.splice(1, 0, [{ inverted: 'Category' }, 'Its rows follow.']);
  return table({ header, rows });
}

const listItems = (variant: Variant) =>
  ({
    one: [sentences(0, 1)],
    several: ['A first item.', 'A second item.', 'A third item.'],
    long: [sentences(0, 2), sentences(2, 3), sentences(5, 1), sentences(1, 2), sentences(3, 2)],
  })[variant];

const titled = (variant: Variant, title = 'A titled box') =>
  variant === 'one'
    ? title
    : variant === 'several'
      ? `${title}, several paragraphs`
      : `${title}, long`;

/** Texte d'une pastille : une ère (Mistborn), le libellé ou la valeur d'une pastille Stormlight. */
const tagText = ({ family, id }: Block) =>
  family === 'mistborn' ? 'Era' : id.endsWith('1') ? 'Label' : 'Value';

/** Un exemple d'un bloc : sa forme sémantique remplie du texte du catalogue. */
export function example(block: Block, variant: Variant): string {
  const { classes } = block;
  switch (block.kind) {
    case 'chapter-header':
      return chapterHeader(
        { one: 'Chapter', several: 'A chapter title', long: 'A longer chapter title' }[variant],
      );
    case 'box':
      if (classes[0] === COMMON.adversaryModule && variant !== 'one') {
        // Module d'adversaire : une section par aptitude, chacune son titre.
        return box(classes, [
          { title: 'First feature', content: paragraphs('one') },
          { title: 'Second feature', content: paragraphs(variant === 'long' ? 'long' : 'one') },
        ]);
      }
      return box(classes, [{ title: titled(variant), content: paragraphs(variant) }]);
    case 'read-aloud':
      return readAloud(classes, paragraphs(variant));
    case 'portrait':
      return portrait(classes, {
        title: titled(variant, 'A character'),
        image: DEFAULT_PORTRAIT,
        content: paragraphs(variant),
      });
    case 'table':
      return tableOf(block, variant);
    case 'list':
      return list(listItems(variant));
    case 'quote':
      return quote(classes, {
        lines: quoteLines(variant),
        source: variant === 'one' ? undefined : 'The author of the quotation',
      });
    case 'tag': {
      const pill = tag(classes, tagText(block));
      return {
        one: `<p>${pill} A tag at the start of a paragraph.</p>`,
        several: `<h3>A heading with a tag ${pill}</h3><p>Text after the heading.</p>`,
        long: `<p>${sentences(0, 2)} ${pill} ${sentences(2, 2)}</p>`,
      }[variant];
    }
    case 'image':
      return centeredImage(CATALOG_IMAGE, 'A castle');
  }
}

/** Les exemples d'un bloc, chacun sous un titre de rang 3 qui dit sa variante. */
export function blockSection(block: Block): string {
  const variants: readonly Variant[] = block.kind === 'image' ? ['one'] : VARIANTS;
  // Un bloc natif (#37) n'a pas de classe : son élément.
  const code = `<code>${block.classes.join(' ') || block.selector}</code>`;
  return [
    `<h2>${block.name}</h2>`,
    `<p>${code} — ${block.sense}</p>`,
    ...variants.map((variant) => `<h3>${VARIANT_TITLES[variant]}</h3>${example(block, variant)}`),
  ].join('');
}

export interface CatalogPage {
  name: string;
  family: Family;
  html: string;
}

const FAMILY_NAMES: Record<Family, string> = { stormlight: 'Stormlight', mistborn: 'Mistborn' };

/** Une page par famille, ses blocs dans l'ordre du registre. */
export function catalogPages(blocks: readonly Block[] = BLOCKS): CatalogPage[] {
  return (['stormlight', 'mistborn'] as const).map((family) => ({
    name: FAMILY_NAMES[family],
    family,
    html: blocks
      .filter((block) => block.family === family)
      .map(blockSection)
      .join(''),
  }));
}

/** Format HTML d'une page de texte (`CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML`). */
const HTML_FORMAT = 1;

/** Les données du journal catalogue, prêtes pour `JournalEntry.create`. */
export function catalogData(name: string) {
  return {
    name,
    pages: catalogPages().map((page, index) => ({
      name: page.name,
      type: 'text',
      sort: (index + 1) * 100_000,
      text: { content: page.html, format: HTML_FORMAT },
    })),
  };
}

export interface CatalogDeps<Entry> {
  /** `JournalEntry.create` de Foundry. */
  create(data: ReturnType<typeof catalogData>): Promise<Entry | undefined>;
  localize(key: string): string;
}

/** Crée le journal catalogue et le rend. */
export async function createCatalog<Entry>({
  create,
  localize,
}: CatalogDeps<Entry>): Promise<Entry> {
  const entry = await create(catalogData(localize('cosmere-journal-styler.catalog.name')));
  if (!entry) throw new Error('cosmere-journal-styler | catalogue non créé');
  return entry;
}
