// Page des captures du banc pixel (#31) : chaque écart non arbitré, puis chaque écart arbitré, avec la capture
// officielle, la nôtre et leur différence (rouge au-delà de 8/255, orange en deçà). Page privée, hors dépôt : elle
// est écrite dans test-results/ (ignoré), à partir des résultats laissés par `npm run test:pixel`.
//   npm run pixel:page   →   test-results/pixel-arbitrages.html
// Autonome (pngjs et Node seulement) : lancée par Node telle quelle, sans compilation.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import type { Result } from './report';

/** Résultats d'une source, écrits par le banc dans le dossier de l'essai. */
export const RESULTS_FILE = 'resultats.json';
/** Seuil du banc (`THRESHOLD`, compare.ts) : repris ici pour que la page reste autonome. */
const THRESHOLD = 8;
/** Zone grossie autour de l'écart : au plus ce carré, en pixels de capture, puis ×`ZOOM`. */
const ZOOM_BOX = 80;
const ZOOM = 6;

const RED = [220, 0, 0, 255];
const ORANGE = [255, 150, 0, 255];

/**
 * Différence de deux captures, à la taille de la plus grande : rouge au-delà de 8/255 (ou hors de la partie commune),
 * orange en deçà, sinon l'officiel en gris très pâle. Rend aussi la boîte des pixels rouges.
 */
export function diffImage(
  official: PNG,
  compared: PNG,
): { image: PNG; strong: { left: number; top: number; right: number; bottom: number } | null } {
  const width = Math.max(official.width, compared.width);
  const height = Math.max(official.height, compared.height);
  const image = new PNG({ width, height });
  let strong: { left: number; top: number; right: number; bottom: number } | null = null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inA = x < official.width && y < official.height;
      const inB = x < compared.width && y < compared.height;
      const i = (y * official.width + x) * 4;
      const j = (y * compared.width + x) * 4;
      let delta = 255;
      if (inA && inB) {
        delta = 0;
        for (let c = 0; c < 4; c++)
          delta = Math.max(delta, Math.abs(official.data[i + c]! - compared.data[j + c]!));
      }
      let color: number[];
      if (delta > THRESHOLD) {
        color = RED;
        strong = strong
          ? {
              left: Math.min(strong.left, x),
              top: Math.min(strong.top, y),
              right: Math.max(strong.right, x),
              bottom: Math.max(strong.bottom, y),
            }
          : { left: x, top: y, right: x, bottom: y };
      } else if (delta > 0) {
        color = ORANGE;
      } else {
        const source = inA ? official.data : compared.data;
        const k = inA ? i : j;
        const gray = (source[k]! + source[k + 1]! + source[k + 2]!) / 3;
        const pale = Math.round(255 - (255 - gray) * 0.15);
        color = [pale, pale, pale, 255];
      }
      image.data.set(color, (y * width + x) * 4);
    }
  }
  return { image, strong };
}

/** Une zone d'une image (hors de l'image : transparent). */
export function crop(image: PNG, left: number, top: number, width: number, height: number): PNG {
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = left + x;
      const sy = top + y;
      if (sx < 0 || sy < 0 || sx >= image.width || sy >= image.height) continue;
      const i = (sy * image.width + sx) * 4;
      out.data.set(image.data.subarray(i, i + 4), (y * width + x) * 4);
    }
  return out;
}

/**
 * La zone à grossir : la boîte des pixels rouges et une marge, si elle tient dans `ZOOM_BOX` ; sinon le carré de
 * `ZOOM_BOX` qui en contient le plus (le premier, de haut en bas puis de gauche à droite).
 */
export function zoomBox(
  diff: PNG,
): { left: number; top: number; width: number; height: number } | null {
  const { width, height, data } = diff;
  const red = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return data[i] === RED[0] && data[i + 1] === RED[1] && data[i + 2] === RED[2] ? 1 : 0;
  };
  // Somme cumulée des pixels rouges : sum(x, y) compte ceux d'avant x et d'avant y.
  const sum = new Int32Array((width + 1) * (height + 1));
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const r = red(x, y);
      if (r) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
      sum[(y + 1) * (width + 1) + x + 1] =
        r +
        sum[y * (width + 1) + x + 1]! +
        sum[(y + 1) * (width + 1) + x]! -
        sum[y * (width + 1) + x]!;
    }
  if (right < 0) return null;
  const margin = 4;
  const fit = {
    left: Math.max(0, left - margin),
    top: Math.max(0, top - margin),
    right: Math.min(width, right + margin + 1),
    bottom: Math.min(height, bottom + margin + 1),
  };
  if (fit.right - fit.left <= ZOOM_BOX && fit.bottom - fit.top <= ZOOM_BOX) {
    return {
      left: fit.left,
      top: fit.top,
      width: fit.right - fit.left,
      height: fit.bottom - fit.top,
    };
  }
  const w = Math.min(ZOOM_BOX, width);
  const h = Math.min(ZOOM_BOX, height);
  const count = (x: number, y: number) =>
    sum[(y + h) * (width + 1) + x + w]! -
    sum[y * (width + 1) + x + w]! -
    sum[(y + h) * (width + 1) + x]! +
    sum[y * (width + 1) + x]!;
  let best = { left: 0, top: 0, count: -1 };
  for (let y = 0; y + h <= height; y++)
    for (let x = 0; x + w <= width; x++) {
      const c = count(x, y);
      if (c > best.count) best = { left: x, top: y, count: c };
    }
  return { left: best.left, top: best.top, width: w, height: h };
}

const dataUri = (png: PNG) => `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Un résultat et ses images, lues dans le dossier de l'essai. */
export interface Entry {
  result: Result;
  official?: PNG;
  compared?: PNG;
}

const percent = (part: number, size: string | undefined) => {
  const [w, h] = (size ?? '0×0').split('×').map(Number);
  const area = (w ?? 0) * (h ?? 0);
  return area
    ? `${((100 * part) / area).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`
    : '';
};

/** Identifiant d'une capture : ancre dans la page, nom de sa fiche. */
export const sheetId = (r: Result): string =>
  `${r.source}-${r.block}-p${r.page}-${r.occurrence}`.replace(/[^\w-]+/g, '-');

function section(entry: Entry, kind: 'ko' | 'ok'): string {
  const r = entry.result;
  const title = `${escape(r.source)} — <code>${escape(r.block)}</code> p${r.page} #${r.occurrence}`;
  const id = sheetId(r);
  const lines: string[] = [`<section class="${kind}" id="${id}"><h3>${title}</h3>`];
  if (r.status === 'structure') {
    lines.push(
      `<p>Structure : ${r.counts?.[0]} occurrence(s) sous le style officiel, ${r.counts?.[1]} après conversion.</p></section>`,
    );
    return lines.join('');
  }
  const facts = [
    `${r.strongPixels ?? '?'} pixel(s) au-delà de 8/255 (${percent(r.strongPixels ?? 0, r.sizes?.[0])} de la capture)`,
    `${r.differentPixels} pixel(s) différents en tout`,
    `écart maximal ${r.maxDelta}/255 (${Math.round(((r.maxDelta ?? 0) * 100) / 255)} %)`,
    `tailles ${r.sizes?.[0]} → ${r.sizes?.[1]}`,
  ];
  if (r.positions) facts.push(`positions ${r.positions[0]} → ${r.positions[1]}`);
  lines.push(`<p>${facts.map(escape).join(' ; ')}.</p>`);
  if (r.arbitrage) {
    const label = r.status === 'arbitre' ? 'Arbitrage' : 'Attention';
    lines.push(`<p><strong>${label} :</strong> ${escape(r.arbitrage)}</p>`);
  }
  if (entry.official && entry.compared) {
    const { image: diff } = diffImage(entry.official, entry.compared);
    const figure = (caption: string, png: PNG, cls = '') =>
      `<figure class="${cls}"><figcaption>${caption}</figcaption><img src="${dataUri(png)}" width="${png.width * (cls ? ZOOM : 1)}" height="${png.height * (cls ? ZOOM : 1)}"></figure>`;
    lines.push(
      '<div class="trio">',
      figure('Officiel', entry.official),
      figure('Notre style', entry.compared),
      figure('Différence', diff),
      '</div>',
    );
    const box = zoomBox(diff);
    if (box) {
      const part = (png: PNG) => crop(png, box.left, box.top, box.width, box.height);
      lines.push(
        `<p class="muted">Grossi ×${ZOOM} : x ${box.left}–${box.left + box.width - 1}, y ${box.top}–${box.top + box.height - 1}.</p>`,
        '<div class="trio">',
        figure('Officiel', part(entry.official), 'zoom'),
        figure('Notre style', part(entry.compared), 'zoom'),
        figure('Différence', part(diff), 'zoom'),
        '</div>',
      );
    }
  } else {
    lines.push('<p class="muted">Images introuvables dans test-results/.</p>');
  }
  lines.push('</section>');
  return lines.join('\n');
}

/** En-tête commun de la page et des fiches. */
const pageHead = (title: string) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>
:root{--bg:#fafafa;--card:#fff;--ink:#222;--muted:#666;--line:#ddd}
@media (prefers-color-scheme: dark){:root{--bg:#161616;--card:#202020;--ink:#eee;--muted:#aaa;--line:#444}}
body{font:14px/1.45 system-ui,sans-serif;margin:16px;background:var(--bg);color:var(--ink)}
section{background:var(--card);border:1px solid var(--line);margin:12px 0;padding:8px 12px}
.ko{border-left:6px solid #c00}.ok{border-left:6px solid #2a2}
.trio{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;overflow-x:auto}
figure{margin:0}figcaption{font-weight:600}
img{display:block;max-width:none;image-rendering:pixelated;border:1px solid var(--line);background:#fff}
.muted{color:var(--muted)}code{font-size:13px}
.legend span{display:inline-block;width:12px;height:12px;vertical-align:middle;margin:0 4px 0 12px}
</style></head><body>`;

const LEGEND =
  '<p class="legend">Différence :<span style="background:#dc0000"></span>au-delà de 8/255<span style="background:#ff9600"></span>8/255 au plus<span style="background:#eee;border:1px solid #ccc"></span>identique (officiel pâli)</p>';

/** La page : écarts non arbitrés (et structures), arbitrages introuvables, puis écarts arbitrés. */
export function buildPage(entries: readonly Entry[], stale: readonly string[]): string {
  const ko = entries.filter((e) => e.result.status === 'ecart' || e.result.status === 'structure');
  const ok = entries.filter((e) => e.result.status === 'arbitre');
  const head = pageHead('Banc pixel : écarts');
  const parts = [
    head,
    '<h1>Banc pixel : écarts (page privée, hors dépôt)</h1>',
    `<p>${ko.length} écart(s) non arbitré(s), ${stale.length} arbitrage(s) introuvable(s), ${ok.length} écart(s) arbitré(s). Seuil : 8/255 par canal.</p>`,
    LEGEND,
    '<h2>Écarts non arbitrés</h2>',
    ...(ko.length ? ko.map((e) => section(e, 'ko')) : ['<p>Aucun.</p>']),
  ];
  if (stale.length) {
    parts.push(
      '<h2>Arbitrages introuvables (corrigés depuis ? à retirer de la liste)</h2>',
      `<ul>${stale.map((s) => `<li>${escape(s)}</li>`).join('')}</ul>`,
    );
  }
  parts.push(
    '<h2>Écarts arbitrés</h2>',
    ...(ok.length ? ok.map((e) => section(e, 'ok')) : ['<p>Aucun.</p>']),
  );
  parts.push('</body></html>');
  return parts.join('\n');
}

/** La fiche comparative d'une capture, seule : ce qu'on montre à l'humain pour chaque demande de validation. */
export function buildSheet(entry: Entry): string {
  const kind = entry.result.status === 'arbitre' ? 'ok' : 'ko';
  return [
    pageHead(`Fiche ${sheetId(entry.result)}`),
    LEGEND,
    section(entry, kind),
    '</body></html>',
  ].join('\n');
}

/** Les fichiers de résultats sous un dossier. */
function findResults(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return findResults(full);
    return name === RESULTS_FILE ? [full] : [];
  });
}

/** Lit les résultats laissés par le banc sous `dir` : écarts, arbitrés et structures, avec leurs images. */
export function loadResults(dir: string): { entries: Entry[]; stale: string[] } {
  const entries: Entry[] = [];
  const stale: string[] = [];
  for (const file of findResults(dir).sort()) {
    const data = JSON.parse(readFileSync(file, 'utf8')) as { results: Result[]; stale: string[] };
    stale.push(...data.stale);
    for (const result of data.results) {
      if (!['ecart', 'arbitre', 'structure'].includes(result.status)) continue;
      const read = (name?: string) => {
        const full = name && path.join(path.dirname(file), name);
        return full && existsSync(full) ? PNG.sync.read(readFileSync(full)) : undefined;
      };
      entries.push({
        result,
        official: read(result.images?.[0]),
        compared: read(result.images?.[1]),
      });
    }
  }
  return { entries, stale };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve('test-results');
  if (!findResults(path.join(root, 'pixel')).length) {
    console.error(
      `Aucun ${RESULTS_FILE} sous ${path.join(root, 'pixel')} : lancer d'abord npm run test:pixel.`,
    );
    process.exit(1);
  }
  const { entries, stale } = loadResults(path.join(root, 'pixel'));
  const out = path.join(root, 'pixel-arbitrages.html');
  writeFileSync(out, buildPage(entries, stale));
  console.log(out);
  // Une fiche par capture, à montrer seule pour chaque demande de validation.
  const sheets = path.join(root, 'pixel-fiches');
  mkdirSync(sheets, { recursive: true });
  for (const entry of entries)
    writeFileSync(path.join(sheets, `${sheetId(entry.result)}.html`), buildSheet(entry));
  console.log(`${entries.length} fiche(s) dans ${sheets}`);
}
