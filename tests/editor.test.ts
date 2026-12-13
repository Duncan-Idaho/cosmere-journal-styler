// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { applyEditorStyle, EDITOR_CLASS, editorDocumentUuid } from '../src/editor';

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
