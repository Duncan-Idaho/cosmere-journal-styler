// Édition d'une page (#15) : la fenêtre de l'éditeur prend le style du journal, et le menu « Encarts » insère les
// gabarits des blocs. Foundry V13 et V14 ouvrent l'éditeur d'une page de texte dans une fenêtre à part
// (`JournalEntryPageProseMirrorSheet`, `<prose-mirror>`), sans la classe du journal : les feuilles des styles du module
// visent aussi `.sheet.cjs-editor.<style> .editor-content` (le contenu édité), à la même spécificité que la page lue.
import { isModuleStyle } from './conversion';
import { insertHtml, type Insert } from './inserts';

/** Classe de la fenêtre d'édition d'une page d'un journal sous un style du module. */
export const EDITOR_CLASS = 'cjs-editor';

/**
 * Pose sur la fenêtre d'édition d'une page la classe du style du journal, à chaque rendu ; seulement un style du
 * module, le seul dessiné dans l'éditeur. `data-cjs-editor-style` retient le style posé, retiré quand il change.
 */
export function applyEditorStyle(element: HTMLElement, style: string | undefined): void {
  const previous = element.dataset.cjsEditorStyle;
  if (previous !== undefined && previous !== style) {
    element.classList.remove(EDITOR_CLASS, previous);
    delete element.dataset.cjsEditorStyle;
  }
  if (style === undefined || !isModuleStyle(style)) return;
  element.classList.add(EDITOR_CLASS, style);
  element.dataset.cjsEditorStyle = style;
}

/** L'identifiant du document édité : celui de l'élément `<prose-mirror>` qui entoure le contenu (V13 et V14). */
export function editorDocumentUuid(content: Element): string | undefined {
  const element = content.closest<HTMLElement>('prose-mirror');
  return element?.dataset.documentUuid ?? element?.dataset.documentUUID ?? undefined;
}

// Ce que le module emploie de ProseMirror (global `ProseMirror` de Foundry, V13 et V14), sans type publié.
interface PMNode {
  readonly content: { readonly size: number };
  readonly textContent: string;
  readonly isText: boolean;
  readonly nodeSize: number;
  slice(from: number, to: number): unknown;
  nodesBetween(from: number, to: number, fn: (node: PMNode, pos: number) => boolean | void): void;
}

interface PMTransaction {
  readonly doc: PMNode;
  readonly selection: { readonly from: number; readonly to: number };
  readonly mapping: { map(pos: number, assoc?: number): number };
  replaceSelection(slice: unknown): PMTransaction;
  setSelection(selection: unknown): PMTransaction;
  scrollIntoView(): PMTransaction;
}

export interface PMState {
  readonly schema: unknown;
  readonly selection: { readonly from: number; readonly to: number };
  readonly tr: PMTransaction;
}

export interface ProseMirrorApi {
  dom: { parseString(html: string, schema?: unknown): PMNode };
  TextSelection: { create(doc: PMNode, anchor: number, head: number): unknown };
}

export type InsertCommand = (state: PMState, dispatch?: (tr: PMTransaction) => void) => boolean;

/** Le premier texte à remplacer entre deux positions : la plage d'un nœud de texte. */
function firstText(doc: PMNode, from: number, to: number): [number, number] | undefined {
  let found: [number, number] | undefined;
  doc.nodesBetween(from, to, (node, pos) => {
    if (found) return false;
    if (node.isText) found = [pos, pos + node.nodeSize];
  });
  return found;
}

/**
 * La commande d'un gabarit : il est inséré à la place de la sélection (un bloc entre les blocs, une pastille dans le
 * paragraphe), passé par le schéma de l'éditeur, et son premier texte à remplacer est sélectionné.
 */
export function insertCommand(
  insert: Insert,
  { pm, localize }: { pm: ProseMirrorApi; localize: (key: string) => string },
): InsertCommand {
  return (state, dispatch) => {
    if (!dispatch) return true;
    const doc = pm.dom.parseString(insertHtml(insert, localize), state.schema);
    // Une pastille seule est rangée dans un paragraphe par l'analyse : on n'en garde que le contenu.
    const slice = insert.inline
      ? doc.slice(1, doc.content.size - 1)
      : doc.slice(0, doc.content.size);
    const tr = state.tr.replaceSelection(slice);
    const start = tr.mapping.map(state.selection.from, -1);
    const text = firstText(tr.doc, start, tr.selection.to);
    if (text) tr.setSelection(pm.TextSelection.create(tr.doc, text[0], text[1]));
    dispatch(tr.scrollIntoView());
    return true;
  };
}
