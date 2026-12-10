import { describe, expect, it, vi } from 'vitest';
import { MODULE_ID } from '../src/constants';
import type { FlagDocument } from '../src/flag';
import { convertLegacyStyles, registerLegacySetting } from '../src/legacy';

type Journal = FlagDocument & { documentName: string; flags: Record<string, unknown> };

function journal(flags: Record<string, unknown> = {}, documentName = 'JournalEntry'): Journal {
  const entry: Journal = {
    documentName,
    flags: { ...flags },
    getFlag: (_scope, key) => entry.flags[key],
    setFlag: vi.fn(async (_scope: string, key: string, value: unknown) => {
      entry.flags[key] = value;
    }),
    unsetFlag: vi.fn(async (_scope: string, key: string) => {
      delete entry.flags[key];
    }),
  };
  return entry;
}

function world(stored: unknown, journals: Record<string, Journal> = {}, isActiveGM = true) {
  let value = typeof stored === 'string' ? stored : JSON.stringify(stored);
  const settings = {
    register: vi.fn(),
    get: vi.fn(() => value),
    set: vi.fn(async (_scope: string, _key: string, next: unknown) => {
      value = next as string;
    }),
  };
  const warn = vi.fn();
  const fromUuid = vi.fn(async (uuid: string) => journals[uuid] ?? null);
  return {
    settings,
    warn,
    fromUuid,
    stored: () => value,
    convert: () => convertLegacyStyles({ isActiveGM, settings, fromUuid, warn }),
  };
}

const entry = (journalId: unknown, cssClass: unknown = 'sljsr') => ({ journalId, cssClass });

describe('ancien réglage journalStyles', () => {
  it('est enregistré comme chaîne du monde, hors du menu', () => {
    const { settings } = world('[]');
    registerLegacySetting(settings);
    expect(settings.register).toHaveBeenCalledWith(MODULE_ID, 'journalStyles', {
      scope: 'world',
      config: false,
      type: String,
      default: '[]',
    });
  });

  it('pose les drapeaux puis vide le réglage', async () => {
    const a = journal();
    const b = journal();
    const run = world([entry('JournalEntry.a'), entry('JournalEntry.b', 'inconnue')], {
      'JournalEntry.a': a,
      'JournalEntry.b': b,
    });
    await run.convert();
    expect(a.setFlag).toHaveBeenCalledWith(MODULE_ID, 'style', 'sljsr');
    expect(b.flags.style).toBe('inconnue');
    expect(run.settings.set).toHaveBeenCalledWith(MODULE_ID, 'journalStyles', '[]');
    expect(run.warn).not.toHaveBeenCalled();
  });

  it('une seconde passe est sans effet', async () => {
    const a = journal();
    const run = world([entry('JournalEntry.a')], { 'JournalEntry.a': a });
    await run.convert();
    await run.convert();
    expect(a.setFlag).toHaveBeenCalledTimes(1);
    expect(run.settings.set).toHaveBeenCalledTimes(1);
    expect(run.fromUuid).toHaveBeenCalledTimes(1);
  });

  it('un joueur ou un MJ non actif ne touche à rien', async () => {
    const a = journal();
    const run = world([entry('JournalEntry.a')], { 'JournalEntry.a': a }, false);
    await run.convert();
    expect(run.settings.get).not.toHaveBeenCalled();
    expect(run.settings.set).not.toHaveBeenCalled();
    expect(a.setFlag).not.toHaveBeenCalled();
  });

  it.each(['pas du JSON', '', '{"journalId":"JournalEntry.a"}', 'null'])(
    'réglage illisible (%j) : vidé, avec avertissement',
    async (stored) => {
      const run = world(stored);
      await run.convert();
      expect(run.stored()).toBe('[]');
      expect(run.warn).toHaveBeenCalledTimes(1);
    },
  );

  it('ignore les entrées invalides et convertit les autres', async () => {
    const a = journal();
    const item = journal({}, 'Item');
    const run = world(
      [
        null,
        'texte',
        entry(3),
        entry(''),
        entry('JournalEntry.a', 5),
        entry('JournalEntry.a', '  '),
        entry('Item.i'),
        entry('JournalEntry.a'),
      ],
      { 'JournalEntry.a': a, 'Item.i': item },
    );
    await run.convert();
    expect(a.setFlag).toHaveBeenCalledTimes(1);
    expect(item.setFlag).not.toHaveBeenCalled();
    expect(run.stored()).toBe('[]');
    expect(run.warn).toHaveBeenCalled();
  });

  it('journal disparu : ignoré, le réglage est vidé', async () => {
    const a = journal();
    const run = world([entry('JournalEntry.parti'), entry('JournalEntry.a')], {
      'JournalEntry.a': a,
    });
    await run.convert();
    expect(a.flags.style).toBe('sljsr');
    expect(run.stored()).toBe('[]');
  });

  it('un UUID que fromUuid refuse vaut un journal disparu', async () => {
    const run = world([entry('n’importe.quoi')]);
    run.fromUuid.mockRejectedValue(new Error('uuid'));
    await run.convert();
    expect(run.stored()).toBe('[]');
    expect(run.warn).toHaveBeenCalled();
  });

  it('un drapeau déjà posé est conservé', async () => {
    const a = journal({ style: 'mbjsr' });
    const run = world([entry('JournalEntry.a')], { 'JournalEntry.a': a });
    await run.convert();
    expect(a.setFlag).not.toHaveBeenCalled();
    expect(a.flags.style).toBe('mbjsr');
    expect(run.stored()).toBe('[]');
  });

  it('écriture refusée (compendium verrouillé) : l’entrée reste pour la prochaine fois', async () => {
    const a = journal();
    const locked = journal();
    locked.setFlag = vi.fn(async () => {
      throw new Error('locked');
    });
    const run = world([entry('Compendium.x'), entry('JournalEntry.a')], {
      'Compendium.x': locked,
      'JournalEntry.a': a,
    });
    await run.convert();
    expect(a.flags.style).toBe('sljsr');
    expect(JSON.parse(run.stored())).toEqual([entry('Compendium.x')]);
    expect(run.warn).toHaveBeenCalled();
  });
});
