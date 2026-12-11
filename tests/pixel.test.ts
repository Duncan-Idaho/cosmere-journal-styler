// @vitest-environment happy-dom
// Banc pixel perfect (#20) : sources, blocs cherchés, correspondance des régions avant et après conversion,
// comparaison d'images, rapport. Exemples à la structure du contenu officiel, avec un texte écrit pour l'essai.
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BLOCKS } from '../src/blocks';
import { convertHtml } from '../src/convert';
import { OFFICIAL_MODULES } from './e2e/content';
import { comparePng, isRounding } from './e2e/pixel/compare';
import {
  blockSpec,
  blockSpecs,
  MISTBORN_MODULES,
  PIXEL_MODULES,
  SOURCES,
  styleOfFamily,
} from './e2e/pixel/content';
import { findRegions } from './e2e/pixel/regions';
import { describeResult, failed, formatReport, type Result } from './e2e/pixel/report';

const fragment = (html: string) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
};

const box = (cls: string, title: string, content: string) =>
  `<table class="${cls}"><tbody><tr><td><p>${title}</p></td></tr><tr><td>${content}</td></tr></tbody></table>`;
const hex = (kind: string) => `<div class="${kind}-img-container"><img src="a.webp" alt="A"></div>`;

describe('sources', () => {
  it('les Starter Rules des deux familles, puis les 8 modules Stormlight et les 4 Mistborn', () => {
    expect(PIXEL_MODULES).toHaveLength(12);
    expect(PIXEL_MODULES).toEqual(
      expect.arrayContaining([...OFFICIAL_MODULES, ...MISTBORN_MODULES]),
    );
    expect(SOURCES.map((source) => source.label).slice(0, 2)).toEqual([
      'cosmere-rpg.starter-rules',
      'cosmere-rpg.mistborn-starter-rules',
    ]);
    expect(SOURCES).toHaveLength(14);
    const mistborn = SOURCES.filter((source) => source.family === 'mistborn').map((s) => s.label);
    expect(mistborn).toEqual(['cosmere-rpg.mistborn-starter-rules', ...MISTBORN_MODULES]);
  });

  it('chaque famille a son style', () => {
    expect(styleOfFamily('stormlight')).toBe('cjs-stormlight');
    expect(styleOfFamily('mistborn')).toBe('cjs-mistborn');
  });

  it('chaque bloc du module est cherché, dans sa famille', () => {
    expect([...blockSpecs('stormlight'), ...blockSpecs('mistborn')].map((spec) => spec.id)).toEqual(
      BLOCKS.map((block) => block.id),
    );
    expect(blockSpec(BLOCKS.find((b) => b.id === 'mb-tsc.forward')!).dated.selector).toBe(
      '.mb-tsc.forward',
    );
  });
});

describe('régions d’un bloc, avant et après conversion', () => {
  const specOf = (id: string, family = id.startsWith('mb-') ? 'mistborn' : 'stormlight') =>
    blockSpecs(family as 'stormlight' | 'mistborn').find((spec) => spec.id === id)!;

  const dated = [
    '<div class="sl-ra"><p></p><p>Read.</p></div>',
    '<div class="sl-ra"><div class="sl-ra"><p></p><p>Nested.</p></div></div>',
    box('sl-blue', 'Title', '<p>Text.</p><ul class="sl-ul"><li><p>Item.</p></li></ul>'),
    `<div class="sl-rp-wrapper">${hex('hex')}${box('sl-rp-img', '<strong>N</strong>', '<p class="limited">t</p>')}</div>`,
    `<div class="sl-rp-wrapper">${hex('hex')}${box('sl-rp-img', 'N', '<p>t</p>')}<p></p><h2>Next</h2><p>u</p></div>`,
    box('sl-rp-img', 'Alone', '<p>t</p>'),
    // Portrait seul, sans encart : ni région datée, ni région sémantique.
    `<div class="sl-rp-wrapper">${hex('hex')}</div>`,
    '<div class="sl-rp-wrapper"><h2>Wrapped</h2></div>',
    `<div class="mb-rp-wrapper">${hex('circle')}${box('mb-legacy-img', 'N', '<p>t</p>')}</div>`,
    `<div class="mb-rp-wrapper">${hex('circle')}${box('mb-rp-img', 'N', '<p>t</p>')}</div>`,
    box('mb-tsc forward', 'Era', '<p>t</p>'),
    '<p><img class="centered" src="b.webp"></p>',
  ].join('');
  const converted = convertHtml(dated);

  it.each(BLOCKS.map((block) => [`${block.family} ${block.id}`, block] as const))(
    '%s : autant de régions des deux côtés',
    (_, block) => {
      const spec = blockSpec(block);
      expect(findRegions(fragment(converted), spec.semantic).length).toBe(
        findRegions(fragment(dated), spec.dated).length,
      );
    },
  );

  it('encart à lire imbriqué : une seule région, l’extérieure', () => {
    const regions = findRegions(fragment(dated), specOf('sl-ra').dated);
    expect(regions).toHaveLength(2);
    expect(regions.every(([element]) => element!.parentElement === null)).toBe(true);
  });

  // Le tableau seul : le conteneur compte aussi ses paragraphes vides (une ligne blanche), que la conversion laisse
  // autour du bloc ; le portrait, qui déborde du tableau, est dans sa boîte de capture.
  it('encart de personnage daté : son tableau', () => {
    const regions = findRegions(fragment(dated), specOf('sl-rp-wrapper').dated);
    expect(regions.map((region) => region.map((element) => element.className))).toEqual([
      ['sl-rp-img'],
      ['sl-rp-img'],
      ['sl-rp-img'],
    ]);
    expect(findRegions(fragment(dated), specOf('mb-legacy-img').dated)).toHaveLength(1);
    expect(findRegions(fragment(dated), specOf('mb-rp-wrapper').dated)).toHaveLength(1);
  });

  it('un conteneur à deux tableaux n’est pas converti : il n’est pas compté', () => {
    const two = `<div class="sl-rp-wrapper">${box('sl-rp-img', 'A', '<p>t</p>')}${box('sl-rp-img', 'B', '<p>t</p>')}</div>`;
    expect(findRegions(fragment(two), specOf('sl-rp-wrapper').dated)).toHaveLength(0);
  });
});

describe('comparaison de captures', () => {
  const png = (width: number, height: number, paint?: (x: number, y: number) => number[]) => {
    const image = new PNG({ width, height });
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const [r, g, b, a] = paint?.(x, y) ?? [255, 255, 255, 255];
        image.data.set([r!, g!, b!, a!], (y * width + x) * 4);
      }
    return PNG.sync.write(image);
  };

  it('identiques', () => {
    expect(comparePng(png(4, 3), png(4, 3))).toEqual({
      identical: true,
      sizes: ['4×3', '4×3'],
      differentPixels: 0,
      maxDelta: 0,
      strongPixels: 0,
    });
  });

  it('un pixel de différence', () => {
    const other = png(4, 3, (x, y) =>
      x === 1 && y === 2 ? [254, 255, 255, 255] : [255, 255, 255, 255],
    );
    expect(comparePng(png(4, 3), other)).toMatchObject({
      identical: false,
      differentPixels: 1,
      maxDelta: 1,
    });
  });

  it('écart maximal : le plus grand écart d’un canal, sur la partie commune', () => {
    const other = png(4, 3, (x, y) =>
      x === 0 && y === 0 ? [250, 255, 200, 255] : [255, 254, 255, 255],
    );
    expect(comparePng(png(4, 3), other).maxDelta).toBe(55);
  });

  it('tailles différentes : la surface qui dépasse compte', () => {
    expect(comparePng(png(4, 3), png(4, 4))).toEqual({
      identical: false,
      sizes: ['4×3', '4×4'],
      differentPixels: 4,
      maxDelta: 0,
      strongPixels: 0,
    });
  });

  describe('arrondi (décision de l’humain, #21)', () => {
    const shifted = (delta: number, count: number) =>
      png(10, 10, (x, y) =>
        y * 10 + x < count ? [255 - delta, 255, 255, 255] : [255, 255, 255, 255],
      );

    it('écart d’au plus 8/255, même taille : arrondi', () => {
      expect(isRounding(comparePng(png(10, 10), shifted(8, 100)))).toBe(true);
    });

    it('jusqu’à 42/255 sur moins d’une rangée et 60 pixels : arrondi (bord du filet)', () => {
      const comparison = comparePng(png(10, 10), shifted(42, 69));
      expect(comparison.strongPixels).toBe(69);
      expect(isRounding(comparison)).toBe(true);
    });

    it('au-delà : écart', () => {
      expect(isRounding(comparePng(png(10, 10), shifted(43, 1)))).toBe(false);
      expect(isRounding(comparePng(png(10, 10), shifted(9, 70)))).toBe(false);
    });

    it('tailles différentes ou images identiques : pas un arrondi', () => {
      expect(isRounding(comparePng(png(4, 3), png(4, 4)))).toBe(false);
      expect(isRounding(comparePng(png(4, 3), png(4, 3)))).toBe(false);
    });
  });
});

describe('rapport', () => {
  const results: Result[] = [
    {
      source: 's',
      block: 'sl-blue',
      journal: 'p/A',
      page: 1,
      occurrence: 1,
      status: 'identique',
      sizes: ['10×5', '10×5'],
    },
    {
      source: 's',
      block: 'sl-blue',
      journal: 'p/A',
      page: 2,
      occurrence: 1,
      status: 'ecart',
      differentPixels: 7,
      maxDelta: 3,
      sizes: ['10×5', '10×6'],
    },
    {
      source: 's',
      block: 'sl-ra',
      journal: 'p/B',
      page: 1,
      occurrence: 1,
      status: 'structure',
      counts: [2, 1],
    },
    {
      source: 's',
      block: 'sl-blue',
      journal: 'p/A',
      page: 3,
      occurrence: 1,
      status: 'arrondi',
      differentPixels: 12,
      maxDelta: 2,
      sizes: ['10×5', '10×5'],
    },
  ];

  it('par bloc : captures, identiques, arrondis, écarts ; puis chaque capture', () => {
    const report = formatReport('s', results, ['sl-red']);
    expect(report).toContain('| sl-blue | 3 | 1 | 1 | 1 |');
    expect(report).toContain('| sl-ra | 1 | 0 | 0 | 1 |');
    expect(report).toContain('sl-blue — p/A p3 #1 : arrondi, 12 pixel(s) (au plus 2/255), 10×5');
    expect(report).toContain(
      'sl-blue — p/A p2 #1 : écart de 7 pixel(s) (au plus 3/255), 10×5 → 10×6',
    );
    expect(report).toContain('sl-ra — p/B p1 #1 : structure, 2 occurrence(s)');
    expect(report).toContain('Blocs absents du contenu : sl-red.');
  });

  it('un arrondi n’est pas un échec, un écart et une structure le sont', () => {
    expect(results.map(failed)).toEqual([false, true, true, false]);
  });

  it('dit quand un écart a été repris', () => {
    const retried = { ...results[0]!, attempts: 3 };
    expect(describeResult(retried)).toBe(
      'sl-blue — p/A p1 #1 : identique (10×5, 3 captures de chaque côté)',
    );
  });
});
