// Rapport du banc pixel perfect : par source et par bloc, identique ou écart. Rien qu'identifiants et nombres : ni
// nom de journal, ni texte sous licence.

export interface Result {
  /** Source : module officiel, ou compendium du système. */
  source: string;
  /** Bloc (`sl-blue`, `mb-tsc.forward`…). */
  block: string;
  /** Journal par critères : compendium, identifiant du document (et du journal d'une aventure). */
  journal: string;
  /** Rang de la page de texte, puis de l'occurrence du bloc dans la page (à partir de 1). */
  page: number;
  occurrence: number;
  /**
   * `arrondi` : images de même taille, différentes d'au plus 8/255 (`withinThreshold`, compare.ts) ; `ecart` : images
   * différentes au-delà ; `arbitre` : écart nommé dans la liste d'arbitrages, à la même mesure (`arbitrages.ts`) ;
   * `structure` : le bloc manque d'un côté (nombre d'occurrences différent).
   */
  status: 'identique' | 'arrondi' | 'ecart' | 'arbitre' | 'structure';
  differentPixels?: number;
  /** Pixels dont un canal s'écarte de plus de 8/255. */
  strongPixels?: number;
  /** Raison de l'arbitrage (`arbitre`), ou mesure arbitrée qui ne correspond plus (`ecart`). */
  arbitrage?: string;
  /** Images de l'écart, dans le dossier de l'essai : officielle puis comparée. */
  images?: [string, string];
  /** Plus grand écart d'un canal, de 0 à 255 (`ecart`). */
  maxDelta?: number;
  /** Tailles officielle puis convertie, `largeur×hauteur`. */
  sizes?: [string, string];
  /** Positions exactes dans la fenêtre (`x,y largeur×hauteur`, fractions comprises), officielle puis comparée. */
  positions?: [string, string];
  /** Captures de chaque côté : plus d'une quand un écart a été repris. */
  attempts?: number;
  /** Occurrences dans la page, officielle puis convertie (statut `structure`). */
  counts?: [number, number];
}

/** Un échec : écart ou structure ; un arrondi (≤ 8/255) et un écart arbitré passent (décisions de l'humain, #31). */
export const failed = (result: Result): boolean =>
  result.status === 'ecart' || result.status === 'structure';

export function describeResult(result: Result): string {
  const where = `${result.block} — ${result.journal} p${result.page} #${result.occurrence}`;
  const retried = (result.attempts ?? 1) > 1 ? `, ${result.attempts} captures de chaque côté` : '';
  if (result.status === 'identique') return `${where} : identique (${result.sizes?.[0]}${retried})`;
  if (result.status === 'structure') {
    return `${where} : structure, ${result.counts?.[0]} occurrence(s) sous le style officiel, ${result.counts?.[1]} après conversion`;
  }
  const positions = result.positions ? ` (à ${result.positions[0]} → ${result.positions[1]})` : '';
  const delta = result.maxDelta === undefined ? '' : ` (au plus ${result.maxDelta}/255)`;
  if (result.status === 'arrondi') {
    return `${where} : arrondi, ${result.differentPixels} pixel(s)${delta}, ${result.sizes?.[0]}${retried}`;
  }
  const strong = result.strongPixels === undefined ? '' : `, ${result.strongPixels} > 8/255`;
  const measure = `${result.differentPixels} pixel(s)${strong}${delta}, ${result.sizes?.[0]} → ${result.sizes?.[1]}`;
  if (result.status === 'arbitre') return `${where} : arbitré (${result.arbitrage}), ${measure}`;
  const note = result.arbitrage ? ` ; ${result.arbitrage}` : '';
  return `${where} : écart de ${measure}${positions}${retried}${note}`;
}

/** Le rapport d'une source, en Markdown : un résumé par bloc, puis chaque capture. */
export function formatReport(
  source: string,
  results: readonly Result[],
  missing: readonly string[] = [],
  stale: readonly string[] = [],
): string {
  const blocks = [...new Set(results.map((result) => result.block))];
  const lines = [`# ${source}`, ''];
  lines.push(
    '| Bloc | Captures | Identiques | Arrondis | Arbitrés | Écarts |',
    '|---|---|---|---|---|---|',
  );
  for (const block of blocks) {
    const mine = results.filter((result) => result.block === block);
    const count = (status: Result['status']) => mine.filter((r) => r.status === status).length;
    const bad = mine.filter(failed).length;
    lines.push(
      `| ${block} | ${mine.length} | ${count('identique')} | ${count('arrondi')} | ${count('arbitre')} | ${bad} |`,
    );
  }
  if (missing.length) lines.push('', `Blocs absents du contenu : ${missing.join(', ')}.`);
  if (stale.length) {
    lines.push('', 'Arbitrages introuvables (corrigés depuis ? à retirer de la liste) :');
    lines.push(...stale.map((line) => `- ${line}`));
  }
  lines.push('', ...results.map((result) => `- ${describeResult(result)}`), '');
  return lines.join('\n');
}
