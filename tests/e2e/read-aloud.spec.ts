// Essai 6 : le module rend l'encart `sl-ra` tel que le style d'origine le dessine (décision de l'humain, recette #7) :
// même image avec et sans la feuille de style du module, avec et sans premier paragraphe vide, sous chaque style.
// Les images comparées restent dans test-results/ (ignoré) : elles montrent les ornements des modules officiels.
import type { Locator, Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { expectedStyles, MODULE_ID } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal } from './journal';

const TEXT =
  'Texte d’essai de l’encart, assez long pour tenir sur deux lignes dans la page du journal.';
const CONTENTS = {
  avec: `<div class="sl-ra"><p></p><p>${TEXT}</p></div><p>Suite.</p>`,
  sans: `<div class="sl-ra"><p>${TEXT}</p></div><p>Suite.</p>`,
};
const STYLESHEET = `modules/${MODULE_ID}/styles/journal-styler.css`;

type Rect = { x: number; y: number; width: number; height: number };

/** Le rectangle de l'encart et de ce qui le suit, arrondi. */
function area(box: Locator): Promise<Rect> {
  return box.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const next = element.nextElementSibling?.getBoundingClientRect() ?? rect;
    return {
      x: Math.floor(rect.x) - 30,
      y: Math.floor(rect.y),
      width: Math.ceil(rect.width) + 30,
      height: Math.ceil(next.bottom - rect.y),
    };
  });
}

/** Retire (ou remet) l'import de la feuille de style du module dans la page ; rend vrai s'il l'a trouvé. */
function toggleModuleStylesheet(page: Page, present: boolean): Promise<boolean> {
  return page.evaluate(
    ({ href, present }) => {
      const store = globalThis as unknown as {
        cjsImport?: { sheet: CSSStyleSheet; text: string; index: number };
      };
      if (present) {
        const saved = store.cjsImport;
        if (!saved) return false;
        saved.sheet.insertRule(saved.text, saved.index);
        delete store.cjsImport;
        return true;
      }
      for (const sheet of document.styleSheets) {
        const rules = [...sheet.cssRules];
        const index = rules.findIndex((rule) => (rule as CSSImportRule).href === href);
        if (index < 0) continue;
        store.cjsImport = { sheet, text: rules[index]!.cssText, index };
        sheet.deleteRule(index);
        return true;
      }
      return false;
    },
    { href: STYLESHEET, present },
  );
}

/** Polices et ornements de l'encart chargés, puis la page repeinte avec eux. */
function painted(box: Locator): Promise<void> {
  return box.evaluate(async (element) => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    // Calculer les styles d'abord : ce sont eux qui demandent polices et images.
    const sources = [element, ...element.querySelectorAll('*')].flatMap((target) =>
      [undefined, '::before', '::after'].flatMap((pseudo) => {
        const { backgroundImage, borderImageSource, maskImage } = getComputedStyle(target, pseudo);
        return [backgroundImage, borderImageSource, maskImage].flatMap((value) =>
          [...value.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1]!),
        );
      }),
    );
    await frame();
    await document.fonts.ready;
    await Promise.all(
      [...new Set(sources)].map((src) => {
        const image = new Image();
        image.src = src;
        // Une image absente ne se charge jamais : la comparaison se fait sans elle, comme à l'écran.
        return image.decode().catch(() => undefined);
      }),
    );
    await frame();
    await frame();
  });
}

/** Image stable de la zone : ornements chargés, et deux captures égales de suite. */
async function stableShot(page: Page, box: Locator, clip: Rect): Promise<Buffer> {
  let last: Buffer = Buffer.alloc(0);
  for (let i = 0; i < 20; i++) {
    await painted(box);
    const shot = await page.screenshot({ clip, animations: 'disabled' });
    if (shot.equals(last)) return shot;
    last = shot;
  }
  throw new Error('image instable');
}

for (const style of expectedStyles()) {
  for (const [variant, content] of Object.entries(CONTENTS)) {
    test(`encart sl-ra sous ${style.id}, ${variant} paragraphe vide : rendu tel quel`, async ({
      gm,
    }, testInfo) => {
      const id = await createJournal(gm, { name: 'Essai encart', content });
      try {
        await gm.evaluate(
          async ({ id, scope, style }) => game.journal.get(id).setFlag(scope, 'style', style),
          { id, scope: MODULE_ID, style: style.id },
        );
        const journalSheet = await openJournal(gm, id);
        await expect(journalSheet).toHaveClass(new RegExp(`(^|\\s)${style.id}(\\s|$)`));
        const box = journalSheet.locator('.journal-entry-page .sl-ra');
        await expect(box).toBeVisible();
        const clip = await area(box);

        const withModule = await stableShot(gm, box, clip);
        expect(await toggleModuleStylesheet(gm, false), 'feuille du module trouvée').toBe(true);
        try {
          const without = await stableShot(gm, box, clip);
          writeFileSync(testInfo.outputPath(`${style.id}-${variant}-module.png`), withModule);
          writeFileSync(testInfo.outputPath(`${style.id}-${variant}-origine.png`), without);
          expect(withModule.equals(without), 'même image avec et sans le CSS du module').toBe(true);
        } finally {
          await toggleModuleStylesheet(gm, true);
        }
      } finally {
        await deleteJournal(gm, id);
      }
    });
  }
}
