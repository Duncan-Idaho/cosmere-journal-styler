// Essai 6 : l'encart `sl-ra` a la même boîte avec et sans premier paragraphe vide, sous chaque style disponible.
// Les images comparées restent dans test-results/ (ignoré) : elles montrent les ornements des modules officiels.
import type { Locator, Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { expectedStyles, MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';

const TEXT =
  'Texte d’essai de l’encart, assez long pour tenir sur deux lignes dans la page du journal.';
const WITH_EMPTY = `<div class="sl-ra"><p></p><p>${TEXT}</p></div><p>Suite.</p>`;
const WITHOUT_EMPTY = `<div class="sl-ra"><p>${TEXT}</p></div><p>Suite.</p>`;

interface Measure {
  box: { x: number; y: number; width: number; height: number };
  text: { x: number; y: number; width: number; height: number };
}

async function measure(box: Locator): Promise<Measure> {
  return box.evaluate((element) => {
    const round = (rect: DOMRect) => ({
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    });
    const text = [...element.querySelectorAll('p')].find((p) => p.textContent !== '')!;
    return {
      box: round(element.getBoundingClientRect()),
      text: round(text.getBoundingClientRect()),
    };
  });
}

/** Remplace le contenu de la page de texte et attend son nouveau rendu dans la fiche. */
async function setContent(page: Page, journalSheet: Locator, id: string, content: string) {
  const emptyFirst = content === WITH_EMPTY;
  await page.evaluate(
    async ({ id, content }) => {
      const [entryPage] = game.journal.get(id).pages.contents;
      await entryPage.update({ 'text.content': content });
    },
    { id, content },
  );
  await expect(journalSheet.locator('.sl-ra > p:first-child:empty')).toHaveCount(
    emptyFirst ? 1 : 0,
  );
  const box = journalSheet.locator('.journal-entry-page .sl-ra');
  await expect(box).toBeVisible();
  // Mise en page stable : deux mesures égales (images de l'ornement chargées).
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await measure(box));
      const stable = now === last;
      last = now;
      return stable;
    })
    .toBe(true);
  return box;
}

for (const style of expectedStyles()) {
  test(`encart sl-ra sous ${style.id} : même boîte avec et sans premier paragraphe vide`, async ({
    gm,
  }, testInfo) => {
    const id = await createJournal(gm, { name: 'Essai encart', content: WITH_EMPTY });
    try {
      await gm.evaluate(
        async ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
        { id, scope: MODULE_ID, style: style.id },
      );
      const journalSheet = await openJournal(gm, id);
      await expect(journalSheet).toHaveClass(new RegExp(`(^|\\s)${style.id}(\\s|$)`));

      const shots: Buffer[] = [];
      const measures: Measure[] = [];
      for (const [variant, content] of [
        ['avec', WITH_EMPTY],
        ['sans', WITHOUT_EMPTY],
      ] as const) {
        const box = await setContent(gm, journalSheet, id, content);
        const measured = await measure(box);
        measures.push(measured);
        const shot = await gm.screenshot({ clip: measured.box, animations: 'disabled' });
        writeFileSync(testInfo.outputPath(`${style.id}-${variant}.png`), shot);
        shots.push(shot);
      }
      expect(measures[1], 'boîte et texte sans le paragraphe vide').toEqual(measures[0]);
      expect(shots[1].equals(shots[0]), 'même image avec et sans le paragraphe vide').toBe(true);
    } finally {
      await deleteJournal(gm, id);
    }
  });
}
