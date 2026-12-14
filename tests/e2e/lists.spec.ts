// Listes à losanges sous les styles du module : le texte d'un élément commence à droite du losange, que l'élément
// tienne en paragraphes (forme des livres et de l'éditeur) ou non (HTML écrit hors de l'éditeur).
import { MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';

const ITEMS = ['Premier élément.', '<strong>Deuxième.</strong> Suite de l’élément.'];
const CONTENT =
  `<ul class="sans">${ITEMS.map((item) => `<li>${item}</li>`).join('')}</ul>` +
  `<ul class="avec">${ITEMS.map((item) => `<li><p>${item}</p></li>`).join('')}</ul>`;

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : le texte d’un élément de liste commence à droite du losange`, async ({ gm }) => {
    const id = await createJournal(gm, { name: `cjs-e2e listes ${style}`, content: CONTENT });
    try {
      await gm.evaluate(
        ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
        {
          id,
          scope: MODULE_ID,
          style,
        },
      );
      const journalSheet = await openJournal(gm, id);
      await expect(journalSheet).toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));
      const measure = (list: string) =>
        journalSheet.locator(`.journal-entry-page ul.${list} > li`).evaluateAll((items) =>
          items.map((item) => {
            const li = item.getBoundingClientRect();
            const marker = getComputedStyle(item, '::before');
            // Losange : carré tourné de 45°, centré sur son carré d'origine ; son bord droit, relatif au `li`.
            const side = parseFloat(marker.width);
            const markerRight = parseFloat(marker.left) + side / 2 + (side * Math.SQRT2) / 2;
            const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
            const first = walker.nextNode()!;
            const range = document.createRange();
            range.setStart(first, 0);
            range.setEnd(first, 1);
            return { markerRight, text: range.getBoundingClientRect().left - li.left };
          }),
        );
      const without = await measure('sans');
      const withP = await measure('avec');
      expect(without).toHaveLength(ITEMS.length);
      for (const { markerRight, text } of [...without, ...withP]) {
        expect(text, 'début du texte après le losange').toBeGreaterThan(markerRight);
      }
      // Même retrait avec ou sans paragraphe.
      expect(without.map(({ text }) => Math.round(text))).toEqual(
        withP.map(({ text }) => Math.round(text)),
      );
    } finally {
      await deleteJournal(gm, id);
    }
  });
}
