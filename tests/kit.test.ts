import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ESSAIS_ID, MODULE_ID, moduleErrors } from './e2e/content';

const read = (path: string) => readFileSync(`tests/e2e/${path}`, 'utf8');

it('le module d’essai charge le repos.mjs du kit, copié tel quel', () => {
  expect(read('essais/repos.mjs')).toBe(read('kit/repos.mjs'));
});

it('une erreur du module d’essai ne compte pas comme une erreur du module', () => {
  expect((JSON.parse(read('essais/module.json')) as { id: string }).id).toBe(ESSAIS_ID);
  expect(moduleErrors([`x (modules/${ESSAIS_ID}/essais.js)`], MODULE_ID)).toEqual([]);
});
