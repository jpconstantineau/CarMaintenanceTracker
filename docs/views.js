import { corners, tires, names, latestReadings, stats, tireUsage, economy, setNames, placement } from './garage.js?v=34d452b14b33';
import { forecast, mile } from './forecast.js?v=34d452b14b33';
import { icon, badge, esc, dateLabel, options, number, depth, table, button } from './ui.js?v=34d452b14b33';

export const pages = {overview: 'Overview', tires: 'Tires', history: 'History', insights: 'Insights'};
const quick = ['swap','oil-change','maintenance','fueling'];
const title = r => r.kind === 'maintenance' && r.action ? r.action : names[r.operation || r.kind];
const mileage = r => r.odometer == null ? '' : number(r.odometer) + ' ' + r.odometerUnit;

export function actions(records, all = false) {
  return (all ? ['measure', 'rotate', ...quick, 'install','remove', 'odometer'] : quick).map(k => {
    const last = records.find(r => (r.operation || r.kind) === k);
    return `<button class="row" type="button" data-do="new:${k}">${badge(k)}<span>${names[k]}
      ${last ? '<small>Last logged ' + dateLabel(last.date) + '</small>' : ''}</span>${icon('next')}</button>`;
  }).join('');
}

function diagram({records, set, car}, summary = '') {
  const session = placement(records,set);
  const {mounted, conflict} = tireUsage(records, set, car.odometerUnit);
  const latest = latestReadings(records, set);
  const position = session?.after ?? 'ABCD';
  return `<section class="panel layout">
    <div class="heading"><h2>Tire layout</h2>
      <div class="set">${set === 'Summer' ? icon('sun') : icon('tires')}<select id="set" aria-label="Tire set">${options(setNames(records),set)}</select>${icon('down')}</div>
    </div>
    ${conflict ? '<p role="alert">Mileage decreased. Check your odometer entries in History.</p>' : ''}
    ${session ? `<small>${['remove','swap'].includes(session.operation) ? 'Next install' : mounted === set ? 'On car' : 'Last layout'} · ${dateLabel(session.date)}${session.after ? '' : ' · Positions unknown'}${session.season ? ' · '+seasonLabel(session) : ''}</small>` : ''}
    <div class="diagram">
      <img src="./car.svg?v=34d452b14b33" alt="Vehicle viewed from above, front at top">
      ${corners.map((corner,i) => {
        if (session && !session.after) return `<div class="wheel"><b>?</b><span>${corner}</span></div>`;
        const letter = position[i], s = stats(latest[tires.indexOf(letter)]);
        return `<button type="button" class="wheel" data-do="tire:${letter}"><b>${letter}</b><span>${corner}
        <small>${s.average !== null ? depth(s.average)+' mm' : s.count ? s.count+'/8 readings' : '— mm'}</small></span></button>`;
      }).join('')}
    </div>
    ${summary}
    <div class="pair">${button('new:measure','Measure tread','measure','tinted')}${button('new:rotate','Rotate tires','rotate','tinted')}</div>
  </section>`;
}

export function logRows(records) {
  if (!records.length) return '<p class="empty">No entries yet.</p>';
  return records.map(r => {
    const details = [r.incomingSet ? r.setName+' → '+r.incomingSet : r.setName,
      r.remount ? (r.season && r.setName.toLowerCase().includes('winter') ? 'Remount before next install' : 'Remounted on rims') : '', r.season ? seasonLabel(r) : r.after && r.before !== r.after ? r.before+' → '+r.after : r.after,
      r.fuelAmount != null ? number(r.fuelAmount)+' '+r.fuelUnit : '', r.partUsed,
      r.cost ? number(r.cost.amount)+' '+r.cost.currency : '',r.notes].filter(Boolean).join(' · ');
    return `<button type="button" class="row log" data-do="edit:${r.id}">${badge(r.operation || r.kind)}
      <span>${esc(title(r))}${details ? '<small>'+esc(details)+'</small>' : ''}</span>
      <span class="date">${dateLabel(r.date)}<small>${mileage(r)}</small></span>${icon('next')}</button>`;
  }).join('');
}

function overview(model) {
  const {car, records, odo} = model;
  const f = forecast(records,model.set);
  const {warning} = f;
  const summary = !f.low ? '' : `<a class="tread-link" href="#tires"><span>
    ${warning ? '<strong class="danger">'+warning+'</strong>' : f.remaining == null ? 'Tread limits' :
      'Estimate to '+f.target.toFixed(1)+' mm · '+range(f.remaining)}
    <small>Lowest recorded · ${lowLabel(f.low)}</small></span>${icon('next')}</a>`;
  return `<section class="hero">
    <div><h1><button data-do="vehicle">${esc(car.name)}${icon('down')}</button></h1>
      <button class="mileage" data-do="new:odometer">${icon('odometer')}${odo ? mileage(odo) : 'Add odometer reading'}${odo ? icon('edit') : ''}</button>
      ${button('log','Log entry','plus','primary')}
    </div>
  </section>
  <div class="grid">${diagram(model,summary)}
    <section class="panel quick"><h2>Quick log</h2>${actions(records)}</section>
  </div>
  <section class="panel recent"><div class="heading"><h2>Recent activity</h2>${records.length ?
    '<a class="more" href="#history">View all '+icon('right')+'</a>' : button('transfer','Import data','upload','plain')}</div>
    ${records.length ? logRows(records.slice(0,4)) : '<p class="empty">Your first entry will appear here.</p>'}
  </section>`;
}

function wear({records, set}) {
  const sessions = records.filter(r => r.setName === set && r.readings.some(t => t.some(Number.isFinite)));
  const latest = latestReadings(records, set);
  const rows = tires.map((letter,i) => {
    const s = stats(latest[i]);
    const first = sessions.map(r => stats(r.readings[i]).average).filter(Number.isFinite);
    return [letter, depth(s.inner), depth(s.outer), depth(s.average), depth(s.min),
      s.average != null && first.length > 1 ? depth(s.average - first.at(-1)) : '—'];
  });
  return `<section class="panel wear"><h2>Tread depth · mm</h2>
    ${table(['Tire','In','Out','Avg','Min','Change'],rows)}
    <p>Change compares the latest average with the first complete reading for each tire. Averages require all points.</p>
    <div class="pair">${button('new:install','Install tires','tires')}${button('new:remove','Remove tires')}</div>
  </section>`;
}

// Use the same axis for all four tires. Each point is one actual session,
// including multiple readings taken on the same day.
function trend(sessions) {
  const points = sessions.slice().reverse().map(r => ({
    date:dateLabel(r.date), values:r.readings.map(row => stats(row).average),
  })).filter(p => p.values.some(Number.isFinite));
  if (points.length < 2) return '';
  const values = points.flatMap(p => p.values).filter(Number.isFinite);
  const bottom = Math.floor(Math.min(...values));
  const span = Math.max(1,Math.ceil(Math.max(...values)) - bottom);
  const plots = tires.map((letter,i) => {
    const series = points.flatMap((p,j) => p.values[i] === null ? [] : [{
      x:6 + 188*j/(points.length-1), y:65-60*(p.values[i]-bottom)/span,
      label:p.date+' · '+depth(p.values[i])+' mm'
    }]);
    if (series.length < 2) return '';
    const label = 'Tire '+letter;
    return `<figure><figcaption>${label}</figcaption>
      <svg viewBox="0 0 200 70" role="img" aria-label="${label} from ${series[0].label} to ${series.at(-1).label}">
        <path d="M0 5H200 M0 35H200 M0 65H200" stroke="var(--line)"/>
        <polyline points="${series.map(p => p.x+','+p.y).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5"/>
        ${series.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="currentColor"><title>${p.label}</title></circle>`).join('')}
      </svg><small>${depth(points.find(p => p.values[i] !== null).values[i])} → ${depth(points.findLast(p => p.values[i] !== null).values[i])} mm</small></figure>`;
  }).join('');
  return plots ? `<p>Average by session · ${points[0].date} to ${points.at(-1).date} · ${bottom}–${bottom+span} mm scale</p><div class="plots">${plots}</div>` : '';
}

function seasonLabel(r) {
  if (r.season.conflict) return 'Check odometer';
  if (r.season.distance == null) return 'Season distance unknown';
  return number(r.season.distance)+' '+r.odometerUnit+(r.season.reported ? ' reported' : ' this season');
}

function seasons(records) {
  const rows = records.filter(r => r.season).map(r => [r.setName,
    r.season.start ? dateLabel(r.season.start.date) : '—', dateLabel(r.date),
    r.season.start ? mileage(r.season.start) || '—' : '—', mileage(r) || '—',seasonLabel(r)]);
  return rows.length ? '<section class="panel"><h2>Distance between swaps</h2>'+
    table(['Set removed','On','Off','Start','End','Distance'],rows)+'</section>' : '';
}

function range(km) {
  const approx = n => n < 100 ? 'under 100' : number(Math.round(n/100)*100);
  return approx(km/mile)+' mi ('+approx(km)+' km)';
}

const lowLabel = low => 'Tire '+low.tire+' '+low.side.toLowerCase()+' · '+depth(low.value)+' mm · '+dateLabel(low.date);

function projection(f) {
  if (f.remaining === 0) return '';
  if (!f.complete) return `<p><strong>No set estimate yet.</strong> Measure all eight points on each tire at two or more distinct installed distances. Record the odometers at swaps or enter the season distance. Each edge needs a declining trend.</p>`;
  const {tire,side,recent} = f.first;
  return `<p><strong class="estimate">About ${range(f.remaining)}</strong> to ${f.target.toFixed(1)} mm from ${dateLabel(f.date)}</p>
    <p>Tire ${tire}’s ${side.toLowerCase()} edge is projected to reach the target first. Its minimum went from ${depth(recent[0].y)} to ${depth(recent.at(-1).y)} mm over ${number(recent.at(-1).x-recent[0].x)} km.${f.limited ? ' At least one edge has only two comparable readings.' : ''}</p>`;
}

function treadPanel({records,set}) {
  const f = forecast(records,set);
  const {warning} = f;
  const rows = f.trends.map(t => {
    const points = t.recent;
    return [t.tire+' · '+t.side, points.map(p => dateLabel(p.date)).join(' / ') || '—',
      points.map(p => depth(p.y)).join(' → ') || '—',
      points.length > 1 ? number(points.at(-1).x-points[0].x) : '—',
      t.loss ? number(t.loss*1000) : '—',
      f.observed ? 'Set due' : t.unfinished ? 'Incomplete' : t.flat ? 'No decline' : t.remaining === null ? 'Need history' : t.remaining === 0 ? 'Due' : range(t.remaining)];
  });
  return `<section class="panel forecast">
    <h2>${esc(set)} · Tread outlook</h2>
    ${warning ? '<strong class="danger">'+warning+'</strong>' : ''}
    ${f.low ? '<p>Lowest recorded · '+lowLabel(f.low)+'</p>' : ''}
    ${projection(f)}
    <div class="limits">
      ${f.winter ? '<div><b>4.8 mm · 6/32″</b><small>Winter starting margin</small></div><div><b>4.0 mm · 5/32″</b><small>Snow planning range · 4/32″–5/32″ (3.2–4.0 mm)</small></div>' :
        '<div><b>3.2 mm · 4/32″</b><small>Summer replacement range · 3/32″–4/32″ (2.4–3.2 mm)</small></div>'}
      <div><b>1.6 mm · 2/32″</b><small>Saskatchewan inspection minimum</small></div>
    </div>
    <p>${f.winter ? 'Avoid driving on snow with tread near 4 mm. ' : ''}No estimate guarantees safe mileage. Check all major grooves regularly and before installation. Exposed wear bars, damage or age can require earlier replacement.</p>
    <details><summary>How the estimate works and sources</summary>
      <p>Roadbook fits a line to the last two or three complete readings at distinct distances for each edge. Each reading is the shallowest of four points. The first projected edge to reach the seasonal target sets the estimate. The eight-point mean is shown for comparison.</p>
      <p>Only driving on this set counts. The estimate assumes similar wear and subtracts logged driving since each reading.${f.reported ? ' This history includes a manually reported season distance.' : ''} A low spot counts even in a partial entry. Correct errors in History and give replacement sets new names.</p>
      ${f.low ? table(['Tire','Sessions','Depth (mm)','Span (km)','Loss (mm/1,000 km)','To '+f.target.toFixed(1)+' mm'],rows) : ''}
      <p>SGI rejects tread below 1.6 mm at any spot or exposed wear bars. Seasonal targets are planning choices, rounded to the nearest tenth of a millimetre. The winter starting margin is an extra buffer.</p>
      <div class="sources"><a href="https://sgi.sk.ca/documents/37148/138034/Light%20Vehicle%20Manual.pdf/e8f491a3-55e4-f382-ee86-509fa083b013?t=1748989181070#page=71">SGI inspection manual (PDF)</a>
      <a href="https://tc.canada.ca/en/road-transportation/stay-safe-when-driving/winter-driving/using-winter-tires">Transport Canada winter tires</a>
      <a href="https://newsroom.aaa.com/2018/06/tread-lightly-worn-tires-drivers-risk/">AAA wet braking tests</a></div>
    </details>
  </section>`;
}

function tiresPage(model) {
  const sessions = model.records.filter(r => r.setName === model.set);
  const measurements = sessions.flatMap(r => tires.flatMap((t,i) => {
    const s = stats(r.readings[i]);
    return s.count ? [[dateLabel(r.date),mileage(r),t,depth(s.inner),depth(s.outer),depth(s.average),depth(s.min),
      s.average === null ? '—' : depth(s.outer - s.inner),s.count+'/8']] : [];
  }));
  return `<div class="grid">${diagram(model)}${wear(model)}</div>${treadPanel(model)}${seasons(sessions)}
    ${measurements.length ? '<section class="panel"><h2>Wear history · mm</h2>'+trend(sessions)+table(['Date','Odometer','Tire','Inner','Outer','Average','Minimum','Out − in','Points'],measurements)+'</section>' : ''}
    <section class="panel"><h2>${esc(model.set)} log</h2>${logRows(model.records.filter(r => r.setName === model.set || r.incomingSet === model.set))}</section>`;
}

function insights({records,car,odo}) {
  const fuel = economy(records);
  const oil = records.filter(r => r.kind === 'oil-change');
  const rows = oil.map((r,i) => {
    const prev = oil[i+1];
    const diff = prev?.odometer != null && r.odometer != null && prev.odometerUnit === r.odometerUnit ? r.odometer-prev.odometer : null;
    return [dateLabel(r.date),mileage(r),diff != null && diff >= 0 ? number(diff)+' '+r.odometerUnit : '—', r.partUsed];
  });
  const since = ['oil-change','rotate','maintenance'].map(key => {
    const r = records.find(r => (r.operation || r.kind) === key);
    const value = r?.odometer != null && odo?.odometerUnit === r.odometerUnit ? odo.odometer - r.odometer : null;
    return [names[key],r ? dateLabel(r.date) : '—', r ? mileage(r) : '—',value != null && value >= 0 ? number(value)+' '+r.odometerUnit : '—'];
  });
  return `<section class="panel"><h2>Distance since service</h2>${table(['Activity','Last logged','Odometer','Since'],since)}</section>
  <section class="panel"><div class="heading"><h2>Oil changes</h2>${button('new:oil-change','Oil change','plus','plain')}</div>
    ${oil.length ? table(['Date','Odometer','Interval','Oil / filter'],rows) : '<p>No oil changes recorded.</p>'}</section>
  <section class="panel"><div class="heading"><h2>Fuel economy</h2>${button('new:fueling','Fuel fill-up','plus','plain')}</div>
    ${fuel.intervals.length ? '<p>Average <strong>'+depth(fuel.average)+' L/100 km</strong> across recorded intervals</p>'+
    table(['Full tank','Distance (km)','Fuel (L)','L/100 km'],fuel.intervals.map(r => [dateLabel(r.date),number(r.km),number(r.litres),depth(r.rate)])) :
    '<p>Log two full tanks with odometer readings and every fill in between to see L/100 km.</p>'}</section>
  ${seasons(records)}
  <section class="panel"><div class="heading"><h2>Tire sets</h2><a href="#tires">Wear history</a></div>
    ${table(['Set','Last session','Distance tracked'],setNames(records).map(set => {
      const {distance} = tireUsage(records,set,car.odometerUnit);
      const last = placement(records,set);
      return [set,last ? dateLabel(last.date) : '—',distance == null ? '—' : number(distance)+' '+car.odometerUnit];
    }))}</section>`;
}

export function view(page, model) {
  if (page === 'overview') return overview(model);
  return `<div class="heading page"><div><small>${esc(model.car.name)}</small><h1>${pages[page]}</h1></div>${button('log','Log entry','plus','primary')}</div>` +
    (page === 'tires' ? tiresPage(model) : page === 'insights' ? insights(model) :
    `<section class="panel"><div class="pair filters"><input type="search" placeholder="Search history" aria-label="Search history">
    <select id="filter" aria-label="Filter history">${options([['','All entries'],['tires','Tires'],['oil','Oil'],['maintenance','Maintenance'],['fueling','Fuel'],['odometer','Odometer']])}</select></div>
    <div id="rows">${logRows(model.records)}</div></section>`);
}
