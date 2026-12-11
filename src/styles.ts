/** Un style de journal : la classe CSS posée sur la fiche, son nom (clé i18n) et ce qui le fournit. */
export interface JournalStyle {
  /** Classe CSS du style, enregistrée telle quelle dans le drapeau du journal. */
  id: string;
  /** Clé i18n du nom du style. */
  label: string;
  /** Modules officiels qui fournissent le CSS (un seul suffit) ; absent : fourni par le système ou ce module. */
  moduleIds?: readonly string[];
}

const stormlight = (name: string) => `cosmere-rpg-stormlight-${name}`;
const mistborn = (name: string) => `cosmere-rpg-mistborn-${name}`;

/** Un style du système ou de ce module ; la clé du nom suit la classe. */
const own = (id: string): JournalStyle => ({ id, label: `cosmere-journal-styler.styles.${id}` });

/** Un style de modules officiels Stormlight ; la clé du nom suit la classe. */
const official = (id: string, ...names: string[]): JournalStyle => ({
  ...own(id),
  moduleIds: names.map(stormlight),
});

export const STYLES: readonly JournalStyle[] = [
  // Les styles propres du module, en tête de liste (#14) : ils attendent la forme sémantique des blocs.
  own('cjs-stormlight'),
  own('cjs-mistborn'),
  // Starter Rules du système, Stormlight et Mistborn.
  own('sljsr'),
  own('mbjsr'),
  // Classes relevées dans les modules 3.0.x ; Handbook et Scenarios posent la même.
  official('sljhb', 'handbook', 'scenarios'),
  official('sljwg', 'worldguide'),
  official('sljfs', 'first-step'),
  official('sljsw', 'stonewalkers'),
  official('sljb9', 'bridge-nine'),
  official('sljstw', 'speak-the-words'),
  official('sljaa', 'advanced-adversaries'),
  // Les quatre modules Mistborn posent la même classe.
  {
    ...own('mbjhb'),
    moduleIds: ['handbook', 'legacy', 'scenarios', 'worldguide'].map(mistborn),
  },
];

/** Les styles de la famille Mistborn : leur bandeau de chapitre est `mb-chapter-header`. */
const MISTBORN_STYLES: readonly string[] = ['cjs-mistborn', 'mbjsr', 'mbjhb'];

/** La classe du bandeau de chapitre qu'un style attend, comme le système la pose (`sl-` ou `mb-`). */
export function chapterHeaderClass(style: string): string {
  return MISTBORN_STYLES.includes(style) ? 'mb-chapter-header' : 'sl-chapter-header';
}

/** Les classes de tous les styles connus, disponibles ou non : celles que le module retire avant de poser la sienne. */
export function knownStyleIds(styles: readonly JournalStyle[] = STYLES): string[] {
  return styles.map((style) => style.id);
}

/** Les styles utilisables dans ce monde : ceux du système, et ceux des modules actifs. */
export function availableStyles(
  isModuleActive: (moduleId: string) => boolean,
  styles: readonly JournalStyle[] = STYLES,
): JournalStyle[] {
  return styles.filter(
    (style) => style.moduleIds === undefined || style.moduleIds.some(isModuleActive),
  );
}

/** Modules officiels Stormlight, dans l'ordre du registre : chacun livre le soleil de l'encart jaune. */
const STORMLIGHT_MODULES = [...new Set(STYLES.flatMap((style) => style.moduleIds ?? []))]
  .filter((id) => id.startsWith(stormlight('')))
  .sort();

/**
 * Le soleil de l'encart jaune (`sl-ra`) : l'image du premier module officiel Stormlight actif (identique dans les
 * huit), référencée, jamais copiée ; aucun sans module actif (boîte jaune sans image).
 */
export function stormlightGlyph(isModuleActive: (moduleId: string) => boolean): string | undefined {
  const id = STORMLIGHT_MODULES.find(isModuleActive);
  return id === undefined ? undefined : `modules/${id}/assets/journal/ra-glyph.webp`;
}

/** Le module qui livre les images du bandeau du lien entre les ères (`mb-tsc`), le seul qui emploie ce bloc. */
const LEGACY = mistborn('legacy');

/**
 * Les images du bandeau du lien entre les ères (`mb-tsc`, chevrons vers l'avant ou l'arrière), par nom d'image posée
 * sur la fiche : celles du module Mistborn Legacy actif, référencées, jamais copiées ; sinon aucune (bandeau uni).
 */
export function timeSkipArt(
  isModuleActive: (moduleId: string) => boolean,
): Record<'mb-tsc-forward' | 'mb-tsc-backward', string | undefined> {
  const art = (sense: string) =>
    isModuleActive(LEGACY) ? `modules/${LEGACY}/assets/journal/timeskip_${sense}.webp` : undefined;
  return { 'mb-tsc-forward': art('forward'), 'mb-tsc-backward': art('backward') };
}
