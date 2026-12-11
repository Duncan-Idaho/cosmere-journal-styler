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

export const ARBITRAGES: readonly Arbitrage[] = [];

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
