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

/**
 * Applique à la fiche d'un journal le style choisi, à chaque rendu (`renderJournalEntrySheet`, après les hooks du
 * système et des modules officiels). `style` absent : Automatique, la fiche reste telle que sans le module.
 *
 * La racine de la fiche garde ses classes d'un rendu à l'autre : `data-cjs-style` retient le style appliqué et
 * `data-cjs-added` dit que sa classe vient du module, pas du système ni d'un module officiel qui l'avait déjà
 * posée. Au retour à Automatique, seule une classe venue du module est retirée.
 */
export function applyStyle(
  element: HTMLElement,
  name: string,
  style: string | undefined,
  knownStyles: readonly string[],
): void {
  const header = element.querySelector('.journal-header');
  const previous = element.dataset.cjsStyle;

  if (style === undefined) {
    if (previous === undefined) return;
    if (element.dataset.cjsAdded !== undefined) element.classList.remove(previous);
    delete element.dataset.cjsStyle;
    delete element.dataset.cjsAdded;
    header?.querySelectorAll(`.${OWN_HEADER}`).forEach((banner) => banner.remove());
    return;
  }

  for (const known of knownStyles) if (known !== style) element.classList.remove(known);
  if (previous !== style) {
    if (element.classList.contains(style)) delete element.dataset.cjsAdded;
    else element.dataset.cjsAdded = '';
  }
  element.classList.add(style);
  element.dataset.cjsStyle = style;

  if (header === null) return;
  for (const child of [...header.children]) {
    if (isChapterHeader(child) || child.matches('input.title')) child.remove();
  }
  header.append(chapterHeader(element.ownerDocument, name));
}
