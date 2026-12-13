import { createCatalog } from './catalog';
import { MODULE_ID } from './constants';
import { addStyleControl, canChooseStyle, chooseStyle, type HeaderControl } from './control';
import {
  addConvertControl,
  isModuleStyle,
  offerConversion,
  type ConvertibleEntry,
} from './conversion';
import {
  applyEditorStyle,
  editorDocumentUuid,
  imageDoubleClickPlugin,
  insertCommand,
  rememberMenu,
  toggleParagraphClass,
  type EditorMenu,
  type ProseMirrorApi,
} from './editor';
import { resolveStyle, type FlagDocument } from './flag';
import { addInserts, type DropDownConfig } from './inserts';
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

/** Le style à appliquer à un journal, à son rendu ou à celui de l'éditeur d'une de ses pages. */
const styleOf = (entry: FlagDocument) =>
  resolveStyle(entry, availableStyles(isModuleActive), knownStyleIds());

/** Les images des modules officiels actifs que les feuilles du module lisent sur la fiche (soleil, chevrons). */
function applyImages(element: HTMLElement): void {
  // Le soleil de l'encart jaune, pris à un module officiel actif : adresse absolue, la feuille du module la lit.
  const glyph = stormlightGlyph(isModuleActive);
  applyGlyph(element, glyph === undefined ? undefined : foundry.utils.getRoute(glyph));
  // Les chevrons du lien entre les ères, pris au module Mistborn Legacy s'il est actif.
  for (const [name, src] of Object.entries(timeSkipArt(isModuleActive)))
    applyImage(element, name, src === undefined ? undefined : foundry.utils.getRoute(src));
}

/** La fenêtre d'édition d'une page de texte (`JournalEntryPageProseMirrorSheet`, V13 et V14). */
interface PageSheet {
  isView: boolean;
  rendered: boolean;
  element: HTMLElement;
  document: { parent: FlagDocument | null };
}

/** Pose le style du journal sur la fenêtre d'édition d'une page ; rien quand la page est lue dans le journal. */
function styleEditor(app: PageSheet): void {
  const entry = app.document.parent;
  if (app.isView || !app.rendered || entry === null) return;
  const style = styleOf(entry);
  applyEditorStyle(app.element, style);
  if (isModuleStyle(style)) applyImages(app.element);
}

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
  document.addEventListener('plugins', addEditorPlugins);
});

Hooks.once('ready', () => {
  // Posé à `ready` : les modules officiels, chargés après celui-ci, enregistrent leur hook de rendu au chargement ;
  // le nôtre doit passer après pour que le style choisi l'emporte sur celui du module d'origine du journal.
  hooks.on('renderJournalEntrySheet', (app: JournalSheet, element: HTMLElement) => {
    const style = styleOf(app.document);
    applyStyle(element, app.document.name, style, knownStyleIds());
    if (isModuleStyle(style)) convertEmbeds(element);
    applyImages(element);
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

// Édition d'une page (#15) : la fenêtre de l'éditeur prend le style du journal, à son rendu et quand le style change.
hooks.on('renderJournalEntryPageProseMirrorSheet', (app) =>
  styleEditor(app as unknown as PageSheet),
);
(Hooks as unknown as { on(hook: string, fn: (entry: unknown) => void): number }).on(
  'updateJournalEntry',
  (entry) => {
    // Les fenêtres ouvertes seulement (`foundry.applications.instances`) : `page.sheet` en créerait une par page.
    const open = foundry.applications.instances as unknown as Map<string, Partial<PageSheet>>;
    for (const app of open.values())
      if (app.document?.parent === entry && 'isView' in app) styleEditor(app as PageSheet);
  },
);

// Fenêtres détachées (V14) : chacune a son `document`, où remonte le `plugins` des éditeurs qui s'y trouvent. Le hook
// part avant qu'une application y entre ; la V13 ne l'émet jamais.
(Hooks as unknown as { on(hook: string, fn: (id: string, win: Window) => void): number }).on(
  'openDetachedWindow',
  (_id, win) => win.document.addEventListener('plugins', addEditorPlugins),
);

/** Le global `ProseMirror` de Foundry (V13 et V14). */
const proseMirror = () =>
  (
    globalThis as unknown as {
      ProseMirror: ProseMirrorApi & {
        Plugin: new (spec: never) => unknown;
        state: { NodeSelection: { create(doc: unknown, pos: number): unknown } };
        /** `prosemirror-tables` en V13, `@massifrg/prosemirror-tables-sections` en V14 : mêmes commandes. */
        tables: { toggleHeaderRow: unknown; toggleHeaderCell: unknown };
      };
    }
  ).ProseMirror;

/** Le journal d'une page éditée, d'après un élément de son éditeur ; aucun hors d'une page de journal. */
function editedEntry(element: Element): FlagDocument | undefined {
  const uuid = editorDocumentUuid(element);
  if (uuid === undefined) return undefined;
  const page = fromUuidSync(uuid) as { documentName?: string; parent?: FlagDocument | null } | null;
  if (page?.documentName !== 'JournalEntryPage' || !page.parent) return undefined;
  return page.parent;
}

/** Le style du journal d'une page éditée ; aucun hors d'une page de journal. */
function editedPageStyle(element: Element): string | undefined {
  const entry = editedEntry(element);
  return entry === undefined ? undefined : styleOf(entry);
}

// Les blocs du module dans les menus natifs (Format → Bloc, Format → En ligne) et l'en-tête des tableaux (menu
// Tableau) : dans l'éditeur d'une page d'un journal sous un style du module (#37). Le menu de chaque éditeur est
// retenu, pour le double clic sur une image.
(
  Hooks as unknown as {
    on(
      hook: 'getProseMirrorMenuDropDowns',
      fn: (
        menu: EditorMenu & { view: { dom: Element } },
        config: Record<string, DropDownConfig<unknown> | undefined>,
      ) => void,
    ): number;
  }
).on('getProseMirrorMenuDropDowns', (menu, config) => {
  rememberMenu(menu);
  const pm = proseMirror();
  addInserts(config, editedPageStyle(menu.view.dom), {
    insert: (insert) => insertCommand(insert, { pm, localize }),
    quoteSource: toggleParagraphClass('source'),
    headerRow: pm.tables.toggleHeaderRow,
    headerCell: pm.tables.toggleHeaderCell,
  });
});

// Greffons de l'éditeur (`plugins`, émis par `<prose-mirror>` à son ouverture, remonte jusqu'au document) : dans une
// page de journal, le double clic sur une image. Pas d'`instanceof` : dans une fenêtre détachée (V14, #41), l'élément
// peut ne pas être une instance des classes de la fenêtre principale.
function addEditorPlugins(event: Event): void {
  const plugins = (event as CustomEvent<Record<string, unknown>>).detail;
  const target = event.target as Element | null;
  if (typeof target?.closest !== 'function') return;
  if (typeof plugins !== 'object' || plugins === null) return;
  if (editedEntry(target) === undefined) return;
  const pm = proseMirror();
  plugins.cjsImageDoubleClick = imageDoubleClickPlugin(pm.Plugin as never, pm.state.NodeSelection);
}
