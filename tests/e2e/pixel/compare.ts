// Comparaison de deux captures PNG : identiques à l'octet, sinon taille et nombre de pixels différents.
import { PNG } from 'pngjs';

export interface Comparison {
  identical: boolean;
  /** Tailles des deux images, `largeur×hauteur`. */
  sizes: [string, string];
  /** Pixels différents (RGBA), comptés sur la partie commune ; toute la surface de l'autre en plus. */
  differentPixels: number;
  /** Plus grand écart d'un canal (0 à 255) sur la partie commune : 1 ou 2, un arrondi ; davantage, un écart visible. */
  maxDelta: number;
  /** Pixels dont un canal s'écarte de plus de `ROUNDING_DELTA`. */
  strongPixels: number;
}

/**
 * Tolérance d'arrondi (décision de l'humain, #21) : la forme sémantique n'a pas d'élément pour le corps d'un encart,
 * le texte n'est donc pas composé dans la même couche que dans les livres (±1 à ±7 sur les bords des lettres), et un
 * bord antialiasé peut l'être une fois de moins (coin coupé de l'encart de personnage).
 */
export const ROUNDING_DELTA = 8;
export const EDGE_DELTA = 42;
export const EDGE_PIXELS = 60;

/**
 * Images de même taille, différentes seulement par arrondi : au plus 8/255 ; ou au plus 42/255 sur moins d'une rangée
 * de la largeur et 60 pixels (le bord bas du filet, entre deux pixels, et le coin coupé).
 */
export function isRounding(comparison: Comparison): boolean {
  const [first, second] = comparison.sizes;
  if (comparison.identical || first !== second) return false;
  return (
    comparison.maxDelta <= ROUNDING_DELTA ||
    (comparison.maxDelta <= EDGE_DELTA &&
      comparison.strongPixels < Number(first.split('×')[0]) + EDGE_PIXELS)
  );
}

export function comparePng(a: Buffer, b: Buffer): Comparison {
  const first = PNG.sync.read(a);
  const second = PNG.sync.read(b);
  const sizes: [string, string] = [
    `${first.width}×${first.height}`,
    `${second.width}×${second.height}`,
  ];
  if (a.equals(b))
    return { identical: true, sizes, differentPixels: 0, maxDelta: 0, strongPixels: 0 };
  const width = Math.min(first.width, second.width);
  const height = Math.min(first.height, second.height);
  let differentPixels =
    first.width * first.height + second.width * second.height - 2 * width * height;
  let maxDelta = 0;
  let strongPixels = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * first.width + x) * 4;
      const j = (y * second.width + x) * 4;
      let delta = 0;
      for (let channel = 0; channel < 4; channel++)
        delta = Math.max(delta, Math.abs(first.data[i + channel]! - second.data[j + channel]!));
      if (delta) differentPixels++;
      if (delta > ROUNDING_DELTA) strongPixels++;
      maxDelta = Math.max(maxDelta, delta);
    }
  }
  return { identical: differentPixels === 0, sizes, differentPixels, maxDelta, strongPixels };
}
