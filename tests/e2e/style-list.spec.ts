// Essai 4 : le dialogue ne propose que les styles du système et des modules officiels actifs.
import { DISABLED_MODULE, expectedStyles, styleOfModule } from './content';
import { expect, test } from './fixtures';
import { createJournal, deleteJournal, openJournal, openStyleDialog } from './journal';

test('un module officiel installé mais désactivé n’apparaît pas dans la liste', async ({ gm }) => {
  const state = await gm.evaluate((id) => {
    const module = game.modules.get(id);
    return { installed: !!module, active: module?.active ?? null };
  }, DISABLED_MODULE);
  expect(state, 'le module désactivé est bien installé').toEqual({
    installed: true,
    active: false,
  });

  const id = await createJournal(gm, { name: 'Essai liste' });
  try {
    const dialog = await openStyleDialog(gm, await openJournal(gm, id));
    const options = await dialog
      .locator('select[name="style"] option')
      .evaluateAll((list) => list.map((option) => (option as HTMLOptionElement).value));
    expect(options).toEqual(['', ...expectedStyles().map((style) => style.id)]);
    expect(options).not.toContain(styleOfModule(DISABLED_MODULE));
    await dialog.locator('.window-header [data-action="close"]').click();
    await expect(dialog).toBeHidden();
  } finally {
    await deleteJournal(gm, id);
  }
});
