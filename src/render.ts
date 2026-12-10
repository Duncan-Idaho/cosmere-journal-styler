/** Classe du bandeau de chapitre attendue par le CSS des Starter Rules du système. */
const CHAPTER_HEADER = 'sl-chapter-header';
/** Marque le bandeau posé par le module, pour le distinguer de celui du système. */
const OWN_HEADER = 'cjs-chapter-header';

const isChapterHeader = (element: Element) =>
  [...element.classList].some((name) => name.endsWith('-chapter-header'));

function chapterHeader(document: Document, name: string): HTMLElement {
  const banner = document.createElement('div');
  banner.classList.add(CHAPTER_HEADER, OWN_HEADER);
  const title = document.createElement('div');
  const text = document.createElement('p');
  text.textContent = name.toUpperCase();
  title.append(document.createElement('p'), text, document.createElement('p'));
  const line = document.createElement('div');
  line.append(document.createElement('p'));
  banner.append(title, line);
  return banner;
}

/** Les classes d'un style : l'ancienne version a pu en enregistrer plusieurs, séparées par des espaces. */
const classesOf = (style: string) => style.split(/\s+/).filter(Boolean);

/**
 * Retire ce que le module a posé : son bandeau, et les classes que `data-cjs-added` dit venir de lui. Une classe que
 * le système ou un module officiel avait déjà posée reste.
 */
function removeStyle(element: HTMLElement, header: Element | null): void {
  element.classList.remove(...classesOf(element.dataset.cjsAdded ?? ''));
  delete element.dataset.cjsStyle;
  delete element.dataset.cjsAdded;
  header?.querySelectorAll(`.${OWN_HEADER}`).forEach((banner) => banner.remove());
}

/**
 * Applique à la fiche d'un journal le style choisi, à chaque rendu (`renderJournalEntrySheet`, après les hooks du
 * système et des modules officiels). `style` absent : Automatique, la fiche reste telle que sans le module. Hors de
 * `knownStyles`, seules les classes sont posées : l'en-tête reste tel quel.
 *
 * La racine de la fiche garde ses classes d'un rendu à l'autre : `data-cjs-style` retient le style appliqué et
 * `data-cjs-added` les classes que le module a lui-même ajoutées, les seules à retirer quand le choix change.
 */
export function applyStyle(
  element: HTMLElement,
  name: string,
  style: string | undefined,
  knownStyles: readonly string[],
): void {
  const header = element.querySelector('.journal-header');
  const previous = element.dataset.cjsStyle;
  if (previous !== undefined && previous !== style) removeStyle(element, header);
  if (style === undefined) return;

  const known = knownStyles.includes(style);
  if (known) element.classList.remove(...knownStyles.filter((other) => other !== style));
  const added = new Set(classesOf(element.dataset.cjsAdded ?? ''));
  for (const name of classesOf(style)) if (!element.classList.contains(name)) added.add(name);
  element.classList.add(...classesOf(style));
  element.dataset.cjsStyle = style;
  element.dataset.cjsAdded = [...added].join(' ');

  if (!known || header === null) return;
  for (const child of [...header.children]) {
    if (isChapterHeader(child) || child.matches('input.title')) child.remove();
  }
  header.append(chapterHeader(element.ownerDocument, name));
}

/** Classe et propriété du soleil de l'encart jaune, lues par `styles/cjs-stormlight.css`. */
const GLYPH = 'cjs-sl-glyph';

/**
 * Le soleil de l'encart jaune : `src`, l'adresse de l'image d'un module officiel actif, posée sur la fiche (classe et
 * propriété CSS) ; `undefined` : retirée, l'encart reste une boîte jaune sans image.
 */
export function applyGlyph(element: HTMLElement, src: string | undefined): void {
  if (src === undefined) {
    element.classList.remove(GLYPH);
    element.style.removeProperty(`--${GLYPH}`);
    if (element.getAttribute('style') === '') element.removeAttribute('style');
    return;
  }
  element.classList.add(GLYPH);
  element.style.setProperty(`--${GLYPH}`, `url("${src.replace(/["\\]/g, '\\$&')}")`);
}
