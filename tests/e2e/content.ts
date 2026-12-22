// Ce que le banc e2e sait du monde d'essai, sans Foundry ni Playwright : vérifié par tests/e2e-content.test.ts.
// Aucun nom ni texte sous licence : les contenus officiels sont retrouvés par critères (paquet, type).
import { availableStyles, STYLES, type JournalStyle } from '../../src/styles';

export { MODULE_ID } from '../../src/constants';

/** Monde ouvert par `instance.ps1` ; ses utilisateurs n'ont pas de mot de passe. */
export const WORLD = 'essai';
export const GM = 'Gamemaster';
export const PLAYER = 'Joueur e2e';

/** Module d'essai du banc principal (tests/e2e/essais/), jamais livré. */
export const ESSAIS_ID = 'cjs-essais';

/** Compendium des Starter Rules du système (JournalEntry), stylé par le système (`sljsr`). */
export const STARTER_RULES_PACK = 'cosmere-rpg.starter-rules';

/** Les modules officiels du registre : présents dans l'instance du service de bancs. */
export const OFFICIAL_MODULES = [
  ...new Set(STYLES.flatMap((style) => style.moduleIds ?? [])),
].sort();

/** Installé mais laissé inactif : son style ne doit pas être proposé (essai de la liste). */
export const DISABLED_MODULE = 'cosmere-rpg-stormlight-advanced-adversaries';

export const ACTIVE_MODULES = OFFICIAL_MODULES.filter((id) => id !== DISABLED_MODULE);

/** Les styles que le dialogue doit proposer dans le monde d'essai, dans l'ordre du registre. */
export function expectedStyles(active: readonly string[] = ACTIVE_MODULES): JournalStyle[] {
  return availableStyles((id) => active.includes(id));
}

/** Le style qu'un module officiel pose sur ses propres journaux. */
export function styleOfModule(moduleId: string): string {
  const style = STYLES.find((candidate) => candidate.moduleIds?.includes(moduleId));
  if (!style) throw new Error(`${moduleId} : absent du registre des styles`);
  return style.id;
}

/** L'adresse d'un contenu protégé donne accès à son téléchargement : jamais dans un journal. */
export function withoutUrls(message: string): string {
  return message.replace(/https?:\/\/[^\s"')\]]+/g, '<adresse>');
}

/** Une instance de recette de l'humain (`…recette…`) n'est jamais effacée par un banc. */
export function assertInstanceName(name: string): void {
  if (/recette/i.test(name)) {
    throw new Error(`${name} : nom réservé à la recette de l'humain, en prendre un autre`);
  }
}

/** Les erreurs de console qui viennent du module (message ou pile qui le nomme). */
export function moduleErrors(errors: readonly string[], moduleId: string): string[] {
  return errors.filter((error) => error.includes(moduleId));
}
