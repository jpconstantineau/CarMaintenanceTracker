import { corners, tires, names, latestReadings, stats, tireUsage, economy, setNames } from './garage.js?v=f1e7593636be';
import { icon, badge, esc, dateLabel, options, number, depth, table, button } from './ui.js?v=f1e7593636be';

export const pages = {overview: 'Overview', tires: 'Tires', history: 'History', insights: 'Insights'};
const quick = ['install','oil-change','maintenance','fueling'];
const title = r => r.kind === 'maintenance' && r.action ? r.action : names[r.operation || r.kind];
const mileage = r => r.odometer == null ? '' : number(r.odometer) + ' ' + r.odometerUnit;

export function actions(records, all = false) {
  return (all ? ['measure', 'rotate', ...quick, 'remove', 'odometer'] : quick).map(k => {
    const last = records.find(r => (r.operation || r.kind) === k);
    return `<button class="row" type="button" data-do="new:${k}">${badge(k)}<span>${k === 'install' ? 'Tire swap' : names[k]}
      ${last ? '<small>Last logged ' + dateLabel(last.date) + '</small>' : ''}</span>${icon('next')}</button>`;
  }).join('');
}

function diagram({records, set, car}) {
  const session = records.find(r => r.setName === set);
  const {mounted, distance, conflict} = tireUsage(records, set, car.odometerUnit);
  const latest = latestReadings(records, set);
  const position = session?.after ?? 'ABCD';
  return `<section class="panel layout">
    <div class="heading"><h2>Tire layout</h2>
      <div class="set">${set === 'Summer' ? icon('sun') : icon('tires')}<select id="set" aria-label="Tire set">${options(setNames(records),set)}</select>${icon('down')}</div>
    </div>
    ${conflict ? '<p role="alert">Mileage decreased. Check your odometer entries in History.</p>' : ''}
    ${session ? `<small>${session.operation === 'remove' ? 'Next install' : mounted === set ? 'On car' : 'Last layout'} · ${dateLabel(session.date)}${distance === null ? '' : ' · '+number(distance)+' '+car.odometerUnit+' tracked'}</small>` : ''}
    <div class="diagram">
      <img src="./car.svg?v=f1e7593636be" alt="Vehicle viewed from above, front at top">
      ${corners.map((corner,i) => {
        const letter = position[i], s = stats(latest[tires.indexOf(letter)]);
        return `<button type="button" class="wheel" data-do="tire:${letter}"><b>${letter}</b><span>${corner}
        <small>${s.average !== null ? depth(s.average)+' mm' : s.count ? s.count+'/8 readings' : '— mm'}</small></span></button>`;
      }).join('')}
    </div>
    <div class="pair">${button('new:measure','Measure tread','measure','tinted')}${button('new:rotate','Rotate tires','rotate','tinted')}</div>
  </section>`;
}

export function logRows(records) {
  if (!records.length) return '<p class="empty">No entries yet.</p>';
  return records.map(r => {
    const details = [r.setName, r.after && r.before !== r.after ? r.before+' → '+r.after : r.after,
      r.fuelAmount != null ? number(r.fuelAmount)+' '+r.fuelUnit : '', r.partUsed,
      r.cost ? number(r.cost.amount)+' '+r.cost.currency : '',r.notes].filter(Boolean).join(' · ');
    return `<button type="button" class="row log" data-do="edit:${r.id}">${badge(r.operation || r.kind)}
      <span>${esc(title(r))}${details ? '<small>'+esc(details)+'</small>' : ''}</span>
      <span class="date">${dateLabel(r.date)}<small>${mileage(r)}</small></span>${icon('next')}</button>`;
  }).join('');
}

function overview(model) {
  const {car, records, odo} = model;
  return `<section class="hero">
    <div><h1><button data-do="vehicle">${esc(car.name)}${icon('down')}</button></h1>
      <button class="mileage" data-do="new:odometer">${icon('odometer')}${odo ? mileage(odo) : 'Add odometer reading'}${odo ? icon('edit') : ''}</button>
      ${button('log','Log entry','plus','primary')}
    </div>
  </section>
  <div class="grid">${diagram(model)}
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

function tiresPage(model) {
  const sessions = model.records.filter(r => r.setName === model.set);
  const measurements = sessions.flatMap(r => tires.flatMap((t,i) => {
    const s = stats(r.readings[i]);
    return s.count ? [[dateLabel(r.date),mileage(r),t,depth(s.inner),depth(s.outer),depth(s.average),depth(s.min),
      s.average === null ? '—' : depth(s.outer - s.inner),s.count+'/8']] : [];
  }));
  return `<div class="grid">${diagram(model)}${wear(model)}</div>
    ${measurements.length ? '<section class="panel"><h2>Wear history · mm</h2>'+trend(sessions)+table(['Date','Odometer','Tire','Inner','Outer','Average','Minimum','Out − in','Points'],measurements)+'</section>' : ''}
    <section class="panel"><h2>${esc(model.set)} log</h2>${logRows(sessions)}</section>`;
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
  <section class="panel"><div class="heading"><h2>Tire sets</h2><a href="#tires">Wear history</a></div>
    ${table(['Set','Last session','Distance tracked'],setNames(records).map(set => {
      const {distance} = tireUsage(records,set,car.odometerUnit);
      const last = records.find(r => r.setName === set);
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
