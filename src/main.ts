import { MODULE_ID } from './constants';
import { addStyleControl, chooseStyle, type HeaderControl } from './control';
import { resolveStyle, type FlagDocument } from './flag';
import { convertLegacyStyles, registerLegacySetting, type LegacySettings } from './legacy';
import { applyStyle } from './render';
import { availableStyles, knownStyleIds } from './styles';

interface JournalSheet {
  document: FlagDocument & { name: string };
}

/** Les types de `Hooks.on` donnent à `controls` un type d'élément, pas de tableau : on passe par une signature simple. */
const hooks = Hooks as unknown as {
  on(hook: string, fn: (app: JournalSheet, ...args: never[]) => void): number;
};

/** Les types de `game.settings` n'acceptent que les réglages déclarés : même simplification que pour `Hooks`. */
const legacySettings = () => game.settings as unknown as LegacySettings;

const isModuleActive = (moduleId: string) => game.modules?.get(moduleId)?.active === true;

Hooks.once('init', () => {
  console.log(`${MODULE_ID} | init`);
  registerLegacySetting(legacySettings());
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

// La classe `sljhb` sert au Handbook et à Scenarios : le CSS ne prend l'ornement de Scenarios que s'il est actif.
Hooks.once('ready', () => {
  if (isModuleActive('cosmere-rpg-stormlight-scenarios'))
    document.body.classList.add('cjs-scenarios');
});

hooks.on('getHeaderControlsJournalEntrySheet', (app: JournalSheet, controls: HeaderControl[]) => {
  addStyleControl(controls, game.user?.isGM === true, () => {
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
