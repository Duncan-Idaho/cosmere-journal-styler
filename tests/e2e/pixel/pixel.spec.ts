// Banc pixel perfect (#20) : pour chaque source officielle (Starter Rules du système, chaque module Stormlight et
// Mistborn), chaque bloc relevé est capturé sous le style officiel, puis dans le même journal converti sous le style
// du module de sa famille ; les images doivent être identiques au pixel. Rouge tant que les styles du module manquent.
// Le cas témoin (style officiel contre lui-même) passe ; son sabotage échoue sur chaque capture.
import { expect, type Page } from '@playwright/test';
import { ESSAIS_ID, GM, MODULE_ID, moduleErrors } from '../content';
import { creerFixtures } from '../kit/fixtures.mjs';
import {
  benchJournal,
  installRegions,
  journalKey,
  pickJournals,
  PIXEL_VIEWPORT,
  type BenchOptions,
} from './bench';
import { arbitrate, describeArbitrage } from './arbitrages';
import { blockSpecs, SOURCES, styleOfFamily, type Source } from './content';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { RESULTS_FILE } from './page';
import { takeTimings, timed } from './timings';
import { describeResult, failed, formatReport, type Result } from './report';

/** La session MJ du kit, gardée pour tout le banc, à la taille de fenêtre du banc pixel. */
const test = creerFixtures({ mj: GM, moduleEssai: ESSAIS_ID }).extend<{ gm: Page }>({
  gm: async ({ mj }, use) => {
    await mj.page.setViewportSize(PIXEL_VIEWPORT);
    await installRegions(mj.page);
    console.log(
      await mj.page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const info = gl?.getExtension('WEBGL_debug_renderer_info');
        return `[banc] WebGL : ${gl ? gl.getParameter(info!.UNMASKED_RENDERER_WEBGL) : 'absent'} ; WebGPU : ${'gpu' in navigator}`;
      }),
    );
    const seen = mj.erreurs.length;
    await use(mj.page);
    expect(moduleErrors(mj.erreurs.slice(seen), MODULE_ID), 'erreurs du module').toEqual([]);
  },
});

/**
 * Passe toute une source au banc ; rend les résultats, rapport joint à l'essai. Côté converti, la liste d'arbitrages
 * s'applique ; les résultats sont écrits dans le dossier de l'essai, pour la page des captures (`page.ts`).
 */
async function benchSource(
  gm: Page,
  source: Source,
  options: BenchOptions,
  testInfo: Parameters<Parameters<typeof test>[2]>[1],
): Promise<{ results: Result[]; stale: string[] }> {
  const specs = blockSpecs(source.family);
  const { picked, missing } = await timed('choix des journaux', () =>
    pickJournals(gm, source, specs),
  );
  expect(picked, `${source.label} : aucun bloc trouvé`).not.toEqual([]);
  let results: Result[] = [];
  for (const journal of picked) {
    console.log(`${source.label} : ${journalKey(journal)} (${journal.blocks.join(', ')})`);
    results.push(...(await benchJournal(gm, source, journal, specs, options, testInfo)));
  }
  let stale: string[] = [];
  if (options.style) {
    const arbitrated = arbitrate(source.label, results);
    results = arbitrated.results;
    stale = arbitrated.stale.map(describeArbitrage);
    mkdirSync(testInfo.outputDir, { recursive: true });
    writeFileSync(
      path.join(testInfo.outputDir, RESULTS_FILE),
      JSON.stringify({ source: source.label, results, stale }, null, 2),
    );
  }
  const report =
    formatReport(source.label, results, missing, stale) + `\nDurées : ${takeTimings()}\n`;
  await testInfo.attach('rapport.md', { body: report, contentType: 'text/markdown' });
  console.log(report);
  return { results, stale };
}

test.describe('cas témoin', () => {
  // Le style officiel contre lui-même, sur chaque source : le banc ne voit pas d'écart là où il n'y en a pas.
  for (const source of SOURCES) {
    test(`${source.label} : le style officiel contre lui-même, chaque capture est identique`, async ({
      gm,
    }, testInfo) => {
      const { results } = await benchSource(gm, source, {}, testInfo);
      expect(results.length).toBeGreaterThan(0);
      expect(results.filter((result) => result.status !== 'identique').map(describeResult)).toEqual(
        [],
      );
    });
  }

  // Et il voit le moindre écart : une teinte à peine plus sombre d'un côté.
  test('sabotage d’un côté : chaque capture est vue en écart', async ({ gm }, testInfo) => {
    const { results } = await benchSource(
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
      const { results, stale } = await benchSource(
        gm,
        source,
        { style: styleOfFamily(source.family) },
        testInfo,
      );
      for (const result of results) {
        // Identique, au plus 8/255, ou écart arbitré à la même mesure (décisions de l'humain, #31).
        expect.soft(failed(result), describeResult(result)).toBe(false);
      }
      // Un arbitrage sans écart : corrigé depuis, à retirer de la liste.
      expect.soft(stale, 'arbitrages introuvables').toEqual([]);
    });
  }
});
