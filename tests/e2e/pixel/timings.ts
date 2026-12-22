// Où passe le temps du banc pixel : durée cumulée de chaque étape, écrite dans le rapport de chaque essai.

const totals = new Map<string, { ms: number; count: number }>();

function add(step: string, start: number): void {
  const total = totals.get(step) ?? { ms: 0, count: 0 };
  total.ms += performance.now() - start;
  total.count++;
  totals.set(step, total);
}

/** Exécute `work` et ajoute sa durée à l'étape `step`. */
export async function timed<T>(step: string, work: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    add(step, start);
  }
}

/** Comme `timed`, pour un calcul synchrone. */
export function timedSync<T>(step: string, work: () => T): T {
  const start = performance.now();
  try {
    return work();
  } finally {
    add(step, start);
  }
}

/** Les durées cumulées depuis le dernier appel, de la plus longue à la plus courte, puis remises à zéro. */
export function takeTimings(): string {
  const lines = [...totals]
    .sort(([, a], [, b]) => b.ms - a.ms)
    .map(([step, { ms, count }]) => `${step} ${(ms / 1000).toFixed(1)} s (${count})`);
  totals.clear();
  return lines.join(' ; ');
}
