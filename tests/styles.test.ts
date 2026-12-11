import { describe, expect, it } from 'vitest';
import {
  STYLES,
  availableStyles,
  chapterHeaderClass,
  knownStyleIds,
  stormlightGlyph,
  timeSkipArt,
} from '../src/styles';

describe('registre des styles', () => {
  it('contient Starter Rules, fourni par le système', () => {
    expect(STYLES).toContainEqual({ id: 'sljsr', label: 'cosmere-journal-styler.styles.sljsr' });
    expect(STYLES.find((style) => style.id === 'sljsr')?.moduleIds).toBeUndefined();
  });

  it('a des identifiants uniques', () => {
    const ids = knownStyleIds();
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('contient Starter Rules Mistborn, fourni par le système', () => {
    expect(STYLES).toContainEqual({ id: 'mbjsr', label: 'cosmere-journal-styler.styles.mbjsr' });
  });

  it('contient le style de chaque module officiel, Stormlight et Mistborn', () => {
    const table = Object.fromEntries(
      STYLES.filter((style) => style.moduleIds !== undefined).map((style) => [
        style.id,
        style.moduleIds,
      ]),
    );
    const module = (name: string) => `cosmere-rpg-stormlight-${name}`;
    const mistborn = (name: string) => `cosmere-rpg-mistborn-${name}`;
    expect(table).toEqual({
      mbjhb: ['handbook', 'legacy', 'scenarios', 'worldguide'].map(mistborn),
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
    expect(ids).toEqual(['cjs-stormlight', 'cjs-mistborn', 'sljsr', 'mbjsr', 'sljhb']);
  });

  it('propose les styles du module puis Starter Rules sans module actif', () => {
    expect(availableStyles(() => false).map((style) => style.id)).toEqual([
      'cjs-stormlight',
      'cjs-mistborn',
      'sljsr',
      'mbjsr',
    ]);
  });

  it.each(['handbook', 'legacy', 'scenarios', 'worldguide'])(
    'propose mbjhb avec le seul module Mistborn %s',
    (name) => {
      const ids = availableStyles((id) => id === `cosmere-rpg-mistborn-${name}`).map(
        (style) => style.id,
      );
      expect(ids).toEqual(['cjs-stormlight', 'cjs-mistborn', 'sljsr', 'mbjsr', 'mbjhb']);
    },
  );
});

describe('bandeau de chapitre', () => {
  it.each(['cjs-mistborn', 'mbjsr', 'mbjhb'])('Mistborn sous %s', (style) => {
    expect(chapterHeaderClass(style)).toBe('mb-chapter-header');
  });

  it.each(['cjs-stormlight', 'sljsr', 'sljhb', 'sljaa'])('Stormlight sous %s', (style) => {
    expect(chapterHeaderClass(style)).toBe('sl-chapter-header');
  });
});

describe('soleil de l’encart jaune Stormlight', () => {
  const module = (name: string) => `cosmere-rpg-stormlight-${name}`;

  it('vient du premier module officiel Stormlight actif', () => {
    expect(stormlightGlyph((id) => id === module('first-step'))).toBe(
      'modules/cosmere-rpg-stormlight-first-step/assets/journal/ra-glyph.webp',
    );
  });

  it('suit l’ordre des modules officiels, de façon stable', () => {
    const active = [module('speak-the-words'), module('bridge-nine')];
    expect(stormlightGlyph((id) => active.includes(id))).toBe(
      'modules/cosmere-rpg-stormlight-bridge-nine/assets/journal/ra-glyph.webp',
    );
  });

  it('aucun sans module officiel Stormlight actif (un module Mistborn ne compte pas)', () => {
    expect(stormlightGlyph((id) => id.includes('-mistborn-'))).toBeUndefined();
  });

  it('chaque module d’un style officiel Stormlight peut le donner', () => {
    const ids = STYLES.flatMap((style) => style.moduleIds ?? []);
    for (const id of ids.filter((other) => other.includes('-stormlight-'))) {
      expect(stormlightGlyph((other) => other === id)).toBe(
        `modules/${id}/assets/journal/ra-glyph.webp`,
      );
    }
  });
});

describe('bandeau du lien entre les ères (mb-tsc)', () => {
  it('images du module Mistborn Legacy, s’il est actif', () => {
    expect(timeSkipArt((id) => id === 'cosmere-rpg-mistborn-legacy')).toEqual({
      'mb-tsc-forward': 'modules/cosmere-rpg-mistborn-legacy/assets/journal/timeskip_forward.webp',
      'mb-tsc-backward':
        'modules/cosmere-rpg-mistborn-legacy/assets/journal/timeskip_backward.webp',
    });
  });

  it('aucune sans lui (bandeau uni)', () => {
    expect(timeSkipArt((id) => id !== 'cosmere-rpg-mistborn-legacy')).toEqual({
      'mb-tsc-forward': undefined,
      'mb-tsc-backward': undefined,
    });
  });
});
