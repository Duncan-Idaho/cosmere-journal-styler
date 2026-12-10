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

/** Un document qui sait dire si un utilisateur peut le modifier (`Document#canUserModify`, V13 et V14). */
export interface ModifiableDocument<User> {
  canUserModify(user: User, action: 'update'): boolean;
}

/** Choisit le style quiconque peut modifier le journal : le MJ, et le joueur propriétaire (décision de l'humain, #7). */
export function canChooseStyle<User>(
  entry: ModifiableDocument<User>,
  user: User | undefined,
): boolean {
  return user !== undefined && entry.canUserModify(user, 'update');
}

/** Ajoute le bouton « Style » à l'en-tête de la fiche, pour qui peut modifier le journal. */
export function addStyleControl(
  controls: HeaderControl[],
  canEdit: boolean,
  open: () => void,
): void {
  if (!canEdit) return;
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

/** Ouvre le dialogue de choix et enregistre le choix sur le journal ; rend le style choisi, s'il y en a un. */
export async function chooseStyle(
  entry: FlagDocument,
  { input, styles, localize }: ChooseStyleOptions,
): Promise<string | undefined> {
  const current = readStyle(entry);
  const selected = styles.some((style) => style.id === current) ? current : undefined;
  const data = await input({ content: buildDialogContent(styles, selected, localize) });
  if (data === null || typeof data !== 'object') return undefined;
  const value = (data as { style?: unknown }).style;
  if (value === '' || value === undefined) {
    await writeStyle(entry, undefined);
  } else if (typeof value === 'string' && styles.some((style) => style.id === value)) {
    await writeStyle(entry, value);
    return value;
  }
  return undefined;
}
