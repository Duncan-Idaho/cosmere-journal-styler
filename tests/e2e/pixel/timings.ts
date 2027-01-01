// Où passe le temps du banc pixel : durée cumulée de chaque étape, écrite dans le rapport de chaque essai. Chaque étape
// a une limite (#71) : la page ou Chromium qui ne répond plus fait échouer l'essai en nommant l'étape, au lieu de le
// laisser attendre jusqu'à son délai (`page.evaluate` et les commandes CDP n'en ont aucun).

const totals = new Map<string, { ms: number; count: number }>();

/** Limite d'une étape, largement au-dessus de sa durée normale (de quelques millisecondes à quelques secondes). */
export const STEP_LIMIT_MS = 60_000;

function add(step: string, start: number): void {
  const total = totals.get(step) ?? { ms: 0, count: 0 };
  total.ms += performance.now() - start;
  total.count++;
  totals.set(step, total);
}

/** Exécute `work` et ajoute sa durée à l'étape `step` ; échoue s'il n'a pas répondu après `limitMs`. */
export async function timed<T>(
  step: string,
  work: () => Promise<T>,
  limitMs = STEP_LIMIT_MS,
): Promise<T> {
  const start = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`étape « ${step} » sans réponse après ${limitMs / 1000} s`)),
          limitMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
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
