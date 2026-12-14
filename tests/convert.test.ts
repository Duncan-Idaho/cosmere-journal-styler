// @vitest-environment happy-dom
// Conversion de la forme datée des livres vers la forme sémantique. Les exemples reprennent la structure relevée sur
// le contenu officiel (balises et classes seulement), avec un texte écrit pour l'essai.
import { describe, expect, it } from 'vitest';
import { box, portrait, quote, readAloud, table, chapterHeader, BLOCKS } from '../src/blocks';
import { catalogPages } from '../src/catalog';
import { convertHtml } from '../src/convert';
import { semanticProblems } from './semantic';

const twice = (html: string) => convertHtml(convertHtml(html));

/** Les classes communes du bloc dont `official` sont les classes officielles (`sl-blue` → `cjs-note`). */
const c = (...official: string[]): readonly string[] => {
  const found = BLOCKS.find((block) => block.official.join(' ') === official.join(' '));
  if (!found) throw new Error(`bloc inconnu : ${official.join(' ')}`);
  return found.classes;
};

/** La conversion donne `expected`, et la reconvertir ne change rien. */
function check(dated: string, expected: string): void {
  const converted = convertHtml(dated);
  expect(converted).toBe(expected);
  expect(twice(dated)).toBe(expected);
}

const boxRows = (cls: string, title: string, ...content: string[]) =>
  `<table class="${cls}"><tbody><tr><td><p>${title}</p></td></tr>` +
  `<tr><td>${content.join('')}</td></tr></tbody></table>`;

describe('encart à lire', () => {
  it.each(['sl-ra', 'mb-ra'])('%s : le paragraphe vide disparaît', (cls) => {
    check(`<div class="${cls}"><p></p><p>Text.</p></div>`, readAloud(c(cls), ['Text.']));
    check(`<div class="${cls}"><p>&nbsp;</p><p>Text.</p></div>`, readAloud(c(cls), ['Text.']));
  });

  it('une ligne vide sépare deux paragraphes ; un saut de ligne seul reste dans le paragraphe', () => {
    check(
      '<div class="sl-ra"><p></p><p>One.<br>Two.<br><br>Three.</p></div>',
      readAloud(c('sl-ra'), ['One.<br>Two.', 'Three.']),
    );
    check(
      '<div class="sl-ra"><p></p><p>One.<br><br><br>Two.<br></p></div>',
      readAloud(c('sl-ra'), ['One.', 'Two.']),
    );
  });

  it('même à travers un élément en ligne', () => {
    check(
      '<div class="mb-ra"><p></p><p><span class="fontstyle0">One.<br><br>Two.</span> End.</p></div>',
      readAloud(c('mb-ra'), [
        '<span class="fontstyle0">One.</span>',
        '<span class="fontstyle0">Two.</span> End.',
      ]),
    );
    check(
      '<div class="mb-ra"><p></p><p><span class="fontstyle0">One.<br>Two.</span> End.</p></div>',
      readAloud(c('mb-ra'), ['<span class="fontstyle0">One.<br>Two.</span> End.']),
    );
  });

  it('un encart imbriqué dans un autre est aplati', () => {
    check(
      '<div class="sl-ra"><div class="sl-ra"><p></p><p>Text.</p></div></div>',
      readAloud(c('sl-ra'), ['Text.']),
    );
  });

  it('une enveloppe de page collée dans l’encart est retirée', () => {
    check(
      '<div class="sl-ra"><div class="sl-journal"><p></p><p>Text.</p></div></div>',
      readAloud(c('sl-ra'), ['Text.']),
    );
  });

  it('une image dans le paragraphe sort du paragraphe', () => {
    check(
      '<div class="sl-ra"><p></p><p>Text.<br><img class="centered" src="a.webp"></p></div>',
      '<div class="cjs-read-aloud"><p>Text.</p><img class="centered" src="a.webp"></div>',
    );
  });

  it('un encart sans texte reste tel quel', () => {
    const html = '<div class="sl-ra"><p></p></div>';
    expect(convertHtml(html)).toBe(html);
  });
});

describe('encadrés en tableau', () => {
  it.each(['sl-blue', 'sl-red', 'sl-foundry', 'sl-sidebar', 'mb-blue', 'mb-red', 'mb-foundry'])(
    '%s : un div, le titre en h4',
    (cls) => {
      check(
        boxRows(cls, '<strong>Tip</strong>', '<p>One.</p>', '<p>Two.</p>'),
        box(c(cls), [{ title: 'Tip', content: ['One.', 'Two.'] }]),
      );
    },
  );

  it('cases à classes d’en-tête et de texte, attributs de case abandonnés', () => {
    check(
      '<table class="sl-blue"><tbody><tr><td class="sl-blue-header" data-colwidth="300"><p>T</p></td></tr>' +
        '<tr><td class="sl-blue-text" data-colwidth="300"><p>a</p><ul class="sl-ul"><li><p>x</p></li></ul></td></tr></tbody></table>',
      '<div class="cjs-note"><h4>T</h4><p>a</p><ul><li><p>x</p></li></ul></div>',
    );
  });

  it('un titre intérieur de rang 4 devient un sous-titre ; les paragraphes vides disparaissent', () => {
    check(
      boxRows('mb-blue', 'T', '<p>a</p>', '<p></p>', '<h4>S</h4>', '<p>b</p>'),
      '<div class="cjs-note"><h4>T</h4><p>a</p><h5>S</h5><p>b</p></div>',
    );
  });

  it('plus de deux rangées : la première titre, les autres le contenu', () => {
    check(
      '<table class="mb-blue"><tbody><tr><td><p>T</p></td></tr><tr><td><p>a</p></td></tr><tr><td><p>b</p></td></tr></tbody></table>',
      box(c('mb-blue'), [{ title: 'T', content: ['a', 'b'] }]),
    );
  });

  it('une seule rangée : pas de titre', () => {
    check(
      '<table class="sl-blue"><tbody><tr><td><p>a</p></td></tr></tbody></table>',
      box(c('sl-blue'), [{ content: ['a'] }]),
    );
  });

  it('une case au texte nu reçoit un paragraphe', () => {
    check(
      boxRows('sl-foundry', 'T', 'Nu <em>en ligne</em>.'),
      '<div class="cjs-foundry"><h4>T</h4><p>Nu <em>en ligne</em>.</p></div>',
    );
  });

  it.each(['forward', 'backward'])('lien entre les ères %s', (sense) => {
    check(
      boxRows(`mb-tsc ${sense}`, '<strong>T</strong>', '<p>p.</p>'),
      box(c('mb-tsc', sense), [{ title: 'T', content: ['p.'] }]),
    );
  });

  it('module d’adversaire : un titre par section', () => {
    const header = (title: string) =>
      `<tr><td><p></p></td><th><p>${title}</p></th><td><p></p></td></tr>`;
    const body = (html: string) => `<tr><td colspan="3">${html}</td></tr>`;
    check(
      `<table class="mb-npc-module"><tbody>${header('A')}${body('<p>a.</p>')}${header('B')}${body(
        '<p><strong>X.</strong> b.</p><ul><li><p>y</p></li></ul>',
      )}</tbody></table>`,
      '<div class="cjs-adversary-module"><h4>A</h4><p>a.</p><h4>B</h4><p><strong>X.</strong> b.</p><ul><li><p>y</p></li></ul></div>',
    );
  });

  it('module d’adversaire : le gras d’un titre de section reste (il a sa couleur)', () => {
    check(
      '<table class="mb-npc-module"><tbody><tr><td><p></p></td><th><p><strong>A</strong></p></th><td><p></p></td></tr>' +
        '<tr><td colspan="3"><p>a.</p></td></tr></tbody></table>',
      '<div class="cjs-adversary-module"><h4><strong>A</strong></h4><p>a.</p></div>',
    );
  });

  it('un tableau à plusieurs colonnes n’est pas un encadré : il reste tel quel', () => {
    const html =
      '<table class="sl-blue"><tbody><tr><td><p>a</p></td><td><p>b</p></td></tr></tbody></table>';
    expect(convertHtml(html)).toBe(html);
  });
});

describe('encart de personnage', () => {
  const rp = (cls: string, title: string, content: string) =>
    `<table class="${cls}"><tbody><tr><td><p><strong>${title}</strong></p></td></tr>` +
    `<tr><td>${content}</td></tr></tbody></table>`;
  const hex = (kind: string) =>
    `<div class="${kind}-img-container"><img src="a.webp" alt="A"></div>`;

  it.each(['sl', 'mb'])('%s : titre, portrait, texte, sans limited', (p) => {
    check(
      `<div class="${p}-rp-wrapper">${hex('hex')}${rp(
        `${p}-rp-img`,
        'Name',
        '<p class="limited">Trait.</p><p>Goal.</p>',
      )}</div>`,
      portrait(c(`${p}-rp-wrapper`), {
        title: 'Name',
        image: 'a.webp',
        alt: 'A',
        content: ['Trait.', 'Goal.'],
      }),
    );
  });

  it('sans portrait', () => {
    check(
      `<div class="sl-rp-wrapper">${rp('sl-rp-img', 'Name', '<p>Trait.</p>')}</div>`,
      portrait(c('sl-rp-wrapper'), { title: 'Name', content: ['Trait.'] }),
    );
  });

  it.each(['mb-legacy-img', 'mb-gilded-img'])(
    '%s : la classe du tableau devient celle du bloc',
    (cls) => {
      check(
        `<div class="mb-rp-wrapper">${hex('circle')}${rp(cls, 'Name', '<p class="limited">t</p>')}</div>`,
        portrait(c(cls), { title: 'Name', image: 'a.webp', alt: 'A', content: ['t'] }),
      );
    },
  );

  it('cases limited et listes limited', () => {
    check(
      `<div class="mb-rp-wrapper">${rp(
        'mb-legacy-img',
        'N',
        '<ul><li><p class="limited">x</p></li></ul>',
      ).replace('<td><ul>', '<td class="limited"><ul>')}</div>`,
      '<div class="cjs-spotlight"><h4>N</h4><ul><li><p>x</p></li></ul></div>',
    );
  });

  // Classes des v0.3.0-beta, renommées d'après le sens (#38) : le journal est encore proposé à la conversion.
  it.each([
    ['cjs-legacy', 'cjs-spotlight'],
    ['cjs-gilded', 'cjs-antagonist'],
  ])('%s, classe des v0.3.0-beta, devient %s', (old, now) => {
    check(
      `<div class="${old}"><h4>N</h4><img src="a.webp"><p>t</p></div><p>u</p>`,
      `<div class="${now}"><h4>N</h4><img src="a.webp"><p>t</p></div><p>u</p>`,
    );
  });

  // Paragraphes vides compris : une ligne blanche du conteneur reste dans la page, à sa place (#22).
  it('le contenu du conteneur autour du tableau reste autour du bloc, à sa place', () => {
    check(
      `<div class="sl-rp-wrapper"><p></p>${hex('hex')}${rp('sl-rp-img', 'N', '<p>t</p>')}<p></p><h2>Next</h2><p>u</p></div>`,
      // Les paragraphes vides, sans hauteur dans les livres, ne restent pas (#15).
      `${portrait(c('sl-rp-wrapper'), { title: 'N', image: 'a.webp', alt: 'A', content: ['t'] })}<h2>Next</h2><p>u</p>`,
    );
    check(
      `<div class="mb-rp-wrapper">${hex('circle')}${rp('mb-legacy-img', 'N', '<p>t</p>')}<p><br></p></div>`,
      `${portrait(c('mb-legacy-img'), { title: 'N', image: 'a.webp', alt: 'A', content: ['t'] })}<p><br></p>`,
    );
  });

  it('tableau de portrait sans conteneur', () => {
    check(
      rp('sl-rp-img', 'N', '<p>t</p>'),
      portrait(c('sl-rp-wrapper'), { title: 'N', content: ['t'] }),
    );
  });

  it.each(['sl', 'mb'])(
    '%s : un conteneur qui n’a qu’un portrait hexagonal devient le portrait seul',
    (p) => {
      check(
        `<div class="${p}-rp-wrapper"><p></p>${hex('hex')}</div>`,
        '<div class="cjs-character"><img src="a.webp" alt="A"></div>',
      );
    },
  );

  it('le portrait seul respecte la forme sémantique', () => {
    const classes = new Set(BLOCKS.flatMap((block) => block.classes));
    expect(
      semanticProblems(convertHtml(`<div class="sl-rp-wrapper">${hex('hex')}</div>`), classes),
    ).toEqual([]);
  });

  it('un conteneur sans tableau ni portrait est retiré, son contenu reste', () => {
    check('<div class="sl-rp-wrapper"><h2>T</h2><p></p><p>u</p></div>', '<h2>T</h2><p>u</p>');
  });

  it('un conteneur qui n’a qu’un portrait rond reste tel quel', () => {
    const html = `<div class="mb-rp-wrapper">${hex('circle')}</div>`;
    expect(convertHtml(html)).toBe(html);
  });
});

describe('tableaux, citations, en-tête de chapitre, image centrée', () => {
  it.each(['sl-table', 'mb-table'])('%s : la première rangée passe en th', (cls) => {
    check(
      `<table class="${cls}"><tbody><tr><td><p>H1</p></td><td><p>H2</p></td></tr><tr><td class="inverted"><p>a</p></td><td><p>b</p></td></tr></tbody></table>`,
      table({ header: ['H1', 'H2'], rows: [[{ inverted: 'a' }, 'b']] }),
    );
  });

  it('les attributs de la case d’en-tête sont gardés', () => {
    check(
      '<table class="sl-table"><tbody><tr><td data-colwidth="9" style="text-align:center"><p>H</p></td></tr></tbody></table>',
      '<table><tbody><tr><th data-colwidth="9" style="text-align:center"><p>H</p></th></tr></tbody></table>',
    );
  });

  it('citation : une ligne par paragraphe, sans em', () => {
    check(
      '<div class="glyph-quote center"><p><em>l1<br>l2</em></p><p class="source">S</p></div>',
      quote(c('glyph-quote', 'center'), { lines: ['l1', 'l2'], source: 'S' }),
    );
  });

  it('en-tête de chapitre', () => {
    check(
      '<div class="sl-chapter-header"><div><p></p><p>CHAPTER</p><p></p></div><div><p></p></div></div>',
      chapterHeader('CHAPTER'),
    );
  });

  it('image centrée seule dans un paragraphe', () => {
    check('<p><img class="centered" src="a.webp"></p>', '<img class="centered" src="a.webp">');
  });
});

describe('classes communes (#34)', () => {
  it.each(['sl-ul', 'mb-ul'])('%s : la liste devient la liste native, sans classe (#37)', (cls) => {
    check(`<ul class="${cls}"><li><p>x</p></li></ul>`, '<ul><li><p>x</p></li></ul>');
  });

  it('une liste garde ses autres classes', () => {
    check('<ul class="sl-ul x"><li><p>x</p></li></ul>', '<ul class="x"><li><p>x</p></li></ul>');
  });

  it.each([
    ['sl-pr-b1', 'cjs-pill-label'],
    ['sl-pr-b2', 'cjs-pill-value'],
    ['sl-pr-y1', 'cjs-pill-label-alt'],
    ['sl-pr-y2', 'cjs-pill-value-alt'],
    ['mb-tag-grey', 'cjs-era-1'],
    ['mb-tag-yellow', 'cjs-era-2'],
  ])('pastille %s : %s', (official, common) => {
    check(
      `<p><span class="${official}">A</span> t</p>`,
      `<p><span class="${common}">A</span> t</p>`,
    );
  });

  it('une pastille portée par un autre élément qu’un span prend aussi sa classe commune', () => {
    check(
      '<p><strong class="mb-tag-yellow">Era 2</strong></p><h3 class="sl-pr-b1">A</h3>',
      '<p><strong class="cjs-era-2">Era 2</strong></p><h3 class="cjs-pill-label">A</h3>',
    );
  });

  it('une citation alignée à droite devient une épigraphe qui garde son alignement', () => {
    check(
      '<div class="glyph-quote right"><p>l</p></div>',
      '<blockquote class="right"><p>l</p></blockquote>',
    );
  });

  // #37 : l'épigraphe de la forme sémantique de #34 devient la citation native ; seul rattrapage.
  it('une épigraphe div.cjs-epigraph devient la citation native, alignement gardé', () => {
    check(
      '<div class="cjs-epigraph right"><p>l</p><p class="source">S</p></div>',
      '<blockquote class="right"><p>l</p><p class="source">S</p></blockquote>',
    );
    check('<div class="cjs-epigraph"><p>l</p></div>', '<blockquote><p>l</p></blockquote>');
  });

  it('une forme native (h1, table, ul, blockquote) reste telle quelle', () => {
    const html =
      '<h1>T</h1><table><tbody><tr><th><p>H</p></th></tr></tbody></table>' +
      '<ul><li><p>x</p></li></ul><blockquote><p>l</p><p class="source">S</p></blockquote>';
    expect(convertHtml(html)).toBe(html);
  });

  it('chaque bloc converti n’a plus de classe officielle', () => {
    for (const block of BLOCKS.filter((candidate) => candidate.kind !== 'image')) {
      expect(
        block.classes.some((name) => block.official.includes(name)),
        block.id,
      ).toBe(false);
    }
  });
});

describe('ce qui n’est pas reconnu', () => {
  it.each([
    '<p></p><p>Text<br>more.</p>',
    '<table><tbody><tr><td><p>a</p></td></tr></tbody></table>',
    '<div class="sl-journal"><p></p></div>',
    '<div class="sl-pr-blue"><p>x</p></div>',
    '<div class="autre"><p></p></div>',
    // Lien entre les ères sans direction : aucun bloc ne lui correspond.
    '<table class="mb-tsc"><tbody><tr><td><p>T</p></td></tr><tr><td><p>a</p></td></tr></tbody></table>',
    // Forme sémantique de la pré-release v0.2.0 : pas de rattrapage (décision de l’humain, #34).
    '<div class="sl-blue"><h4>T</h4><p>a</p></div>',
    '<span class="autre">x</span>',
  ])('reste tel quel, au caractère près : %s', (html) => {
    expect(convertHtml(html)).toBe(html);
  });

  it('une page déjà sémantique est rendue au caractère près', () => {
    for (const page of catalogPages(BLOCKS)) expect(convertHtml(page.html)).toBe(page.html);
  });

  it('les blocs convertis dans l’enveloppe officielle de la page', () => {
    check(
      '<div class="sl-journal"><div class="sl-ra"><p></p><p>t</p></div></div>',
      '<div class="sl-journal"><div class="cjs-read-aloud"><p>t</p></div></div>',
    );
  });

  it('la conversion de chaque forme datée respecte la forme sémantique', () => {
    const dated = [
      '<div class="sl-ra"><p></p><p>a<br>b</p></div>',
      boxRows('sl-blue', 'T', '<p>a</p>'),
      '<div class="mb-rp-wrapper"><div class="circle-img-container"><img src="a.webp"></div>' +
        boxRows('mb-legacy-img', 'N', '<p class="limited">t</p>') +
        '</div>',
      '<ul><li>a <em>b</em></li></ul>',
    ].join('');
    const classes = new Set(BLOCKS.flatMap((block) => block.classes));
    expect(semanticProblems(convertHtml(dated), classes)).toEqual([]);
  });
});

// Un paragraphe vide des livres n'a aucune hauteur ; sous les styles du module, il en a une (comme dans l'éditeur,
// #15) : une page convertie perd ses paragraphes vides, invisibles dans les livres.
describe('paragraphes vides d’une page convertie (#15)', () => {
  const dated = '<p><span class="sl-pr-b1">L</span></p>';
  const converted = convertHtml(dated);

  it('une page convertie perd ses paragraphes vides, hors cases de tableau et éléments de liste', () => {
    expect(convertHtml(`<p>a</p><p></p>${dated}<p> </p><p>b</p>`)).toBe(
      `<p>a</p>${converted}<p>b</p>`,
    );
    expect(
      convertHtml(
        `${dated}<table><tbody><tr><td><p></p></td></tr></tbody></table><ul><li><p></p></li></ul>`,
      ),
    ).toBe(
      `${converted}<table><tbody><tr><td><p></p></td></tr></tbody></table><ul><li><p></p></li></ul>`,
    );
  });

  it('dans une case ou un élément de liste : retiré s’il y a autre chose, gardé s’il est seul', () => {
    expect(
      convertHtml(
        `${dated}<ul><li><p></p><p>a</p></li></ul><table><tbody><tr><td><p>b</p><p></p></td></tr></tbody></table>`,
      ),
    ).toBe(
      `${converted}<ul><li><p>a</p></li></ul><table><tbody><tr><td><p>b</p></td></tr></tbody></table>`,
    );
  });

  it('un saut de ligne seul reste : il a une hauteur dans les livres', () => {
    expect(convertHtml(`${dated}<p><br></p>`)).toBe(`${converted}<p><br></p>`);
  });

  it('une page sans rien à convertir garde ses paragraphes vides', () => {
    const html = '<p>a</p><p></p><p>b</p>';
    expect(convertHtml(html)).toBe(html);
  });

  it('la conversion reste idempotente', () => {
    const once = convertHtml(`<p></p>${dated}<p></p>`);
    expect(convertHtml(once)).toBe(once);
  });
});

// Élément de liste écrit hors de l'éditeur, sans paragraphe : le texte irait sous le losange des thèmes.
describe('éléments de liste sans paragraphe', () => {
  it('le contenu en ligne d’un élément va dans un paragraphe', () => {
    check(
      '<ul><li><strong>Titre.</strong> Texte.</li><li>Autre.</li></ul>',
      '<ul><li><p><strong>Titre.</strong> Texte.</p></li><li><p>Autre.</p></li></ul>',
    );
  });

  it('une liste imbriquée reste un bloc à part, après le paragraphe', () => {
    check(
      '<ol><li>Un<ul><li>deux</li></ul></li></ol>',
      '<ol><li><p>Un</p><ul><li><p>deux</p></li></ul></li></ol>',
    );
  });

  it('un élément en paragraphes, ou vide, reste tel quel', () => {
    for (const html of ['<ul><li><p>a</p></li></ul>', '<ul><li><p></p></li><li> </li></ul>'])
      expect(convertHtml(html)).toBe(html);
  });
});
