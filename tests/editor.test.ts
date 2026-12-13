// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  applyEditorStyle,
  EDITOR_CLASS,
  editorDocumentUuid,
  syncTableClasses,
  tableClassPlugin,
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

describe('classes des tableaux dans l’éditeur', () => {
  /** Un document d'un tableau, dessiné comme le fait `prosemirror-tables` (sans la classe). */
  function view(preserve: Record<string, unknown>) {
    document.body.innerHTML =
      '<div class="tableWrapper"><table><tbody></tbody></table></div><p>t</p>';
    const wrapper = document.querySelector('.tableWrapper')!;
    const nodes = [
      { type: { name: 'table' }, attrs: { _preserve: preserve } },
      { type: { name: 'paragraph' }, attrs: {} },
    ];
    return {
      state: {
        doc: {
          descendants: (fn: (node: (typeof nodes)[number], pos: number) => void) =>
            nodes.forEach((n, i) => fn(n, i)),
        },
      },
      nodeDOM: (pos: number) => (pos === 0 ? wrapper : document.querySelector('p')),
    };
  }

  it('pose sur le tableau la classe gardée par son nœud', () => {
    syncTableClasses(view({ class: 'cjs-table' }));
    expect(document.querySelector('table')!.className).toBe('cjs-table');
  });

  it('dans une fenêtre détachée (V14) : la classe est posée sur un tableau d’un autre « realm »', () => {
    // Des nœuds qui ne sont pas des instances des classes de la fenêtre principale : happy-dom partage les siennes
    // d'une fenêtre à l'autre, on les imite par des objets simples.
    const table = { nodeName: 'TABLE', className: '' };
    const wrapper = { nodeName: 'DIV', querySelector: () => table };
    const node = { type: { name: 'table' }, attrs: { _preserve: { class: 'cjs-table' } } };
    syncTableClasses({
      state: { doc: { descendants: (fn) => void fn(node, 0) } },
      nodeDOM: () => wrapper as unknown as Node,
    });
    expect(table.className).toBe('cjs-table');
  });

  it('en V14, la classe est dans `classes`, `_preserve` vide', () => {
    const node = { type: { name: 'table' }, attrs: { _preserve: {}, classes: 'cjs-table' } };
    document.body.innerHTML = '<table></table>';
    const table = document.querySelector('table')!;
    syncTableClasses({
      state: { doc: { descendants: (fn) => void fn(node, 0) } },
      nodeDOM: () => table,
    });
    expect(table.className).toBe('cjs-table');
  });

  it('un tableau sans classe reste sans classe', () => {
    syncTableClasses(view({}));
    expect(document.querySelector('table')!.className).toBe('');
  });

  it('le greffon la pose à la création de la vue et à chaque mise à jour', () => {
    const v = view({ class: 'cjs-table' });
    class Plugin {
      constructor(readonly spec: { view: (view: typeof v) => { update: () => void } }) {}
    }
    const plugin = tableClassPlugin(Plugin as never) as unknown as Plugin;
    const handle = plugin.spec.view(v);
    expect(document.querySelector('table')!.className).toBe('cjs-table');
    document.querySelector('table')!.className = '';
    handle.update();
    expect(document.querySelector('table')!.className).toBe('cjs-table');
  });
});
