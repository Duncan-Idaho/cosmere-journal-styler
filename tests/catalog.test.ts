import { describe, expect, it, vi } from 'vitest';
import { BLOCKS, MISTBORN_BLOCKS, STORMLIGHT_BLOCKS } from '../src/blocks';
import {
  catalogData,
  catalogPages,
  CATALOG_IMAGE,
  createCatalog,
  example,
  VARIANTS,
} from '../src/catalog';
import { parse, semanticProblems } from './semantic';

const blockClasses = new Set(BLOCKS.flatMap((block) => block.classes));

describe('règles de la forme sémantique (garde du banc)', () => {
  it('repère la forme datée des livres', () => {
    const problems = (html: string) => semanticProblems(html, blockClasses);
    expect(problems('<div class="cjs-read-aloud"><p></p><p>t</p></div>')).toContain(
      'paragraphe vide',
    );
    expect(
      problems('<table class="cjs-note"><tbody><tr><td><p>t</p></td></tr></tbody></table>'),
    ).toEqual(['<table.cjs-note> : tableau qui fait une boîte']);
    expect(problems('<div class="cjs-note"><p class="limited">t</p></div>')).toEqual([
      '<p.limited> : classe limited inconnue',
    ]);
    expect(problems('<div class="cjs-note">texte</div>')).toHaveLength(2);
    expect(problems('<div class="cjs-character"><p><img src="a"></p></div>')).toEqual([
      'image dans <p>',
    ]);
    expect(problems('<ul class="cjs-list"><li>t</li></ul>')).toEqual([
      '<li> sans paragraphe en tête',
    ]);
    expect(problems('<div class="cjs-note"><p>t</p></div>')).toEqual([]);
  });

  it('repère une classe officielle : la forme sémantique n’a que des classes communes', () => {
    expect(semanticProblems('<div class="sl-blue"><p>t</p></div>', blockClasses)).toEqual([
      '<div.sl-blue> : classe sl-blue inconnue',
    ]);
  });
});

describe('exemples du catalogue', () => {
  for (const block of BLOCKS) {
    for (const variant of VARIANTS) {
      it(`${block.family} ${block.id} (${variant}) suit la forme sémantique`, () => {
        const html = example(block, variant);
        expect(semanticProblems(html, blockClasses)).toEqual([]);
        const found = parse(html).querySelector(block.classes.map((name) => `.${name}`).join(''));
        expect(found, 'le bloc porte ses classes').not.toBeNull();
      });
    }
  }

  it('les variantes diffèrent : un paragraphe, plusieurs, un exemple long', () => {
    const block = STORMLIGHT_BLOCKS.find((candidate) => candidate.id === 'sl-ra')!;
    const count = (variant: (typeof VARIANTS)[number]) =>
      parse(example(block, variant)).querySelectorAll('.cjs-read-aloud > p').length;
    expect(count('one')).toBe(1);
    expect(count('several')).toBe(3);
    expect(count('long')).toBeGreaterThan(3);
    expect(parse(example(block, 'long')).querySelector('.cjs-read-aloud > ul')).not.toBeNull();
  });

  it('module d’adversaire : plusieurs sections titrées', () => {
    const block = MISTBORN_BLOCKS.find((candidate) => candidate.id === 'mb-npc-module')!;
    expect(
      parse(example(block, 'several')).querySelectorAll('.cjs-adversary-module > h4'),
    ).toHaveLength(2);
  });

  it('tableau Mistborn : une case de catégorie inversée', () => {
    const block = MISTBORN_BLOCKS.find((candidate) => candidate.id === 'mb-table')!;
    expect(parse(example(block, 'several')).querySelectorAll('td.inverted')).toHaveLength(1);
  });

  it('n’emploie que des images de Foundry, référencées', () => {
    const sources = BLOCKS.flatMap((block) =>
      VARIANTS.flatMap((variant) =>
        Array.from(parse(example(block, variant)).querySelectorAll('img')).map((img) =>
          img.getAttribute('src'),
        ),
      ),
    );
    expect(new Set(sources)).toEqual(new Set(['icons/svg/mystery-man-black.svg', CATALOG_IMAGE]));
  });
});

describe('pages du catalogue', () => {
  const pages = catalogPages();

  it('une page par famille', () => {
    expect(pages.map((page) => [page.name, page.family])).toEqual([
      ['Stormlight', 'stormlight'],
      ['Mistborn', 'mistborn'],
    ]);
  });

  it('chaque page montre chaque bloc de sa famille, sous ses variantes, en forme sémantique', () => {
    for (const page of pages) {
      expect(semanticProblems(page.html, blockClasses)).toEqual([]);
      const root = parse(page.html);
      for (const block of BLOCKS.filter((candidate) => candidate.family === page.family)) {
        const selector = block.classes.map((name) => `.${name}`).join('');
        const expected = block.kind === 'tag' ? 3 : block.kind === 'image' ? 1 : 3;
        expect(
          root.querySelectorAll(selector).length,
          `${page.name} ${block.id}`,
        ).toBeGreaterThanOrEqual(expected);
      }
      // Classes communes seulement : rien d'une famille (`sl-`, `mb-`) dans la page.
      expect(root.querySelector('[class*="sl-"], [class*="mb-"]'), page.name).toBeNull();
    }
  });

  it('les blocs communs aux deux familles portent les mêmes classes d’une page à l’autre', () => {
    const [stormlight, mistborn] = pages.map((page) => parse(page.html));
    for (const block of STORMLIGHT_BLOCKS.filter((candidate) => candidate.kind !== 'tag')) {
      const selector = block.classes.map((name) => `.${name}`).join('');
      expect(stormlight!.querySelector(selector), block.id).not.toBeNull();
      expect(mistborn!.querySelector(selector), block.id).not.toBeNull();
    }
  });

  it('données du journal : pages de texte HTML, dans l’ordre', () => {
    const data = catalogData('Catalog');
    expect(data.name).toBe('Catalog');
    expect(data.pages.map((page) => [page.name, page.type, page.text.format])).toEqual([
      ['Stormlight', 'text', 1],
      ['Mistborn', 'text', 1],
    ]);
    expect(data.pages[0]!.sort).toBeLessThan(data.pages[1]!.sort);
    expect(data.pages[0]!.text.content).toBe(pages[0]!.html);
  });
});

describe('createCatalog', () => {
  it('crée le journal sous son nom traduit et le rend', async () => {
    const create = vi.fn(async (data: { name: string }) => ({ id: 'x', name: data.name }));
    const entry = await createCatalog({ create, localize: (key) => `«${key}»` });
    expect(entry).toEqual({ id: 'x', name: '«cosmere-journal-styler.catalog.name»' });
    expect(create).toHaveBeenCalledOnce();
  });

  it('échoue si Foundry ne crée rien', async () => {
    await expect(
      createCatalog({ create: async () => undefined, localize: (key) => key }),
    ).rejects.toThrow();
  });
});
