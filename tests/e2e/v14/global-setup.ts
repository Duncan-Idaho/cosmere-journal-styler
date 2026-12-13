// Banc V14 : le système Cosmere n'a pas de version V14. L'instance reçoit une doublure de système du même identifiant
// (aucun contenu, aucun code), qui suffit à ouvrir un monde et à activer le module : on n'essaie que ce qui tient à
// Foundry (journaux, fiches, éditeur, fenêtres détachées). Ni modules officiels, ni images du système.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { GM, MODULE_ID, WORLD } from '../content';
import { join, leave } from '../foundry';
import { INSTANCE_NAME, startInstance } from '../instance';
import { enableModules, seedWorld } from '../seed';

/** Posée avant le lancement : `instance.ps1` n'ouvre un monde que si le système est là. */
function writeStubSystem(folder: string): void {
  const system = path.join(folder, 'donnees', 'Data', 'systems', 'cosmere-rpg');
  mkdirSync(system, { recursive: true });
  writeFileSync(
    path.join(system, 'system.json'),
    JSON.stringify({
      id: 'cosmere-rpg',
      title: 'Doublure du banc V14',
      version: '3.1.2',
      compatibility: { minimum: '14', verified: '14' },
      styles: ['doublure.css'],
    }),
  );
  // Les variables du système que les feuilles du module lisent (valeurs de cosmere-rpg 3.1.2, MIT ; noms de police
  // seulement, sans fichier). Sans elles, une règle qui les lit est invalide et la couleur est héritée du parent : le
  // titre lu et le titre de l'éditeur, de parents différents, n'auraient plus la même couleur (#15).
  writeFileSync(
    path.join(system, 'doublure.css'),
    [
      ':root {',
      '  --cosmere-color-opportunity: #1e3c60;',
      '  --cosmere-color-white: #fff;',
      '  --cosmere-font-header-sc: "Penumbra Serif Std SC", serif;',
      '  --cosmere-font-normal: "Laski Sans", sans-serif;',
      '}',
      '',
    ].join('\n'),
  );
  // Le monde aussi : la création par l'écran de configuration refuse la doublure.
  const world = path.join(folder, 'donnees', 'Data', 'worlds', WORLD);
  mkdirSync(world, { recursive: true });
  writeFileSync(
    path.join(world, 'world.json'),
    JSON.stringify({
      id: WORLD,
      title: WORLD,
      system: 'cosmere-rpg',
      coreVersion: '14.371',
      compatibility: { minimum: '14', verified: '14' },
    }),
  );
}

export default async function globalSetup(): Promise<() => void> {
  const instance = startInstance(['dist'], `${INSTANCE_NAME}-v14`, {
    generation: 14,
    prepare: writeStubSystem,
  });
  try {
    process.env.E2E_BASE_URL = instance.url;
    const browser = await chromium.launch();
    try {
      const gm = await join(browser, instance.url, GM);
      await enableModules(gm.page, [MODULE_ID]);
      await seedWorld(gm.page);
      console.log(`Monde « ${WORLD} » prêt, Foundry ${await gm.page.evaluate(() => game.version)}`);
      await leave(gm);
    } finally {
      await browser.close();
    }
  } catch (error) {
    instance.stop();
    throw error;
  }
  return () => instance.stop();
}
