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
  readonly mapping: {
    readonly maps: readonly {
      forEach(
        fn: (oldStart: number, oldEnd: number, newStart: number, newEnd: number) => void,
      ): void;
    }[];
  };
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
    // La plage insérée, dans le document qui en résulte : celle de l'étape de remplacement (le gabarit peut être
    // posé avant ou après le paragraphe du curseur, qui ne situe donc pas l'insertion).
    let inserted: [number, number] | undefined;
    for (const map of tr.mapping.maps)
      map.forEach((_from, _to, start, end) => (inserted ??= [start, end]));
    const text = inserted && firstText(tr.doc, inserted[0], inserted[1]);
    if (text) tr.setSelection(pm.TextSelection.create(tr.doc, text[0], text[1]));
    dispatch(tr.scrollIntoView());
    return true;
  };
}

/** Ce que le module emploie d'une vue ProseMirror. */
export interface PMView {
  readonly state: {
    readonly doc: {
      descendants(
        fn: (
          node: { type: { name: string }; attrs: Record<string, unknown> },
          pos: number,
        ) => boolean | void,
      ): void;
    };
  };
  nodeDOM(pos: number): Node | null;
}

/**
 * La classe qu'un nœud a gardée de son HTML, capturée par le schéma de Foundry : dans `_preserve.class` en V13, dans
 * `classes` en V14 (lu sur les nœuds des deux, sans brancher sur la génération).
 */
const preservedClass = (attrs: Record<string, unknown>) => {
  const preserve = attrs._preserve as { class?: unknown } | undefined;
  const value = preserve?.class ?? attrs.classes;
  return typeof value === 'string' ? value : '';
};

/**
 * Un tableau est dessiné dans l'éditeur par la vue de `prosemirror-tables` (`div.tableWrapper > table`), qui ne pose
 * pas sa classe : elle est gardée dans le document et à l'enregistrement, mais le thème ne la voit pas. Pose sur chaque
 * `table` de l'éditeur la classe que son nœud a gardée.
 */
export function syncTableClasses(view: PMView): void {
  view.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'table') return;
    const dom = view.nodeDOM(pos);
    // Par `nodeName`, sans `instanceof` : dans une fenêtre détachée (V14), le nœud peut venir d'un autre « realm ».
    const table =
      dom?.nodeName === 'TABLE'
        ? (dom as HTMLTableElement)
        : (dom as Partial<Element> | null)?.querySelector?.(':scope > table');
    const className = preservedClass(node.attrs);
    if (table && table.className !== className) table.className = className;
  });
}

/** Le greffon qui garde les classes des tableaux dans l'éditeur (`ProseMirror.Plugin`, V13 et V14). */
export function tableClassPlugin<Plugin>(
  PluginClass: new (spec: { view: (view: PMView) => { update: () => void } }) => Plugin,
): Plugin {
  return new PluginClass({
    view: (view) => {
      syncTableClasses(view);
      return { update: () => syncTableClasses(view) };
    },
  });
}

/** Ce que le module emploie du menu de l'éditeur (`ProseMirrorMenu`, V13 et V14) : sa vue, sa fenêtre « Image ». */
export interface EditorMenu {
  readonly view: object;
  _insertImagePrompt(): unknown;
}

/** Le menu de chaque éditeur ouvert, par vue : retenu à sa création (`getProseMirrorMenuDropDowns`). */
const menus = new WeakMap<object, EditorMenu>();

export function rememberMenu(menu: EditorMenu): void {
  menus.set(menu.view, menu);
}

interface DoubleClickView {
  readonly state: {
    readonly doc: unknown;
    readonly tr: { setSelection(selection: unknown): unknown };
  };
  dispatch(tr: unknown): void;
}

/**
 * Le double clic sur une image de l'éditeur ouvre la fenêtre « Image » de Foundry (#15), comme le bouton du menu
 * une fois l'image sélectionnée : l'image est sélectionnée, puis la fenêtre s'ouvre, remplie de ses attributs.
 */
export function imageDoubleClickPlugin<Plugin>(
  PluginClass: new (spec: {
    props: {
      handleDoubleClickOn: (
        view: DoubleClickView,
        pos: number,
        node: { type: { name: string } },
        nodePos: number,
        event: Event,
        direct: boolean,
      ) => boolean;
    };
  }) => Plugin,
  NodeSelection: { create(doc: unknown, pos: number): unknown },
): Plugin {
  return new PluginClass({
    props: {
      handleDoubleClickOn: (view, _pos, node, nodePos, _event, direct) => {
        const menu = menus.get(view);
        if (!direct || node.type.name !== 'image' || !menu) return false;
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
        void menu._insertImagePrompt();
        return true;
      },
    },
  });
}
