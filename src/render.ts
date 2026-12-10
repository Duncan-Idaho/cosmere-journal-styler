/** Classe du bandeau de chapitre attendue par le CSS des Starter Rules du système. */
const CHAPTER_HEADER = 'sl-chapter-header';
/** Marque le bandeau posé par le module, pour le distinguer de celui du système. */
const OWN_HEADER = 'cjs-chapter-header';

const CHAPTER_HEADER_SUFFIX = '-chapter-header';

const isChapterHeader = (element: Element) =>
  [...element.classList].some((name) => name.endsWith(CHAPTER_HEADER_SUFFIX));

/**
 * Classes posées par le hook du système d'après les bandeaux qu'il a mis dans l'en-tête : `sl-chapter-header` va
 * avec `sljsr`, `mb-chapter-header` avec `mbjsr` (`src/system/hooks/journal.ts` du système, 2.1.0 et 3.1.2).
 */
function systemStyleClasses(header: Element | null): Set<string> {
  const classes = new Set<string>();
  for (const child of header?.children ?? []) {
    for (const name of child.classList) {
      if (name.endsWith(CHAPTER_HEADER_SUFFIX))
        classes.add(`${name.slice(0, -CHAPTER_HEADER_SUFFIX.length)}jsr`);
    }
  }
  return classes;
}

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
 * Applique à la fiche d'un journal le style choisi, à chaque rendu (`renderJournalEntrySheet`, après le hook du
 * système). `style` absent : Automatique, la fiche reste telle que sans le module.
 *
 * La racine de la fiche garde ses classes d'un rendu à l'autre : `data-cjs-style` retient la classe posée par le
 * module, pour la retirer au retour à Automatique, sauf si le système vient de poser la même (son bandeau, non
 * marqué, est dans l'en-tête).
 */
export function applyStyle(
  element: HTMLElement,
  name: string,
  style: string | undefined,
  knownStyles: readonly string[],
): void {
  const header = element.querySelector('.journal-header');

  if (style === undefined) {
    const previous = element.dataset.cjsStyle;
    if (previous === undefined) return;
    delete element.dataset.cjsStyle;
    header?.querySelectorAll(`.${OWN_HEADER}`).forEach((banner) => banner.remove());
    if (!systemStyleClasses(header).has(previous)) element.classList.remove(previous);
    return;
  }

  for (const known of knownStyles) if (known !== style) element.classList.remove(known);
  element.classList.add(style);
  element.dataset.cjsStyle = style;

  if (header === null) return;
  for (const child of [...header.children]) {
    if (isChapterHeader(child) || child.matches('input.title')) child.remove();
  }
  header.append(chapterHeader(element.ownerDocument, name));
}
