import { writeStyle, readStyle, type FlagDocument } from './flag';
import type { JournalStyle } from './styles';

/** Entrée de `getHeaderControls{Classe}` (ApplicationV2, V13 et V14). */
export interface HeaderControl {
  icon: string;
  label: string;
  action: string;
  visible?: boolean;
  onClick?: (event: Event) => void;
}

/** Ajoute le bouton « Style » à l'en-tête de la fiche, pour le MJ seulement. */
export function addStyleControl(controls: HeaderControl[], isGM: boolean, open: () => void): void {
  if (!isGM) return;
  controls.push({
    icon: 'fa-solid fa-palette',
    label: 'cosmere-journal-styler.control.style',
    action: 'cjsStyle',
    visible: true,
    onClick: () => open(),
  });
}

/** Contenu du dialogue : Automatique puis les styles disponibles, le choix courant présélectionné. */
export function buildDialogContent(
  styles: readonly JournalStyle[],
  current: string | undefined,
  localize: (key: string) => string,
): HTMLDivElement {
  const content = document.createElement('div');
  const group = document.createElement('div');
  group.className = 'form-group';
  const label = document.createElement('label');
  label.htmlFor = 'cjs-style-select';
  label.textContent = localize('cosmere-journal-styler.dialog.label');
  const select = document.createElement('select');
  select.name = 'style';
  select.id = 'cjs-style-select';
  const options = [{ id: '', label: 'cosmere-journal-styler.styles.automatic' }, ...styles];
  for (const style of options) {
    const option = document.createElement('option');
    option.value = style.id;
    option.textContent = localize(style.label);
    option.defaultSelected = style.id === (current ?? '');
    select.append(option);
  }
  select.value = current ?? '';
  group.append(label, select);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = localize('cosmere-journal-styler.dialog.hint');
  content.append(group, hint);
  return content;
}

export interface ChooseStyleOptions {
  /** `DialogV2.input` : les données du formulaire, ou `null` si le dialogue est fermé. */
  input: (config: { content: HTMLDivElement }) => Promise<unknown>;
  styles: readonly JournalStyle[];
  localize: (key: string) => string;
}

/** Ouvre le dialogue de choix et enregistre le choix sur le journal. */
export async function chooseStyle(
  entry: FlagDocument,
  { input, styles, localize }: ChooseStyleOptions,
): Promise<void> {
  const current = readStyle(entry);
  const selected = styles.some((style) => style.id === current) ? current : undefined;
  const data = await input({ content: buildDialogContent(styles, selected, localize) });
  if (data === null || typeof data !== 'object') return;
  const value = (data as { style?: unknown }).style;
  if (value === '' || value === undefined) return writeStyle(entry, undefined);
  if (typeof value === 'string' && styles.some((style) => style.id === value))
    return writeStyle(entry, value);
}
