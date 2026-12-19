import { operations, tires } from './garage.js?v=a1c1434f9466';

// A short synchronous write on each edit survives phone suspension without
// waiting for an unload handler. Only submitted records go into IndexedDB.
const prefix = 'roadbook.tire-draft.v1.';
export function tireDrafts(id) {
  let key = prefix + id;
  let raw, current;
  function read() {
    try {
      raw = localStorage.getItem(key);
      const value = JSON.parse(raw);
      if (!value) return null;
      if (!Object.hasOwn(operations,value.key) || !tires.includes(value.tire) ||
          !['km','mi'].includes(value.unit) || typeof value.field !== 'string' ||
          !value.fields || !Array.isArray(value.open)) throw new Error('Invalid draft');
      return value;
    } catch {
      // Leave unreadable data untouched. The editor can still save to history.
      raw = undefined;
      return null;
    }
  }
  current = read();
  function store(value) {
    if (localStorage.getItem(key) !== raw) throw new Error('Draft changed in another tab. Reopen Roadbook before continuing.');
    const next = value ? JSON.stringify(value) : null;
    if (next === raw) return;
    if (value) localStorage.setItem(key,next);
    else localStorage.removeItem(key);
    raw = next;
    current = value;
  }
  return {
    get current() { return current; },
    store,
    // The first car only gets a durable identity when a record is committed.
    attach(vehicleId) {
      if (!current || key === prefix + vehicleId) return;
      if (localStorage.getItem(key) !== raw || localStorage.getItem(prefix + vehicleId)) {
        throw new Error('Another tab changed the tire draft.');
      }
      localStorage.setItem(prefix + vehicleId,raw);
      localStorage.removeItem(key);
      key = prefix + vehicleId;
    }
  };
}

export function restoreFields(form,draft) {
  for (const control of form.elements) {
    if (!control.name) continue;
    const value = draft.fields[control.name];
    // Unchecked boxes are absent from FormData, even if originally checked.
    if (control.type === 'checkbox') control.checked = value === 'on';
    else if (typeof value === 'string') {
      if (['set','incoming'].includes(control.name) && ![...control.options].some(o => o.value === value)) {
        control.add(new Option(value,value));
      }
      control.value = value;
    }
  }
  if (draft.touched) form.querySelector('#movement').dataset.touched = 'true';
}

export function trackTireDraft(form, drafts, key, record, draft, unit) {
  const modal = form.closest('dialog');
  const status = form.querySelector('.draft-status');
  const discard = form.querySelector('[data-do=discard]');
  let edited = Boolean(draft);
  let field = draft?.field ?? '';
  let stored = false;
  function announce(message, failed = false) {
    if (status.textContent !== message) status.textContent = message;
    status.classList.toggle('danger',failed);
  }
  function write(paused = false) {
    if (!edited || !modal.open || !form.isConnected) return;
    const active = form.querySelector('.tabs [aria-pressed=true]');
    const tire = active.dataset.do.slice(-1);
    const fields = Object.fromEntries(new FormData(form));
    const open = [...form.querySelectorAll('details[open]')].map(d => d.id);
    const target = form.elements.namedItem(field);
    const caret = target?.selectionStart == null ? null : [target.selectionStart,target.selectionEnd];
    try {
      drafts.store({key,recordId:record?.id,updatedAt:record?.updatedAt,fields,open,tire,field,caret,unit,
        touched:Boolean(form.querySelector('#movement').dataset.touched),paused});
      stored = true;
      discard.hidden = false;
      announce('Draft saved on this device');
    } catch (error) {
      stored = false;
      announce(error.name === 'Error' ? error.message : 'Draft not saved. Save your entry before closing.',true);
    }
  }
  const save = () => write();
  for (const type of ['input','change']) form.addEventListener(type, () => { edited = true; save(); });
  form.addEventListener('focusin',event => {
    if (event.target.name) { field = event.target.name; save(); }
  });
  form.addEventListener('click',event => {
    if (!event.target.closest('[data-do^="tab:"]')) return;
    field = form.querySelector('.tabs [aria-pressed=true]').dataset.do;
    save();
  });
  form.addEventListener('toggle',save,true);
  form.addEventListener('select',save);
  if (draft) {
    for (const details of form.querySelectorAll('details')) details.open = draft.open.includes(details.id);
    const target = field.startsWith('tab:') ? form.querySelector('.tabs [aria-pressed=true]') : form.elements.namedItem(field);
    if (target?.getClientRects().length) {
      target.focus();
      if (target.selectionStart != null && Array.isArray(draft.caret)) target.setSelectionRange(...draft.caret);
      target.scrollIntoView({block:'center'});
    }
    save();
  }
  return {
    pause() {
      write(true);
      return !edited || stored || confirm('The latest changes could not be saved as a draft. Close anyway?');
    }
  };
}
