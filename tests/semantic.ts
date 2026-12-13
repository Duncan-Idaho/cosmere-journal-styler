// Règles de la forme sémantique, vérifiables sans Foundry : une approximation du schéma ProseMirror de Foundry V13
// (`common/prosemirror/schema.mjs`) et des décisions de #14. Le passage réel par le schéma est essayé en e2e.
import { Window } from 'happy-dom';

const BLOCK_TAGS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'IMG',
  'TABLE',
  'DIV',
  'BLOCKQUOTE',
  'HR',
  'DETAILS',
]);

/** Classes que la forme sémantique peut porter, hors de la classe d'un bloc. */
const HELPER_CLASSES = new Set(['source', 'inverted', 'centered', 'right']);

const window = new Window();

export function parse(html: string): HTMLElement {
  const root = window.document.createElement('div');
  root.innerHTML = html;
  return root as unknown as HTMLElement;
}

const describeElement = (el: Element) =>
  `<${el.tagName.toLowerCase()}${el.className ? `.${el.className.split(' ').join('.')}` : ''}>`;

function blockChildren(el: Element, problems: string[]): void {
  if (el.children.length === 0) {
    problems.push(`${describeElement(el)} sans bloc`);
  }
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.textContent?.trim()) {
      problems.push(`${describeElement(el)} : texte hors d'un bloc`);
    }
    if (node.nodeType === 1 && !BLOCK_TAGS.has((node as Element).tagName)) {
      problems.push(
        `${describeElement(el)} : ${describeElement(node as Element)} n'est pas un bloc`,
      );
    }
  }
}

/** Les écarts d'un HTML à la forme sémantique ; vide si tout est en règle. */
export function semanticProblems(html: string, blockClasses: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const root = parse(html);
  blockChildren(root, problems);
  for (const el of Array.from(root.querySelectorAll('*'))) {
    const tagName = el.tagName;
    for (const name of Array.from(el.classList)) {
      if (!blockClasses.has(name) && !HELPER_CLASSES.has(name)) {
        problems.push(`${describeElement(el)} : classe ${name} inconnue`);
      }
    }
    if (tagName === 'P' && el.childNodes.length === 0) problems.push('paragraphe vide');
    if (tagName === 'DIV') blockChildren(el, problems);
    // Section repliable : un titre (`summary`) puis des blocs.
    if (tagName === 'DETAILS') {
      if (el.firstElementChild?.tagName !== 'SUMMARY') {
        problems.push(`${describeElement(el)} sans summary en tête`);
      }
      for (const child of Array.from(el.children).slice(1)) {
        if (!BLOCK_TAGS.has(child.tagName)) {
          problems.push(`${describeElement(el)} : ${describeElement(child)} n'est pas un bloc`);
        }
      }
    }
    if (tagName === 'TD' || tagName === 'TH') blockChildren(el, problems);
    if (tagName === 'LI' && el.firstElementChild?.tagName !== 'P') {
      problems.push(`${describeElement(el)} sans paragraphe en tête`);
    }
    if (tagName === 'IMG' && el.closest('p, h1, h2, h3, h4, h5, h6, li')) {
      problems.push(`image dans ${describeElement(el.parentElement!)}`);
    }
    if (tagName === 'TABLE') {
      // Le tableau est natif, sans classe (#37) : une classe en fait une boîte de la forme datée.
      if (el.classList.length) {
        problems.push(`${describeElement(el)} : tableau qui fait une boîte`);
      }
      if (el.querySelector('thead, tfoot, caption, colgroup')) {
        problems.push(`${describeElement(el)} : tableau complexe, non éditable dans Foundry`);
      }
    }
  }
  return problems;
}
