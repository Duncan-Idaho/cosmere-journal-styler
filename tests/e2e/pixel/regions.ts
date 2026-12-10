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
  // portrait, ou un tableau seul. Le conteneur entier, s'il ne contient que l'encart (portrait, tableau, paragraphes
  // vides) ; sinon le portrait et le tableau.
  const { table: tableSelector, wrapper: wrapperSelector } = spec;
  const portraitTables = '.sl-rp-img, .mb-rp-img, .mb-legacy-img, .mb-gilded-img';
  const images = 'div.hex-img-container, div.circle-img-container';
  const blank = (node: Node) =>
    node.nodeType === 3
      ? !node.textContent?.trim()
      : node.nodeType === 8 ||
        (node.nodeType === 1 &&
          (node as Element).tagName === 'P' &&
          !node.textContent?.trim() &&
          [...(node as Element).children].every((child) => child.tagName === 'BR'));
  const regions: Element[][] = [];
  for (const table of root.querySelectorAll(tableSelector)) {
    const parent = table.parentElement;
    if (parent && parent.matches(wrapperSelector)) {
      const tables = [...parent.children].filter(
        (child) => child.tagName === 'TABLE' && child.matches(portraitTables),
      );
      if (tables.length !== 1) continue;
      const portraits = [...parent.children].filter((child) => child.matches(images));
      const alone = [...parent.childNodes].every(
        (node) => node === table || portraits.includes(node as Element) || blank(node),
      );
      regions.push(alone ? [parent] : [...portraits, table]);
    } else if (!table.closest(wrapperSelector)) {
      regions.push([table]);
    }
  }
  return regions;
}
