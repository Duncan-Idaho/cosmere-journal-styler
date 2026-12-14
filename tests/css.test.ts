import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMON_CLASSES } from '../src/blocks';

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

/** Un sélecteur sur une ligne, tel que l'écrit Prettier sur plusieurs : espaces réduits, aucun dans les parenthèses. */
const normalize = (selector: string) =>
  selector.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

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

/** Les blocs à cadre : aucun n'est dessiné en tableau (forme datée). */
const BOXES = [
  'cjs-note',
  'cjs-rules',
  'cjs-foundry',
  'cjs-sidebar',
  'cjs-read-aloud',
  'cjs-character',
  'cjs-spotlight',
  'cjs-antagonist',
  'cjs-time-skip-forward',
  'cjs-time-skip-backward',
  'cjs-adversary-module',
];

const FAMILIES = [
  {
    style: 'cjs-stormlight',
    name: 'Stormlight',
    header: 'sl-chapter-header',
    datedTables: ['sl-rp-img'],
  },
  {
    style: 'cjs-mistborn',
    name: 'Mistborn',
    header: 'mb-chapter-header',
    datedTables: ['mb-rp-img'],
  },
] as const;

describe.each(FAMILIES)(
  'style Cosmere Journal Styler — $name ($style)',
  ({ style, header, datedTables }) => {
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

    // La fiche du journal, ou la fenêtre d'édition d'une de ses pages (#15) : `.sheet.cjs-editor.<style>`, posée par
    // src/editor.ts. Une règle de page vise aussi le contenu édité, à la même spécificité que la page lue.
    it('ne s’applique qu’aux fiches qui portent le style, et à leur éditeur', () => {
      // La fiche et la fenêtre d'édition (cadre, fond, couleurs), ou la fenêtre d'édition seule (en-tête, #15).
      const sheet = `\\.sheet(:is\\(\\.journal-entry, \\.cjs-editor\\)|\\.cjs-editor)\\.${style}(?![\\w-])`;
      const page = (extra: string) =>
        `:is(.sheet.journal-entry.${style}${extra} .journal-entry-page, .sheet.cjs-editor.${style}${extra} .editor-content)`;
      let pages = 0;
      for (const selector of topLevelSelectors(css)) {
        if (selector.startsWith('@keyframes')) continue;
        for (const part of splitSelectors(selector).map(normalize)) {
          const extra = /^:is\(\.sheet\.journal-entry\.[\w-]+((?:\.cjs-[\w-]+)*) /.exec(part)?.[1];
          if (extra === undefined) expect(part, selector).toMatch(new RegExp(`^${sheet}$`));
          else {
            expect(part.startsWith(page(extra)), part).toBe(true);
            pages++;
          }
        }
      }
      expect(pages).toBeGreaterThan(10);
      expect(normalize(css)).not.toMatch(/\.journal-entry-page(?![\w-])(?!, \.sheet\.cjs-editor)/);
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

    // Un thème (#34) : chaque classe commune est dessinée, quelle que soit la famille des livres d'où vient le bloc.
    it('décrit chaque classe commune, des deux familles', () => {
      for (const name of COMMON_CLASSES)
        expect(css, name).toMatch(new RegExp(`\\.${name}(?![\\w-])`));
    });

    it('dessine la section repliable native', () => {
      expect(css).toMatch(/details \{[\s\S]*?> summary \{/);
    });

    // Seul le bandeau de l'en-tête de la fiche, posé par le module (src/render.ts), garde la classe du système.
    it('n’emploie aucune classe de bloc d’une famille, hors du bandeau de la fiche', () => {
      const classes = new Set(
        [...css.matchAll(/\.((?:sl|mb)-[a-z0-9-]+)/g)].map((match) => match[1]),
      );
      expect([...classes]).toEqual([header]);
      expect(css).not.toMatch(/\.glyph-quote\b|\.(forward|backward|center)\b/);
    });

    // Aucune tolérance de la forme datée (#14) : ni encadré en tableau, ni paragraphe vide, ni `limited`.
    it('n’est écrit que pour la forme sémantique', () => {
      expect(css).not.toMatch(/\.limited\b/);
      // Seule exception : un paragraphe vide garde une ligne, comme dans l'éditeur (#15) ; aucun autre élément vide.
      expect(css.replace(/(^|[\s,(>])p:empty\b/g, '$1p')).not.toMatch(/:empty\b/);
      expect(css).not.toMatch(/\.(hex|circle)-img-container\b/);
      for (const table of datedTables) expect(css).not.toMatch(new RegExp(`\\.${table}\\b`));
      for (const box of BOXES)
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

describe('pastilles de First Step', () => {
  it('Stormlight : bleues et ocre', () => {
    const css = withoutComments(read('cjs-stormlight.css'));
    expect(css).toContain('--stormlight-journal-pr-blue: #135baa');
    expect(css).toContain('--stormlight-journal-pr-yellow: #a5752b');
  });
});

describe.each(FAMILIES)('édition et lecture identiques — $name ($style)', ({ style }) => {
  const css = withoutComments(read(`${style}.css`));

  // L'éditeur donne une ligne à un paragraphe vide (`<br>` de ProseMirror) ; la page lue aussi (#15).
  it('un paragraphe vide garde une ligne', () => {
    expect(css).toMatch(/p:empty\s*\{[^}]*min-height:\s*1lh/);
    // Sauf seul dans une case de tableau ou un élément de liste : la case garde la hauteur des livres.
    expect(css).toMatch(/:not\(td, th, li\) > p:empty\s*\{/);
  });

  // Fenêtre d'édition (#15) : titre au style du titre de page lu, réglages et barre de l'éditeur en panneau sombre.
  it('dessine l’en-tête de la fenêtre d’édition', () => {
    expect(css).toMatch(new RegExp(`\\.sheet\\.cjs-editor\\.${style}\\s*\\{`));
    expect(css).toMatch(/input\.title\s*\{/);
    expect(css).toMatch(/\.page-metadata\s*\{/);
  });
});

describe('encarts à portrait sous Mistborn', () => {
  // Le portrait déborde du bas de l'encart, comme dans les livres : l'encart suivant commence sous lui (#15).
  it('un encart à portrait commence sous le portrait qui déborde du précédent', () => {
    const css = withoutComments(read('cjs-mistborn.css'));
    expect(css).toMatch(
      /:is\(\.cjs-character, \.cjs-spotlight, \.cjs-antagonist\):has\(> img\)[^{]*\{[^}]*clear:\s*right/,
    );
  });
});

// Couleurs décidées par l'humain (#38) : sous Stormlight, la mise en avant d'un PJ en bleu et l'antagoniste en
// bordeaux, pour qu'ils se distinguent de l'encart de personnage (doré) ; sous Mistborn, le rendu des livres.
describe("mise en avant d'un PJ et antagoniste sous Stormlight", () => {
  const css = withoutComments(read('cjs-stormlight.css')).replace(/\s+/g, ' ');
  const header = (cls: string) =>
    css.match(new RegExp(`\\.${cls} \\{[^}]*--cjs-sl-rp-header: ([^;]+);`))?.[1];

  it('cjs-spotlight : bandeau bleu', () => {
    expect(header('cjs-spotlight')).toBe('var(--stormlight-journal-pr-blue)');
  });

  it('cjs-antagonist : bandeau bordeaux', () => {
    expect(header('cjs-antagonist')).toBe('var(--stormlight-journal-me-header)');
  });
});

// Espacement des blocs (#15, idée de l'humain) : la marge qu'apportaient les paragraphes vides des livres, retirés à
// la conversion ; aucune en tête ni en fin de page, ni du côté d'un tableau ou d'une image.
describe.each(FAMILIES)('espacement des blocs — $name ($style)', ({ style }) => {
  const css = withoutComments(read(`${style}.css`)).replace(/\s+/g, ' ');
  const BLOCKS_WITH_MARGIN = [
    'cjs-note',
    'cjs-rules',
    'cjs-foundry',
    'cjs-sidebar',
    'cjs-character',
    'cjs-spotlight',
    'cjs-antagonist',
    'cjs-time-skip-forward',
    'cjs-time-skip-backward',
    'cjs-adversary-module',
    'blockquote',
  ];

  // L'encart à lire, bloc en ligne, n'en a pas : sa ligne donne déjà l'écart des livres.
  it('chaque bloc a 8 px au-dessus et au-dessous, sauf en bord de page et contre un tableau', () => {
    const rule =
      /:is\(([^)]*)\):has\(> :not\(img\)\) \{ margin-top: 8px; margin-bottom: 8px; &:first-child \{ margin-top: 0; \} &:last-child \{ margin-bottom: 0; \} &:has\(\+ table\) \{ margin-bottom: 0; \} table \+ & \{ margin-top: 0; \} \}/.exec(
        css,
      );
    expect(rule, style).not.toBeNull();
    const classes = rule![1]!.split(',').map((name) => name.trim().replace(/^\./, ''));
    expect(classes.sort()).toEqual([...BLOCKS_WITH_MARGIN].sort());
  });
});

describe.each(FAMILIES)('encart à lire contre une image — $name ($style)', ({ style }) => {
  it('garde l’écart du paragraphe vide des livres', () => {
    const css = withoutComments(read(`${style}.css`)).replace(/\s+/g, ' ');
    expect(css).toMatch(
      /\.cjs-read-aloud \{ &:has\(\+ img\) \{ margin-bottom: 8px; \} img \+ & \{ margin-top: 8px; \} \}/,
    );
  });
});

describe.each(FAMILIES)('listes à losanges — $name ($style)', ({ style }) => {
  // Un élément sans paragraphe (HTML écrit hors de l'éditeur) : le texte commence à droite du losange, comme celui
  // d'un paragraphe (2 px du `li` + 16 px du `p`) ; la forme en paragraphes des livres garde son rendu.
  it('décale le texte d’un élément sans paragraphe', () => {
    const css = withoutComments(read(`${style}.css`)).replace(/\s+/g, ' ');
    expect(css).toMatch(/li:not\([^)]*\):not\(:has\(> p\)\) \{ padding-left: 18px; \}/);
    expect(css).toMatch(/p \{ margin-left: 16px; \}/);
  });
});
