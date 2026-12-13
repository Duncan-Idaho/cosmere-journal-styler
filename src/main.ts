import { createCatalog } from './catalog';
import { MODULE_ID } from './constants';
import { addStyleControl, canChooseStyle, chooseStyle, type HeaderControl } from './control';
import {
  addConvertControl,
  isModuleStyle,
  offerConversion,
  type ConvertibleEntry,
} from './conversion';
import { resolveStyle, type FlagDocument } from './flag';
import { convertLegacyStyles, registerLegacySetting, type LegacySettings } from './legacy';
import { applyGlyph, applyImage, applyStyle, convertEmbeds } from './render';
import { availableStyles, knownStyleIds, stormlightGlyph, timeSkipArt } from './styles';

interface JournalSheet {
  document: FlagDocument &
    ConvertibleEntry & {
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
    if (isModuleStyle(style)) convertEmbeds(element);
    // Le soleil de l'encart jaune, pris à un module officiel actif : adresse absolue, la feuille du module la lit.
    const glyph = stormlightGlyph(isModuleActive);
    applyGlyph(element, glyph === undefined ? undefined : foundry.utils.getRoute(glyph));
    // Les chevrons du lien entre les ères, pris au module Mistborn Legacy s'il est actif.
    for (const [name, src] of Object.entries(timeSkipArt(isModuleActive)))
      applyImage(element, name, src === undefined ? undefined : foundry.utils.getRoute(src));
  });
  void convertLegacyStyles({
    isActiveGM: game.users?.activeGM?.isSelf === true,
    settings: legacySettings(),
    fromUuid: (uuid) => fromUuid(uuid),
    warn: (message, ...details) => console.warn(message, ...details),
  });
});

const localize = (key: string) => game.i18n?.localize(key) ?? key;
const format = (key: string, data: Record<string, string>) => game.i18n?.format(key, data) ?? key;

/** Propose la conversion de la forme datée ; rend le nombre de pages concernées. */
const askConversion = (entry: JournalSheet['document']) =>
  offerConversion(entry, {
    user: game.user,
    confirm: (pages) =>
      foundry.applications.api.DialogV2.confirm({
        window: { title: localize('cosmere-journal-styler.convert.title') },
        content: `<p>${format('cosmere-journal-styler.convert.question', { pages: String(pages) })}</p>`,
        rejectClose: false,
      }) as Promise<boolean | null>,
    info: (pages) =>
      ui.notifications?.info(
        format('cosmere-journal-styler.convert.done', { pages: String(pages) }),
      ),
    error: (error) => {
      console.error(`${MODULE_ID} | conversion`, error);
      ui.notifications?.error(localize('cosmere-journal-styler.convert.failed'));
    },
  });

hooks.on('getHeaderControlsJournalEntrySheet', (app: JournalSheet, controls: HeaderControl[]) => {
  const canEdit = canChooseStyle(app.document, game.user ?? undefined);
  addStyleControl(controls, canEdit, () => {
    void chooseStyle(app.document, {
      styles: availableStyles(isModuleActive),
      localize,
      input: ({ content }) =>
        foundry.applications.api.DialogV2.input({
          window: { title: localize('cosmere-journal-styler.dialog.title') },
          content,
        }),
    }).then((style) => (isModuleStyle(style) ? askConversion(app.document) : undefined));
  });
  addConvertControl(controls, canEdit, () => {
    void askConversion(app.document).then((pages) => {
      if (!pages) ui.notifications?.info(localize('cosmere-journal-styler.convert.nothing'));
    });
  });
});
