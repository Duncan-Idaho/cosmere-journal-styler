import { describe, expect, it, vi } from 'vitest';
import { MODULE_ID } from '../src/constants';
import { readStyle, resolveStyle, writeStyle, type FlagDocument } from '../src/flag';

function journal(
  flags: Record<string, unknown> = {},
): FlagDocument & { flags: Record<string, unknown> } {
  return {
    flags: { ...flags },
    getFlag(scope, key) {
      expect(scope).toBe(MODULE_ID);
      return this.flags[key];
    },
    setFlag: vi.fn(async function (
      this: { flags: Record<string, unknown> },
      _scope: string,
      key: string,
      value: unknown,
    ) {
      this.flags[key] = value;
    }),
    unsetFlag: vi.fn(async function (
      this: { flags: Record<string, unknown> },
      _scope: string,
      key: string,
    ) {
      delete this.flags[key];
    }),
  };
}

describe('drapeau du journal', () => {
  it('drapeau absent : automatique', () => {
    expect(readStyle(journal())).toBeUndefined();
  });

  it('lit la classe enregistrée', () => {
    expect(readStyle(journal({ style: 'sljsr' }))).toBe('sljsr');
  });

  it('ignore une valeur qui n’est pas une chaîne non vide', () => {
    expect(readStyle(journal({ style: 3 }))).toBeUndefined();
    expect(readStyle(journal({ style: '' }))).toBeUndefined();
  });

  it('écrit le style choisi', async () => {
    const entry = journal();
    await writeStyle(entry, 'sljsr');
    expect(entry.setFlag).toHaveBeenCalledWith(MODULE_ID, 'style', 'sljsr');
    expect(readStyle(entry)).toBe('sljsr');
  });

  it('Automatique retire le drapeau', async () => {
    const entry = journal({ style: 'sljsr' });
    await writeStyle(entry, undefined);
    expect(entry.unsetFlag).toHaveBeenCalledWith(MODULE_ID, 'style');
    expect(readStyle(entry)).toBeUndefined();
  });

  it('n’écrit rien si le choix ne change pas', async () => {
    const entry = journal({ style: 'sljsr' });
    await writeStyle(entry, 'sljsr');
    const empty = journal();
    await writeStyle(empty, undefined);
    expect(entry.setFlag).not.toHaveBeenCalled();
    expect(empty.unsetFlag).not.toHaveBeenCalled();
  });

  it('au rendu, un style connu mais indisponible vaut Automatique', () => {
    const styles = [{ id: 'sljsr', label: 'x' }];
    const known = ['sljsr', 'inactif'];
    expect(resolveStyle(journal({ style: 'sljsr' }), styles, known)).toBe('sljsr');
    expect(resolveStyle(journal({ style: 'inactif' }), styles, known)).toBeUndefined();
    expect(resolveStyle(journal(), styles, known)).toBeUndefined();
  });

  it('au rendu, une classe inconnue du registre est gardée', () => {
    expect(resolveStyle(journal({ style: 'ancienne' }), [], ['sljsr'])).toBe('ancienne');
  });
});
