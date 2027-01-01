// Le banc pixel perfect (#20), sur une page Foundry : choix des journaux par critères, copies, conversion par le geste
// réel, captures bloc par bloc, comparaison. Aucun nom ni texte sous licence ne sort de la page : identifiants,
// classes et nombres seulement ; les images vont dans test-results/ (ignoré).
import { expect, type CDPSession, type Locator, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chooseStyle, deleteJournal, flagOf, openJournal } from '../journal';
import { attendreRepos } from '../kit/foundry.mjs';
import { comparePng, withinThreshold } from './compare';
import { CAPTURE_LIMIT, type BlockSpec, type RegionSpec, type Source } from './content';
import { findRegions } from './regions';
import type { Result } from './report';
import { timed, timedSync } from './timings';

/** Fenêtre du navigateur et de la fiche : assez hautes pour qu'un bloc entier tienne dans la page du journal. */
export const PIXEL_VIEWPORT = { width: 1600, height: 2400 };
const SHEET_POSITION = { left: 20, top: 20, width: 1000, height: 2340 };

/** Une zone de la fenêtre, en pixels entiers. */
interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Un journal retenu : par compendium et identifiant (et journal d'une aventure), avec les blocs qu'il porte. */
export interface Picked {
  pack: string;
  document: string;
  journal?: string;
  blocks: string[];
}

export const journalKey = (picked: Picked): string =>
  [picked.pack, picked.document, picked.journal].filter(Boolean).join('/');

/** Rend `findRegions` à la page : la fonction est autonome, injectée telle quelle. */
export async function installRegions(page: Page): Promise<void> {
  await page.addScriptTag({ content: `globalThis.cjsFindRegions = ${findRegions.toString()};` });
}

/**
 * Pour chaque bloc, le premier journal de la source qui le porte (compendiums triés, documents et journaux par
 * identifiant), lu dans sa forme datée.
 */
export function pickJournals(
  page: Page,
  source: Source,
  specs: readonly BlockSpec[],
): Promise<{ picked: Picked[]; missing: string[] }> {
  return page.evaluate(
    async ({ source, specs }) => {
      const find = (globalThis as any).cjsFindRegions;
      const packs = game.packs
        .filter(
          (pack: any) =>
            ['JournalEntry', 'Adventure'].includes(pack.documentName) &&
            (source.pack
              ? pack.collection === source.pack
              : pack.metadata.packageName === source.packageName),
        )
        .sort((a: any, b: any) => a.collection.localeCompare(b.collection));
      const remaining = specs.map((spec) => spec.id);
      const picked: { pack: string; document: string; journal?: string; blocks: string[] }[] = [];
      const byId = (a: any, b: any) => (a._id ?? a.id).localeCompare(b._id ?? b.id);
      for (const pack of packs) {
        for (const document of (await pack.getDocuments()).sort(byId)) {
          const adventure = pack.documentName === 'Adventure';
          const journals = adventure
            ? [...document.toObject().journal].sort(byId)
            : [document.toObject()];
          for (const journal of journals) {
            const pages = (journal.pages ?? [])
              .filter((p: any) => p.type === 'text')
              .map((p: any) => {
                const template = window.document.createElement('template');
                template.innerHTML = p.text?.content ?? '';
                return template.content;
              });
            const blocks = specs
              .filter((spec) => remaining.includes(spec.id))
              .filter((spec) => pages.some((content: any) => find(content, spec.dated).length > 0))
              .map((spec) => spec.id);
            if (!blocks.length) continue;
            picked.push({
              pack: pack.collection,
              document: document.id,
              journal: adventure ? journal._id : undefined,
              blocks,
            });
            for (const id of blocks) remaining.splice(remaining.indexOf(id), 1);
            if (!remaining.length) return { picked, missing: [] };
          }
        }
      }
      return { picked, missing: remaining };
    },
    { source, specs: [...specs] },
  );
}

/**
 * Une copie du journal dans le monde, importée telle quelle : sa source de compendium est gardée, c'est à elle que le
 * module officiel reconnaît ses journaux.
 */
export function copyJournal(page: Page, picked: Picked): Promise<string> {
  return page.evaluate(async (picked) => {
    const pack = game.packs.get(picked.pack);
    const document = await pack.getDocument(picked.document);
    let data: any;
    if (picked.journal) {
      data = document.toObject().journal.find((j: any) => j._id === picked.journal);
      delete data._id;
      delete data.folder;
      data._stats ??= {};
      data._stats.compendiumSource ??= document.uuid;
    } else {
      data = game.journal.fromCompendium(document);
      delete data.folder;
    }
    const entry = await JournalEntry.create(data);
    return entry.id as string;
  }, picked);
}

/** Les classes de style officielles posées sur la fiche (`sljhb`, `mbjhb`…). */
export async function officialClasses(journalSheet: Locator): Promise<string[]> {
  const classes = (await journalSheet.getAttribute('class'))?.split(/\s+/) ?? [];
  return classes.filter((name) => /^(sl|mb)j[a-z0-9]+$/.test(name));
}

/** Mène à leur fin les animations d'ouverture de la fiche, au lieu de les attendre (environ 1 s). */
async function finishAnimations(journalSheet: Locator): Promise<void> {
  await journalSheet.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    }
  });
}

/** Convertit le journal par le geste réel : menu ⋮ → Style → style du module → Oui. */
export async function convertWithStyle(page: Page, id: string, style: string): Promise<void> {
  const journalSheet = await openJournal(page, id);
  // Foundry attend la fin de ses transitions (menu ⋮, fenêtre qui se ferme) : presque nulles, elles finissent aussitôt.
  const quick = await page.addStyleTag({
    content: '*, ::before, ::after { transition-duration: 1ms !important; }',
  });
  await chooseStyle(page, journalSheet, style);
  const dialog = page
    .locator('.application.dialog')
    .filter({ has: page.locator('button[data-action="yes"]') });
  // Le module propose la conversion dès que le style est enregistré. Au repos sans fenêtre : rien à convertir. Une
  // fenêtre manquée laisserait la forme datée : le bloc serait en écart de structure, jamais vert à tort.
  await expect.poll(() => flagOf(page, id)).toBe(style);
  expect(await attendreRepos(page)).toBe(true);
  await nextFrames(page);
  if (await dialog.isVisible()) {
    await dialog.locator('button[data-action="yes"]').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#notifications .notification.info').last()).toBeVisible();
  }
  await closeSheet(page, id);
  await quick.evaluate((element) => (element as Element).remove());
}

async function closeSheet(page: Page, id: string): Promise<void> {
  await page.evaluate((id) => game.journal.get(id)?.sheet?.close({ animate: false }), id);
}

/** Les pages de texte, dans l'ordre. */
const textPages = (page: Page, id: string): Promise<string[]> =>
  page.evaluate(
    (id) =>
      game.journal
        .get(id)
        .pages.filter((p: any) => p.type === 'text')
        .sort((a: any, b: any) => a.sort - b.sort)
        .map((p: any) => p.id as string),
    id,
  );

/** Affiche une page dans la fiche ouverte et attend son contenu, ses images et ses polices. */
async function showPage(
  page: Page,
  journalSheet: Locator,
  id: string,
  pageId: string,
): Promise<Locator> {
  await page.evaluate(
    async ({ id, pageId }) => {
      const sheet = game.journal.get(id).sheet;
      await sheet.goToPage(pageId);
    },
    { id, pageId },
  );
  const content = journalSheet.locator(
    `.journal-entry-page[data-page-id="${pageId}"] .journal-page-content`,
  );
  await expect(content).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return content;
}

/** Occurrences de chaque bloc dans le contenu affiché. */
function countRegions(content: Locator, specs: readonly { id: string; region: RegionSpec }[]) {
  return content.evaluate(
    (root, specs) =>
      Object.fromEntries(
        specs.map(({ id, region }) => [
          id,
          (globalThis as any).cjsFindRegions(root, region).length,
        ]),
      ) as Record<string, number>,
    [...specs],
  );
}

/** Amène la région en haut de la page du journal, attend ses images et repeint la page à cette position. */
function placeRegion(content: Locator, region: RegionSpec, index: number): Promise<void> {
  return content.evaluate(
    async (root, { region, index }) => {
      const elements: Element[] = (globalThis as any).cjsFindRegions(root, region)[index];
      // Toutes les images de la page, puis seulement le défilement : une image plus haut, chargée après, déplacerait le
      // bloc (#71 : le même bloc à des hauteurs différentes d'un côté à l'autre, ou sous la fenêtre).
      const images = [...root.querySelectorAll('img')] as HTMLImageElement[];
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
      // Animations figées comme par `page.screenshot({ animations: 'disabled' })` : menées à leur fin, ou annulées si
      // elles sont sans fin (des images des livres en ont une : la capture ne serait jamais stable).
      for (const animation of document.getAnimations()) {
        if (animation.effect?.getComputedTiming().endTime === Infinity) animation.cancel();
        else animation.finish();
      }
      elements[0]!.scrollIntoView({ block: 'start', inline: 'nearest' });
      const frames = () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      // Repeint complet à cette position : des tuiles peintes plus tôt, à une autre position de défilement, ne
      // sont pas réutilisées (le texte n'y tombe pas sur les mêmes fractions de pixel).
      const page = root as HTMLElement;
      page.style.visibility = 'hidden';
      await frames();
      page.style.visibility = '';
      await frames();
    },
    { region, index },
  );
}

/** La boîte d'une région en pixels entiers, là où elle est. */
function measureRegion(content: Locator, region: RegionSpec, index: number) {
  return content.evaluate(
    (root, { region, index }) => {
      const elements: Element[] = (globalThis as any).cjsFindRegions(root, region)[index];
      const rects = elements.map((element) => element.getBoundingClientRect());
      const left = Math.floor(Math.min(...rects.map((r) => r.left)));
      const top = Math.floor(Math.min(...rects.map((r) => r.top)));
      const right = Math.ceil(Math.max(...rects.map((r) => r.right)));
      const bottom = Math.ceil(Math.max(...rects.map((r) => r.bottom)));
      const exact = (value: number) => Math.round(value * 1000) / 1000;
      // Un bloc plus haut que la fenêtre est coupé à son bord : rien n'est peint au-delà.
      const x = Math.max(0, left);
      const y = Math.max(0, top);
      return {
        clip: {
          x,
          y,
          width: Math.max(1, Math.min(right, innerWidth) - x),
          height: Math.max(1, Math.min(bottom, innerHeight) - y),
        },
        // Position exacte (fractions de pixel comprises), pour le rapport d'un écart.
        position: `${exact(Math.min(...rects.map((r) => r.left)))},${exact(Math.min(...rects.map((r) => r.top)))} ${exact(Math.max(...rects.map((r) => r.width)))}×${exact(Math.max(...rects.map((r) => r.height)))}`,
      };
    },
    { region, index },
  );
}

const cdpSessions = new WeakMap<Page, Promise<CDPSession>>();

/** La session CDP de la page, gardée. */
function cdp(page: Page): Promise<CDPSession> {
  let session = cdpSessions.get(page);
  if (!session) cdpSessions.set(page, (session = page.context().newCDPSession(page)));
  return session;
}

/** Vide les caches de Chromium (images décodées, tuiles) par une pression mémoire simulée. */
async function purgeCaches(page: Page): Promise<void> {
  await (await cdp(page)).send('Memory.simulatePressureNotification', { level: 'critical' });
}

/**
 * Une capture d'une zone, en PNG peu compressé. Sans `page.screenshot`, qui refait à chaque appel ce que
 * `placeRegion` et `captureJournal` font une fois (animations, curseur).
 */
async function shoot(page: Page, clip: Clip): Promise<Buffer> {
  const { data } = await (
    await cdp(page)
  ).send('Page.captureScreenshot', {
    format: 'png',
    clip: { ...clip, scale: 1 },
    optimizeForSpeed: true,
  });
  return Buffer.from(data, 'base64');
}

/** Laisse la page peindre deux images. */
const nextFrames = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );

/** Une capture stable : deux images de suite identiques (chargements tardifs, polices, transitions). */
async function stableShot(page: Page, clip: Clip): Promise<Buffer> {
  const capture = () => timed('capture', () => shoot(page, clip));
  let previous = await capture();
  for (let attempt = 0; attempt < 20; attempt++) {
    const next = await capture();
    if (next.equals(previous)) return next;
    previous = next;
    await timed('attente d’une image stable', () => nextFrames(page));
  }
  throw new Error('capture instable');
}

const compare = (a: Buffer, b: Buffer) => timedSync('comparaison', () => comparePng(a, b));

/** Une capture : page de texte (rang), bloc, occurrence dans la page. */
interface Shot {
  page: number;
  block: string;
  occurrence: number;
  image: Buffer;
  position: string;
}

/**
 * Ouvre le journal, et capture les blocs voulus page par page. `plan` : les occurrences à prendre (sinon les
 * premières, `CAPTURE_LIMIT` par bloc). Rend les captures et le nombre d'occurrences par page et par bloc.
 */
async function captureJournal(
  page: Page,
  id: string,
  specs: readonly { id: string; region: RegionSpec }[],
  { plan, css }: { plan?: readonly Shot[]; css?: string } = {},
): Promise<{ shots: Shot[]; counts: Map<string, number>; classes: string[] }> {
  const journalSheet = await timed('ouverture de la fiche', () => openJournal(page, id));
  await page.evaluate(({ id, position }) => game.journal.get(id).sheet.setPosition(position), {
    id,
    position: SHEET_POSITION,
  });
  // Fiche ouverte et posée : animations menées à leur fin, rien n'est peint pendant un changement d'échelle.
  await timed('fin des animations', async () => {
    await finishAnimations(journalSheet);
    await nextFrames(page);
  });
  // Rien par-dessus la fiche pendant les captures (notifications, bulles) ; sabotage du cas témoin : une règle de
  // plus sur le contenu des pages de cette fiche seulement.
  const overlay = await page.addStyleTag({
    content:
      '#notifications, #tooltip, .locked-tooltip { display: none !important; }' +
      '*, ::before, ::after { transition: none !important; caret-color: transparent !important; }' +
      (css ? `.application.sheet.journal-entry[id$="${id}"] .journal-page-content { ${css} }` : ''),
  });
  // Le pointeur hors de la fiche : aucun survol.
  await page.mouse.move(PIXEL_VIEWPORT.width - 400, PIXEL_VIEWPORT.height - 10);
  const classes = await officialClasses(journalSheet);

  const shots: Shot[] = [];
  const counts = new Map<string, number>();
  const taken = new Map<string, number>();
  const pages = await textPages(page, id);
  for (const [index, pageId] of pages.entries()) {
    const number = index + 1;
    const wanted = plan
      ? specs.filter((spec) => plan.some((shot) => shot.page === number && shot.block === spec.id))
      : specs.filter((spec) => (taken.get(spec.id) ?? 0) < CAPTURE_LIMIT);
    if (!wanted.length) continue;
    const content = await timed('changement de page', () =>
      showPage(page, journalSheet, id, pageId),
    );
    const found = await countRegions(content, wanted);
    for (const spec of wanted) {
      const count = found[spec.id] ?? 0;
      counts.set(`${number}|${spec.id}`, count);
      const occurrences = plan
        ? plan
            .filter((shot) => shot.page === number && shot.block === spec.id)
            .map((shot) => shot.occurrence)
        : Array.from(
            { length: Math.min(count, CAPTURE_LIMIT - (taken.get(spec.id) ?? 0)) },
            (_, i) => i + 1,
          );
      for (const occurrence of occurrences) {
        if (occurrence > count) continue;
        // La boîte doit être la même avant et après la capture : sinon la page a bougé, on recommence.
        let image: Buffer | undefined;
        let position = '';
        for (let attempt = 0; attempt < 5 && !image; attempt++) {
          // Images décodées oubliées : chaque côté les décode et les réduit dans les mêmes conditions.
          await timed('caches vidés', () => purgeCaches(page));
          await timed('mise en place du bloc', () =>
            placeRegion(content, spec.region, occurrence - 1),
          );
          const measure = () =>
            timed('mesure du bloc', () => measureRegion(content, spec.region, occurrence - 1));
          const placed = await measure();
          const shot = await stableShot(page, placed.clip);
          const again = await measure();
          if (again.position === placed.position) {
            image = shot;
            position = placed.position;
          }
        }
        if (!image) throw new Error(`${spec.id} p${number} #${occurrence} : boîte instable`);
        shots.push({ page: number, block: spec.id, occurrence, image, position });
        taken.set(spec.id, (taken.get(spec.id) ?? 0) + 1);
      }
    }
  }
  await timed('fermeture de la fiche', async () => {
    await overlay.evaluate((element) => (element as Element).remove());
    await closeSheet(page, id);
  });
  return { shots, counts, classes };
}

/** Reprises d'un écart, fiches rouvertes de chaque côté. */
const RETRIES = 2;

export interface BenchOptions {
  /** Style du côté comparé ; `undefined` : Automatique, et pas de conversion (cas témoin). */
  style?: string;
  /** Règle CSS ajoutée du côté comparé (sabotage du cas témoin). */
  sabotage?: string;
}

/**
 * Un journal retenu : copie officielle capturée sous son style d'origine, copie convertie capturée sous `style`,
 * comparées capture par capture. Les images des écarts vont dans le dossier de l'essai.
 */
export async function benchJournal(
  page: Page,
  source: Source,
  picked: Picked,
  specs: readonly BlockSpec[],
  { style, sabotage }: BenchOptions,
  testInfo: TestInfo,
): Promise<Result[]> {
  const wanted = specs.filter((spec) => picked.blocks.includes(spec.id));
  const copy = () => timed('copie du journal', () => copyJournal(page, picked));
  const official = await copy();
  const compared = await copy();
  try {
    if (style) await timed('conversion', () => convertWithStyle(page, compared, style));
    const before = await captureJournal(
      page,
      official,
      wanted.map((spec) => ({ id: spec.id, region: spec.dated })),
    );
    expect(before.classes, `${journalKey(picked)} : style officiel sur la fiche`).not.toEqual([]);
    const after = await captureJournal(
      page,
      compared,
      wanted.map((spec) => ({ id: spec.id, region: style ? spec.semantic : spec.dated })),
      { plan: before.shots, css: sabotage },
    );
    const journal = journalKey(picked);
    const sameShot = (a: Shot) => (b: Shot) =>
      a.page === b.page && a.block === b.block && a.occurrence === b.occurrence;
    // Rendus obtenus de chaque côté, par capture : une image SVG, par exemple, peut être rastérisée de deux façons
    // d'une ouverture à l'autre. Un écart est repris (fiches rouvertes) ; identique si un rendu officiel égale un
    // rendu comparé. Un écart de style, lui, reste dans toutes les reprises.
    const variants = before.shots.map((shot) => {
      const other = after.shots.find(sameShot(shot));
      return { shot, official: [shot], compared: other ? [other] : [] };
    });
    const identical = (v: (typeof variants)[number]) =>
      v.official.some((a) => v.compared.some((b) => compare(a.image, b.image).identical));
    const sameSize = (a: Buffer, b: Buffer) => {
      const [first, second] = compare(a, b).sizes;
      return first === second;
    };
    const countsMatch = (shot: Shot) =>
      before.counts.get(`${shot.page}|${shot.block}`) ===
      after.counts.get(`${shot.page}|${shot.block}`);
    // Un arrondi passe déjà : pas de reprise, sauf dans le cas témoin, où il est un échec.
    const rounded = (v: (typeof variants)[number]) =>
      !!style && withinThreshold(compare(v.shot.image, v.compared[0]!.image));
    for (let retry = 0; retry < RETRIES; retry++) {
      // Une taille différente n'est pas une question de rendu : écart sans reprise.
      const pending = variants.filter(
        (v) =>
          v.compared.length &&
          countsMatch(v.shot) &&
          sameSize(v.shot.image, v.compared[0]!.image) &&
          !identical(v) &&
          !rounded(v),
      );
      if (!pending.length) break;
      const plan = pending.map((v) => v.shot);
      const again = await captureJournal(
        page,
        official,
        wanted.map((spec) => ({ id: spec.id, region: spec.dated })),
        { plan },
      );
      const againCompared = await captureJournal(
        page,
        compared,
        wanted.map((spec) => ({ id: spec.id, region: style ? spec.semantic : spec.dated })),
        { plan, css: sabotage },
      );
      for (const v of pending) {
        v.official.push(...again.shots.filter(sameShot(v.shot)));
        v.compared.push(...againCompared.shots.filter(sameShot(v.shot)));
      }
    }
    return variants.map(({ shot, official: officialShots, compared: comparedShots }): Result => {
      const base = {
        source: source.label,
        block: shot.block,
        journal,
        page: shot.page,
        occurrence: shot.occurrence,
      };
      const counts: [number, number] = [
        before.counts.get(`${shot.page}|${shot.block}`) ?? 0,
        after.counts.get(`${shot.page}|${shot.block}`) ?? 0,
      ];
      const other = comparedShots[0];
      if (counts[0] !== counts[1] || !other) return { ...base, status: 'structure', counts };
      const same = identical({ shot, official: officialShots, compared: comparedShots });
      const comparison = compare(shot.image, other.image);
      let images: [string, string] | undefined;
      if (!same) {
        const name = `${journal}-p${shot.page}-${shot.block}-${shot.occurrence}`.replace(
          /[^\w.-]+/g,
          '_',
        );
        images = [`${name}-officiel.png`, `${name}-compare.png`];
        mkdirSync(testInfo.outputDir, { recursive: true });
        writeFileSync(path.join(testInfo.outputDir, images[0]), shot.image);
        writeFileSync(path.join(testInfo.outputDir, images[1]), other.image);
      }
      return {
        ...base,
        status: same ? 'identique' : withinThreshold(comparison) ? 'arrondi' : 'ecart',
        differentPixels: same ? 0 : comparison.differentPixels,
        strongPixels: same ? 0 : comparison.strongPixels,
        maxDelta: same ? 0 : comparison.maxDelta,
        images,
        positions: [shot.position, other.position],
        sizes: comparison.sizes,
        attempts: officialShots.length,
      };
    });
  } finally {
    await timed('suppression des copies', async () => {
      await deleteJournal(page, official);
      await deleteJournal(page, compared);
    });
  }
}
