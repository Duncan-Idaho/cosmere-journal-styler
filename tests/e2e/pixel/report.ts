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
   * `arrondi` : images de même taille, différentes seulement par arrondi (`isRounding`, compare.ts) ; `ecart` : images
   * différentes ; `structure` : le bloc manque d'un côté (nombre d'occurrences différent).
   */
  status: 'identique' | 'arrondi' | 'ecart' | 'structure';
  differentPixels?: number;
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

/** Un échec : écart ou structure ; un arrondi est accepté (décision de l'humain, #21). */
export const failed = (result: Result): boolean =>
  result.status !== 'identique' && result.status !== 'arrondi';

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
  return `${where} : écart de ${result.differentPixels} pixel(s)${delta}, ${result.sizes?.[0]} → ${result.sizes?.[1]}${positions}${retried}`;
}

/** Le rapport d'une source, en Markdown : un résumé par bloc, puis chaque capture. */
export function formatReport(
  source: string,
  results: readonly Result[],
  missing: readonly string[] = [],
): string {
  const blocks = [...new Set(results.map((result) => result.block))];
  const lines = [`# ${source}`, ''];
  lines.push('| Bloc | Captures | Identiques | Arrondis | Écarts |', '|---|---|---|---|---|');
  for (const block of blocks) {
    const mine = results.filter((result) => result.block === block);
    const count = (status: Result['status']) => mine.filter((r) => r.status === status).length;
    const bad = mine.filter(failed).length;
    lines.push(
      `| ${block} | ${mine.length} | ${count('identique')} | ${count('arrondi')} | ${bad} |`,
    );
  }
  if (missing.length) lines.push('', `Blocs absents du contenu : ${missing.join(', ')}.`);
  lines.push('', ...results.map((result) => `- ${describeResult(result)}`), '');
  return lines.join('\n');
}
