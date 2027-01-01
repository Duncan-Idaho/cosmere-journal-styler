// @vitest-environment happy-dom
// Banc pixel perfect (#20) : sources, blocs cherchés, correspondance des régions avant et après conversion,
// comparaison d'images, rapport. Exemples à la structure du contenu officiel, avec un texte écrit pour l'essai.
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BLOCKS } from '../src/blocks';
import { convertHtml } from '../src/convert';
import { OFFICIAL_MODULES } from './e2e/content';
import { arbitrate, type Arbitrage } from './e2e/pixel/arbitrages';
import { takeTimings, timed } from './e2e/pixel/timings';
import { comparePng, THRESHOLD, withinThreshold } from './e2e/pixel/compare';
import { buildPage, buildSheet, diffImage, sheetId, zoomBox } from './e2e/pixel/page';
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

  // #37 : titre de chapitre, tableau, liste, épigraphe natifs après conversion.
  it('blocs natifs : l’élément après conversion ; tableaux et listes sans classe des livres aussi', () => {
    const spec = (id: string) => blockSpec(BLOCKS.find((b) => b.id === id)!);
    expect(spec('sl-chapter-header')).toMatchObject({
      dated: { selector: '.sl-chapter-header' },
      semantic: { selector: 'h1' },
    });
    expect(spec('glyph-quote.center')).toMatchObject({
      dated: { selector: '.glyph-quote.center' },
      semantic: { selector: 'blockquote' },
    });
    expect(spec('sl-ul')).toMatchObject({
      dated: { selector: 'ul' },
      semantic: { selector: 'ul' },
    });
    const table = spec('mb-table');
    const html =
      '<table class="mb-table"><tbody><tr><td><p>a</p></td></tr></tbody></table>' +
      '<table><tbody><tr><td><p>b</p></td></tr></tbody></table>' +
      '<table><tbody><tr></tr></tbody></table>' +
      box('mb-blue', 'T', '<p>c</p>');
    expect(findRegions(fragment(html), table.dated)).toHaveLength(2);
    expect(findRegions(fragment(convertHtml(html)), table.semantic)).toHaveLength(2);
  });
});

describe('régions d’un bloc, avant et après conversion', () => {
  const specOf = (id: string, family = id.startsWith('mb-') ? 'mistborn' : 'stormlight') =>
    blockSpecs(family as 'stormlight' | 'mistborn').find((spec) => spec.id === id)!;

  // Une page par famille, comme les sources du banc : après conversion, les deux familles ont les mêmes classes.
  const pages = {
    stormlight: [
      '<div class="sl-ra"><p></p><p>Read.</p></div>',
      '<div class="sl-ra"><div class="sl-ra"><p></p><p>Nested.</p></div></div>',
      box('sl-blue', 'Title', '<p>Text.</p><ul class="sl-ul"><li><p>Item.</p></li></ul>'),
      `<div class="sl-rp-wrapper">${hex('hex')}${box('sl-rp-img', '<strong>N</strong>', '<p class="limited">t</p>')}</div>`,
      `<div class="sl-rp-wrapper">${hex('hex')}${box('sl-rp-img', 'N', '<p>t</p>')}<p></p><h2>Next</h2><p>u</p></div>`,
      box('sl-rp-img', 'Alone', '<p>t</p>'),
      // Portrait seul, sans encart : ni région datée, ni région sémantique.
      `<div class="sl-rp-wrapper">${hex('hex')}</div>`,
      '<div class="sl-rp-wrapper"><h2>Wrapped</h2></div>',
      '<p><img class="centered" src="b.webp"></p>',
    ].join(''),
    mistborn: [
      '<div class="mb-ra"><p></p><p>Read.</p></div>',
      box('mb-blue', 'Title', '<p>Text.</p><ul class="mb-ul"><li><p>Item.</p></li></ul>'),
      `<div class="mb-rp-wrapper">${hex('circle')}${box('mb-legacy-img', 'N', '<p>t</p>')}</div>`,
      `<div class="mb-rp-wrapper">${hex('circle')}${box('mb-rp-img', 'N', '<p>t</p>')}</div>`,
      box('mb-tsc forward', 'Era', '<p>t</p>'),
      '<p><img class="centered" src="b.webp"></p>',
    ].join(''),
  };
  const dated = pages.stormlight + pages.mistborn;

  it.each(BLOCKS.map((block) => [`${block.family} ${block.id}`, block] as const))(
    '%s : autant de régions des deux côtés',
    (_, block) => {
      const spec = blockSpec(block);
      const page = pages[block.family];
      expect(findRegions(fragment(convertHtml(page)), spec.semantic).length).toBe(
        findRegions(fragment(page), spec.dated).length,
      );
    },
  );

  it('après conversion, chaque bloc a sa classe commune', () => {
    const converted = fragment(convertHtml(dated));
    expect(findRegions(converted, specOf('sl-blue').semantic)).toHaveLength(2);
    expect(findRegions(converted, specOf('sl-rp-wrapper').semantic)).toHaveLength(4);
  });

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

  describe('seuil de 8/255 (décision de l’humain, #31)', () => {
    const shifted = (delta: number, count: number) =>
      png(10, 10, (x, y) =>
        y * 10 + x < count ? [255 - delta, 255, 255, 255] : [255, 255, 255, 255],
      );

    it('écart d’au plus 8/255 sur toute l’image, même taille : sous le seuil', () => {
      expect(THRESHOLD).toBe(8);
      expect(withinThreshold(comparePng(png(10, 10), shifted(8, 100)))).toBe(true);
    });

    it('un seul pixel à 9/255 : écart ; la règle du bord (42/255 sur une rangée) est retirée', () => {
      expect(withinThreshold(comparePng(png(10, 10), shifted(9, 1)))).toBe(false);
      const edge = comparePng(png(10, 10), shifted(42, 10));
      expect(edge.strongPixels).toBe(10);
      expect(withinThreshold(edge)).toBe(false);
    });

    it('tailles différentes ou images identiques : pas sous le seuil', () => {
      expect(withinThreshold(comparePng(png(4, 3), png(4, 4)))).toBe(false);
      expect(withinThreshold(comparePng(png(4, 3), png(4, 3)))).toBe(false);
    });
  });
});

describe('arbitrages', () => {
  const ecart: Result = {
    source: 's',
    block: 'sl-rp-wrapper',
    journal: 'p/A',
    page: 6,
    occurrence: 1,
    status: 'ecart',
    differentPixels: 900,
    strongPixels: 600,
    maxDelta: 40,
    sizes: ['600×200', '600×200'],
  };
  const arbitrage: Arbitrage = {
    source: 's',
    block: 'sl-rp-wrapper',
    page: 6,
    occurrence: 1,
    reason: 'filet',
    strongPixels: 600,
    maxDelta: 40,
    sizes: ['600×200', '600×200'],
  };

  it('un écart à la mesure arbitrée passe, avec sa raison', () => {
    const { results, stale } = arbitrate('s', [ecart], [arbitrage]);
    expect(results[0]).toMatchObject({ status: 'arbitre', arbitrage: 'filet' });
    expect(failed(results[0]!)).toBe(false);
    expect(stale).toEqual([]);
  });

  it.each([
    ['pixels', { strongPixels: 601 }],
    ['écart maximal', { maxDelta: 41 }],
    ['taille', { sizes: ['600×200', '600×201'] as [string, string] }],
  ])('mesure changée (%s) : écart, la mesure arbitrée est dite', (_, change) => {
    const { results } = arbitrate('s', [{ ...ecart, ...change }], [arbitrage]);
    expect(results[0]!.status).toBe('ecart');
    expect(results[0]!.arbitrage).toContain('mesure arbitrée changée : 600 > 8/255');
    expect(failed(results[0]!)).toBe(true);
  });

  it('un écart nouveau reste un écart', () => {
    const { results } = arbitrate('s', [{ ...ecart, occurrence: 2 }], [arbitrage]);
    expect(results[0]!.status).toBe('ecart');
    expect(results[0]!.arbitrage).toBeUndefined();
  });

  it('un arbitrage sans écart (corrigé depuis) est signalé ; ceux d’une autre source sont ignorés', () => {
    const other = { ...arbitrage, source: 't' };
    const fixed = { ...ecart, status: 'identique' as const };
    const { results, stale } = arbitrate('s', [fixed], [arbitrage, other]);
    expect(results[0]!.status).toBe('identique');
    expect(stale).toEqual([arbitrage]);
  });

  it('la liste du dépôt : identifiants et nombres seulement, une entrée par capture', async () => {
    const { ARBITRAGES } = await import('./e2e/pixel/arbitrages');
    const keys = ARBITRAGES.map((a) => `${a.source}|${a.block}|${a.page}|${a.occurrence}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of ARBITRAGES) {
      expect(SOURCES.map((source) => source.label)).toContain(a.source);
      expect(BLOCKS.map((block) => block.id)).toContain(a.block);
      // Un écart de taille est rouge quelle que soit la couleur (#15 : capture d'une rangée de plus, image identique).
      if (a.sizes[0] === a.sizes[1]) {
        expect(a.maxDelta).toBeGreaterThan(THRESHOLD);
        expect(a.strongPixels).toBeGreaterThan(0);
      }
      expect(a.reason).toMatch(/#\d+/);
    }
  });
});

describe('page des captures', () => {
  const image = (width: number, height: number, paint?: (x: number, y: number) => number[]) => {
    const out = new PNG({ width, height });
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        out.data.set(paint?.(x, y) ?? [255, 255, 255, 255], (y * width + x) * 4);
    return out;
  };

  it('différence : rouge au-delà de 8/255, orange en deçà, boîte des pixels rouges', () => {
    const other = image(6, 4, (x, y) =>
      x === 1 && y === 1
        ? [200, 255, 255, 255]
        : x === 4
          ? [250, 255, 255, 255]
          : [255, 255, 255, 255],
    );
    const { image: diff, strong } = diffImage(image(6, 4), other);
    const at = (x: number, y: number) => [
      ...diff.data.subarray((y * 6 + x) * 4, (y * 6 + x) * 4 + 4),
    ];
    expect(at(1, 1)).toEqual([220, 0, 0, 255]);
    expect(at(4, 0)).toEqual([255, 150, 0, 255]);
    expect(at(0, 0)).toEqual([255, 255, 255, 255]);
    expect(strong).toEqual({ left: 1, top: 1, right: 1, bottom: 1 });
  });

  it('tailles différentes : ce qui dépasse est rouge', () => {
    const { image: diff, strong } = diffImage(image(4, 3), image(4, 4));
    expect(diff.height).toBe(4);
    expect(strong).toEqual({ left: 0, top: 3, right: 3, bottom: 3 });
  });

  it('zone grossie : la boîte des pixels rouges et une marge, si elle tient', () => {
    const red = (cells: (x: number, y: number) => boolean, w = 600, h = 200) =>
      diffImage(
        image(w, h),
        image(w, h, (x, y) => (cells(x, y) ? [0, 0, 0, 255] : [255, 255, 255, 255])),
      ).image;
    expect(zoomBox(red((x, y) => y === 10 && x >= 10 && x <= 12))).toEqual({
      left: 6,
      top: 6,
      width: 11,
      height: 9,
    });
    expect(zoomBox(red(() => false))).toBeNull();
  });

  it('zone grossie : sinon le carré de 80 qui en contient le plus', () => {
    // Un pixel isolé en haut à gauche, une rangée pleine en bas : le carré va sur la rangée.
    const diff = diffImage(
      image(300, 200),
      image(300, 200, (x, y) =>
        (x === 0 && y === 0) || y === 199 ? [0, 0, 0, 255] : [255, 255, 255, 255],
      ),
    ).image;
    expect(zoomBox(diff)).toEqual({ left: 0, top: 120, width: 80, height: 80 });
  });

  it('fiche d’une capture : seule, avec sa légende et ses trois images', () => {
    const result: Result = {
      source: 'cosmere-rpg.starter-rules',
      block: 'sl-foundry',
      journal: 'p/A',
      page: 3,
      occurrence: 1,
      status: 'ecart',
      differentPixels: 4,
      strongPixels: 4,
      maxDelta: 255,
      sizes: ['2×2', '2×2'],
    };
    expect(sheetId(result)).toBe('cosmere-rpg-starter-rules-sl-foundry-p3-1');
    const html = buildSheet({
      result,
      official: image(2, 2),
      compared: image(2, 2, () => [0, 0, 0, 255]),
    });
    expect(html).toContain('<title>Fiche cosmere-rpg-starter-rules-sl-foundry-p3-1</title>');
    expect(html).toContain('au-delà de 8/255');
    expect(html.match(/<section /g)).toHaveLength(1);
    expect(html.match(/<img /g)).toHaveLength(6);
  });

  it('en tête les écarts non arbitrés, puis les introuvables, puis les arbitrés, chacun avec ses trois images', () => {
    const base = {
      source: 's',
      journal: 'p/A',
      page: 1,
      differentPixels: 1,
      strongPixels: 1,
      maxDelta: 55,
      sizes: ['2×2', '2×2'] as [string, string],
    };
    const html = buildPage(
      [
        {
          result: {
            ...base,
            block: 'sl-green',
            occurrence: 1,
            status: 'arbitre',
            arbitrage: 'vu, #31',
          },
          official: image(2, 2),
          compared: image(2, 2, () => [0, 0, 0, 255]),
        },
        {
          result: { ...base, block: 'sl-blue', occurrence: 2, status: 'ecart' },
          official: image(2, 2),
          compared: image(2, 2, () => [0, 0, 0, 255]),
        },
        { result: { ...base, block: 'sl-ra', occurrence: 1, status: 'identique' } },
      ],
      ['s sl-red p1 #1'],
    );
    const order = [
      'Écarts non arbitrés',
      'sl-blue',
      'introuvables',
      's sl-red p1 #1',
      'Écarts arbitrés',
      'sl-green',
    ];
    const positions = order.map((text) => html.indexOf(text));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).not.toContain('sl-ra');
    // Officiel, notre style, différence, puis les trois grossis : par écart.
    expect(html.match(/<img /g)).toHaveLength(12);
    expect(html).toContain('vu, #31');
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
    {
      source: 's',
      block: 'sl-blue',
      journal: 'p/A',
      page: 4,
      occurrence: 1,
      status: 'arbitre',
      differentPixels: 30,
      strongPixels: 20,
      maxDelta: 40,
      sizes: ['10×5', '10×5'],
      arbitrage: 'filet, #31',
    },
  ];

  it('par bloc : captures, identiques, arrondis, arbitrés, écarts ; puis chaque capture', () => {
    const report = formatReport('s', results, ['sl-red'], ['s sl-blue p9 #1']);
    expect(report).toContain('| sl-blue | 4 | 1 | 1 | 1 | 1 |');
    expect(report).toContain('| sl-ra | 1 | 0 | 0 | 0 | 1 |');
    expect(report).toContain(
      'sl-blue — p/A p4 #1 : arbitré (filet, #31), 30 pixel(s), 20 > 8/255 (au plus 40/255), 10×5 → 10×5',
    );
    expect(report).toContain('Arbitrages introuvables');
    expect(report).toContain('- s sl-blue p9 #1');
    expect(report).toContain('sl-blue — p/A p3 #1 : arrondi, 12 pixel(s) (au plus 2/255), 10×5');
    expect(report).toContain(
      'sl-blue — p/A p2 #1 : écart de 7 pixel(s) (au plus 3/255), 10×5 → 10×6',
    );
    expect(report).toContain('sl-ra — p/B p1 #1 : structure, 2 occurrence(s)');
    expect(report).toContain('Blocs absents du contenu : sl-red.');
  });

  it('un arrondi et un écart arbitré ne sont pas des échecs, un écart et une structure le sont', () => {
    expect(results.map(failed)).toEqual([false, true, true, false, false]);
  });

  it('dit quand un écart a été repris', () => {
    const retried = { ...results[0]!, attempts: 3 };
    expect(describeResult(retried)).toBe(
      'sl-blue — p/A p1 #1 : identique (10×5, 3 captures de chaque côté)',
    );
  });
});

describe('étapes du banc pixel (#71)', () => {
  it('rend le résultat d’une étape qui répond', async () => {
    await expect(timed('essai', async () => 42)).resolves.toBe(42);
    expect(takeTimings()).toContain('essai');
  });

  it('échoue en nommant l’étape qui ne répond pas', async () => {
    await expect(timed('capture', () => new Promise(() => {}), 10)).rejects.toThrow(
      'étape « capture » sans réponse',
    );
    takeTimings();
  });
});
