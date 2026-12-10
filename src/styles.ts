/** Un style de journal : la classe CSS posée sur la fiche, son nom (clé i18n) et ce qui le fournit. */
export interface JournalStyle {
  /** Classe CSS du style, enregistrée telle quelle dans le drapeau du journal. */
  id: string;
  /** Clé i18n du nom du style. */
  label: string;
  /** Module officiel qui fournit le CSS ; absent : fourni par le système `cosmere-rpg`. */
  moduleId?: string;
}

export const STYLES: readonly JournalStyle[] = [
  { id: 'sljsr', label: 'cosmere-journal-styler.styles.sljsr' },
];

/** Les classes de tous les styles connus, disponibles ou non : celles que le module retire avant de poser la sienne. */
export function knownStyleIds(styles: readonly JournalStyle[] = STYLES): string[] {
  return styles.map((style) => style.id);
}

/** Les styles utilisables dans ce monde : ceux du système, et ceux des modules actifs. */
export function availableStyles(
  isModuleActive: (moduleId: string) => boolean,
  styles: readonly JournalStyle[] = STYLES,
): JournalStyle[] {
  return styles.filter((style) => style.moduleId === undefined || isModuleActive(style.moduleId));
}
