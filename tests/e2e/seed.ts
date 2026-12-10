// Prépare le monde d'essai, par l'API de Foundry, depuis une session MJ.
import type { Page } from '@playwright/test';
import { PLAYER } from './content';
import { waitForReady } from './foundry';

/** Coche les modules (et eux seuls parmi ceux de la liste) dans le monde, puis recharge. */
export async function enableModules(page: Page, ids: string[]): Promise<void> {
  await page.evaluate(async (modules) => {
    const missing = modules.filter((id) => !game.modules.get(id));
    if (missing.length) throw new Error(`modules absents de l'instance : ${missing.join(', ')}`);
    const configuration = { ...game.settings.get('core', 'moduleConfiguration') };
    for (const id of modules) configuration[id] = true;
    await game.settings.set('core', 'moduleConfiguration', configuration);
  }, ids);
  await page.reload();
  await waitForReady(page);
}

/** L'utilisateur joueur, sans mot de passe. */
export async function seedWorld(page: Page): Promise<void> {
  await page.evaluate(async (name) => {
    if (!game.users.getName(name)) await User.create({ name, role: CONST.USER_ROLES.PLAYER });
  }, PLAYER);
}
