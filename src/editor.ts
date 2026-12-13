// Édition d'une page (#15) : la fenêtre de l'éditeur prend le style du journal, et les menus natifs de l'éditeur
// insèrent les gabarits des blocs (Format → Bloc, Format → En ligne, #37). Foundry V13 et V14 ouvrent l'éditeur d'une page de texte dans une fenêtre à part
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

/** Les attributs d'un nœud de l'éditeur, dont la classe gardée de son HTML. */
type NodeAttrs = Record<string, unknown>;

/**
 * La classe qu'un nœud a gardée de son HTML, capturée par le schéma de Foundry : dans `_preserve.class` en V13, dans
 * `classes` en V14 (lu sur les nœuds des deux, sans brancher sur la génération).
 */
export const preservedClass = (attrs: NodeAttrs): string => {
  if (typeof attrs.classes === 'string') return attrs.classes;
  const preserve = attrs._preserve as { class?: unknown } | undefined;
  return typeof preserve?.class === 'string' ? preserve.class : '';
};

/** Les attributs d'un nœud, la classe `name` ajoutée (`on`) ou retirée, là où sa génération de Foundry la garde. */
export function withClass(attrs: NodeAttrs, name: string, on: boolean): NodeAttrs {
  const names = preservedClass(attrs)
    .split(/\s+/)
    .filter((value) => value && value !== name);
  if (on) names.push(name);
  const value = names.join(' ');
  if (typeof attrs.classes === 'string') return { ...attrs, classes: value };
  const preserve = { ...((attrs._preserve as Record<string, unknown> | undefined) ?? {}) };
  if (value) preserve.class = value;
  else delete preserve.class;
  return { ...attrs, _preserve: preserve };
}

/** Ce que le module emploie d'un état de l'éditeur pour changer la classe d'un paragraphe. */
export interface ClassState {
  readonly selection: { readonly from: number; readonly to: number };
  readonly doc: {
    nodesBetween(
      from: number,
      to: number,
      fn: (node: { type: { name: string }; attrs: NodeAttrs }, pos: number) => boolean | void,
    ): void;
  };
  readonly tr: { setNodeMarkup(pos: number, type: undefined, attrs: NodeAttrs): unknown };
}

/**
 * Pose ou retire une classe sur les paragraphes de la sélection (Format → Bloc → Auteur de la citation : `p.source`,
 * #37) : posée si l'un d'eux ne l'a pas, retirée sinon. Aucun paragraphe : la commande ne s'applique pas.
 */
export function toggleParagraphClass(name: string) {
  return (state: ClassState, dispatch?: (tr: never) => void): boolean => {
    const { from, to } = state.selection;
    const paragraphs: { attrs: NodeAttrs; pos: number }[] = [];
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name === 'paragraph') paragraphs.push({ attrs: node.attrs, pos });
    });
    if (!paragraphs.length) return false;
    if (!dispatch) return true;
    const on = paragraphs.some(({ attrs }) => !preservedClass(attrs).split(/\s+/).includes(name));
    const tr = state.tr;
    for (const { attrs, pos } of paragraphs)
      tr.setNodeMarkup(pos, undefined, withClass(attrs, name, on));
    dispatch(tr as never);
    return true;
  };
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
