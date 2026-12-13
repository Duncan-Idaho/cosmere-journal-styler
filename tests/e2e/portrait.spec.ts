// Portrait de l'encart de personnage au premier plan sous cjs-stormlight (#29) : le portrait dans l'encart (forme du
// catalogue) et le portrait seul posé avant un encart (forme convertie des aventures dont le portrait est un conteneur
// à part, Scenarios) ; le corps translucide et flouté de l'encart ne doit jamais le recouvrir.
import { COMMON, DEFAULT_PORTRAIT, portrait } from '../../src/blocks';
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';

const TEXT = '<p>Texte d’essai de l’encart de personnage.</p>';
const BOX = (image?: string) =>
  portrait([COMMON.character], {
    title: 'Un personnage',
    image,
    content: [TEXT, TEXT, TEXT, TEXT],
  });

const CONTENTS = {
  'portrait dans l’encart': `<p>Avant.</p>${BOX(DEFAULT_PORTRAIT)}<p>Après.</p>`,
  'portrait seul avant l’encart': `<p>Avant.</p><div class="${COMMON.character}"><img src="${DEFAULT_PORTRAIT}"></div>${BOX()}<p>Après.</p>`,
};

for (const [label, content] of Object.entries(CONTENTS)) {
  test(`cjs-stormlight : ${label}, le portrait est au premier plan`, async ({ gm }) => {
    const id = await createJournal(gm, { name: `cjs-e2e portrait ${label}`, content });
    try {
      await gm.evaluate(
        ({ id, scope }) => game.journal.get(id).setFlag(scope, 'style', 'cjs-stormlight'),
        { id, scope: MODULE_ID },
      );
      const journalSheet = await openJournal(gm, id);
      await expect(journalSheet).toHaveClass(/(^|\s)cjs-stormlight(\s|$)/);
      const image = journalSheet.locator(`.journal-entry-page .${COMMON.character} > img`);
      await expect(image).toHaveCount(1);
      await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.complete))
        .toBe(true);
      // Ce que la page montre au-dessus de chaque point du portrait (sous le masque hexagonal) : le portrait lui-même.
      const covered = await image.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const points = [0.3, 0.5, 0.7].flatMap((fx) =>
          [0.3, 0.5, 0.7].map((fy) => [rect.x + fx * rect.width, rect.y + fy * rect.height]),
        );
        return points
          .map(([x, y]) => document.elementFromPoint(x!, y!))
          .filter((top) => top !== element)
          .map((top) =>
            top ? `${top.tagName.toLowerCase()}.${[...top.classList].join('.')}` : 'rien',
          );
      });
      expect(covered, 'éléments peints sur le portrait').toEqual([]);
    } finally {
      await deleteJournal(gm, id);
    }
  });
}
