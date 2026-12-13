// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyGlyph, applyImage, applyStyle, convertEmbeds } from '../src/render';

const KNOWN = ['sljsr', 'mbjsr', 'cjs-mistborn', 'autre'];

/** Fiche telle que la rend Foundry V13 (`templates/journal/pages.hbs`), sans le système. */
function sheet(): HTMLElement {
  document.body.innerHTML = `
    <form class="application sheet journal-sheet journal-entry">
      <section class="journal-entry-content flexcol">
        <header class="journal-header"><input class="title" name="name" type="text" value="Le journal"></header>
        <div class="journal-entry-pages"></div>
      </section>
    </form>`;
  return document.querySelector('form')!;
}

/** Ce que fait le hook du système pour un journal des Starter Rules. */
function systemStyles(element: HTMLElement, name: string, styleClass = 'sljsr') {
  element.classList.add(styleClass);
  const header = element.getElementsByClassName('journal-header')[0]!;
  header.removeChild(header.children[0]!);
  header.insertAdjacentHTML(
    'beforeend',
    `<div class="sl-chapter-header"><div><p></p><p>${name.toUpperCase()}</p><p></p></div><div><p></p></div></div>`,
  );
}

/** Nouveau rendu de la partie « pages » : l'en-tête revient du gabarit, la racine garde ses classes. */
function rerenderPages(element: HTMLElement) {
  element.querySelector('.journal-header')!.innerHTML =
    '<input class="title" name="name" type="text" value="Le journal">';
}

const header = (element: HTMLElement) => element.querySelector('.journal-header')!;

describe('application du style au rendu', () => {
  let element: HTMLElement;
  beforeEach(() => {
    element = sheet();
  });

  it('Automatique ne touche à rien', () => {
    const before = element.outerHTML;
    applyStyle(element, 'Le journal', undefined, KNOWN);
    expect(element.outerHTML).toBe(before);
  });

  it('Automatique laisse le style posé par le système', () => {
    systemStyles(element, 'Le journal');
    const before = element.outerHTML;
    applyStyle(element, 'Le journal', undefined, KNOWN);
    expect(element.outerHTML).toBe(before);
  });

  it('pose la classe choisie et le bandeau de chapitre', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect(element.classList.contains('sljsr')).toBe(true);
    expect(header(element).querySelector('input.title')).toBeNull();
    const banner = header(element).querySelectorAll('.sl-chapter-header');
    expect(banner).toHaveLength(1);
    expect(banner[0]!.classList.contains('cjs-chapter-header')).toBe(true);
    // Structure lue par le CSS du système : deux div, la première avec trois p dont le titre au milieu.
    const [title, line] = [...banner[0]!.children];
    expect([...title!.children].map((p) => p.textContent)).toEqual(['', 'LE JOURNAL', '']);
    expect(line!.innerHTML).toBe('<p></p>');
  });

  it.each(['mbjsr', 'cjs-mistborn'])(
    'pose le bandeau Mistborn sous %s, à la place de l’autre',
    (style) => {
      systemStyles(element, 'Le journal');
      applyStyle(element, 'Le journal', style, KNOWN);
      expect(header(element).querySelectorAll('.sl-chapter-header')).toHaveLength(0);
      const banner = header(element).querySelectorAll('.mb-chapter-header');
      expect(banner).toHaveLength(1);
      expect(banner[0]!.classList.contains('cjs-chapter-header')).toBe(true);
      applyStyle(element, 'Le journal', 'sljsr', KNOWN);
      expect(header(element).querySelectorAll('.mb-chapter-header')).toHaveLength(0);
      expect(header(element).querySelectorAll('.sl-chapter-header')).toHaveLength(1);
    },
  );

  it('écrit le nom comme du texte, sans l’interpréter', () => {
    applyStyle(element, '<img src=x onerror=alert(1)>', 'sljsr', KNOWN);
    expect(header(element).querySelector('img')).toBeNull();
    expect(header(element).textContent).toContain('<IMG SRC=X ONERROR=ALERT(1)>');
  });

  it('le choix l’emporte sur la classe du système', () => {
    systemStyles(element, 'Le journal');
    applyStyle(element, 'Le journal', 'autre', KNOWN);
    expect(element.classList.contains('sljsr')).toBe(false);
    expect(element.classList.contains('autre')).toBe(true);
    const banners = header(element).querySelectorAll('[class*="-chapter-header"]');
    expect(banners).toHaveLength(1);
    expect(banners[0]!.classList.contains('cjs-chapter-header')).toBe(true);
  });

  it('laisse les classes qui ne sont pas des styles', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect([...element.classList]).toEqual([
      'application',
      'sheet',
      'journal-sheet',
      'journal-entry',
      'sljsr',
    ]);
  });

  it('est idempotent', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    const once = element.outerHTML;
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect(element.outerHTML).toBe(once);
  });

  it('un rendu partiel avec le hook du système ne double pas le bandeau', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    const once = element.outerHTML;
    systemStyles(element, 'Le journal'); // le système retire le premier enfant de l'en-tête et ajoute le sien
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect(element.outerHTML).toBe(once);
  });

  it('suit le nouveau nom du journal', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    rerenderPages(element);
    applyStyle(element, 'Autre nom', 'sljsr', KNOWN);
    expect(header(element).querySelectorAll('.sl-chapter-header')).toHaveLength(1);
    expect(header(element).textContent).toBe('AUTRE NOM');
  });

  it('retour à Automatique : retire ce que le module avait posé', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    rerenderPages(element);
    applyStyle(element, 'Le journal', undefined, KNOWN);
    const fresh = sheet();
    expect(element.outerHTML).toBe(fresh.outerHTML);
  });

  it('retour à Automatique sur un journal du système : rend le style du système', () => {
    systemStyles(element, 'Le journal');
    applyStyle(element, 'Le journal', 'autre', KNOWN);
    rerenderPages(element);
    systemStyles(element, 'Le journal');
    applyStyle(element, 'Le journal', undefined, KNOWN);

    const expected = sheet();
    systemStyles(expected, 'Le journal');
    expect(element.outerHTML).toBe(expected.outerHTML);
  });

  it('retour à Automatique après le même style que le système : garde la classe du système', () => {
    systemStyles(element, 'Le journal');
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    rerenderPages(element);
    systemStyles(element, 'Le journal');
    applyStyle(element, 'Le journal', undefined, KNOWN);
    expect(element.classList.contains('sljsr')).toBe(true);
    expect(header(element).querySelector('.cjs-chapter-header')).toBeNull();
    expect(header(element).querySelectorAll('.sl-chapter-header')).toHaveLength(1);
  });

  describe('journal d’un module officiel', () => {
    /** Ce que fait le hook d’un module : sa classe, et son bandeau à la place du premier enfant de l’en-tête. */
    const moduleStyles = (target: HTMLElement) => systemStyles(target, 'Le journal', 'autre');

    const backToAutomatic = () => {
      rerenderPages(element);
      moduleStyles(element);
      applyStyle(element, 'Le journal', undefined, KNOWN);
      const expected = sheet();
      moduleStyles(expected);
      expect(element.outerHTML).toBe(expected.outerHTML);
    };

    it('retour à Automatique après un autre style : rend celui du module', () => {
      moduleStyles(element);
      applyStyle(element, 'Le journal', 'sljsr', KNOWN);
      backToAutomatic();
    });

    it('retour à Automatique après le style du module : garde sa classe', () => {
      moduleStyles(element);
      applyStyle(element, 'Le journal', 'autre', KNOWN);
      backToAutomatic();
    });

    it('d’un autre style au style du module, puis Automatique : garde sa classe', () => {
      moduleStyles(element);
      applyStyle(element, 'Le journal', 'sljsr', KNOWN);
      rerenderPages(element);
      moduleStyles(element);
      applyStyle(element, 'Le journal', 'autre', KNOWN);
      backToAutomatic();
    });
  });

  it('classe inconnue : posée sans toucher à l’en-tête ni au style du système', () => {
    systemStyles(element, 'Le journal');
    const before = header(element).innerHTML;
    applyStyle(element, 'Le journal', 'ancienne', KNOWN);
    expect(element.classList.contains('ancienne')).toBe(true);
    expect(element.classList.contains('sljsr')).toBe(true);
    expect(header(element).innerHTML).toBe(before);
  });

  it('plusieurs classes inconnues : posées puis retirées au retour à Automatique', () => {
    applyStyle(element, 'Le journal', ' ancienne  autre-ancienne ', KNOWN);
    expect(element.classList.contains('ancienne')).toBe(true);
    expect(element.classList.contains('autre-ancienne')).toBe(true);
    applyStyle(element, 'Le journal', undefined, KNOWN);
    expect(element.outerHTML).toBe(sheet().outerHTML);
  });

  it('d’une classe inconnue à un style connu : la classe inconnue est retirée', () => {
    applyStyle(element, 'Le journal', 'ancienne', KNOWN);
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect(element.classList.contains('ancienne')).toBe(false);
    expect(element.classList.contains('sljsr')).toBe(true);
  });

  it('d’un style connu à une classe inconnue : retire le bandeau et la classe du module', () => {
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    applyStyle(element, 'Le journal', 'ancienne', KNOWN);
    expect(element.classList.contains('sljsr')).toBe(false);
    expect(header(element).querySelector('.cjs-chapter-header')).toBeNull();
  });

  it('sans en-tête de journal, pose seulement la classe', () => {
    element.querySelector('.journal-header')!.remove();
    applyStyle(element, 'Le journal', 'sljsr', KNOWN);
    expect(element.classList.contains('sljsr')).toBe(true);
  });
});

describe('soleil de l’encart jaune', () => {
  const GLYPH = '/modules/m/assets/journal/ra-glyph.webp';

  it('pose la classe et l’image référencée', () => {
    const element = sheet();
    applyGlyph(element, GLYPH);
    expect(element.classList.contains('cjs-sl-glyph')).toBe(true);
    expect(element.style.getPropertyValue('--cjs-sl-glyph')).toBe(`url("${GLYPH}")`);
  });

  it('sans module officiel actif : rien, et ce qui était posé est retiré', () => {
    const element = sheet();
    const before = element.outerHTML;
    applyGlyph(element, undefined);
    expect(element.outerHTML).toBe(before);
    applyGlyph(element, GLYPH);
    applyGlyph(element, undefined);
    expect(element.classList.contains('cjs-sl-glyph')).toBe(false);
    expect(element.style.getPropertyValue('--cjs-sl-glyph')).toBe('');
  });

  it('est idempotent', () => {
    const element = sheet();
    applyGlyph(element, GLYPH);
    const once = element.outerHTML;
    applyGlyph(element, GLYPH);
    expect(element.outerHTML).toBe(once);
  });

  it('échappe le chemin dans l’URL CSS', () => {
    const element = sheet();
    applyGlyph(element, '/a"b\\c.webp');
    expect(element.style.getPropertyValue('--cjs-sl-glyph')).toBe('url("/a\\"b\\\\c.webp")');
  });
});

describe('images des modules officiels posées sur la fiche', () => {
  const ART = '/modules/m/assets/journal/timeskip_forward.webp';

  it('pose une classe et une propriété par image', () => {
    const element = sheet();
    applyImage(element, 'mb-tsc-forward', ART);
    expect(element.classList.contains('cjs-mb-tsc-forward')).toBe(true);
    expect(element.style.getPropertyValue('--cjs-mb-tsc-forward')).toBe(`url("${ART}")`);
  });

  it('retire une image sans toucher aux autres', () => {
    const element = sheet();
    applyImage(element, 'mb-tsc-forward', ART);
    applyGlyph(element, '/g.webp');
    applyImage(element, 'mb-tsc-forward', undefined);
    expect(element.classList.contains('cjs-mb-tsc-forward')).toBe(false);
    expect(element.style.getPropertyValue('--cjs-mb-tsc-forward')).toBe('');
    expect(element.classList.contains('cjs-sl-glyph')).toBe(true);
  });
});

describe('contenu embarqué (@Embed) sous un style du module', () => {
  const sheet = (html: string) => {
    const element = document.createElement('div');
    element.innerHTML = html;
    return element;
  };

  it('perd ses paragraphes vides, même sans rien d’autre à convertir ; ceux de la page restent', () => {
    const element = sheet(
      '<p></p><section class="content-embed" data-content-embed><p>a</p><p></p><p>b</p></section>',
    );
    convertEmbeds(element);
    expect(element.innerHTML).toBe(
      '<p></p><section class="content-embed" data-content-embed="" data-cjs-converted=""><p>a</p><p>b</p></section>',
    );
  });

  it('converti sur place, une seule fois ; le reste de la page n’est pas touché', () => {
    const element = sheet(
      '<p><span class="mb-tag-yellow">A</span></p>' +
        '<section class="content-embed" data-content-embed><div class="sl-ra"><p></p><p>t</p></div>' +
        '<p><span class="mb-tag-yellow">B</span></p></section>',
    );
    convertEmbeds(element);
    const embed = element.querySelector('[data-content-embed]')!;
    expect(embed.innerHTML).toBe(
      '<div class="cjs-read-aloud"><p>t</p></div><p><span class="cjs-era-2">B</span></p>',
    );
    expect(element.querySelector('p > .mb-tag-yellow')).not.toBeNull();
    const once = element.innerHTML;
    convertEmbeds(element);
    expect(element.innerHTML).toBe(once);
  });
});
