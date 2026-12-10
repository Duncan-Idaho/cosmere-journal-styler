import { createCatalog } from './catalog';
import { MODULE_ID } from './constants';
import { addStyleControl, canChooseStyle, chooseStyle, type HeaderControl } from './control';
import { resolveStyle, type FlagDocument } from './flag';
import { convertLegacyStyles, registerLegacySetting, type LegacySettings } from './legacy';
import { applyStyle } from './render';
import { availableStyles, knownStyleIds } from './styles';

interface JournalSheet {
  document: FlagDocument & {
    name: string;
    canUserModify(user: unknown, action: 'update'): boolean;
  };
}

/** Les types de `Hooks.on` donnent à `controls` un type d'élément, pas de tableau : on passe par une signature simple. */
const hooks = Hooks as unknown as {
  on(hook: string, fn: (app: JournalSheet, ...args: never[]) => void): number;
};

/** Les types de `game.settings` n'acceptent que les réglages déclarés : même simplification que pour `Hooks`. */
const legacySettings = () => game.settings as unknown as LegacySettings;

const isModuleActive = (moduleId: string) => game.modules?.get(moduleId)?.active === true;

/** API publique : `game.modules.get('cosmere-journal-styler').api`. */
const api = {
  /** Crée le journal catalogue (chaque bloc des styles du module) et le rend. */
  createCatalog: () =>
    createCatalog({
      create: (data) =>
        foundry.documents.JournalEntry.create(
          data as unknown as foundry.documents.JournalEntry.CreateData,
        ),
      localize: (key) => game.i18n?.localize(key) ?? key,
    }),
};

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | init`);
  registerLegacySetting(legacySettings());
  const module = game.modules?.get(MODULE_ID) as { api?: unknown } | undefined;
  if (module) module.api = api;
});

Hooks.once('ready', () => {
  // Posé à `ready` : les modules officiels, chargés après celui-ci, enregistrent leur hook de rendu au chargement ;
  // le nôtre doit passer après pour que le style choisi l'emporte sur celui du module d'origine du journal.
  hooks.on('renderJournalEntrySheet', (app: JournalSheet, element: HTMLElement) => {
    const known = knownStyleIds();
    const style = resolveStyle(app.document, availableStyles(isModuleActive), known);
    applyStyle(element, app.document.name, style, known);
  });
  void convertLegacyStyles({
    isActiveGM: game.users?.activeGM?.isSelf === true,
    settings: legacySettings(),
    fromUuid: (uuid) => fromUuid(uuid),
    warn: (message, ...details) => console.warn(message, ...details),
  });
});

hooks.on('getHeaderControlsJournalEntrySheet', (app: JournalSheet, controls: HeaderControl[]) => {
  addStyleControl(controls, canChooseStyle(app.document, game.user ?? undefined), () => {
    const localize = (key: string) => game.i18n?.localize(key) ?? key;
    void chooseStyle(app.document, {
      styles: availableStyles(isModuleActive),
      localize,
      input: ({ content }) =>
        foundry.applications.api.DialogV2.input({
          window: { title: localize('cosmere-journal-styler.dialog.title') },
          content,
        }),
    });
  });
});
