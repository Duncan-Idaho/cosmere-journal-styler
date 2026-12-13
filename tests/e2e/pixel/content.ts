// Ce que le banc pixel perfect (#20) sait du contenu officiel, sans Foundry ni Playwright : vérifié sous Vitest
// (tests/pixel.test.ts). Aucun nom ni texte sous licence : les contenus sont retrouvés par critères (paquet, classe,
// premier identifiant).
import { BLOCKS, type Block, type Family } from '../../../src/blocks';
import { INSTANCE_NAME } from '../instance';
import { OFFICIAL_MODULES } from '../content';

/** Les modules officiels Mistborn (ils posent `mbjhb`) : aussi dans le registre, nommés ici pour le banc. */
export const MISTBORN_MODULES = [
  'cosmere-rpg-mistborn-handbook',
  'cosmere-rpg-mistborn-legacy',
  'cosmere-rpg-mistborn-scenarios',
  'cosmere-rpg-mistborn-worldguide',
] as const;

/** Tous les modules officiels, Stormlight et Mistborn : installés et actifs pour ce banc. */
export const PIXEL_MODULES = [...new Set([...OFFICIAL_MODULES, ...MISTBORN_MODULES])].sort();

/** Instance propre au banc : elle a plus de modules que celle de `test:e2e`. */
export const PIXEL_INSTANCE = process.env.E2E_INSTANCE ?? `${INSTANCE_NAME}-pixel`;

/** Une source de contenu officiel : les compendiums de journaux et d'aventures d'un paquet. */
export interface Source {
  /** Nom dans le rapport : identifiant du module, ou du compendium du système. */
  label: string;
  family: Family;
  /** Compendiums retenus : ceux du module, ou un compendium du système. */
  packageName: string;
  pack?: string;
}

const familyOf = (moduleId: string): Family =>
  moduleId.includes('-mistborn-') ? 'mistborn' : 'stormlight';

/** Les Starter Rules du système (Stormlight et Mistborn), puis chaque module officiel. */
export const SOURCES: readonly Source[] = [
  {
    label: 'cosmere-rpg.starter-rules',
    family: 'stormlight',
    packageName: 'cosmere-rpg',
    pack: 'cosmere-rpg.starter-rules',
  },
  {
    label: 'cosmere-rpg.mistborn-starter-rules',
    family: 'mistborn',
    packageName: 'cosmere-rpg',
    pack: 'cosmere-rpg.mistborn-starter-rules',
  },
  ...PIXEL_MODULES.map((id) => ({ label: id, family: familyOf(id), packageName: id })),
];

/** Le style du module pour une famille. */
export const styleOfFamily = (family: Family): string => `cjs-${family}`;

/**
 * Où trouver un bloc dans un contenu rendu. `selector` : l'élément du bloc. Forme datée d'un encart de personnage :
 * le tableau `table` enfant d'un conteneur `wrapper` (ou seul), comme la conversion le lit (`src/convert.ts`).
 */
export interface RegionSpec {
  selector: string;
  wrapper?: string;
  table?: string;
}

export interface BlockSpec {
  id: string;
  /** Sous le style officiel, avant conversion. */
  dated: RegionSpec;
  /** Sous le style du module, après conversion. */
  semantic: RegionSpec;
}

/** Le tableau de la forme datée d'un encart de personnage. */
const PORTRAIT_TABLE: Record<string, string> = {
  'sl-rp-wrapper': 'sl-rp-img',
  'mb-rp-wrapper': 'mb-rp-img',
  'mb-legacy-img': 'mb-legacy-img',
  'mb-gilded-img': 'mb-gilded-img',
};

/** Le sélecteur d'un élément qui porte toutes ces classes. */
const classSelector = (classes: readonly string[]) => classes.map((name) => `.${name}`).join('');

/**
 * Tableaux et listes natifs (#37) : le thème dessine tout `table` qui a des cases et tout `ul`, ceux que les livres ont
 * sans classe compris. Ils sont capturés aussi, des deux côtés : la conversion garde chacun à sa place. Un tableau vide
 * des livres (sans case) n'est pas redessiné ; un tableau à classe d'une famille (bloc non converti) n'est pas compté.
 */
const NATIVE: Partial<
  Record<Block['kind'], { dated: (official: string) => string; semantic: string }>
> = {
  table: {
    dated: (official) => `table${official}, table:not([class]):has(td, th)`,
    semantic: 'table:has(td, th):not([class*="sl-"], [class*="mb-"])',
  },
  list: { dated: () => 'ul', semantic: 'ul' },
};

export function blockSpec(block: Block): BlockSpec {
  // Avant conversion, les classes officielles du bloc ; après, ses classes communes (#34), ou l'élément natif (#37).
  const official = classSelector(block.official);
  const selector = block.selector;
  const native = NATIVE[block.kind];
  if (native) {
    return {
      id: block.id,
      dated: { selector: native.dated(official) },
      semantic: { selector: native.semantic },
    };
  }
  if (block.kind !== 'portrait') {
    return { id: block.id, dated: { selector: official }, semantic: { selector } };
  }
  const table = PORTRAIT_TABLE[block.id];
  if (!table) throw new Error(`${block.id} : encart de personnage sans tableau connu`);
  const prefix = block.family === 'mistborn' ? 'mb' : 'sl';
  return {
    id: block.id,
    dated: { selector: official, wrapper: `div.${prefix}-rp-wrapper`, table: `table.${table}` },
    // Le portrait seul (conteneur sans encart, converti en `div` à l'image seule) n'est pas un encart.
    semantic: { selector: `div${selector}:has(> :not(img))` },
  };
}

/** Les blocs d'une famille, à chercher dans le contenu officiel. */
export const blockSpecs = (family: Family): BlockSpec[] =>
  BLOCKS.filter((block) => block.family === family).map(blockSpec);

/** Captures par bloc et par journal : les premières occurrences (`PIXEL_LIMIT`, 3 par défaut). */
export const CAPTURE_LIMIT = Number(process.env.PIXEL_LIMIT ?? 3);
