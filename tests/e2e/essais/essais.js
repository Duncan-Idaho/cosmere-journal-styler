// Module d'essai du banc principal, jamais livré : attente du repos (repos.mjs, copie du kit) et remise du monde à son
// état de départ. Son identifiant ne contient pas celui du module : une erreur d'ici ne compte pas comme une des siennes.
/* global Hooks, game, CONFIG */
import { suivreHooks } from './repos.mjs';

suivreHooks();

const ID = 'cjs-essais';

/** Ce que les essais créent ou importent (une aventure entière, par exemple) ; les dossiers en dernier. */
const TYPES = [
  'JournalEntry',
  'Actor',
  'Item',
  'Scene',
  'RollTable',
  'Macro',
  'Playlist',
  'Cards',
  'ChatMessage',
  'Folder',
];

const api = {
  /** Le hook `ready` est passé : ce que les modules y font est lancé. */
  pret: false,

  /** Relevé des documents du monde préparé, dans un réglage : il survit à un rechargement. */
  async relever() {
    const depart = Object.fromEntries(
      TYPES.map((type) => [type, game.collections.get(type).map((document) => document.id)]),
    );
    await game.settings.set(ID, 'depart', depart);
  },

  /**
   * Supprime ce qui n'est pas dans le relevé, même si l'essai s'est arrêté avant de le faire : un import n'est pas
   * marqué comme le demande le kit. Les essais ne modifient que leurs propres copies : rien d'autre à restaurer.
   */
  async remiseAZero() {
    if (!game.user.isGM) return;
    const depart = game.settings.get(ID, 'depart');
    for (const type of TYPES) {
      const connus = new Set(depart[type]);
      const ids = game.collections
        .get(type)
        .filter((document) => !connus.has(document.id))
        .map((document) => document.id);
      if (ids.length) await CONFIG[type].documentClass.deleteDocuments(ids);
    }
  },
};

Hooks.once('init', () => {
  game.settings.register(ID, 'depart', {
    scope: 'world',
    config: false,
    type: Object,
    default: {},
  });
  game.modules.get(ID).api = api;
});

Hooks.once('ready', () => {
  api.pret = true;
});
