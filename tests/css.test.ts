import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORMLIGHT_BLOCKS } from '../src/blocks';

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

describe('style Cosmere Journal Styler — Stormlight (cjs-stormlight)', () => {
  const source = read('cjs-stormlight.css');
  const css = withoutComments(source);

  it('garde la mention de copyright et la licence MIT du SCSS du système', () => {
    expect(source).toContain('Copyright (c) 2025 The Metalworks');
    expect(source).toContain('Permission is hereby granted, free of charge');
  });

  it('ne s’applique qu’aux fiches qui portent le style', () => {
    for (const selector of topLevelSelectors(css)) {
      if (selector.startsWith('@keyframes')) continue;
      for (const part of selector.split(','))
        expect(part.trim(), selector).toMatch(/^\.sheet\.journal-entry\.cjs-stormlight\b/);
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

  it('le soleil de l’encart jaune vient de la fiche (image d’un module actif), sinon rien', () => {
    expect(css).toMatch(/\.cjs-sl-glyph/);
    expect(css).toMatch(/var\(--cjs-sl-glyph\)/);
  });

  it('décrit chaque bloc Stormlight', () => {
    for (const block of STORMLIGHT_BLOCKS) {
      const selector = block.classes.map((name) => `.${name}`).join('');
      expect(css, block.id).toContain(selector);
    }
  });

  it('style les quatre pastilles de First Step, bleues et ocre', () => {
    for (const name of ['sl-pr-b1', 'sl-pr-b2', 'sl-pr-y1', 'sl-pr-y2'])
      expect(css, name).toContain(`.${name}`);
    expect(css).toContain('--stormlight-journal-pr-blue: #135baa');
    expect(css).toContain('--stormlight-journal-pr-yellow: #a5752b');
  });

  // Aucune tolérance de la forme datée (#14) : ni encadré en tableau, ni paragraphe vide, ni `limited`.
  it('n’est écrit que pour la forme sémantique', () => {
    expect(css).not.toMatch(/\.limited\b/);
    expect(css).not.toMatch(/:empty\b/);
    expect(css).not.toMatch(/\.(hex|circle)-img-container\b/);
    expect(css).not.toMatch(/\.sl-rp-img\b/);
    for (const box of ['sl-blue', 'sl-red', 'sl-foundry', 'sl-sidebar', 'sl-ra', 'sl-rp-wrapper'])
      expect(css).not.toMatch(new RegExp(`\\.${box}[^{,]*\\b(table|tbody|tr|td)\\b`));
  });
});
