// Comparaison de deux captures PNG : identiques à l'octet, sinon taille et nombre de pixels différents.
import { PNG } from 'pngjs';

export interface Comparison {
  identical: boolean;
  /** Tailles des deux images, `largeur×hauteur`. */
  sizes: [string, string];
  /** Pixels différents (RGBA), comptés sur la partie commune ; toute la surface de l'autre en plus. */
  differentPixels: number;
  /** Plus grand écart d'un canal (0 à 255) sur la partie commune. */
  maxDelta: number;
  /** Pixels dont un canal s'écarte de plus de `THRESHOLD`, sur la partie commune. */
  strongPixels: number;
}

/**
 * Seuil du banc (décision de l'humain, 2026-12-11, #31) : un écart d'au plus 8/255 par canal est invisible (bord des
 * lettres, texture du fond flouté). Au-delà, c'est un écart : rouge, sauf arbitrage nommé (`arbitrages.ts`).
 */
export const THRESHOLD = 8;

/** Images de même taille, différentes seulement sous le seuil : au plus 8/255 sur chaque canal. */
export function withinThreshold(comparison: Comparison): boolean {
  const [first, second] = comparison.sizes;
  return !comparison.identical && first === second && comparison.maxDelta <= THRESHOLD;
}

/** Images décodées, gardées avec leur capture : un écart est comparé plusieurs fois (reprises). */
const decoded = new WeakMap<Buffer, PNG>();

function decode(png: Buffer): PNG {
  let image = decoded.get(png);
  if (!image) decoded.set(png, (image = PNG.sync.read(png)));
  return image;
}

/** Taille d'une image, lue dans l'en-tête du PNG (bloc IHDR, toujours le premier). */
const pngSize = (png: Buffer) => `${png.readUInt32BE(16)}×${png.readUInt32BE(20)}`;

export function comparePng(a: Buffer, b: Buffer): Comparison {
  const sizes: [string, string] = [pngSize(a), pngSize(b)];
  if (a.equals(b))
    return { identical: true, sizes, differentPixels: 0, maxDelta: 0, strongPixels: 0 };
  const first = decode(a);
  const second = decode(b);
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
      if (delta > THRESHOLD) strongPixels++;
      maxDelta = Math.max(maxDelta, delta);
    }
  }
  return { identical: differentPixels === 0, sizes, differentPixels, maxDelta, strongPixels };
}
