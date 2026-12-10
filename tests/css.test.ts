import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** La feuille de style telle que le module la livre (`dist/` la copie sans la changer : `build.test.ts`). */
const css = readFileSync('styles/journal-styler.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('feuille de style du module', () => {
  // Décision de l'humain (recette #7) : le J1 applique les styles existants tels quels, sans les corriger.
  it('ne touche à aucun bloc de contenu des livres (sl-*, mb-*)', () => {
    expect(css).not.toMatch(/\.(sl|mb)-[a-z]/);
  });

  it('ne touche pas aux classes des styles officiels', () => {
    expect(css).not.toMatch(/\.(slj|mbj)[a-z0-9]+/);
  });
});
