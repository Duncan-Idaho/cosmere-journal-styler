import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MISTBORN_BLOCKS, STORMLIGHT_BLOCKS } from '../src/blocks';

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Les feuilles telles que le module les livre (`dist/` les copie sans les changer : `build.test.ts`). */
const read = (file: string) => readFileSync(`styles/${file}`, 'utf8');

/** Les sélecteurs de premier niveau d'une feuille (règles imbriquées comprises sous leur parent). */
function topLevelSelectors(css: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') {
      if (depth === 0) selectors.push(css.slice(start, i).trim());
      depth++;
    } else if (css[i] === '}') {
      depth--;
      if (depth === 0) start = i + 1;
    }
  }
  return selectors;
}

/** Les sélecteurs d'une liste, séparés par les virgules hors parenthèses (`:is(a, b)` reste entier). */
function splitSelectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    else if (list[i] === ')') depth--;
    else if (list[i] === ',' && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  return [...parts, list.slice(start)];
}

describe('feuille de style commune du module', () => {
  const css = withoutComments(read('journal-styler.css'));

  // Décision de l'humain (recette #7) : le module applique les styles existants tels quels, sans les corriger.
  it('ne touche à aucun bloc de contenu des livres (sl-*, mb-*)', () => {
    expect(css).not.toMatch(/\.(sl|mb)-[a-z]/);
  });

  it('ne touche pas aux classes des styles officiels', () => {
    expect(css).not.toMatch(/\.(slj|mbj)[a-z0-9]+/);
  });
});

const FAMILIES = [
  {
    style: 'cjs-stormlight',
    name: 'Stormlight',
    blocks: STORMLIGHT_BLOCKS,
    boxes: ['sl-blue', 'sl-red', 'sl-foundry', 'sl-sidebar', 'sl-ra', 'sl-rp-wrapper'],
    datedTables: ['sl-rp-img'],
  },
  {
    style: 'cjs-mistborn',
    name: 'Mistborn',
    blocks: MISTBORN_BLOCKS,
    boxes: [
      'mb-blue',
      'mb-red',
      'mb-foundry',
      'mb-sidebar',
      'mb-ra',
      'mb-rp-wrapper',
      'mb-legacy-img',
      'mb-gilded-img',
      'mb-tsc',
      'mb-npc-module',
      'glyph-quote',
    ],
    datedTables: ['mb-rp-img'],
  },
] as const;

describe.each(FAMILIES)(
  'style Cosmere Journal Styler — $name ($style)',
  ({ style, blocks, boxes, datedTables }) => {
    const source = read(`${style}.css`);
    const css = withoutComments(source);

    it('est déclaré dans module.json', () => {
      const manifest = JSON.parse(readFileSync('module.json', 'utf8')) as { styles: string[] };
      expect(manifest.styles).toContain(`styles/${style}.css`);
    });

    it('garde la mention de copyright et la licence MIT du SCSS du système', () => {
      expect(source).toContain('Copyright (c) 2025 The Metalworks');
      expect(source).toContain('Permission is hereby granted, free of charge');
    });

    it('ne s’applique qu’aux fiches qui portent le style', () => {
      for (const selector of topLevelSelectors(css)) {
        if (selector.startsWith('@keyframes')) continue;
        for (const part of splitSelectors(selector))
          expect(part.trim(), selector).toMatch(
            new RegExp(`^\\.sheet\\.journal-entry\\.${style}\\b`),
          );
      }
    });

    it('ne touche pas aux classes des styles officiels', () => {
      expect(css).not.toMatch(/\.(slj|mbj)[a-z0-9]+/);
    });

    it('référence les images du système, sans rien d’un module officiel', () => {
      const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)/g)].map((match) => match[1]!);
      expect(urls.length).toBeGreaterThan(0);
      for (const url of urls) {
        if (url.startsWith('data:')) continue;
        expect(url).toMatch(/^\.\.\/\.\.\/\.\.\/(systems\/cosmere-rpg\/assets\/|icons\/)/);
      }
      expect(css).not.toMatch(/modules\//);
    });

    it('décrit chaque bloc de la famille', () => {
      for (const block of blocks) {
        const selector = block.classes.map((name) => `.${name}`).join('');
        expect(css, block.id).toContain(selector);
      }
    });

    // Aucune tolérance de la forme datée (#14) : ni encadré en tableau, ni paragraphe vide, ni `limited`.
    it('n’est écrit que pour la forme sémantique', () => {
      expect(css).not.toMatch(/\.limited\b/);
      expect(css).not.toMatch(/:empty\b/);
      expect(css).not.toMatch(/\.(hex|circle)-img-container\b/);
      for (const table of datedTables) expect(css).not.toMatch(new RegExp(`\\.${table}\\b`));
      for (const box of boxes)
        expect(css).not.toMatch(new RegExp(`\\.${box}[^{,]*\\b(table|tbody|tr|td)\\b`));
    });
  },
);

describe('soleil de l’encart jaune', () => {
  it('Stormlight : image d’un module actif, posée sur la fiche, sinon rien', () => {
    const css = withoutComments(read('cjs-stormlight.css'));
    expect(css).toMatch(/\.cjs-sl-glyph/);
    expect(css).toMatch(/var\(--cjs-sl-glyph\)/);
  });

  it('Mistborn : image du système, référencée', () => {
    const css = withoutComments(read('cjs-mistborn.css'));
    expect(css).toContain('../../../systems/cosmere-rpg/assets/journal/mistborn/ra-glyph.webp');
  });
});

describe('pastilles de First Step (cjs-stormlight)', () => {
  it('style les quatre pastilles, bleues et ocre', () => {
    const css = withoutComments(read('cjs-stormlight.css'));
    for (const name of ['sl-pr-b1', 'sl-pr-b2', 'sl-pr-y1', 'sl-pr-y2'])
      expect(css, name).toContain(`.${name}`);
    expect(css).toContain('--stormlight-journal-pr-blue: #135baa');
    expect(css).toContain('--stormlight-journal-pr-yellow: #a5752b');
  });
});
