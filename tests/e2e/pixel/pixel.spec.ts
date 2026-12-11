// Banc pixel perfect (#20) : pour chaque source officielle (Starter Rules du système, chaque module Stormlight et
// Mistborn), chaque bloc relevé est capturé sous le style officiel, puis dans le même journal converti sous le style
// du module de sa famille ; les images doivent être identiques au pixel. Rouge tant que les styles du module manquent.
// Le cas témoin (style officiel contre lui-même) passe ; son sabotage échoue sur chaque capture.
import { test as base, expect, type Page } from '@playwright/test';
import { GM, MODULE_ID, moduleErrors } from '../content';
import { join, leave } from '../foundry';
import {
  benchJournal,
  installRegions,
  journalKey,
  pickJournals,
  PIXEL_VIEWPORT,
  type BenchOptions,
} from './bench';
import { blockSpecs, SOURCES, styleOfFamily, type Source } from './content';
import { describeResult, failed, formatReport, type Result } from './report';

const test = base.extend<{ gm: Page }>({
  gm: async ({ browser, baseURL }, use) => {
    const session = await join(browser, baseURL!, GM, PIXEL_VIEWPORT);
    try {
      await installRegions(session.page);
      await use(session.page);
      expect(moduleErrors(session.errors, MODULE_ID), 'erreurs du module').toEqual([]);
    } finally {
      await leave(session);
    }
  },
});

/** Passe toute une source au banc ; rend les résultats, rapport joint à l'essai. */
async function benchSource(
  gm: Page,
  source: Source,
  options: BenchOptions,
  testInfo: Parameters<Parameters<typeof test>[2]>[1],
): Promise<Result[]> {
  const specs = blockSpecs(source.family);
  const { picked, missing } = await pickJournals(gm, source, specs);
  expect(picked, `${source.label} : aucun bloc trouvé`).not.toEqual([]);
  const results: Result[] = [];
  for (const journal of picked) {
    console.log(`${source.label} : ${journalKey(journal)} (${journal.blocks.join(', ')})`);
    results.push(...(await benchJournal(gm, source, journal, specs, options, testInfo)));
  }
  const report = formatReport(source.label, results, missing);
  await testInfo.attach('rapport.md', { body: report, contentType: 'text/markdown' });
  console.log(report);
  return results;
}

test.describe('cas témoin', () => {
  // Le style officiel contre lui-même, sur chaque source : le banc ne voit pas d'écart là où il n'y en a pas.
  for (const source of SOURCES) {
    test(`${source.label} : le style officiel contre lui-même, chaque capture est identique`, async ({
      gm,
    }, testInfo) => {
      const results = await benchSource(gm, source, {}, testInfo);
      expect(results.length).toBeGreaterThan(0);
      expect(results.filter((result) => result.status !== 'identique').map(describeResult)).toEqual(
        [],
      );
    });
  }

  // Et il voit le moindre écart : une teinte à peine plus sombre d'un côté.
  test('sabotage d’un côté : chaque capture est vue en écart', async ({ gm }, testInfo) => {
    const results = await benchSource(
      gm,
      SOURCES[0]!,
      { sabotage: 'filter: brightness(0.99);' },
      testInfo,
    );
    expect(results.length).toBeGreaterThan(0);
    // Strict : même un arrondi est vu.
    expect(results.filter((result) => result.status === 'identique').map(describeResult)).toEqual(
      [],
    );
  });
});

test.describe('officiel contre converti', () => {
  for (const source of SOURCES) {
    test(`${source.label} : chaque bloc converti sous ${styleOfFamily(source.family)} est identique au pixel`, async ({
      gm,
    }, testInfo) => {
      const results = await benchSource(
        gm,
        source,
        { style: styleOfFamily(source.family) },
        testInfo,
      );
      for (const result of results) {
        // Identique, ou différent seulement par arrondi (décision de l'humain, #21).
        expect.soft(failed(result), describeResult(result)).toBe(false);
      }
    });
  }
});
