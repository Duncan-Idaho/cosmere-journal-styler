// Thèmes (#34) : le journal catalogue, pages Stormlight et Mistborn comprises, se lit entièrement sous chacun des deux
// styles du module. Chaque bloc de chaque page a le style du thème choisi : son rendu diffère de celui de la même
// page sans le thème, et un bloc commun aux deux familles a le même rendu sur les deux pages.
import type { Locator } from '@playwright/test';
import { BLOCKS, type Block } from '../../src/blocks';
import { catalogPages } from '../../src/catalog';
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { deleteJournal, openJournal } from './journal';

/** Ce qui dessine un bloc : propriétés calculées de l'élément, de ses pseudo-éléments et de son titre. */
type Signature = Record<string, string>;

/**
 * La signature de chaque bloc de la page, dans l'ordre du registre : la première occurrence de ses classes. Sans le
 * thème (`without`), la classe du style est retirée de la fiche le temps de la mesure.
 */
function signatures(
  sheet: Locator,
  {
    page,
    style,
    blocks,
    without,
  }: { page: string; style: string; blocks: Block[]; without: boolean },
): Promise<Record<string, Signature>> {
  const selectors = blocks.map((block) => ({
    id: block.id,
    selector: block.selector,
  }));
  return sheet.evaluate(
    (root, { page, style, selectors, without }) => {
      const PROPERTIES = [
        'color',
        'background-color',
        'background-image',
        'border-top-color',
        'border-left-color',
        'border-bottom-color',
        'border-top-width',
        'border-left-width',
        'border-bottom-width',
        'font-family',
        'font-style',
        'font-weight',
        'font-variant-caps',
        'mask-image',
        'clip-path',
        'display',
        'content',
      ];
      const of = (element: Element | null, pseudo?: string) => {
        if (!element) return {};
        const computed = getComputedStyle(element, pseudo);
        return Object.fromEntries(
          PROPERTIES.map((name) => [`${pseudo ?? ''}${name}`, computed.getPropertyValue(name)]),
        );
      };
      if (without) root.classList.remove(style);
      try {
        // Le contenu de la page : son titre (`h1` de l'en-tête) n'est pas un titre de chapitre (#37).
        const shown = root.querySelector(
          `.journal-entry-page[data-page-id="${page}"] .journal-page-content`,
        )!;
        return Object.fromEntries(
          selectors.map(({ id, selector }) => {
            const element = shown.querySelector(selector);
            if (!element) return [id, { missing: 'true' }];
            const title = element.querySelector(
              ':scope > h4, :scope > tbody > tr:first-child > th',
            );
            const signature: Record<string, string> = {
              ...of(element),
              ...of(element, '::before'),
              ...of(element, '::after'),
            };
            for (const [name, value] of Object.entries(of(title))) signature[`h4 ${name}`] = value;
            return [id, signature];
          }),
        );
      } finally {
        if (without) root.classList.add(style);
      }
    },
    { page, style, selectors, without },
  );
}

/** Les propriétés qui diffèrent entre deux signatures. */
const differences = (a: Signature, b: Signature) =>
  Object.keys({ ...a, ...b }).filter((name) => a[name] !== b[name]);

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`catalogue sous ${style} : chaque bloc de chaque page a le style du thème`, async ({
    gm,
  }) => {
    const created: { id: string; pages: string[] } = await gm.evaluate(async (moduleId) => {
      const entry = await game.modules.get(moduleId).api.createCatalog();
      return {
        id: entry.id as string,
        pages: entry.pages.contents
          .sort((a: any, b: any) => a.sort - b.sort)
          .map((page: any) => page.id as string),
      };
    }, MODULE_ID);
    try {
      await gm.evaluate(
        ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
        { id: created.id, scope: MODULE_ID, style },
      );
      const sheet = await openJournal(gm, created.id);
      await expect(sheet).toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));

      const themed: Record<string, Record<string, Signature>> = {};
      for (const [index, page] of catalogPages().entries()) {
        const pageId = created.pages[index]!;
        await sheet.locator(`.toc [data-page-id="${pageId}"] .page-heading`).click();
        const shown = sheet.locator(
          `.journal-entry-page[data-page-id="${pageId}"] .journal-page-content`,
        );
        await expect(shown).toBeVisible();
        // L'image centrée est l'image de l'éditeur de Foundry : pas un bloc à cadre du thème.
        const blocks = BLOCKS.filter(
          (block) => block.family === page.family && block.kind !== 'image',
        );
        for (const block of blocks) {
          const selector = block.selector;
          await expect(shown.locator(selector).first(), `${page.name} ${block.id}`).toBeVisible();
        }
        const options = { page: pageId, style, blocks };
        const withTheme = await signatures(sheet, { ...options, without: false });
        const withoutTheme = await signatures(sheet, { ...options, without: true });
        const unstyled = blocks
          .filter(
            (block) => differences(withTheme[block.id]!, withoutTheme[block.id]!).length === 0,
          )
          .map((block) => block.id);
        expect(unstyled, `${page.name} : blocs sans le style de ${style}`).toEqual([]);
        themed[page.family] = withTheme;
      }

      // Un bloc commun aux deux familles (mêmes classes) : même rendu sur la page Stormlight et la page Mistborn.
      const mismatched = BLOCKS.filter(
        (block) => block.family === 'stormlight' && block.kind !== 'image' && block.kind !== 'tag',
      ).flatMap((block) => {
        const twin = BLOCKS.find(
          (other) => other.family === 'mistborn' && other.selector === block.selector,
        );
        if (!twin) return [];
        const diff = differences(themed.stormlight![block.id]!, themed.mistborn![twin.id]!);
        return diff.length ? [`${block.selector} : ${diff.join(', ')}`] : [];
      });
      expect(mismatched, 'blocs communs rendus différemment d’une page à l’autre').toEqual([]);
    } finally {
      await deleteJournal(gm, created.id);
    }
  });
}
