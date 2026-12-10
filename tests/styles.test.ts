import { describe, expect, it } from 'vitest';
import { STYLES, availableStyles, knownStyleIds } from '../src/styles';

describe('registre des styles', () => {
  it('contient Starter Rules, fourni par le système', () => {
    expect(STYLES).toContainEqual({ id: 'sljsr', label: 'cosmere-journal-styler.styles.sljsr' });
    expect(STYLES.find((style) => style.id === 'sljsr')?.moduleId).toBeUndefined();
  });

  it('a des identifiants uniques', () => {
    const ids = knownStyleIds();
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ne propose un style de module que si le module est actif', () => {
    const styles = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', moduleId: 'actif' },
      { id: 'c', label: 'C', moduleId: 'inactif' },
    ];
    const ids = availableStyles((moduleId) => moduleId === 'actif', styles).map(
      (style) => style.id,
    );
    expect(ids).toEqual(['a', 'b']);
  });

  it('propose Starter Rules sans module', () => {
    expect(availableStyles(() => false).map((style) => style.id)).toEqual(['sljsr']);
  });
});
