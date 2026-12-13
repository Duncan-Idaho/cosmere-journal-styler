// Conversion d'un journal : ses pages de texte HTML à forme datée, après confirmation, une mise à jour par page.
// La réécriture du HTML est dans `convert.ts`.
import type { HeaderControl } from './control';
import { convertHtml, withoutEmptyParagraphs } from './convert';

/** `CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML` : une page Markdown tire son HTML de sa source, elle reste telle quelle. */
const HTML_FORMAT = 1;

export interface ConvertiblePage {
  type: string;
  text?: { content?: string | null; format?: number };
  canUserModify(user: unknown, action: 'update'): boolean;
  update(changes: { 'text.content': string }): Promise<unknown>;
}

export interface ConvertibleEntry {
  pages: Iterable<ConvertiblePage>;
}

/** Les pages de texte HTML que l'utilisateur peut modifier, et leur HTML. */
function htmlPages(entry: ConvertibleEntry, user: unknown) {
  return [...entry.pages].flatMap((page) => {
    const { content, format } = page.text ?? {};
    if (page.type !== 'text' || !content || (format ?? HTML_FORMAT) !== HTML_FORMAT) return [];
    return page.canUserModify(user, 'update') ? [{ page, content }] : [];
  });
}

/** Les pages à convertir (forme datée) et leur nouveau HTML. */
function datedPages(entry: ConvertibleEntry, user: unknown) {
  return htmlPages(entry, user).flatMap(({ page, content }) => {
    const converted = convertHtml(content);
    return converted === content ? [] : [{ page, converted }];
  });
}

/**
 * Convertit les pages à forme datée du journal ; rend leur nombre. Les paragraphes vides, sans hauteur dans les livres
 * mais d'une ligne sous les styles du module (#15), sont retirés de toutes ses pages, même sans rien d'autre à
 * convertir.
 */
export async function convertJournal(entry: ConvertibleEntry, user: unknown): Promise<number> {
  const dated = datedPages(entry, user).length;
  for (const { page, content } of htmlPages(entry, user)) {
    const converted = withoutEmptyParagraphs(convertHtml(content));
    if (converted !== content) await page.update({ 'text.content': converted });
  }
  return dated;
}

export interface OfferOptions {
  user: unknown;
  /** Fenêtre Oui / Non, avec le nombre de pages concernées ; `null` : fermée. */
  confirm: (pages: number) => Promise<boolean | null>;
  info: (pages: number) => void;
  error: (error: unknown) => void;
}

/** Propose la conversion s'il y a une forme datée ; rend le nombre de pages concernées. */
export async function offerConversion(
  entry: ConvertibleEntry,
  { user, confirm, info, error }: OfferOptions,
): Promise<number> {
  const pages = datedPages(entry, user).length;
  if (!pages || (await confirm(pages)) !== true) return pages;
  try {
    info(await convertJournal(entry, user));
  } catch (reason) {
    error(reason);
  }
  return pages;
}

/** Un style propre au module (`cjs-…`), qui attend la forme sémantique. */
export const isModuleStyle = (style: string | undefined): boolean => !!style?.startsWith('cjs-');

/** Ajoute l'entrée « Convertir » à l'en-tête de la fiche, pour qui peut modifier le journal. */
export function addConvertControl(
  controls: HeaderControl[],
  canEdit: boolean,
  convert: () => void,
): void {
  if (!canEdit) return;
  controls.push({
    icon: 'fa-solid fa-wand-magic-sparkles',
    label: 'cosmere-journal-styler.control.convert',
    action: 'cjsConvert',
    visible: true,
    onClick: () => convert(),
  });
}
