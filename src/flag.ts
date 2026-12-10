import { MODULE_ID } from './constants';
import type { JournalStyle } from './styles';

export const STYLE_FLAG = 'style';

/** Ce que le module utilise d'un journal pour lire et écrire son drapeau. */
export interface FlagDocument {
  getFlag(scope: string, key: string): unknown;
  setFlag(scope: string, key: string, value: unknown): Promise<unknown>;
  unsetFlag(scope: string, key: string): Promise<unknown>;
}

/** Le style enregistré sur le journal ; `undefined` : Automatique. */
export function readStyle(entry: FlagDocument): string | undefined {
  const value = entry.getFlag(MODULE_ID, STYLE_FLAG);
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** Enregistre le style choisi ; `undefined` (Automatique) retire le drapeau. */
export async function writeStyle(entry: FlagDocument, style: string | undefined): Promise<void> {
  if (readStyle(entry) === style) return;
  if (style === undefined) await entry.unsetFlag(MODULE_ID, STYLE_FLAG);
  else await entry.setFlag(MODULE_ID, STYLE_FLAG, style);
}

/** Le style à appliquer au rendu : celui du drapeau s'il est disponible, sinon Automatique. */
export function resolveStyle(
  entry: FlagDocument,
  available: readonly JournalStyle[],
): string | undefined {
  const style = readStyle(entry);
  return available.some((candidate) => candidate.id === style) ? style : undefined;
}
