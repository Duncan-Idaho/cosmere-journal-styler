// Les régions d'un bloc dans un contenu rendu : chacune, les éléments dont l'union est capturée. Fonction autonome
// (aucune dépendance, aucune fermeture) : elle est injectée telle quelle dans la page de Foundry, et vérifiée sous
// Vitest (tests/pixel.test.ts).
import type { RegionSpec } from './content';

export function findRegions(root: ParentNode, spec: RegionSpec): Element[][] {
  const outermost = (selector: string) => {
    const found = [...root.querySelectorAll(selector)];
    return found.filter(
      (element) => !found.some((other) => other !== element && other.contains(element)),
    );
  };
  if (!spec.table || !spec.wrapper) return outermost(spec.selector).map((element) => [element]);

  // Forme datée d'un encart de personnage, lue comme la conversion la lit : un conteneur et son unique tableau de
  // portrait, ou un tableau seul. La région est le tableau : le conteneur compterait aussi ses paragraphes vides, que
  // la conversion laisse autour du bloc ; le portrait, qui déborde du tableau, est dans la boîte capturée.
  const { table: tableSelector, wrapper: wrapperSelector } = spec;
  const portraitTables = '.sl-rp-img, .mb-rp-img, .mb-legacy-img, .mb-gilded-img';
  const regions: Element[][] = [];
  for (const table of root.querySelectorAll(tableSelector)) {
    const parent = table.parentElement;
    if (parent && parent.matches(wrapperSelector)) {
      const tables = [...parent.children].filter(
        (child) => child.tagName === 'TABLE' && child.matches(portraitTables),
      );
      if (tables.length === 1) regions.push([table]);
    } else if (!table.closest(wrapperSelector)) {
      regions.push([table]);
    }
  }
  return regions;
}
