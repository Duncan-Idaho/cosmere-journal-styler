// Fixtures du banc principal (tests/e2e/kit/fixtures.mjs) : une session MJ et une session joueur par worker, et la remise
// à zéro par l'API après chaque essai. Le banc V14 rejoue des essais d'ici sur sa propre instance : sa configuration
// pose E2E_LOCAL_INSTANCE, et `test` est alors celui de fixtures-local.ts.
import {
  expect,
  type Page,
  type PlaywrightTestArgs,
  type PlaywrightTestOptions,
  type PlaywrightWorkerArgs,
  type PlaywrightWorkerOptions,
  type TestType,
} from '@playwright/test';
import { ESSAIS_ID, GM, MODULE_ID, moduleErrors, PLAYER } from './content';
import { test as localTest } from './fixtures-local';
import { creerFixtures, type SessionBanc } from './kit/fixtures.mjs';

interface Fixtures {
  /** Page connectée en MJ. */
  gm: Page;
  /** Page connectée avec l'utilisateur joueur. */
  player: Page;
}

/** Sessions ouvertes dans ce worker, et nombre de leurs erreurs déjà contrôlées. */
const checked = new Map<SessionBanc, number>();

/** Aucune erreur de console nouvelle ne vient du module, dans aucune session ouverte. */
function checkErrors(): void {
  for (const [session, seen] of checked) {
    const errors = session.erreurs.slice(seen);
    checked.set(session, session.erreurs.length);
    expect
      .soft(moduleErrors(errors, MODULE_ID), `erreurs du module (${session.utilisateur})`)
      .toEqual([]);
  }
}

/** Suit une session le temps du worker ; à la fin, contrôle ce que la dernière remise à zéro a pu laisser. */
async function track(session: SessionBanc, use: (session: SessionBanc) => Promise<void>) {
  checked.set(session, 0);
  await use(session);
  const left = moduleErrors(session.erreurs.slice(checked.get(session)), MODULE_ID);
  checked.delete(session);
  if (left.length)
    throw new Error(`erreurs du module (${session.utilisateur}) : ${left.join('\n')}`);
}

/** Pour un essai du banc principal seulement : les sessions du kit (`mj`, `joueur`), `reglages`… */
export const benchTest = creerFixtures({
  mj: GM,
  joueur: PLAYER,
  moduleEssai: ESSAIS_ID,
}).extend<Fixtures & { checkSessions: void }>({
  mj: [async ({ mj }, use) => track(mj, use), { scope: 'worker' }],
  joueur: [async ({ joueur }, use) => track(joueur, use), { scope: 'worker' }],
  gm: async ({ mj }, use) => use(mj.page),
  player: async ({ joueur }, use) => use(joueur.page),
  checkSessions: [
    async ({ mj }, use) => {
      void mj; // demandée pour l'ordre seulement : la session est ouverte avant l'essai
      await use();
      checkErrors();
    },
    { auto: true },
  ],
});

type SharedTest = TestType<
  PlaywrightTestArgs & PlaywrightTestOptions & Fixtures,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
>;

export const test: SharedTest = process.env.E2E_LOCAL_INSTANCE
  ? (localTest as unknown as SharedTest)
  : (benchTest as unknown as SharedTest);

export { expect };
