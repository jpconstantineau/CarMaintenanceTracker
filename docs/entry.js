import { tires, corners, points, names, operations, stats, latestReadings, setNames, tireUsage } from './garage.js?v=f1e7593636be';
import { button, esc, options, field, select, today, depth } from './ui.js?v=f1e7593636be';

const numeric = 'type="number" min="0" step="any" inputmode="decimal"';
const value = raw => raw === '' ? null : Number(raw);

function layout(name, title, order) {
  return `<fieldset class="placement" id="${name}"><legend>${title}</legend>
    <div class="pair">${corners.map((corner,i) => select(name+i,corner,tires,order[i])).join('')}</div></fieldset>`;
}

function tireFields(operation, model, record) {
  const mounted = tireUsage(model.records,'',model.car.odometerUnit).mounted;
  const swap = operation === 'install' && model.set === mounted;
  const set = record?.setName ?? (swap ? setNames(model.records).find(name => name !== mounted) : model.set);
  const last = model.records.find(r => r.setName === set)?.after ?? 'ABCD';
  const order = record?.after ?? last;
  return `<div class="pair">${select('operation','Activity',[['measure','Measure'],['rotate','Rotate'],['install','Install'],['remove','Remove']], operation)}
      ${select('set',operation === 'install' ? 'Incoming set' : 'Tire set',[...setNames(model.records),['','+ New set']],set)}</div>
    <div id="custom" hidden>${field('custom','Set name','','maxlength="60" placeholder="e.g. Summer 2027"')}</div>
    <div id="movement">
      <details id="start"><summary>Before rotation</summary>${layout('before','Starting positions',record?.before ?? last)}</details>
      <div class="patterns">${button('front','Front ↔ rear')}${button('cross','Diagonal')}${button('reset','Reset','','plain')}</div>
      <details id="positions"><summary></summary>
        ${layout('after','After rotation',order)}
        <small>Changing a letter swaps the two tires.</small>
      </details>
    </div>
    <details id="gauge" ${operation === 'measure' || record?.readings.flat().some(Number.isFinite) ? 'open' : ''}>
      <summary>Tread depth · mm</summary>
      <div class="tabs">${tires.map(t => button('tab:'+t,t,'','')).join('')}</div>
      ${tires.map((t,i) => `<div id="tab-${t}" hidden><div class="gauge">
        <span>Point</span><span>Inner</span><span>Outer</span>
        ${points.map((p,j) => '<strong>'+p+'</strong>'+['Inner','Outer'].map((side,k) =>
          `<input name="d${i}${2*j+k}" aria-label="${t} ${p} ${side}" value="${esc(record?.readings[i][2*j+k])}" ${numeric} max="100" enterkeyhint="next">`).join('')).join('')}
        <span>Avg</span><output></output><output></output>
      </div><div class="heading"><small class="progress"></small>${i < 3 ? button('tab:'+tires[i+1],'Next tire · '+tires[i+1],'','plain') : ''}</div></div>`).join('')}
      <small>Faint numbers show the previous readings. Leave unknown points blank.</small>
    </details>`;
}

export function editor(key, model, r, initial) {
  const tire = Object.hasOwn(operations,key);
  const kind = tire ? 'tires' : key;
  const unit = r?.odometerUnit ?? model.car.odometerUnit;
  let body = `<div class="pair">
    ${field('date','Date',r?.date ?? today(),r && r.date.length < 10 ? 'required' : 'type="date" required')}
    ${field('odometer','Odometer ('+unit+')',r?.odometer,numeric + (kind === 'odometer' ? ' required' : ' placeholder="Optional"')+' autofocus')}
  </div>`;
  if (tire) body += tireFields(key, model, r);
  if (kind === 'fueling') body += '<div class="pair">'+
    field('fuelAmount','Fuel ('+(r?.fuelUnit ?? model.car.fuelUnit)+')',r?.fuelAmount,numeric + ' required')+
    select('tankStatus','Tank after fill',[['full','Full'],['partial','Partial'],['unknown','Unknown']],r?.tankStatus ?? 'full')+'</div>';
  if (kind === 'maintenance') body += field('action','Service performed',r?.action,'required maxlength="200" placeholder="e.g. Replaced brakes"');
  if (['maintenance','oil-change'].includes(kind)) body += '<div class="pair">'+
    field('partUsed',kind === 'maintenance' ? 'Parts used' : 'Oil / filter',r?.partUsed,'maxlength="500" placeholder="Optional"')+
    field('cost','Cost ('+(r?.cost?.currency ?? 'CAD')+')',r?.cost?.amount,numeric+' placeholder="Optional"')+'</div>';
  body += '<label>Notes<textarea name="notes" rows="2" maxlength="5000" placeholder="Optional">'+esc(r?.notes)+'</textarea></label>';
  return {
    title: (r ? 'Edit ' : '') + (tire ? 'Tire session' : names[key]),
    body, init(form) { if (tire) setupGauge(form,model,r,initial); },
    read(form) {
      const f = Object.fromEntries(new FormData(form));
      const data = {date:f.date, odometer:value(f.odometer), odometerUnit:unit, notes:f.notes};
      if (kind === 'fueling') Object.assign(data,{fuelAmount:value(f.fuelAmount), fuelUnit:r?.fuelUnit ?? model.car.fuelUnit,tankStatus:f.tankStatus});
      if (kind === 'maintenance') data.action = f.action.trim();
      if (Object.hasOwn(f,'partUsed')) Object.assign(data, {partUsed:f.partUsed, cost:f.cost === '' ? null : {amount:value(f.cost), currency:r?.cost?.currency ?? 'CAD'}});
      if (tire) {
        const order = name => corners.map((_,i) => f[name+i]).join('');
        const after = order('after');
        Object.assign(data,{setName:f.set || f.custom.trim(), operation:f.operation,
          before:['rotate','remove'].includes(f.operation) ? order('before') : after, after,
          readings:tires.map((_,i) => Array.from({length:8},(_,j) => value(f['d'+i+j])))});
      }
      return r ? data : {kind,...data};
    }
  };
}

function setupGauge(form,model,record,initial = 'A') {
  const find = selector => form.querySelector(selector);
  const inputs = [...form.querySelectorAll('.gauge input')];
  const controls = form.elements;
  const group = name => [...form.querySelectorAll('#'+name+' select')];
  const assign = (name,order) => group(name).forEach((s,i) => { s.value = s.dataset.last = order[i]; });
  const order = name => group(name).map(s => s.value);
  function show(letter) {
    tires.forEach(t => {
      find('#tab-'+t).hidden = t !== letter;
      find('[data-do="tab:'+t+'"]').setAttribute('aria-pressed',String(t === letter));
    });
  }
  function totals() {
    tires.forEach((t,i) => {
      const s = stats(inputs.slice(i*8,i*8+8).map(el => value(el.value)));
      const tab = find('#tab-'+t);
      const [inner,outer] = tab.querySelectorAll('output');
      inner.textContent = depth(s.inner);
      outer.textContent = depth(s.outer);
      tab.querySelector('.progress').textContent = s.count+'/8 points' + (s.count === 8 ? ' · '+depth(s.average)+' mm' : '');
      find('[data-do="tab:'+t+'"]').classList.toggle('complete',s.count === 8);
    });
  }
  function configure() {
    const op = controls.operation.value;
    find('#start').hidden = find('.patterns').hidden = !['rotate','remove'].includes(op);
    controls.set.parentElement.firstChild.textContent = op === 'install' ? 'Incoming set' : 'Tire set';
    find('#after legend').textContent = ({measure:'Current positions',install:'Installed positions',remove:'Plan for next installation',rotate:'After rotation'})[op];
    find('#positions').open = op !== 'measure';
    describe();
    if (op === 'measure') find('#gauge').open = true;
  }
  function describe() {
    const [fl,fr,rl,rr] = order('before');
    find('#start summary').textContent = (controls.operation.value === 'remove' ? 'Removed' : 'Before')+' · Front '+fl+' '+fr+' · Rear '+rl+' '+rr;
    const [a,b,c,d] = order('after');
    find('#positions summary').textContent = (controls.operation.value === 'remove' ? 'Next install · ' : '')+'Front '+a+' '+b+'   ·   Rear '+c+' '+d;
  }
  function defaults(reset) {
    const set = controls.set.value;
    find('#custom').hidden = !!set;
    controls.custom.required = !set;
    const past = model.records.filter(r => r.id !== record?.id && r.date <= controls.date.value);
    const latest = latestReadings(past,set).flat();
    inputs.forEach((el,i) => { el.placeholder = latest[i] == null ? '—' : String(latest[i]); });
    if (reset) {
      const last = past.find(r => r.setName === set)?.after ?? 'ABCD';
      assign('before',last);
      assign('after',last);
    }
  }
  for (const name of ['before','after']) {
    assign(name,order(name));
    for (const control of group(name)) control.onchange = () => {
      const other = group(name).find(el => el !== control && el.value === control.value);
      other.value = other.dataset.last = control.dataset.last;
      control.dataset.last = control.value;
      if (name === 'before') assign('after',order('before'));
      describe();
    };
  }
  controls.operation.onchange = configure;
  controls.set.onchange = () => { defaults(true); describe(); };
  controls.date.onchange = () => {
    // Re-evaluate the historical starting layout only while untouched.
    defaults(!record && !find('#movement').dataset.touched);
    describe();
  };
  find('#movement').onchange = () => { find('#movement').dataset.touched = 'true'; };
  form.addEventListener('click',e => {
    const command = e.target.closest('[data-do]')?.dataset.do;
    if (command?.startsWith('tab:')) show(command.slice(-1));
    const [a,b,c,d] = order('before');
    if (['front','cross','reset'].includes(command)) {
      find('#movement').dataset.touched = 'true';
      assign('after',command === 'front' ? [c,d,a,b] : command === 'cross' ? [d,c,b,a] : [a,b,c,d]);
      describe();
      form.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  form.addEventListener('input',totals);
  inputs.forEach((input,i) => {
    input.oninvalid = () => {find('#gauge').open = true; show(tires[Math.floor(i/8)]);};
    input.onkeydown = e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (inputs[i+1]) show(tires[Math.floor((i+1)/8)]);
      (inputs[i+1] ?? controls.notes).focus();
    };
  });
  configure();
  defaults(false);
  show(initial);
  totals();
}
