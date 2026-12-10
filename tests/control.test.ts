// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  addStyleControl,
  buildDialogContent,
  canChooseStyle,
  chooseStyle,
  type HeaderControl,
} from '../src/control';
import type { FlagDocument } from '../src/flag';

const STYLES = [
  { id: 'sljsr', label: 'cosmere-journal-styler.styles.sljsr' },
  { id: 'autre', label: 'Autre <b>' },
];
const localize = (key: string) => `«${key}»`;

describe('contrôle d’en-tête « Style »', () => {
  it('est ajouté pour qui peut modifier le journal', () => {
    const controls: HeaderControl[] = [{ icon: 'x', label: 'existant', action: 'a' }];
    const onClick = vi.fn();
    addStyleControl(controls, true, onClick);
    expect(controls).toHaveLength(2);
    const control = controls[1]!;
    expect(control.label).toBe('cosmere-journal-styler.control.style');
    expect(control.visible).toBe(true);
    expect(control.action).toBe('cjsStyle');
    control.onClick?.(new Event('click'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('n’est pas ajouté pour qui ne peut que le lire', () => {
    const controls: HeaderControl[] = [];
    addStyleControl(controls, false, vi.fn());
    expect(controls).toEqual([]);
  });
});

describe('droit de choisir le style', () => {
  const user = { name: 'utilisateur' };

  it.each([true, false])('suit le droit de modifier le journal (%s)', (allowed) => {
    const canUserModify = vi.fn(() => allowed);
    expect(canChooseStyle({ canUserModify }, user)).toBe(allowed);
    expect(canUserModify).toHaveBeenCalledWith(user, 'update');
  });

  it('refuse sans utilisateur', () => {
    expect(canChooseStyle({ canUserModify: () => true }, undefined)).toBe(false);
  });
});

describe('dialogue de choix', () => {
  it('propose Automatique puis les styles, le choix courant présélectionné', () => {
    const content = buildDialogContent(STYLES, 'autre', localize);
    const select = content.querySelector('select[name="style"]') as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(['', 'sljsr', 'autre']);
    expect([...select.options].map((option) => option.textContent)).toEqual([
      '«cosmere-journal-styler.styles.automatic»',
      '«cosmere-journal-styler.styles.sljsr»',
      '«Autre <b>»',
    ]);
    expect(select.value).toBe('autre');
    expect(content.querySelector('b')).toBeNull();
  });

  it('présélectionne Automatique sans drapeau', () => {
    const content = buildDialogContent(STYLES, undefined, localize);
    expect((content.querySelector('select') as HTMLSelectElement).value).toBe('');
  });

  function entry(style?: string): FlagDocument {
    return {
      getFlag: () => style,
      setFlag: vi.fn(async () => undefined),
      unsetFlag: vi.fn(async () => undefined),
    };
  }

  it('valider un style écrit le drapeau', async () => {
    const doc = entry();
    const input = vi.fn(async () => ({ style: 'sljsr' }));
    await chooseStyle(doc, { input, styles: STYLES, localize });
    expect(input).toHaveBeenCalledOnce();
    expect(doc.setFlag).toHaveBeenCalledWith('cosmere-journal-styler', 'style', 'sljsr');
  });

  it('valider Automatique retire le drapeau', async () => {
    const doc = entry('sljsr');
    await chooseStyle(doc, { input: async () => ({ style: '' }), styles: STYLES, localize });
    expect(doc.unsetFlag).toHaveBeenCalledWith('cosmere-journal-styler', 'style');
  });

  it('fermer le dialogue ne change rien', async () => {
    const doc = entry('sljsr');
    await chooseStyle(doc, { input: async () => null, styles: STYLES, localize });
    expect(doc.setFlag).not.toHaveBeenCalled();
    expect(doc.unsetFlag).not.toHaveBeenCalled();
  });

  it('refuse une valeur hors de la liste', async () => {
    const doc = entry();
    await chooseStyle(doc, { input: async () => ({ style: 'inconnu' }), styles: STYLES, localize });
    expect(doc.setFlag).not.toHaveBeenCalled();
    expect(doc.unsetFlag).not.toHaveBeenCalled();
  });
});
