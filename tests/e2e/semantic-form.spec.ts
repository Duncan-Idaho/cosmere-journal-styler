// Forme sémantique (#18) : chaque forme passe le schéma ProseMirror de Foundry sans perte, et le journal catalogue
// créé par l'API du module garde son HTML.
import { BLOCKS } from '../../src/blocks';
import { catalogPages, example, VARIANTS } from '../../src/catalog';
import type { Page } from '@playwright/test';
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { deleteJournal, openJournal } from './journal';

/**
 * Les paires dont les DOM diffèrent, vues par le navigateur : même arbre, mêmes attributs, mêmes textes. Seules
 * l'écriture (`<img>` ou `<img />`, réécrit par le serveur à l'enregistrement) et les espaces autour des classes
 * (`class=" centered"`, écrit par le sérialiseur de Foundry) sont ignorés.
 */
interface Pair {
  label: string;
  a: string;
  b: string;
}

function domDifferences(page: Page, pairs: Pair[]): Promise<Pair[]> {
  return page.evaluate((pairs) => {
    const normalize = (html: string) => {
      const template = document.createElement('template');
      template.innerHTML = html;
      for (const element of template.content.querySelectorAll('[class]')) {
        element.setAttribute('class', [...element.classList].join(' '));
      }
      // L'ordre des attributs ne compte pas : le schéma de la V14 les réécrit dans un autre.
      for (const element of template.content.querySelectorAll('*')) {
        for (const { name, value } of [...element.attributes].sort((a, b) =>
          a.name.localeCompare(b.name),
        )) {
          element.removeAttribute(name);
          element.setAttribute(name, value);
        }
      }
      return template.innerHTML;
    };
    return pairs.filter(({ a, b }) => normalize(a) !== normalize(b));
  }, pairs);
}

/** Tous les exemples du catalogue : chaque bloc de chaque famille, sous chaque variante. */
const EXAMPLES = BLOCKS.flatMap((block) =>
  VARIANTS.map((variant) => ({
    label: `${block.family} ${block.id} (${variant})`,
    html: example(block, variant),
  })),
);

test('chaque forme passe le schéma ProseMirror de Foundry sans perte', async ({ gm }) => {
  // HTML → document ProseMirror → HTML, par le même chemin que l'éditeur de Foundry (`ProseMirror.dom`).
  const results = await gm.evaluate(
    (examples) =>
      examples.map(({ label, html }) => {
        const { parseString, serializeString } = foundry.prosemirror.dom;
        return { label, a: html, b: serializeString(parseString(html).content) as string };
      }),
    EXAMPLES,
  );
  expect(results).toHaveLength(EXAMPLES.length);
  // Témoins : du texte nu dans un encart, une image dans un paragraphe, sont réécrits par le schéma.
  const witnesses = await gm.evaluate(
    (htmls) =>
      htmls.map((html) => {
        const { parseString, serializeString } = foundry.prosemirror.dom;
        return { label: html, a: html, b: serializeString(parseString(html).content) as string };
      }),
    [
      '<div class="cjs-read-aloud">Text</div>',
      '<div class="cjs-character"><p><img src="a.webp"></p></div>',
    ],
  );
  expect(await domDifferences(gm, witnesses), 'témoins').toHaveLength(2);
  expect(await domDifferences(gm, results), 'formes modifiées par le schéma').toEqual([]);
  // Au caractère près, hors de l'image centrée : Foundry y écrit `class=" centered"` (classe gérée par son nœud
  // d'image, fusionnée avec une liste vide), même liste de classes.
  const rewritten = results.filter(({ a, b }) => a !== b).map(({ label }) => label);
  expect(rewritten).toEqual(
    EXAMPLES.filter(({ label }) => / centered /.test(label)).map(({ label }) => label),
  );
});

test('createCatalog crée le journal catalogue, une page par famille, HTML gardé', async ({
  gm,
}) => {
  interface StoredPage {
    id: string;
    name: string;
    type: string;
    content: string;
  }
  const created: { id: string; name: string; pages: StoredPage[] } = await gm.evaluate(
    async (moduleId) => {
      const entry = await game.modules.get(moduleId).api.createCatalog();
      return {
        id: entry.id as string,
        name: entry.name as string,
        pages: entry.pages.contents
          .sort((a: any, b: any) => a.sort - b.sort)
          .map((page: any) => ({
            id: page.id as string,
            name: page.name as string,
            type: page.type as string,
            content: page.text.content as string,
          })),
      };
    },
    MODULE_ID,
  );
  try {
    expect(created.name).toBe('Cosmere Journal Styler — Catalog');
    const expected = catalogPages();
    expect(created.pages.map((page) => [page.name, page.type])).toEqual(
      expected.map((page) => [page.name, 'text']),
    );
    const stored = created.pages.map((page, index) => ({
      label: page.name,
      a: page.content,
      b: expected[index]!.html,
    }));
    expect(await domDifferences(gm, stored), 'pages enregistrées telles quelles').toEqual([]);

    // Ouvert comme un utilisateur : chaque page s'affiche avec ses blocs.
    const journalSheet = await openJournal(gm, created.id);
    for (const [index, page] of expected.entries()) {
      const pageId = created.pages[index]!.id;
      await journalSheet.locator(`.toc [data-page-id="${pageId}"] .page-heading`).click();
      const shown = journalSheet.locator(`.journal-entry-page[data-page-id="${pageId}"]`);
      for (const block of BLOCKS.filter((candidate) => candidate.family === page.family)) {
        const selector = block.classes.map((name) => `.${name}`).join('');
        await expect(shown.locator(selector).first(), block.id).toBeVisible();
      }
    }
  } finally {
    await deleteJournal(gm, created.id);
  }
});
