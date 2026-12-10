// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STYLES } from '../src/styles';

/** La feuille de style telle que le module la livre (`dist/` la copie sans la changer : `build.test.ts`). */
const css = readFileSync('styles/journal-styler.css', 'utf8');

const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
  ([, selectors = '', body = '']) => ({ selectors: selectors.trim(), body }),
);

/** Les déclarations des règles qui visent `element` (ou son pseudo-élément `pseudo`), dans l'ordre. */
function declarations(element: Element, pseudo = ''): string {
  return rules
    .filter(({ selectors }) =>
      selectors.split(/,\s*\n/).some((selector) => {
        const found = /::[a-z-]+$/.exec(selector)?.[0] ?? '';
        let target = selector.slice(0, selector.length - found.length);
        // happy-dom tient pour vide un élément qui ne contient que du texte : `:empty` se vérifie ici.
        if (target.includes(':empty')) {
          if (element.childNodes.length > 0) return false;
          target = target.replace(':empty', '');
        }
        return found === pseudo && element.matches(target);
      }),
    )
    .map(({ body }) => body)
    .join('\n');
}

function box(style: string, html: string): HTMLElement {
  document.body.innerHTML = `
    <div class="sheet journal-entry ${style}">
      <article class="journal-entry-page"><div class="sl-ra">${html}</div></article>
    </div>`;
  return document.querySelector<HTMLElement>('.sl-ra')!;
}

/** Les styles officiels à ornement, avec le module qui fournit l'image (classes relevées par l'issue #4). */
const OFFICIAL = {
  sljb9: 'cosmere-rpg-stormlight-bridge-nine',
  sljfs: 'cosmere-rpg-stormlight-first-step',
  sljsw: 'cosmere-rpg-stormlight-stonewalkers',
  sljstw: 'cosmere-rpg-stormlight-speak-the-words',
  sljaa: 'cosmere-rpg-stormlight-advanced-adversaries',
};
/** Handbook (`sljhb`, partagé avec Scenarios) et World Guide : leur CSS ne dessine pas `.sl-ra`. */
const NO_GLYPH = ['sljsr', 'sljhb', 'sljwg'];

const ids = [
  ...new Set([...STYLES.map((style) => style.id), ...NO_GLYPH, ...Object.keys(OFFICIAL)]),
];

describe.each(ids)('encart sl-ra sous le style %s', (style) => {
  it('masque le premier paragraphe vide, et lui seul', () => {
    const element = box(style, '<p></p><p>texte</p><p></p>');
    const [first, text, last] = element.children;
    expect(declarations(first!)).toMatch(/display:\s*none/);
    expect(declarations(text!)).not.toMatch(/display:\s*none/);
    expect(declarations(last!)).not.toMatch(/display:\s*none/);
  });

  it('dessine la barre décorative par un pseudo-élément', () => {
    expect(declarations(box(style, '<p>texte</p>'), '::before')).toMatch(
      /content:\s*''|content:\s*""/,
    );
  });

  it('donne au texte le même rendu avec ou sans paragraphe vide', () => {
    const withEmpty = declarations(box(style, '<p></p><p>texte</p>').children[1]!);
    const without = declarations(box(style, '<p>texte</p>').children[0]!);
    expect(without).not.toBe('');
    expect(without).toBe(withEmpty);
  });
});

describe('ornement de la barre', () => {
  it.each(Object.entries(OFFICIAL))('%s référence l’image du module %s', (style, moduleId) => {
    expect(declarations(box(style, '<p>texte</p>'), '::before')).toContain(
      `url('../../${moduleId}/assets/journal/ra-glyph.webp')`,
    );
  });

  it.each(NO_GLYPH)('%s n’emprunte aucune image', (style) => {
    expect(declarations(box(style, '<p>texte</p>'), '::before')).not.toContain('url(');
  });

  it('prend l’image de Scenarios pour sljhb quand ce module est actif', () => {
    const element = box('sljhb', '<p>texte</p>');
    document.body.classList.add('cjs-scenarios');
    expect(declarations(element, '::before')).toContain(
      `url('../../cosmere-rpg-stormlight-scenarios/assets/journal/ra-glyph.webp')`,
    );
    document.body.classList.remove('cjs-scenarios');
  });

  it('ne vise rien sans style', () => {
    expect(declarations(box('', '<p></p>').children[0]!)).toBe('');
  });
});
