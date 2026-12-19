import { tires, corners, points, names, operations, stats, latestReadings, setNames, tireUsage, season, placement, directional, rotationPlan, changesSides, lastOnCar } from './garage.js?v=34d452b14b33';
import { button, esc, field, select, today, depth, number, dateLabel } from './ui.js?v=34d452b14b33';

import { treadWarning } from './forecast.js?v=34d452b14b33';

const numeric = 'type="number" min="0" step="any" inputmode="decimal"';
// Text + a decimal keypad preserves unfinished readings such as "6." across
// a restart. Normalize the decimal separator for calculations and submission.
const value = raw => raw === '' ? null : Number(raw.replace(',', '.'));

function layout(name, title, order) {
  return `<fieldset class="placement" id="${name}"><legend>${title}</legend>
    <div class="pair">${corners.map((corner,i) => select(name+i,corner,tires,order[i])).join('')}</div></fieldset>`;
}

function tireFields(operation, model, record) {
  const mounted = tireUsage(model.records,'',model.car.odometerUnit).mounted;
  const swap = operation === 'swap';
  const set = record?.setName ?? (swap ? mounted ?? model.set : model.set);
  const sets = setNames(model.records);
  const choices = [...sets,['','+ New set']];
  const incoming = record?.incomingSet ?? sets.find(name => name !== set);
  const prior = placement(model.records,set);
  const last = prior?.after ?? 'ABCD';
  const unknownOff = record ? record.before === null : prior?.after === null;
  const unknownPlan = record ? record.after === null : unknownOff;
  const unknownOn = record ? record.installed === null : placement(model.records,incoming)?.after === null;
  const order = record?.after ?? (swap || operation === 'remove' ? rotationPlan(set,last) : last);
  const unit = record?.odometerUnit ?? model.car.odometerUnit;
  const unknown = (name,checked) => `<label class="unknown"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}>Positions unknown</label>`;
  const selection = swap ? `<input type="hidden" name="operation" value="swap">
    <div class="pair">${select('set','Taking off',choices,set)}${select('incoming','Putting on',choices,incoming)}</div>
    <div id="newSet" hidden>${field('newSetName','New incoming set','','maxlength="60"')}</div>
    <output id="distance" class="season"></output>
    <details id="reported"><summary>Know the distance from your notes?</summary>
      ${field('seasonDistance','Distance this season ('+unit+')',record?.seasonDistance,numeric)}
    </details>` : `<div class="pair">${select('operation','Activity',[['measure','Measure'],['rotate','Rotate'],['install','Install'],['remove','Remove']], operation)}
      ${select('set',operation === 'install' ? 'Incoming set' : 'Tire set',choices,set)}</div>`;
  return `${selection}
    <div id="custom" hidden>${field('custom','Set name','','maxlength="60" placeholder="e.g. Summer 2027"')}</div>
    <div id="movement">
      <details id="start"><summary>Before rotation</summary>${swap ? unknown('unknownBefore',unknownOff) : ''}${layout('before','Starting positions',record?.before ?? last)}</details>
      <div class="patterns">${button('pattern','Cross rears to front','', 'tinted')}${button('front','Front ↔ rear')}${button('cross','Diagonal')}${button('reset','Reset','','plain')}</div>
      <details id="positions"><summary></summary>
        ${swap ? unknown('unknownAfter',unknownPlan) : ''}
        ${layout('after','After rotation',order)}
        <small>Changing a letter swaps the two tires.</small>
      </details>
      ${swap ? `<details id="install"><summary></summary>${unknown('unknownInstalled',unknownOn)}
        ${layout('installed','Incoming positions',record?.installed ?? placement(model.records,incoming)?.after ?? 'ABCD')}</details>` : ''}
      <label class="unknown" id="remount" hidden><input type="checkbox" name="remount" ${record?.remount ? 'checked' : ''}><span></span></label>
    </div>
    <details id="gauge" ${operation === 'measure' || record?.readings.flat().some(Number.isFinite) ? 'open' : ''}>
      <summary>Tread depth · mm</summary>
      <div class="tabs">${tires.map(t => button('tab:'+t,t,'','')).join('')}</div>
      ${tires.map((t,i) => `<div id="tab-${t}" hidden><div class="gauge">
        <span>Point</span><span>Inner</span><span>Outer</span>
        ${points.map((p,j) => '<strong>'+p+'</strong>'+['Inner','Outer'].map((side,k) =>
          `<input name="d${i}${2*j+k}" aria-label="${t} ${p} ${side}" value="${esc(record?.readings[i][2*j+k])}" inputmode="decimal" pattern="(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)" title="Enter a depth in mm" enterkeyhint="next">`).join('')).join('')}
        <span>Avg</span><output></output><output></output>
      </div><div class="heading"><small class="progress"></small>${i < 3 ? button('tab:'+tires[i+1],'Next tire · '+tires[i+1],'','plain') : ''}</div></div>`).join('')}
      <small id="tread-warning" class="danger" role="status"></small>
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
    title: (r ? 'Edit ' : '') + (tire && key !== 'swap' ? 'Tire session' : names[key]),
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
        Object.assign(data,{setName:f.set || f.custom.trim(), operation:f.operation, remount:Boolean(f.remount),
          before:['rotate','remove'].includes(f.operation) ? order('before') : after, after,
          readings:tires.map((_,i) => Array.from({length:8},(_,j) => value(f['d'+i+j])))});
        if (key === 'swap') Object.assign(data,{
          before:f.unknownBefore ? null : order('before'), after:f.unknownAfter ? null : after,
          incomingSet:f.incoming || f.newSetName.trim(), installed:f.unknownInstalled ? null : order('installed'),
          seasonDistance:value(f.seasonDistance)
        });
      }
      return r ? data : {kind,...data};
    }
  };
}

function setupGauge(form,model,record,initial = 'A') {
  const find = selector => form.querySelector(selector);
  const inputs = [...form.querySelectorAll('.gauge input')];
  const controls = form.elements;
  const swap = controls.operation.value === 'swap';
  const unit = record?.odometerUnit ?? model.car.odometerUnit;
  const previous = () => model.records.filter(r => r.id !== record?.id && (r.date < controls.date.value ||
    (r.date === controls.date.value && (!record || r.createdAt <= record.createdAt))));
  if (swap) {
    find('#gauge').after(find('#movement'));
    find('#positions').append(find('.patterns'));
    find('#gauge').open = true;
    find('#reported').open = record?.seasonDistance != null;
  }
  function showDistance() {
    const end = {setName:controls.set.value || controls.custom.value.trim(),odometer:value(controls.odometer.value),
      odometerUnit:unit,seasonDistance:value(controls.seasonDistance.value)};
    const {start,distance,conflict,reported} = season(previous(),end);
    const source = start ? 'Since '+dateLabel(start.date)+(start.odometer != null ? ' · '+number(start.odometer)+' '+start.odometerUnit : '') : 'No starting swap recorded';
    find('#distance').textContent = conflict ? 'Odometer is below the previous swap reading.' :
      (distance == null ? source : number(distance)+' '+unit+' this season · '+(reported ? 'from notes' : source));
    find('#reported').hidden = distance != null && !reported && end.seasonDistance == null;
    find('#gauge summary').textContent = (end.setName || 'Outgoing')+' tread depth · mm';
  }
  const group = name => [...form.querySelectorAll('#'+name+' select')];
  const assign = (name,order) => group(name).forEach((s,i) => { s.value = s.dataset.last = order[i]; });
  const order = name => group(name).map(s => s.value);
  const outgoing = () => controls.set.value || controls.custom.value.trim();
  function checkDirection() {
    const set = outgoing();
    const winter = directional(set);
    const op = controls.operation.value;
    const planning = ['remove','swap'].includes(op);
    const before = controls.unknownBefore?.checked ? null : order('before').join('');
    const after = controls.unknownAfter?.checked ? null : order('after').join('');
    const last = lastOnCar(previous(),set);
    const incoming = swap && (controls.incoming.value || controls.newSetName.value.trim());
    const incomingChange = swap && directional(incoming) && !controls.unknownInstalled.checked &&
      changesSides(lastOnCar(previous(),incoming),order('installed').join(''));
    const moved = winter && (changesSides(last,planning || op === 'rotate' ? before : after) ||
      (op === 'rotate' && changesSides(before,after)));
    const planned = winter && planning && changesSides(before,after);
    find('[data-do=pattern]').hidden = find('[data-do=cross]').hidden = winter;
    find('[data-do=front]').className = winter ? 'tinted' : 'secondary';
    const required = incomingChange || moved || planned;
    find('#remount').hidden = !required;
    controls.remount.required = required;
    if (!required) controls.remount.checked = false;
    find('#remount span').textContent = [
      moved || incomingChange ? 'I remounted the winter tires on their rims to change sides.' : '',
      planned ? 'I will remount the winter tires before changing sides.' : ''
    ].join(' ').trim();
  }
  function show(letter) {
    tires.forEach(t => {
      find('#tab-'+t).hidden = t !== letter;
      find('[data-do="tab:'+t+'"]').setAttribute('aria-pressed',String(t === letter));
    });
  }
  function totals() {
    let minimum = Infinity, letter;
    tires.forEach((t,i) => {
      const s = stats(inputs.slice(i*8,i*8+8).map(el => value(el.value)));
      if (s.min !== null && s.min < minimum) {
        minimum = s.min;
        letter = t;
      }
      const tab = find('#tab-'+t);
      const [inner,outer] = tab.querySelectorAll('output');
      inner.textContent = depth(s.inner);
      outer.textContent = depth(s.outer);
      tab.querySelector('.progress').textContent = s.count+'/8 points' + (s.count === 8 ? ' · '+depth(s.average)+' mm' : '');
      find('[data-do="tab:'+t+'"]').classList.toggle('complete',s.count === 8);
    });
    const warning = treadWarning(outgoing(),minimum);
    const message = warning ? 'Tire '+letter+' · '+depth(minimum)+' mm. '+warning : '';
    if (find('#tread-warning').textContent !== message) find('#tread-warning').textContent = message;
  }
  function configure() {
    const op = controls.operation.value;
    if (swap) {
      find('#after legend').textContent = 'Plan for next installation';
      describe();
      return;
    }
    find('#start').hidden = find('.patterns').hidden = !['rotate','remove'].includes(op);
    controls.set.parentElement.firstChild.textContent = op === 'install' ? 'Incoming set' : 'Tire set';
    find('#after legend').textContent = ({measure:'Current positions',install:'Installed positions',remove:'Plan for next installation',rotate:'After rotation'})[op];
    find('#positions').open = op !== 'measure';
    describe();
    if (op === 'measure') find('#gauge').open = true;
  }
  function describe() {
    checkDirection();
    if (swap) {
      for (const [groupName,selector,label] of [['before','#start','Off'],['installed','#install','On'],['after','#positions','Next install']]) {
        const unknown = controls['unknown'+groupName[0].toUpperCase()+groupName.slice(1)].checked;
        find('#'+groupName).hidden = unknown;
        const [a,b,c,d] = order(groupName);
        const set = groupName === 'installed' ? controls.incoming.value : controls.set.value;
        find(selector+' summary').textContent = label+' · '+set+(unknown ? ' · Unknown' : ' · '+a+b+' / '+c+d);
      }
      return;
    }
    const [fl,fr,rl,rr] = order('before');
    find('#start summary').textContent = (controls.operation.value === 'remove' ? 'Removed' : 'Before')+' · Front '+fl+' '+fr+' · Rear '+rl+' '+rr;
    const [a,b,c,d] = order('after');
    find('#positions summary').textContent = (controls.operation.value === 'remove' ? 'Next install · ' : '')+'Front '+a+' '+b+'   ·   Rear '+c+' '+d;
  }
  function defaults(reset) {
    const set = outgoing();
    find('#custom').hidden = !!controls.set.value;
    controls.custom.required = !controls.set.value;
    const past = previous();
    const latest = latestReadings(past,set).flat();
    inputs.forEach((el,i) => { el.placeholder = latest[i] == null ? '—' : String(latest[i]); });
    if (reset) {
      const position = placement(past,set);
      if (swap) controls.unknownBefore.checked = controls.unknownAfter.checked = position?.after === null;
      const last = position?.after ?? 'ABCD';
      assign('before',last);
      assign('after',swap || controls.operation.value === 'remove' ? rotationPlan(set,last) : last);
    }
  }
  for (const name of (swap ? ['before','after','installed'] : ['before','after'])) {
    assign(name,order(name));
    for (const control of group(name)) control.onchange = () => {
      const other = group(name).find(el => el !== control && el.value === control.value);
      other.value = other.dataset.last = control.dataset.last;
      control.dataset.last = control.value;
      if (name === 'before') assign('after',swap || controls.operation.value === 'remove' ?
        rotationPlan(outgoing(),order('before')) : order('before'));
      describe();
    };
  }
  controls.operation.onchange = configure;
  controls.custom.oninput = () => { if (!record && !find('#movement').dataset.touched) defaults(true); describe(); };
  function incomingChanged(reset) {
    const set = controls.incoming.value;
    find('#newSet').hidden = !!set;
    controls.newSetName.required = !set;
    if (reset) {
      const last = placement(previous(),set);
      controls.unknownInstalled.checked = last?.after === null;
      assign('installed',last?.after ?? 'ABCD');
    }
    describe();
  }
  if (swap) {
    controls.newSetName.oninput = describe;
    controls.incoming.onchange = () => incomingChanged(true);
    for (const box of form.querySelectorAll('.unknown input')) box.onchange = describe;
    controls.unknownBefore.onchange = () => {
      controls.unknownAfter.checked = controls.unknownBefore.checked;
      if (!controls.unknownBefore.checked) assign('after',rotationPlan(outgoing(),order('before')));
      describe();
    };
    form.addEventListener('input',showDistance);
    incomingChanged(false);
    showDistance();
  }
  controls.set.onchange = () => {
    if (swap && controls.set.value === controls.incoming.value) {
      controls.incoming.value = setNames(model.records).find(name => name !== controls.set.value);
      incomingChanged(true);
    }
    defaults(true);
    describe();
  };
  controls.date.onchange = () => {
    // Re-evaluate the historical starting layout only while untouched.
    const reset = !record && !find('#movement').dataset.touched;
    defaults(reset);
    if (swap) { incomingChanged(reset); showDistance(); }
    describe();
  };
  find('#movement').onchange = () => { find('#movement').dataset.touched = 'true'; };
  form.addEventListener('click',e => {
    const command = e.target.closest('[data-do]')?.dataset.do;
    if (command?.startsWith('tab:')) show(command.slice(-1));
    const [a,b,c,d] = order('before');
    if (['front','cross','reset','pattern'].includes(command)) {
      find('#movement').dataset.touched = 'true';
      assign('after',command === 'pattern' ? rotationPlan(outgoing(),[a,b,c,d]) :
        command === 'front' ? [c,d,a,b] : command === 'cross' ? [d,c,b,a] : [a,b,c,d]);
      describe();
      form.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  form.addEventListener('input',totals);
  inputs.forEach((input,i) => {
    function validateDepth() {
      input.setCustomValidity(value(input.value) > 100 ? 'Enter a depth from 0 to 100 mm.' : '');
    }
    validateDepth();
    input.addEventListener('input',validateDepth);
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
