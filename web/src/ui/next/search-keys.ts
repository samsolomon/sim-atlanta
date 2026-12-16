/**
 * Keyboard use of the search box: the field is a combobox and the results are its listbox.
 * Up/Down move a highlight while focus stays in the field, Enter picks it (else the first),
 * the rows come right after the field in tab order, and focus moving elsewhere closes the list.
 * Escape is the shell's (keyboard.ts), which calls `restoreFocus` after closing.
 */

export type SearchKeyAction =
  | { type: 'highlight'; index: number }
  | { type: 'pick'; index: number }
  | { type: 'open'; from: 'first' | 'last' }
  | { type: 'clear' }
  | null;

/** What a key pressed in the field does. `active` is -1 when no row is highlighted. */
export function searchKey(key: string, open: boolean, active: number, count: number): SearchKeyAction {
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const down = key === 'ArrowDown';
    if (!open) return { type: 'open', from: down ? 'first' : 'last' };
    if (!count) return null;
    const from = active < 0 && !down ? 0 : active;
    return { type: 'highlight', index: (from + (down ? 1 : -1) + count) % count };
  }
  if (key === 'Enter') return open && count ? { type: 'pick', index: Math.max(active, 0) } : null;
  // With the list closed, Escape clears here: the native clear would fire `input` and reopen it.
  if (key === 'Escape' && !open) return { type: 'clear' };
  return null;
}

export function createSearchKeys(o: {
  field: HTMLInputElement;
  panel: HTMLElement;
  /** The listbox; its rows are the [role=option] buttons. */
  list: HTMLElement;
  /** The field's own wrapper and the button that opens it: focus there keeps the list open. */
  keep: HTMLElement[];
  /** The phone sheet holds the field, so natural tab order is already right. */
  sheet(): boolean;
  /** The control after the field in the dock, and the sheet's opener. */
  after: HTMLElement;
  opener: HTMLElement;
  open(): void;
  close(): void;
}) {
  const { field, panel, list } = o;
  const rows = () => [...list.querySelectorAll<HTMLElement>('[role=option]')];
  const isOpen = () => !panel.hidden;
  let active = -1;
  let quiet = false;

  function highlight(index: number) {
    active = index;
    rows().forEach((row, i) => row.setAttribute('aria-selected', String(i === index)));
    const row = rows()[index];
    if (!row) return field.removeAttribute('aria-activedescendant');
    field.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }

  /** Call after the rows are redrawn, and after the panel opens or closes. */
  function sync() {
    field.setAttribute('aria-expanded', String(isOpen() && rows().length > 0));
    highlight(-1);
  }

  /** Put focus back where search started, without the field's focus handler reopening the list. */
  function restoreFocus() {
    if (o.sheet()) return o.opener.focus();
    quiet = true;
    field.focus();
    quiet = false;
  }

  /** The combobox roles, taken off where the field only opens another browser (Models). */
  function enable(on: boolean) {
    const attrs = { role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': list.id, 'aria-expanded': 'false' };
    for (const [name, value] of Object.entries(attrs))
      if (on) field.setAttribute(name, value);
      else field.removeAttribute(name);
  }
  enable(true);

  field.addEventListener('keydown', (e) => {
    if (!field.hasAttribute('role') || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') {
      if (e.shiftKey || o.sheet() || !isOpen() || !rows().length) return;
      e.preventDefault();
      highlight(-1);
      return rows()[0].focus();
    }
    const action = searchKey(e.key, isOpen(), active, rows().length);
    if (!action) return;
    e.preventDefault();
    if (action.type === 'highlight') highlight(action.index);
    else if (action.type === 'pick') {
      rows()[action.index].click();
      if (o.sheet()) restoreFocus();
    } else if (action.type === 'clear') field.value = '';
    else {
      o.open();
      highlight(action.from === 'first' ? Math.min(0, rows().length - 1) : rows().length - 1);
    }
  });

  panel.addEventListener('keydown', (e) => {
    const all = rows();
    const at = all.indexOf(e.target as HTMLElement);
    if (at < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // Back to the field, moving from this row; without this the arrows would pan the camera.
      e.preventDefault();
      e.stopPropagation();
      field.focus();
      const action = searchKey(e.key, true, at, rows().length);
      if (action?.type === 'highlight') highlight(action.index);
    } else if (e.key === 'Tab' && !o.sheet()) {
      if (e.shiftKey && at === 0) { e.preventDefault(); field.focus(); }
      else if (!e.shiftKey && at === all.length - 1) { e.preventDefault(); o.after.focus(); }
    }
  });

  document.addEventListener('focusin', (e) => {
    const to = e.target as Node;
    if (isOpen() && ![panel, ...o.keep].some((el) => el.contains(to))) o.close();
  });

  return { sync, enable, restoreFocus, quiet: () => quiet };
}
