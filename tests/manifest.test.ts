import { describe, expect, it } from 'vitest';
import manifest from '../module.json';
import en from '../lang/en.json';
import fr from '../lang/fr.json';
import { MODULE_ID } from '../src/constants';

describe('module.json', () => {
  it('garde l’identifiant du module précédent, pour relire son réglage', () => {
    expect(manifest.id).toBe('cosmere-journal-styler');
    expect(MODULE_ID).toBe(manifest.id);
  });

  it('déclare le système (3.0.0 minimum) et Foundry 13 et plus, sans maximum', () => {
    expect(manifest.compatibility).toEqual({ minimum: '13', verified: '13.351' });
    expect(manifest.relationships.systems).toEqual([
      { id: 'cosmere-rpg', type: 'system', compatibility: { minimum: '3.0.0' } },
    ]);
  });

  it('avertit que le module est écrit par une IA', () => {
    expect(manifest.description).toMatch(/\bAI\b/);
  });

  it('déclare les feuilles de style et le code construit', () => {
    expect(manifest.styles).toEqual([
      'styles/journal-styler.css',
      'styles/cjs-stormlight.css',
      'styles/cjs-mistborn.css',
    ]);
    expect(manifest.esmodules).toEqual(['cosmere-journal-styler.js']);
  });

  it('a les mêmes clés de traduction en anglais et en français', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
  });
});
