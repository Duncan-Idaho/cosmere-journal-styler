// Essai 7 : installe le module publié comme un utilisateur, par l'URL du manifeste dans l'écran de configuration.
//   MANIFEST_URL=https://github.com/Duncan-Idaho/cosmere-journal-styler/releases/latest/download/module.json npm run test:release
import { expect, test } from '@playwright/test';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { GM, MODULE_ID, moduleErrors, WORLD } from '../content';
import { join, leave, VIEWPORT } from '../foundry';
import { INSTANCE_NAME, instanceFolder, startInstance } from '../instance';
import { chooseStyle, createJournal, deleteJournal, openJournal, styleClasses } from '../journal';
import { launchWorld, shutDownToSetup } from '../premium';
import { enableModules } from '../seed';

const manifestUrl = process.env.MANIFEST_URL;
const NAME = `${INSTANCE_NAME}-release`;

test('le module s’installe par l’URL de son manifeste et pose un style', async ({ browser }) => {
  expect(manifestUrl, 'MANIFEST_URL : l’adresse du module.json à installer').toBeTruthy();
  const published = (await (await fetch(manifestUrl!)).json()) as { version: string };

  const instance = startInstance([], NAME);
  try {
    const folder = path.join(instanceFolder(NAME), 'donnees', 'Data', 'modules', MODULE_ID);
    expect(existsSync(folder), 'instance neuve, sans le module').toBe(false);

    // instance.ps1 ouvre un monde ; l'installation se fait dans l'écran de configuration.
    const first = await join(browser, instance.url, GM);
    await shutDownToSetup(first.page);
    await leave(first);

    const context = await browser.newContext({ baseURL: instance.url, viewport: VIEWPORT });
    const setup = await context.newPage();
    await setup.goto('/setup');
    // Visites guidées et demande de télémétrie recouvrent l'écran d'une instance neuve.
    await setup.getByRole('heading', { name: 'Add-on Modules' }).click();
    await setup.getByRole('button', { name: 'Install Module' }).click();
    const installer = setup.locator('#install-package');
    await installer.locator('input[name="manifestURL"]').fill(manifestUrl!);
    await installer.locator('button[data-action="installUrl"]').click();

    const installed = path.join(folder, 'module.json');
    await expect.poll(() => existsSync(installed), { timeout: 120_000 }).toBe(true);
    expect(lstatSync(folder).isSymbolicLink()).toBe(false);
    expect(JSON.parse(readFileSync(installed, 'utf8'))).toMatchObject({
      id: MODULE_ID,
      version: published.version,
    });

    await launchWorld(setup, WORLD);
    await context.close();

    const gm = await join(browser, instance.url, GM);
    await enableModules(gm.page, [MODULE_ID]);
    expect(await gm.page.evaluate((id) => game.modules.get(id)?.version, MODULE_ID)).toBe(
      published.version,
    );
    const id = await createJournal(gm.page, { name: 'Essai release' });
    const journalSheet = await openJournal(gm.page, id);
    await chooseStyle(gm.page, journalSheet, 'sljsr');
    await expect.poll(() => styleClasses(journalSheet)).toEqual(['sljsr']);
    await deleteJournal(gm.page, id);
    expect(moduleErrors(gm.errors, MODULE_ID)).toEqual([]);
    await leave(gm);
  } finally {
    instance.stop();
  }
});
