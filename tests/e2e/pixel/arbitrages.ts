// Liste d'arbitrages du banc pixel (#31) : les écarts au-delà de 8/255 que l'humain a vus, captures à l'appui, et
// acceptés un par un. Le banc détecte ; l'arbitrage est à part et ne relâche pas le seuil. Un écart arbitré passe
// seulement à la même mesure ; un écart nouveau ou dont la mesure change est rouge ; un arbitrage qui ne trouve plus
// son écart (corrigé depuis) est signalé, pour qu'on le retire. Rien qu'identifiants et nombres.
import type { Result } from './report';

export interface Arbitrage {
  /** Source du banc (`content.ts`, `SOURCES`). */
  source: string;
  block: string;
  /** Rang de la page de texte, puis de l'occurrence du bloc dans la page (à partir de 1). */
  page: number;
  occurrence: number;
  /** Pourquoi l'écart est accepté, en clair ; issue de la décision. */
  reason: string;
  /** Mesure : pixels au-delà de 8/255, écart maximal d'un canal (sur 255), tailles officielle puis comparée. */
  strongPixels: number;
  maxDelta: number;
  sizes: [string, string];
}

/**
 * Décisions de l'humain, captures à l'appui : `cjs-stormlight` le 2026-12-11 (#31 ; `limited` de Stonewalkers dès
 * #21), `cjs-mistborn` le 2026-12-11 (#22). Mesures relevées par `npm run test:pixel` (deux passages identiques).
 * Paragraphes vides retirés et marge des blocs (#15) : cinq écarts acceptés le 2026-12-13 (arrondis et anticrénelage
 * d'un décalage de moins d'un pixel, marge voulue entre deux blocs). Listes sans classe des livres (#37) : quatre
 * écarts acceptés le 2026-12-13 (décalage de moins d'un pixel). Mesures refaites le 2026-12-22 (#56) : dix par le rendu
 * sur la carte graphique, trois encarts de personnage de Stonewalkers, sans doute par sa version 3.1.0.
 */
/**
 * Listes sans classe des livres, comparées depuis #37 (le thème dessine tout `ul`) : quatre écarts acceptés par
 * l'humain le 2026-12-13, fiches à l'appui.
 */
const LIST_SHIFT =
  'liste décalée de moins d’un pixel, capture d’une rangée de moins, texte identique à l’œil (#37)';

export const ARBITRAGES: readonly Arbitrage[] = [
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-gilded-img',
    page: 7,
    occurrence: 1,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 40,
    maxDelta: 40,
    sizes: ['638×158', '638×158'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-gilded-img',
    page: 7,
    occurrence: 2,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 598,
    maxDelta: 34,
    sizes: ['638×122', '638×122'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-gilded-img',
    page: 7,
    occurrence: 3,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 638,
    maxDelta: 33,
    sizes: ['638×139', '638×139'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-legacy-img',
    page: 4,
    occurrence: 1,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 638,
    maxDelta: 21,
    sizes: ['638×122', '638×122'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-npc-module',
    page: 39,
    occurrence: 2,
    reason: 'colonne vide du tableau du livre (32 px) : absente de la forme sémantique (#22)',
    strongPixels: 22765,
    maxDelta: 255,
    sizes: ['638×268', '638×268'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-rp-wrapper',
    page: 6,
    occurrence: 1,
    reason: 'paragraphe `limited` du livre : le texte contourne le portrait chez nous (#22)',
    strongPixels: 7291,
    maxDelta: 225,
    sizes: ['638×277', '638×277'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-rp-wrapper',
    page: 6,
    occurrence: 2,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 638,
    maxDelta: 25,
    sizes: ['638×228', '638×228'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-rp-wrapper',
    page: 6,
    occurrence: 3,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 40,
    maxDelta: 28,
    sizes: ['638×196', '638×196'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-tsc.backward',
    page: 6,
    occurrence: 1,
    reason: 'bloc identique, décalé d’une fraction de pixel par le `limited` qui le précède (#22)',
    strongPixels: 9853,
    maxDelta: 247,
    sizes: ['638×122', '638×123'],
  },
  {
    source: 'cosmere-rpg-mistborn-scenarios',
    block: 'mb-rp-wrapper',
    page: 6,
    occurrence: 1,
    reason:
      'coin coupé de l’encart de personnage : filet découpé deux fois dans le livre, une fois chez nous (#22)',
    strongPixels: 638,
    maxDelta: 25,
    sizes: ['638×211', '638×211'],
  },
  {
    source: 'cosmere-rpg-stormlight-bridge-nine',
    block: 'sl-rp-wrapper',
    page: 2,
    occurrence: 1,
    reason:
      'filet d’un pixel entre deux pixels, rangée du bas et coin coupé, un peu plus pâle (#31)',
    strongPixels: 677,
    maxDelta: 43,
    sizes: ['638×203', '638×203'],
  },
  {
    source: 'cosmere-rpg-stormlight-bridge-nine',
    block: 'sl-rp-wrapper',
    page: 5,
    occurrence: 1,
    reason:
      'rangée sous le titre de la couleur du bandeau, plus nette que dans le livre (filet de #37, décision du 2026-12-14), et coin coupé un peu plus pâle (#31)',
    strongPixels: 678,
    maxDelta: 70,
    sizes: ['638×203', '638×203'],
  },
  {
    source: 'cosmere-rpg-stormlight-first-step',
    block: 'sl-rp-wrapper',
    page: 8,
    occurrence: 1,
    reason:
      'filet d’un pixel entre deux pixels, rangée du bas et coin coupé, un peu plus pâle (#31)',
    strongPixels: 677,
    maxDelta: 42,
    sizes: ['638×219', '638×219'],
  },
  {
    source: 'cosmere-rpg-stormlight-first-step',
    block: 'sl-rp-wrapper',
    page: 8,
    occurrence: 2,
    reason:
      'filet d’un pixel entre deux pixels, rangée du bas et coin coupé, un peu plus pâle (#31)',
    strongPixels: 638,
    maxDelta: 34,
    sizes: ['638×219', '638×219'],
  },
  {
    source: 'cosmere-rpg-stormlight-scenarios',
    block: 'sl-rp-wrapper',
    page: 3,
    occurrence: 1,
    reason:
      'filet d’un pixel entre deux pixels, rangée du bas et coin coupé, un peu plus pâle (#31)',
    strongPixels: 598,
    maxDelta: 35,
    sizes: ['638×170', '638×170'],
  },
  {
    source: 'cosmere-rpg-stormlight-scenarios',
    block: 'sl-rp-wrapper',
    page: 3,
    occurrence: 2,
    reason: 'coin coupé : un pixel par rangée sur la diagonale, un peu plus pâle (#31)',
    strongPixels: 40,
    maxDelta: 42,
    sizes: ['638×155', '638×155'],
  },
  {
    source: 'cosmere-rpg-stormlight-speak-the-words',
    block: 'sl-rp-wrapper',
    page: 6,
    occurrence: 1,
    reason:
      'rangée sous le titre de la couleur du bandeau, plus nette que dans le livre (filet de #37, décision du 2026-12-14), et coin coupé un peu plus pâle (#31)',
    strongPixels: 560,
    maxDelta: 66,
    sizes: ['638×202', '638×202'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-foundry',
    page: 4,
    occurrence: 1,
    reason:
      'icône 1,5 px plus haute : 3,5 px retenu (Handbook, First Step, Bridge Nine, Speak the Words), 5 px ici (#31)',
    strongPixels: 603,
    maxDelta: 225,
    sizes: ['638×106', '638×106'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-foundry',
    page: 4,
    occurrence: 2,
    reason:
      'icône 1,5 px plus haute : 3,5 px retenu (Handbook, First Step, Bridge Nine, Speak the Words), 5 px ici (#31)',
    strongPixels: 603,
    maxDelta: 225,
    sizes: ['638×123', '638×123'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-rp-wrapper',
    page: 6,
    occurrence: 1,
    reason:
      'rangée sous le titre de la couleur du bandeau, plus nette que dans le livre (#37), et coin coupé un peu plus pâle (#31)',
    strongPixels: 598,
    maxDelta: 70,
    sizes: ['638×236', '638×236'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-rp-wrapper',
    page: 6,
    occurrence: 2,
    reason: 'paragraphe `limited` du livre : retour à la ligne autour du portrait (#21)',
    strongPixels: 2766,
    maxDelta: 238,
    sizes: ['638×317', '638×317'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-rp-wrapper',
    page: 6,
    occurrence: 3,
    reason:
      'filet d’un pixel entre deux pixels, rangée du bas et coin coupé, un peu plus pâle (#31)',
    strongPixels: 638,
    maxDelta: 34,
    sizes: ['638×219', '638×219'],
  },
  {
    source: 'cosmere-rpg.mistborn-starter-rules',
    block: 'mb-blue',
    page: 4,
    occurrence: 2,
    reason: 'rangée du bas de l’encadré entre deux pixels (#22)',
    strongPixels: 22,
    maxDelta: 15,
    sizes: ['638×180', '638×180'],
  },
  {
    source: 'cosmere-rpg.starter-rules',
    block: 'sl-foundry',
    page: 3,
    occurrence: 1,
    reason:
      'icône 1,5 px plus haute : 3,5 px retenu (Handbook, First Step, Bridge Nine, Speak the Words), 5 px ici (#31) ; texte décalé de moins d’un pixel par la marge des blocs (#15)',
    strongPixels: 614,
    maxDelta: 225,
    sizes: ['638×161', '638×161'],
  },
  {
    source: 'cosmere-rpg-stormlight-bridge-nine',
    block: 'sl-foundry',
    page: 6,
    occurrence: 1,
    reason:
      'bloc décalé d’un quart de pixel (paragraphes vides retirés, marge des blocs) : hauteur arrondie à 94 px, texte un pixel plus bas (#15)',
    strongPixels: 6183,
    maxDelta: 245,
    sizes: ['638×93', '638×94'],
  },
  {
    source: 'cosmere-rpg-stormlight-stonewalkers',
    block: 'sl-blue',
    page: 4,
    occurrence: 1,
    reason:
      'bloc suivant collé dans le livre, 8 px plus bas chez nous (marge voulue entre deux blocs), anticrénelage du texte (#15)',
    strongPixels: 638,
    maxDelta: 231,
    sizes: ['638×107', '638×107'],
  },
  {
    source: 'cosmere-rpg-mistborn-handbook',
    block: 'glyph-quote.center',
    page: 4,
    occurrence: 1,
    reason: 'épigraphe décalée de 3 px : son fond flouté varie de 17/255 au plus (#15)',
    strongPixels: 3,
    maxDelta: 17,
    sizes: ['572×130', '572×130'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'centered',
    page: 2,
    occurrence: 1,
    reason: 'capture d’une rangée de plus (décalage de moins d’un pixel), image identique (#15)',
    strongPixels: 0,
    maxDelta: 0,
    sizes: ['600×432', '600×433'],
  },
  {
    source: 'cosmere-rpg-mistborn-handbook',
    block: 'mb-ul',
    page: 2,
    occurrence: 2,
    reason: LIST_SHIFT,
    strongPixels: 2072,
    maxDelta: 242,
    sizes: ['638×42', '638×41'],
  },
  {
    source: 'cosmere-rpg-mistborn-handbook',
    block: 'mb-ul',
    page: 2,
    occurrence: 3,
    reason: LIST_SHIFT,
    strongPixels: 2142,
    maxDelta: 242,
    sizes: ['638×42', '638×41'],
  },
  {
    source: 'cosmere-rpg-mistborn-legacy',
    block: 'mb-ul',
    page: 2,
    occurrence: 1,
    reason: LIST_SHIFT,
    strongPixels: 2734,
    maxDelta: 242,
    sizes: ['638×66', '638×65'],
  },
  {
    source: 'cosmere-rpg-stormlight-bridge-nine',
    block: 'sl-ul',
    page: 1,
    occurrence: 1,
    reason: LIST_SHIFT,
    strongPixels: 5488,
    maxDelta: 229,
    sizes: ['638×163', '638×162'],
  },
];

const sameCapture = (a: Arbitrage, r: Result) =>
  a.source === r.source &&
  a.block === r.block &&
  a.page === r.page &&
  a.occurrence === r.occurrence;

export const describeArbitrage = (a: Arbitrage): string =>
  `${a.source} ${a.block} p${a.page} #${a.occurrence} : ${a.strongPixels} > 8/255, au plus ${a.maxDelta}/255, ` +
  `${a.sizes[0]} → ${a.sizes[1]} (${a.reason})`;

/**
 * Applique la liste aux résultats d'une source : un écart à la mesure arbitrée devient `arbitre`. Rend aussi les
 * arbitrages de cette source restés sans écart (`stale`).
 */
export function arbitrate(
  source: string,
  results: readonly Result[],
  list: readonly Arbitrage[] = ARBITRAGES,
): { results: Result[]; stale: Arbitrage[] } {
  const mine = list.filter((a) => a.source === source);
  const used = new Set<Arbitrage>();
  const out = results.map((result): Result => {
    if (result.status !== 'ecart') return result;
    const arbitrage = mine.find((a) => sameCapture(a, result));
    if (!arbitrage) return result;
    used.add(arbitrage);
    const same =
      arbitrage.strongPixels === result.strongPixels &&
      arbitrage.maxDelta === result.maxDelta &&
      arbitrage.sizes[0] === result.sizes?.[0] &&
      arbitrage.sizes[1] === result.sizes?.[1];
    if (same) return { ...result, status: 'arbitre', arbitrage: arbitrage.reason };
    return {
      ...result,
      arbitrage:
        `mesure arbitrée changée : ${arbitrage.strongPixels} > 8/255, au plus ${arbitrage.maxDelta}/255, ` +
        `${arbitrage.sizes[0]} → ${arbitrage.sizes[1]}`,
    };
  });
  return { results: out, stale: mine.filter((a) => !used.has(a)) };
}
