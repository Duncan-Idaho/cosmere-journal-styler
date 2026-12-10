import { describe, expect, it } from 'vitest';
import { STYLES, availableStyles, knownStyleIds } from '../src/styles';

describe('registre des styles', () => {
  it('contient Starter Rules, fourni par le système', () => {
    expect(STYLES).toContainEqual({ id: 'sljsr', label: 'cosmere-journal-styler.styles.sljsr' });
    expect(STYLES.find((style) => style.id === 'sljsr')?.moduleIds).toBeUndefined();
  });

  it('a des identifiants uniques', () => {
    const ids = knownStyleIds();
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('contient le style de chaque module officiel Stormlight', () => {
    const table = Object.fromEntries(
      STYLES.filter((style) => style.moduleIds !== undefined).map((style) => [
        style.id,
        style.moduleIds,
      ]),
    );
    const module = (name: string) => `cosmere-rpg-stormlight-${name}`;
    expect(table).toEqual({
      sljhb: [module('handbook'), module('scenarios')],
      sljwg: [module('worldguide')],
      sljfs: [module('first-step')],
      sljsw: [module('stonewalkers')],
      sljb9: [module('bridge-nine')],
      sljstw: [module('speak-the-words')],
      sljaa: [module('advanced-adversaries')],
    });
  });

  it('ne propose un style de module que si l’un de ses modules est actif', () => {
    const styles = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', moduleIds: ['inactif', 'actif'] },
      { id: 'c', label: 'C', moduleIds: ['inactif'] },
    ];
    const ids = availableStyles((moduleId) => moduleId === 'actif', styles).map(
      (style) => style.id,
    );
    expect(ids).toEqual(['a', 'b']);
  });

  it.each(['handbook', 'scenarios'])('propose sljhb avec le seul module %s', (name) => {
    const ids = availableStyles((id) => id === `cosmere-rpg-stormlight-${name}`).map(
      (style) => style.id,
    );
    expect(ids).toEqual(['cjs-stormlight', 'cjs-mistborn', 'sljsr', 'sljhb']);
  });

  it('propose les styles du module puis Starter Rules sans module actif', () => {
    expect(availableStyles(() => false).map((style) => style.id)).toEqual([
      'cjs-stormlight',
      'cjs-mistborn',
      'sljsr',
    ]);
  });
});
