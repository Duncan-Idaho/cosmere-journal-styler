// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  applyEditorStyle,
  EDITOR_CLASS,
  editorDocumentUuid,
  imageDoubleClickPlugin,
  preservedClass,
  rememberMenu,
  toggleParagraphClass,
  withClass,
} from '../src/editor';

/** Fenêtre d'édition d'une page de texte, telle que la rend Foundry V13 (`JournalEntryPageProseMirrorSheet`). */
function editor(): HTMLElement {
  document.body.innerHTML = `
    <form class="application sheet journal-sheet journal-entry-page text">
      <section class="window-content">
        <header class="journal-header"><input class="title" name="name" value="Page"></header>
        <prose-mirror class="journal-page-content editor prosemirror active" data-document-uuid="JournalEntry.a.JournalEntryPage.b">
          <menu class="editor-menu"></menu>
          <div class="editor-content ProseMirror" contenteditable="true"><p>t</p></div>
        </prose-mirror>
      </section>
    </form>`;
  return document.querySelector('form')!;
}

describe('style du journal dans la fenêtre d’édition d’une page', () => {
  it('sous un style du module : la classe du style et celle de l’éditeur, en-tête intact', () => {
    const element = editor();
    applyEditorStyle(element, 'cjs-stormlight');
    expect(element.classList.contains('cjs-stormlight')).toBe(true);
    expect(element.classList.contains(EDITOR_CLASS)).toBe(true);
    expect(element.querySelector('.journal-header input.title')).not.toBeNull();
  });

  it('le style change : l’ancien est retiré', () => {
    const element = editor();
    applyEditorStyle(element, 'cjs-stormlight');
    applyEditorStyle(element, 'cjs-mistborn');
    expect(element.classList.contains('cjs-stormlight')).toBe(false);
    expect(element.classList.contains('cjs-mistborn')).toBe(true);
  });

  it('sous un autre style ou Automatique : rien (leurs feuilles ne visent pas l’éditeur)', () => {
    const element = editor();
    applyEditorStyle(element, 'cjs-mistborn');
    applyEditorStyle(element, 'sljhb');
    expect(element.className).toBe('application sheet journal-sheet journal-entry-page text');
    applyEditorStyle(element, undefined);
    expect(element.className).toBe('application sheet journal-sheet journal-entry-page text');
  });

  it('une classe que Foundry a posée reste', () => {
    const element = editor();
    applyEditorStyle(element, 'cjs-stormlight');
    applyEditorStyle(element, undefined);
    expect(element.classList.contains('text')).toBe(true);
  });
});

describe('document édité', () => {
  it('l’identifiant porté par l’élément <prose-mirror> qui entoure le contenu', () => {
    editor();
    expect(editorDocumentUuid(document.querySelector('.editor-content')!)).toBe(
      'JournalEntry.a.JournalEntryPage.b',
    );
  });

  it('hors d’un élément <prose-mirror> : aucun', () => {
    document.body.innerHTML = '<div class="editor-content"></div>';
    expect(editorDocumentUuid(document.querySelector('.editor-content')!)).toBeUndefined();
  });
});

// Format → Bloc → Auteur de la citation (#37) : `p.source` sur le paragraphe courant, là où Foundry garde la classe.
describe('classe d’un paragraphe dans l’éditeur', () => {
  it('V13 : la classe est dans `_preserve.class`, les autres classes gardées', () => {
    expect(withClass({ _preserve: {} }, 'source', true)).toEqual({
      _preserve: { class: 'source' },
    });
    expect(withClass({ _preserve: { class: 'x', style: 's' } }, 'source', true)).toEqual({
      _preserve: { class: 'x source', style: 's' },
    });
    expect(withClass({ _preserve: { class: 'source' } }, 'source', false)).toEqual({
      _preserve: {},
    });
  });

  it('V14 : la classe est dans `classes`', () => {
    expect(withClass({ classes: '', _preserve: {} }, 'source', true)).toEqual({
      classes: 'source',
      _preserve: {},
    });
    expect(withClass({ classes: 'source x', _preserve: {} }, 'source', false)).toEqual({
      classes: 'x',
      _preserve: {},
    });
    expect(preservedClass({ classes: 'a', _preserve: { class: 'b' } })).toBe('a');
    expect(preservedClass({ _preserve: { class: 'b' } })).toBe('b');
    expect(preservedClass({})).toBe('');
  });

  /** Un état : des paragraphes (et un titre) aux positions 0, 10, 20 ; la sélection de `from` à `to`. */
  function state(classes: string[], from: number, to: number) {
    const nodes = [
      ...classes.map((name, i) => ({
        type: { name: 'paragraph' },
        attrs: { _preserve: name ? { class: name } : {} },
        pos: i * 10,
      })),
      { type: { name: 'heading' }, attrs: { _preserve: {} }, pos: classes.length * 10 },
    ];
    const marked: [number, Record<string, unknown>][] = [];
    const tr = {
      setNodeMarkup: (pos: number, _type: undefined, attrs: Record<string, unknown>) =>
        void marked.push([pos, attrs]),
    };
    return {
      marked,
      state: {
        selection: { from, to },
        doc: {
          nodesBetween: (
            a: number,
            b: number,
            fn: (node: (typeof nodes)[number], pos: number) => void,
          ) => nodes.filter((n) => n.pos + 9 >= a && n.pos <= b).forEach((n) => fn(n, n.pos)),
        },
        tr,
      },
    };
  }

  it('pose la classe sur le paragraphe du curseur', () => {
    const { state: s, marked } = state(['', ''], 12, 12);
    const dispatched: unknown[] = [];
    expect(toggleParagraphClass('source')(s, (tr) => dispatched.push(tr))).toBe(true);
    expect(marked).toEqual([[10, { _preserve: { class: 'source' } }]]);
    expect(dispatched).toHaveLength(1);
  });

  it('la retire si tous les paragraphes de la sélection l’ont ; la pose si l’un ne l’a pas', () => {
    const removed = state(['source', 'source'], 0, 15);
    toggleParagraphClass('source')(removed.state, () => undefined);
    expect(removed.marked.map(([, attrs]) => attrs)).toEqual([
      { _preserve: {} },
      { _preserve: {} },
    ]);
    const added = state(['source', ''], 0, 15);
    toggleParagraphClass('source')(added.state, () => undefined);
    expect(added.marked.map(([, attrs]) => attrs)).toEqual([
      { _preserve: { class: 'source' } },
      { _preserve: { class: 'source' } },
    ]);
  });

  it('hors d’un paragraphe : ne s’applique pas', () => {
    const { state: s, marked } = state([], 0, 0);
    expect(toggleParagraphClass('source')(s, () => undefined)).toBe(false);
    expect(marked).toEqual([]);
  });

  it('sans `dispatch` : dit seulement si elle s’applique', () => {
    const { state: s, marked } = state([''], 0, 0);
    expect(toggleParagraphClass('source')(s)).toBe(true);
    expect(marked).toEqual([]);
  });
});

describe('double clic sur une image de l’éditeur', () => {
  /** Une vue d'un document, son menu (fenêtre « Image » de Foundry) retenu ou non. */
  function setup(remember = true) {
    const dispatched: unknown[] = [];
    const prompts: unknown[] = [];
    const view = {
      state: { doc: { id: 'doc' }, tr: { setSelection: (s: unknown) => ({ selection: s }) } },
      dispatch: (tr: unknown) => dispatched.push(tr),
    };
    const menu = { view, _insertImagePrompt: () => prompts.push(view.state.doc) };
    if (remember) rememberMenu(menu);
    class Plugin {
      constructor(
        readonly spec: { props: { handleDoubleClickOn: (...args: never[]) => boolean } },
      ) {}
    }
    const NodeSelection = { create: (doc: unknown, pos: number) => ({ doc, pos }) };
    const plugin = imageDoubleClickPlugin(Plugin as never, NodeSelection) as unknown as Plugin;
    const dblclick = (type: string, direct = true) =>
      (plugin.spec.props.handleDoubleClickOn as (...args: unknown[]) => boolean)(
        view,
        12,
        { type: { name: type } },
        10,
        new Event('dblclick'),
        direct,
      );
    return { dispatched, prompts, dblclick };
  }

  it('sélectionne l’image et ouvre la fenêtre « Image »', () => {
    const { dispatched, prompts, dblclick } = setup();
    expect(dblclick('image')).toBe(true);
    expect(dispatched).toEqual([{ selection: { doc: { id: 'doc' }, pos: 10 } }]);
    expect(prompts).toHaveLength(1);
  });

  it('ailleurs qu’une image, ou sans menu connu : rien', () => {
    const { prompts, dblclick } = setup();
    expect(dblclick('paragraph')).toBe(false);
    expect(dblclick('image', false)).toBe(false);
    expect(prompts).toHaveLength(0);
    const other = setup(false);
    expect(other.dblclick('image')).toBe(false);
  });
});
