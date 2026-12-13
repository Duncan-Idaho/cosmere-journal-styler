import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { afterAll, describe, expect, it, vi } from 'vitest';

const outDir = mkdtempSync(join(tmpdir(), 'cosmere-journal-styler-'));

afterAll(() => {
  vi.unstubAllGlobals();
  rmSync(outDir, { recursive: true, force: true });
});

describe('module construit', () => {
  it('contient les fichiers lus par Foundry et se charge', async () => {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });

    for (const file of [
      'module.json',
      'cosmere-journal-styler.js',
      'lang/en.json',
      'lang/fr.json',
      'styles/journal-styler.css',
      'styles/cjs-stormlight.css',
      'styles/cjs-mistborn.css',
      'README.md',
      'LICENSE',
    ]) {
      expect(existsSync(join(outDir, file)), file).toBe(true);
    }

    const hooks = new Map<string, () => void>();
    vi.stubGlobal('Hooks', {
      on: (name: string, callback: () => void) => hooks.set(name, callback),
      once: (name: string, callback: () => void) => hooks.set(name, callback),
    });
    vi.stubGlobal('console', { ...console, log: vi.fn() });
    await import(pathToFileURL(join(outDir, 'cosmere-journal-styler.js')).href);
    expect(hooks.has('init')).toBe(true);
    expect(hooks.has('ready')).toBe(true);
    expect(hooks.has('getHeaderControlsJournalEntrySheet')).toBe(true);
    // Édition d'une page (#15).
    expect(hooks.has('renderJournalEntryPageProseMirrorSheet')).toBe(true);
    expect(hooks.has('updateJournalEntry')).toBe(true);
    expect(hooks.has('getProseMirrorMenuDropDowns')).toBe(true);
    // Posé à `ready` seulement : après les hooks de rendu des modules officiels, chargés après celui-ci.
    expect(hooks.has('renderJournalEntrySheet')).toBe(false);
    vi.stubGlobal('game', {});
    hooks.get('ready')!();
    expect(hooks.has('renderJournalEntrySheet')).toBe(true);

    // Fenêtre détachée (V14, #41) : l'écouteur `plugins` est reposé sur son document, et le greffon du double clic y
    // est ajouté alors que l'élément n'est pas une instance des classes de la fenêtre principale.
    let listener: ((event: unknown) => void) | undefined;
    const openDetachedWindow = hooks.get('openDetachedWindow') as unknown as (
      id: string,
      win: unknown,
    ) => void;
    openDetachedWindow('w', {
      document: {
        addEventListener: (type: string, fn: (event: unknown) => void) => {
          if (type === 'plugins') listener = fn;
        },
      },
    });
    expect(listener).toBeDefined();
    vi.stubGlobal('fromUuidSync', () => ({
      documentName: 'JournalEntryPage',
      parent: { getFlag: () => 'cjs-stormlight' },
    }));
    vi.stubGlobal('ProseMirror', {
      Plugin: class {},
      state: { NodeSelection: { create: () => ({}) } },
    });
    const proseMirrorElement = {
      dataset: { documentUuid: 'JournalEntry.a.JournalEntryPage.b' },
    };
    const plugins: Record<string, unknown> = {};
    listener!({ target: { closest: () => proseMirrorElement }, detail: plugins });
    // Plus de greffon des classes de tableau : le thème dessine tout tableau (#37).
    expect(plugins.cjsTableClasses).toBeUndefined();
    expect(plugins.cjsImageDoubleClick).toBeDefined();
  }, 60_000);
});
