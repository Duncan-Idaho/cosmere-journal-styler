import { describe, expect, it } from 'vitest';
import {
  BLOCKS,
  box,
  centeredImage,
  chapterHeader,
  list,
  MISTBORN_BLOCKS,
  portrait,
  quote,
  readAloud,
  STORMLIGHT_BLOCKS,
  table,
  tag,
} from '../src/blocks';

describe('forme sémantique de chaque bloc (HTML de référence)', () => {
  it('en-tête de chapitre : un titre de rang 1 qui porte la classe', () => {
    expect(chapterHeader(['sl-chapter-header'], 'Chapter')).toBe(
      '<h1 class="sl-chapter-header">Chapter</h1>',
    );
  });

  it('encadré : un div, son titre de rang 4 en premier, puis un contenu libre', () => {
    expect(box(['sl-blue'], [{ title: 'Tip', content: ['One.', 'Two.'] }])).toBe(
      '<div class="sl-blue"><h4>Tip</h4><p>One.</p><p>Two.</p></div>',
    );
    expect(box(['sl-red'], [{ content: ['Untitled.'] }])).toBe(
      '<div class="sl-red"><p>Untitled.</p></div>',
    );
  });

  it('encadré à plusieurs sections : un titre par section', () => {
    expect(
      box(
        ['mb-npc-module'],
        [
          { title: 'A', content: ['a.'] },
          { title: 'B', content: ['b.', { list: ['x'] }, { subheading: 'S' }] },
        ],
      ),
    ).toBe(
      '<div class="mb-npc-module"><h4>A</h4><p>a.</p><h4>B</h4><p>b.</p>' +
        '<ul><li><p>x</p></li></ul><h5>S</h5></div>',
    );
  });

  it('lien entre les ères : la classe et son sens', () => {
    expect(box(['mb-tsc', 'forward'], [{ title: 'T', content: ['p.'] }])).toBe(
      '<div class="mb-tsc forward"><h4>T</h4><p>p.</p></div>',
    );
  });

  it('encart à lire : des paragraphes, sans paragraphe vide', () => {
    expect(readAloud(['sl-ra'], ['One.'])).toBe('<div class="sl-ra"><p>One.</p></div>');
    expect(readAloud(['mb-ra'], ['One.', 'Two.'])).toBe(
      '<div class="mb-ra"><p>One.</p><p>Two.</p></div>',
    );
  });

  it('un encart a au moins un paragraphe (l’éditeur en impose un)', () => {
    expect(() => readAloud(['sl-ra'], [])).toThrow();
    expect(() => box(['sl-blue'], [])).toThrow();
    expect(() => box(['sl-blue'], [{ title: 'T', content: [] }])).toThrow();
  });

  it('encart de personnage : titre, portrait enfant direct du bloc, puis texte', () => {
    expect(
      portrait(['sl-rp-wrapper'], { title: 'Name', image: 'a/b.webp', content: ['Trait.'] }),
    ).toBe('<div class="sl-rp-wrapper"><h4>Name</h4><img src="a/b.webp"><p>Trait.</p></div>');
    expect(portrait(['mb-legacy-img'], { title: 'Name', content: ['Text.'] })).toBe(
      '<div class="mb-legacy-img"><h4>Name</h4><p>Text.</p></div>',
    );
    expect(
      portrait(['mb-gilded-img'], { title: 'N', image: 'x".webp', alt: 'A & B', content: ['t'] }),
    ).toBe(
      '<div class="mb-gilded-img"><h4>N</h4><img src="x&quot;.webp" alt="A &amp; B"><p>t</p></div>',
    );
  });

  it('tableau : rangée d’en-tête en th, cases à paragraphes, case de catégorie inversée', () => {
    expect(
      table(['mb-table'], {
        header: ['H1', 'H2'],
        rows: [[{ inverted: 'Cat' }, 'v']],
      }),
    ).toBe(
      '<table class="mb-table"><tbody><tr><th><p>H1</p></th><th><p>H2</p></th></tr>' +
        '<tr><td class="inverted"><p>Cat</p></td><td><p>v</p></td></tr></tbody></table>',
    );
  });

  it('liste : un ul qui porte la classe, un paragraphe par élément', () => {
    expect(list(['sl-ul'], ['a', 'b'])).toBe(
      '<ul class="sl-ul"><li><p>a</p></li><li><p>b</p></li></ul>',
    );
  });

  it('citation : une ligne par paragraphe, l’auteur dans p.source', () => {
    expect(quote(['glyph-quote', 'center'], { lines: ['l1', 'l2'], source: 'S' })).toBe(
      '<div class="glyph-quote center"><p>l1</p><p>l2</p><p class="source">S</p></div>',
    );
  });

  it('pastille d’ère : un span en ligne', () => {
    expect(tag(['mb-tag-yellow'], 'Era 2')).toBe('<span class="mb-tag-yellow">Era 2</span>');
  });

  it('image centrée : un bloc img.centered', () => {
    expect(centeredImage('icons/svg/castle.svg')).toBe(
      '<img class="centered" src="icons/svg/castle.svg">',
    );
  });
});

describe('registre des blocs', () => {
  const ids = (blocks: typeof BLOCKS) => blocks.map((block) => block.id);

  it('Stormlight : tous les blocs du jalon', () => {
    expect(ids(STORMLIGHT_BLOCKS)).toEqual([
      'sl-chapter-header',
      'sl-blue',
      'sl-red',
      'sl-foundry',
      'sl-sidebar',
      'sl-table',
      'sl-ul',
      'sl-ra',
      'sl-rp-wrapper',
      'sl-pr-b1',
      'sl-pr-b2',
      'sl-pr-y1',
      'sl-pr-y2',
      'centered',
    ]);
  });

  it('Mistborn : les équivalents mb-*, puis les blocs propres à Mistborn', () => {
    expect(ids(MISTBORN_BLOCKS)).toEqual([
      'mb-chapter-header',
      'mb-blue',
      'mb-red',
      'mb-foundry',
      'mb-sidebar',
      'mb-table',
      'mb-ul',
      'mb-ra',
      'mb-rp-wrapper',
      'mb-legacy-img',
      'mb-gilded-img',
      'mb-tsc.forward',
      'mb-tsc.backward',
      'mb-npc-module',
      'glyph-quote.center',
      'mb-tag-grey',
      'mb-tag-yellow',
      'centered',
    ]);
  });

  it('a des identifiants uniques dans chaque famille, un nom et un sens', () => {
    for (const blocks of [STORMLIGHT_BLOCKS, MISTBORN_BLOCKS]) {
      expect(new Set(ids(blocks)).size).toBe(blocks.length);
    }
    for (const block of BLOCKS) {
      expect(block.name, block.id).not.toBe('');
      expect(block.sense, block.id).toMatch(/\.$/);
    }
  });

  it('exclut limited', () => {
    const classes = BLOCKS.flatMap((block) => block.classes);
    expect(classes).not.toContain('limited');
  });
});
