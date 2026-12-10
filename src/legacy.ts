import { MODULE_ID } from './constants';
import { readStyle, writeStyle, type FlagDocument } from './flag';

/** Réglage monde de l'ancienne version : `[{ journalId, cssClass }]` en JSON, `journalId` = UUID du journal. */
export const LEGACY_SETTING = 'journalStyles';
const EMPTY = '[]';

export interface LegacySettings {
  register(
    scope: string,
    key: string,
    data: { scope: 'world'; config: boolean; type: StringConstructor; default: string },
  ): void;
  get(scope: string, key: string): unknown;
  set(scope: string, key: string, value: string): Promise<unknown>;
}

export function registerLegacySetting(settings: Pick<LegacySettings, 'register'>): void {
  settings.register(MODULE_ID, LEGACY_SETTING, {
    scope: 'world',
    config: false,
    type: String,
    default: EMPTY,
  });
}

interface LegacyEntry {
  journalId: string;
  cssClass: string;
}

const isFilled = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

function isLegacyEntry(value: unknown): value is LegacyEntry {
  if (value === null || typeof value !== 'object') return false;
  const { journalId, cssClass } = value as Record<string, unknown>;
  return isFilled(journalId) && isFilled(cssClass);
}

function parseEntries(raw: unknown): unknown[] | undefined {
  try {
    const parsed: unknown = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export interface ConvertOptions {
  /** `game.users.activeGM?.isSelf` : un seul client convertit. */
  isActiveGM: boolean;
  settings: Pick<LegacySettings, 'get' | 'set'>;
  fromUuid: (uuid: string) => Promise<unknown>;
  warn: (message: string, ...details: unknown[]) => void;
}

const isJournal = (document: unknown): document is FlagDocument =>
  (document as { documentName?: unknown }).documentName === 'JournalEntry';

/**
 * Pose en drapeaux les styles de l'ancien réglage, puis le vide. Un drapeau déjà posé l'emporte. Seules restent les
 * entrées dont l'écriture a échoué (compendium verrouillé…), pour ne rien perdre : nouvel essai au prochain `ready`.
 */
export async function convertLegacyStyles({
  isActiveGM,
  settings,
  fromUuid,
  warn,
}: ConvertOptions): Promise<void> {
  if (!isActiveGM) return;
  const raw = settings.get(MODULE_ID, LEGACY_SETTING);
  if (raw === EMPTY) return;

  let entries = parseEntries(raw);
  if (entries === undefined) {
    warn(`${MODULE_ID} | ancien réglage illisible, ignoré`, raw);
    entries = [];
  }

  const failed: LegacyEntry[] = [];
  for (const entry of entries) {
    if (!isLegacyEntry(entry)) {
      warn(`${MODULE_ID} | entrée invalide de l’ancien réglage, ignorée`, entry);
      continue;
    }
    const document = await fromUuid(entry.journalId).catch(() => null);
    if (!document || !isJournal(document)) {
      warn(`${MODULE_ID} | journal de l’ancien réglage introuvable, ignoré`, entry);
      continue;
    }
    if (readStyle(document) !== undefined) continue;
    try {
      await writeStyle(document, entry.cssClass);
    } catch (error) {
      warn(`${MODULE_ID} | style non converti, nouvel essai au prochain chargement`, entry, error);
      failed.push(entry);
    }
  }

  const rest = JSON.stringify(failed);
  if (rest !== raw) await settings.set(MODULE_ID, LEGACY_SETTING, rest);
}
