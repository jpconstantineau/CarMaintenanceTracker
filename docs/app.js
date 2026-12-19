import { createLocalStorage, serialize, deserialize, previewMerge, applyMerge } from './storage.js?v=cfe7877c96bb';
import { createCollection, saveVehicle, saveSession, updateRecord, removeRecord } from './history.js?v=cfe7877c96bb';
import { ordered, names, tireUsage, withSeasons } from './garage.js?v=cfe7877c96bb';
import { esc, icon, field, select, button, today } from './ui.js?v=cfe7877c96bb';
import { view, actions, pages, logRows } from './views.js?v=cfe7877c96bb';
import { editor } from './entry.js?v=cfe7877c96bb';

const db = createLocalStorage();
const main = document.querySelector('main');
const modal = document.querySelector('dialog');
const themeKey = 'car-maintenance-tracker.theme';
let theme = 'system';
try { theme = localStorage.getItem(themeKey) || theme; } catch {}
document.documentElement.dataset.theme = theme;

let snapshot, model, selectedSet, busy = false, dirty = false, timer;
function notify(message) {
  const status = document.querySelector('#notice');
  status.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => status.textContent = '',3500);
}
function fail(error) {
  const output = modal.querySelector('[role=alert]');
  if (!modal.open || !output) return notify(error.message);
  output.textContent = error.message;
  output.focus();
}
async function run(action) {
  if (busy) return;
  busy = true;
  try { await action(); } catch (error) { fail(error); } finally { busy = false; }
}
function close() {
  if (!busy && (!dirty || confirm('Discard your unsaved changes?'))) modal.close();
}
modal.oncancel = e => {
  if (busy || (dirty && !confirm('Discard your unsaved changes?'))) e.preventDefault();
};
modal.oninput = () => {
  if (modal.querySelector('[type=submit]')) dirty = true;
  modal.querySelector('[role=alert]').textContent = '';
};
function dialog(title, html, submit, label = 'Save entry', extra = '') {
  dirty = false;
  modal.innerHTML = `<form><div class="heading"><h1 id="dialog-title">${esc(title)}</h1>
    <button class="plain" type="button" data-do="close" aria-label="Close">${icon('close')}</button></div>
    ${html}<div tabindex="-1" role="alert"></div>
    ${submit ? '<div class="footer">'+extra+'<button type="submit" class="primary">'+esc(label)+'</button></div>' : ''}</form>`;
  const form = modal.querySelector('form');
  form.onsubmit = e => { e.preventDefault(); if (submit) run(() => submit(form)); };
  if (!modal.open) modal.showModal();
  else (form.querySelector('[autofocus]') || form.querySelector('button')).focus();
  modal.scrollTop = 0;
  return form;
}

function render() {
  const {collection,selectedVehicleId} = snapshot;
  const car = collection.vehicles.find(v => v.id === selectedVehicleId) || collection.vehicles[0];
  const records = withSeasons(ordered(collection.records.filter(r => r.vehicleId === car.id)));
  const odo = records.find(r => r.odometer != null);
  const set = selectedSet ?? tireUsage(records, '', car.odometerUnit).mounted ?? records.find(r => r.setName)?.setName ?? 'Summer';
  model = {car,records,odo,set};
  const page = Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  document.querySelector('nav').innerHTML = Object.entries(pages).map(([id,name]) =>
    `<a href="#${id}" ${id === page ? 'aria-current="page"' : ''}>${icon(id)}${name}</a>`).join('');
  document.querySelector('.tools').innerHTML = `<button data-do="transfer" aria-label="Transfer">${icon('transfer')}<span>Transfer</span></button>
    <button data-do="settings" aria-label="Settings">${icon('settings')}</button>`;
  main.innerHTML = view(page,model);
  const setControl = main.querySelector('#set');
  if (setControl) setControl.onchange = () => {
    selectedSet = setControl.value;
    render();
    main.querySelector('#set').focus({preventScroll:true});
  };
  const filter = main.querySelector('#filter');
  const search = main.querySelector('[type=search]');
  if (filter) filter.onchange = search.oninput = () => {
    const match = records.filter(r => (!filter.value || r.kind.startsWith(filter.value) ||
      (filter.value === 'tires' && r.kind === 'tire-change')) &&
      [names[r.operation || r.kind],r.date,r.notes,r.setName,r.incomingSet,r.action,r.partUsed,r.odometer].join(' ').toLowerCase().includes(search.value.toLowerCase()));
    main.querySelector('#rows').innerHTML = logRows(match);
  };
}

async function persist(collection, selectedVehicleId = model.car.id, imported = false) {
  const next = {collection,selectedVehicleId,revision:snapshot.revision};
  const saved = imported ? await db.replace(next, snapshot) : await db.save(next);
  snapshot = {...next,...saved};
  modal.close();
  dirty = false;
  selectedSet = null;
  render();
  notify(imported ? 'Data imported on this device' : 'Saved on this device');
}

function vehicle(add = false) {
  const car = add ? null : model.car;
  const cars = snapshot.collection.vehicles;
  const switcher = cars.length > 1 && !add ? select('vehicle','Current vehicle',cars.map(v => [v.id,v.name]),car.id) : '';
  const form = dialog(add ? 'Add vehicle' : 'My vehicles',switcher +
    field('carName','Vehicle name',car?.name,'autofocus required maxlength="100"')+
    '<div class="pair">'+select('unit','Distance',['km','mi'],car?.odometerUnit)+select('fuel','Fuel',['L','US gal','Imp gal'],car?.fuelUnit)+'</div>',
    f => {
      const {carName,unit,fuel} = Object.fromEntries(new FormData(f));
      const result = saveVehicle(snapshot.collection, {name:carName,odometerUnit:unit,fuelUnit:fuel,
        ...car && {make:car.make,model:car.model,year:car.year,notes:car.notes}},car?.id);
      return persist(result.collection, result.vehicleId);
    },'Save vehicle',add ? '' : button('add','Add vehicle','plus','plain'));
  if (switcher) form.elements.vehicle.onchange = e => run(() => persist(snapshot.collection,e.target.value));
}

function settings() {
  const form = dialog('Settings',button('vehicle',model.car.name,'edit') +
    select('theme','Appearance',[['system','System'],['light','Light'],['dark','Dark']],theme)+
    '<a class="secondary" href="./advanced.html">Advanced tools '+icon('right')+'</a>'+
    '<small>Maintenance schedules, oil forecasts, inspections and vehicle details.</small>'+
    '<p id="offline"></p><small>For offline access, open this page online first, then use Install app or Add to Home Screen in your browser.</small>');
  form.elements.theme.onchange = e => {
    theme = document.documentElement.dataset.theme = e.target.value;
    try { localStorage.setItem(themeKey,theme); } catch { notify('Theme changed for this visit only'); }
  };
  const state = form.querySelector('#offline');
  state.textContent = 'Offline copy unavailable';
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(reg => {
    if (reg?.active) state.textContent = 'Ready offline';
  });
}

function entry(key, record, initial) {
  if (record && !['tires','oil-change','maintenance','fueling','odometer'].includes(record.kind)) {
    dialog(names[key],'<p>'+esc([record.date,record.endDate,record.odometer,record.odometerUnit,record.oilLife != null ? record.oilLife+'%' : '',record.oilLevel,
      record.oilLitres ? record.oilLitres+' L' : '',record.action,record.notes].filter(v => v != null && v !== '').join(' · '))+'</p><a class="secondary" href="./advanced.html">Edit in advanced tools</a>');
    return;
  }
  const edit = editor(key,model,record,initial);
  const form = dialog(edit.title,edit.body, f => {
    const data = edit.read(f);
    const updated = record ? updateRecord(snapshot.collection,record.id,data) :
      saveSession(snapshot.collection,{vehicleId:model.car.id},[data]).collection;
    return persist(updated);
  },record ? 'Save changes' : 'Save entry',record ? button('delete:'+record.id,'Delete','','danger') : '');
  edit.init(form);
}

function backup(collection) {
  return new File([serialize(collection)],'Roadbook-'+today()+'.json',{type:'application/json'});
}
function download(collection) {
  const file = backup(collection);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),60000);
}
async function transfer() {
  const recovery = await db.loadRecovery();
  const share = navigator.canShare?.({files:[backup(snapshot.collection)]});
  const form = dialog('Transfer data',
    '<p>Your log is stored in this browser. Export a copy before clearing browser data or switching devices.</p>'+
    button('export','Export backup','download','primary')+(share ? button('share','Share backup','share') : '')+
    '<hr><label>Import a Roadbook or Car Maintenance Tracker backup<input type="file" accept=".json,application/json"></label>'+
    '<small>Send the JSON file to the other device, then open Transfer there to review and merge it.</small>'+
    (recovery ? button('recover','Download pre-import copy','download','plain') : ''));
  form.querySelector('input').onchange = event => run(async () => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    if (file.size > 25000000) throw new Error('Choose a backup smaller than 25 MB.');
    const incoming = deserialize(await file.text());
    const current = snapshot.revision === 0 ? createCollection() : snapshot.collection;
    const preview = previewMerge(current,incoming);
    const conflicts = preview.conflicts.map(({id,local,incoming:other,canCombine}) => {
      const version = obj => obj.deletedAt ? 'Deleted' : Object.entries(obj).filter(([k]) => !['id','vehicleId','itemId','createdAt','updatedAt'].includes(k))
        .map(([k,v]) => k+' = '+(typeof v === 'object' ? JSON.stringify(v) : v)).join(' · ');
      return '<fieldset><legend>Choose a version</legend><small>Here — '+esc(version(local))+'</small><small>File — '+esc(version(other))+'</small>'+
        select(id,'Keep',[['','Choose…'],[canCombine ? 'merge-local' : 'local','This device'],[canCombine ? 'merge-incoming' : 'incoming','Imported file']],'')+'</fieldset>';
    }).join('');
    dialog('Review import','<p>'+incoming.vehicles.map(v => esc(v.name)).join(', ')+'</p><p>'+preview.additions.length+' additions · '+preview.conflicts.length+' conflicts · '+preview.unchanged+
      ' unchanged</p>'+conflicts+'<small>A recovery copy of this device’s data will be kept until your next import.</small>', f => {
      const merged = applyMerge(current,incoming,Object.fromEntries(new FormData(f)));
      if (!merged.vehicles.length) throw new Error('This merge leaves no vehicles. Use Advanced tools to replace the entire log.');
      const selected = merged.vehicles.find(v => v.id === model.car.id) ?? merged.vehicles[0];
      return persist(merged,selected.id,true);
    },'Merge data');
  });
}

document.addEventListener('click', event => {
  const command = event.target.closest('[data-do]')?.dataset.do;
  if (!command) return;
  const [action,id] = command.split(':');
  if (action === 'close') return close();
  run(async () => {
    switch(action) {
      case 'vehicle': return vehicle();
      case 'add': return vehicle(true);
      case 'settings': return settings();
      case 'transfer': return transfer();
      case 'export': return download(snapshot.collection);
      case 'recover': return download((await db.loadRecovery()).collection);
      case 'share':
        try { await navigator.share({files:[backup(snapshot.collection)]}); }
        catch(error) { if (error.name !== 'AbortError') throw error; }
        return;
      case 'log': return dialog('Log entry','<div>'+actions(model.records,true)+'</div>');
      case 'new': return entry(id);
      case 'tire': return entry('measure',null,id);
      case 'edit': {
        const record = model.records.find(r => r.id === id);
        return entry(record.operation || record.kind,record);
      }
      case 'delete':
        if (confirm('Delete this entry from the log?')) await persist(removeRecord(snapshot.collection,id));
    }
  });
});

async function open() {
  snapshot = await db.load() ?? {collection:createCollection(),revision:0};
  if (!snapshot.collection.vehicles.length) {
    const {collection,vehicleId} = saveVehicle(snapshot.collection,{name:'My car',odometerUnit:'km'});
    snapshot = {...snapshot,collection,selectedVehicleId:vehicleId};
  }
  render();
}
window.onhashchange = () => {
  if (!model) return;
  render();
  window.scrollTo(0,0);
};
window.addEventListener('pageshow',e => { if (e.persisted && !modal.open) run(open); });
open().catch(error => {
  main.innerHTML = '<p role="alert">Could not open this device’s log. '+esc(error.message)+'</p><a href="./">Try again</a>';
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=cfe7877c96bb',{updateViaCache:'none'}).catch(() => notify('Offline setup failed. Reopen online to retry.'));
