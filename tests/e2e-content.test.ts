import { describe, expect, it } from 'vitest';
import {
  ACTIVE_MODULES,
  assertInstanceName,
  DISABLED_MODULE,
  expectedStyles,
  moduleErrors,
  OFFICIAL_MODULES,
  styleOfModule,
  withoutUrls,
} from './e2e/content';

describe('banc e2e : contenu du monde d’essai', () => {
  it('installe les modules officiels du registre, un seul laissé inactif', () => {
    expect(OFFICIAL_MODULES).toContain('cosmere-rpg-stormlight-handbook');
    expect(OFFICIAL_MODULES).toContain(DISABLED_MODULE);
    expect(ACTIVE_MODULES).not.toContain(DISABLED_MODULE);
    expect(ACTIVE_MODULES).toHaveLength(OFFICIAL_MODULES.length - 1);
  });

  it('attend les styles des modules actifs et celui du système, pas celui du module inactif', () => {
    const ids = expectedStyles().map((style) => style.id);
    expect(ids.slice(0, 3)).toEqual(['cjs-stormlight', 'cjs-mistborn', 'sljsr']);
    expect(ids).toContain('sljhb');
    expect(ids).not.toContain(styleOfModule(DISABLED_MODULE));
    expect(expectedStyles([]).map((style) => style.id)).toEqual([
      'cjs-stormlight',
      'cjs-mistborn',
      'sljsr',
      'mbjsr',
    ]);
  });

  it('donne le style posé par un module officiel', () => {
    expect(styleOfModule('cosmere-rpg-stormlight-scenarios')).toBe('sljhb');
    expect(styleOfModule('cosmere-rpg-mistborn-legacy')).toBe('mbjhb');
    expect(() => styleOfModule('autre')).toThrow(/registre/);
  });

  it('retire les adresses des messages', () => {
    expect(withoutUrls('échec https://exemple.test/a?b=c (404)')).toBe('échec <adresse> (404)');
  });

  it('refuse une instance de recette', () => {
    expect(() => assertInstanceName('cjs-recette')).toThrow(/recette/);
    expect(() => assertInstanceName('cjs-e2e-1234abcd')).not.toThrow();
  });

  it('ne compte que les erreurs qui nomment le module', () => {
    expect(
      moduleErrors(['a', 'x cosmere-journal-styler.js:3', 'b'], 'cosmere-journal-styler'),
    ).toEqual(['x cosmere-journal-styler.js:3']);
  });
});
