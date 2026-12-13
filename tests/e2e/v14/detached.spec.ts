// Fenêtres détachées (V14) : un journal stylé mis sur un autre écran garde son style, ses blocs et ses sections
// repliables ; l'éditeur d'une page détaché dessine le tableau natif comme la page lue (#37).
import { MODULE_ID } from '../content';
import { expect, test } from '../fixtures';
import { createJournal, deleteJournal, headerEntry, openHeaderMenu, openJournal } from '../journal';

const CONTENT =
  '<div class="cjs-note"><h4>Titre</h4><p>Texte.</p></div>' +
  '<details><summary>Section</summary><p>Caché.</p></details>' +
  '<table><tbody><tr><th><p>A</p></th></tr><tr><td><p>B</p></td></tr></tbody></table>';

for (const style of ['cjs-stormlight', 'cjs-mistborn']) {
  test(`${style} : journal détaché, style, section repliable et éditeur`, async ({ gm }) => {
    const id = await createJournal(gm, { name: `Détaché ${style}`, content: CONTENT });
    try {
      await gm.evaluate(
        ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
        { id, scope: MODULE_ID, style },
      );
      const journal = await openJournal(gm, id);
      const color = (element: Element) => getComputedStyle(element).color;
      const summaryColor = await journal.locator('details > summary').evaluate(color);
      const background = (element: Element) => getComputedStyle(element).backgroundColor;
      const headerBackground = await journal
        .locator('.journal-page-content table th')
        .evaluate(background);
      const noteBorder = await journal
        .locator('.cjs-note')
        .evaluate((element) => getComputedStyle(element).backgroundImage);

      const opened = gm.context().waitForEvent('page');
      const entries = await openHeaderMenu(journal);
      await headerEntry(entries, 'detach', 'fa-arrow-up-right-from-square').click();
      const popup = await opened;
      const detached = popup.locator('.application.sheet.journal-entry');
      await expect(detached).toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));
      const details = detached.locator('details');
      await expect(details.locator('p')).toBeHidden();
      await details.locator('summary').click();
      await expect(details.locator('p')).toBeVisible();
      await expect
        .poll(() => details.locator('summary').evaluate(color), { message: 'couleur du titre' })
        .toBe(summaryColor);
      expect(
        await detached
          .locator('.cjs-note')
          .evaluate((element) => getComputedStyle(element).backgroundImage),
      ).toBe(noteBorder);

      const article = detached.locator('.journal-entry-page').first();
      await article.hover();
      await article.locator('[data-action="editPage"]').click();
      // L'éditeur s'ouvre dans la fenêtre principale ou dans la détachée, selon Foundry.
      const pageId = await gm.evaluate((id) => game.journal.get(id).pages.contents[0].id, id);
      const selector = `.application.sheet.journal-entry-page[id$="${pageId}"]`;
      await expect
        .poll(
          async () =>
            (await popup.locator(selector).count()) + (await gm.locator(selector).count()),
        )
        .toBe(1);
      const host = (await popup.locator(selector).count()) ? popup : gm;
      console.log(
        `${style} : éditeur ouvert dans la fenêtre ${host === gm ? 'principale' : 'détachée'}`,
      );
      const editor = host.locator(selector);
      if (host === gm) {
        const moved = gm.context().waitForEvent('page');
        const controls = await openHeaderMenu(editor);
        await headerEntry(controls, 'detach', 'fa-arrow-up-right-from-square').click();
        await moved;
      }
      const pages = gm.context().pages();
      const editorPage = await (async () => {
        for (const page of [...pages].reverse())
          if (await page.locator(selector).count()) return page;
        throw new Error('éditeur introuvable');
      })();
      const inEditor = editorPage.locator(selector);
      await expect(inEditor).toHaveClass(new RegExp(`(^|\\s)${style}(\\s|$)`));
      await expect
        .poll(() => inEditor.locator('.editor-content table th').evaluate(background), {
          message: 'en-tête du tableau dans l’éditeur',
        })
        .toBe(headerBackground);
      await inEditor.locator('.editor-menu [data-action="save"]').click();
      const stored = await gm.evaluate(
        (id) => game.journal.get(id).pages.contents[0].text.content as string,
        id,
      );
      console.log(`Enregistré : ${stored}`);
      expect(stored).toContain('<th');
      expect(stored).toContain('<summary>Section</summary>');
      for (const page of gm.context().pages()) if (page !== gm) await page.close();
    } finally {
      await deleteJournal(gm, id);
    }
  });
}
