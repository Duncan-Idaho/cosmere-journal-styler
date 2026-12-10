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
}

export function comparePng(a: Buffer, b: Buffer): Comparison {
  const first = PNG.sync.read(a);
  const second = PNG.sync.read(b);
  const sizes: [string, string] = [
    `${first.width}×${first.height}`,
    `${second.width}×${second.height}`,
  ];
  if (a.equals(b)) return { identical: true, sizes, differentPixels: 0, maxDelta: 0 };
  const width = Math.min(first.width, second.width);
  const height = Math.min(first.height, second.height);
  let differentPixels =
    first.width * first.height + second.width * second.height - 2 * width * height;
  let maxDelta = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * first.width + x) * 4;
      const j = (y * second.width + x) * 4;
      let delta = 0;
      for (let channel = 0; channel < 4; channel++)
        delta = Math.max(delta, Math.abs(first.data[i + channel]! - second.data[j + channel]!));
      if (delta) differentPixels++;
      maxDelta = Math.max(maxDelta, delta);
    }
  }
  return { identical: differentPixels === 0, sizes, differentPixels, maxDelta };
}
