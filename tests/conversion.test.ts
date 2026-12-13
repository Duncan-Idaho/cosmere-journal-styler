// @vitest-environment happy-dom
// Conversion d'un journal : pages concernées, fenêtre Oui / Non, une mise à jour par page.
import { describe, expect, it, vi } from 'vitest';
import {
  addConvertControl,
  convertJournal,
  isModuleStyle,
  offerConversion,
  type ConvertibleEntry,
  type ConvertiblePage,
} from '../src/conversion';
import type { HeaderControl } from '../src/control';

const DATED = '<div class="sl-ra"><p></p><p>t</p></div>';
const SEMANTIC = '<div class="cjs-read-aloud"><p>t</p></div>';

function page(content: string, extra: Partial<ConvertiblePage> = {}) {
  return {
    type: 'text',
    text: { content, format: 1 },
    canUserModify: () => true,
    update: vi.fn(async () => undefined),
    ...extra,
  };
}

const journal = (...pages: ConvertiblePage[]): ConvertibleEntry => ({ pages });

const options = (confirm: () => Promise<boolean | null> = async () => true) => ({
  user: {},
  confirm: vi.fn(confirm),
  info: vi.fn(),
  error: vi.fn(),
});

describe('conversion d’un journal', () => {
  it('réécrit les seules pages à forme datée, une mise à jour par page', async () => {
    const dated = [page(DATED), page(DATED)];
    const others = [
      page(SEMANTIC),
      page(DATED, { type: 'image' }),
      page(DATED, { text: { content: DATED, format: 2 } }),
      page(DATED, { canUserModify: () => false }),
    ];
    const count = await convertJournal(journal(...dated, ...others), {});
    expect(count).toBe(2);
    for (const converted of dated) {
      expect(converted.update).toHaveBeenCalledExactlyOnceWith({ 'text.content': SEMANTIC });
    }
    for (const other of others) expect(other.update).not.toHaveBeenCalled();
  });

  // Les paragraphes vides des livres n'ont aucune hauteur ; sous les styles du module ils en ont une (#15) : un journal
  // converti les perd dans toutes ses pages, même celles qui n'ont rien d'autre à convertir.
  it('retire les paragraphes vides de toutes les pages du journal converti', async () => {
    const dated = page(DATED);
    const blank = page('<p>a</p><p></p><p>b</p>');
    const untouched = page('<p>a</p>');
    const count = await convertJournal(journal(dated, blank, untouched), {});
    expect(count).toBe(1);
    expect(dated.update).toHaveBeenCalledExactlyOnceWith({ 'text.content': SEMANTIC });
    expect(blank.update).toHaveBeenCalledExactlyOnceWith({ 'text.content': '<p>a</p><p>b</p>' });
    expect(untouched.update).not.toHaveBeenCalled();
  });

  it('un journal sans forme datée : ni question ni réécriture, paragraphes vides gardés', async () => {
    const blank = page('<p>a</p><p></p><p>b</p>');
    const deps = options();
    expect(await offerConversion(journal(blank), deps)).toBe(0);
    expect(deps.confirm).not.toHaveBeenCalled();
    expect(blank.update).not.toHaveBeenCalled();
  });

  it('demande confirmation ; Oui convertit et le dit', async () => {
    const dated = page(DATED);
    const deps = options();
    await offerConversion(journal(dated), deps);
    expect(deps.confirm).toHaveBeenCalledExactlyOnceWith(1);
    expect(dated.update).toHaveBeenCalledOnce();
    expect(deps.info).toHaveBeenCalledOnce();
  });

  it.each([false, null])('%s laisse le HTML tel quel', async (answer) => {
    const dated = page(DATED);
    const deps = options(async () => answer);
    await offerConversion(journal(dated), deps);
    expect(dated.update).not.toHaveBeenCalled();
    expect(deps.info).not.toHaveBeenCalled();
  });

  it('sans forme datée, aucune fenêtre', async () => {
    const deps = options();
    await offerConversion(journal(page(SEMANTIC)), deps);
    expect(deps.confirm).not.toHaveBeenCalled();
  });

  it('un échec d’écriture est signalé', async () => {
    const failing = page(DATED, {
      update: vi.fn(async () => {
        throw new Error('verrouillé');
      }),
    });
    const deps = options();
    await offerConversion(journal(failing), deps);
    expect(deps.error).toHaveBeenCalledOnce();
    expect(deps.info).not.toHaveBeenCalled();
  });
});

describe('styles du module', () => {
  it.each([
    ['cjs-stormlight', true],
    ['cjs-mistborn', true],
    ['sljsr', false],
    ['', false],
    [undefined, false],
  ])('%s', (style, expected) => {
    expect(isModuleStyle(style)).toBe(expected);
  });
});

describe('entrée « Convertir » du menu', () => {
  it('est ajoutée pour qui peut modifier le journal', () => {
    const controls: HeaderControl[] = [];
    const onClick = vi.fn();
    addConvertControl(controls, true, onClick);
    expect(controls[0]!.action).toBe('cjsConvert');
    expect(controls[0]!.label).toBe('cosmere-journal-styler.control.convert');
    controls[0]!.onClick?.(new Event('click'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('n’est pas ajoutée sinon', () => {
    const controls: HeaderControl[] = [];
    addConvertControl(controls, false, vi.fn());
    expect(controls).toEqual([]);
  });
});
