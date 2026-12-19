import {directional, mean, tires} from './garage.js?v=34d452b14b33';

export const mile = 1.609344;
const targetFor = set => directional(set) ? 4 : 3.2;
export function treadWarning(set,value) {
  if (!Number.isFinite(value)) return '';
  if (value <= 1.6) return (value < 1.6 ? 'Below' : 'At')+' the 1.6 mm inspection limit. Replace before driving.';
  if (value <= targetFor(set)) return directional(set) ? 'At or below the 4.0 mm snow target. Replace before snow use.' : 'At or below the 3.2 mm summer target. Plan replacement now.';
  if (directional(set) && value < 4.8) return 'Below the 4.8 mm winter starting margin.';
  return '';
}
const km = r => r.odometer == null ? null : r.odometer * (r.odometerUnit === 'mi' ? mile : 1);

// Keep reported distances local to the season. Never write inferred odometers
// to history. If both ends are missing, only the two endpoints can be located.
function seasonBounds(records, set) {
  const bounds = new Map();
  for (const r of records) {
    if (r.setName !== set || !r.season?.reported || !r.season.start) continue;
    const start = r.season.start;
    const distance = r.season.distance * (r.odometerUnit === 'mi' ? mile : 1);
    const unknown = km(start) === null && km(r) === null;
    const base = km(start) ?? (unknown ? 0 : km(r) - distance);
    bounds.set(start.id,{value:base, unknown});
    bounds.set(r.id,{value:base + distance, unknown});
  }
  return bounds;
}

// Input is one vehicle's newest-first history annotated by withSeasons.
// A removal freezes installed distance. Only an explicit return can resume it.
function timeline(records, set) {
  const bounds = seasonBounds(records,set);
  let active = false, unlocated = false, last = null, distance = 0, date = null;
  let samples = [], reported = false;
  function reset() {
    samples = [];
    distance = 0;
    last = null;
    reported = false;
  }
  for (const r of records.slice().reverse()) {
    if (r.kind === 'tire-change' || (r.kind === 'gap' && ['tires','all'].includes(r.historyType))) {
      reset();
      active = false;
      continue;
    }
    const own = r.setName === set;
    const start = r.incomingSet === set || (own && r.operation === 'install');
    const end = own && ['remove','swap'].includes(r.operation);
    const bound = bounds.get(r.id);
    const value = bound?.value ?? km(r);
    if (start) {
      if (active || value === null || value < 0) reset();
      active = true;
      unlocated = bound?.unknown ?? false;
      last = value;
      date = r.date;
    } else if (r.kind === 'tires' && !own) {
      if (active) reset();
      active = false;
      continue;
    } else if (own && !active) {
      reset();
      active = true;
      unlocated = false;
    }
    if (!active) continue;
    if (unlocated && !bound) continue;
    if (value !== null) {
      if (last !== null && value < last) reset();
      if (last !== null) distance += value - last;
      last = value;
      date = r.date;
    } else if (end || (own && !start && r.readings.some(row => row.some(Number.isFinite)))) {
      reset();
    }
    if (end && bound) reported = true;
    if (own && (value !== null || end)) {
      samples.push({distance, date:r.date, readings:r.readings});
    }
    if (end) active = false;
  }
  return {samples,distance,date,reported};
}

function series(samples, index, side, distance, target) {
  const points = [];
  let unfinished = false;
  for (const s of samples) {
    const row = s.readings[index];
    const values = side === 'Mean' ? row : row.filter((_,i) => i%2 === (side === 'Inner' ? 0 : 1));
    if (!values.some(Number.isFinite)) continue;
    unfinished = !values.every(Number.isFinite);
    if (unfinished) continue;
    if (points.at(-1)?.x === s.distance) points.pop();
    points.push({x:s.distance, y:side === 'Mean' ? mean(values) : Math.min(...values), date:s.date});
  }
  const recent = points.slice(-3);
  const last = recent.at(-1);
  const result = {tire:tires[index],side, recent, unfinished, remaining:null};
  if (unfinished || recent.length < 2) return result;
  const x = mean(recent.map(p => p.x)), y = mean(recent.map(p => p.y));
  const loss = -recent.reduce((sum,p) => sum + (p.x-x)*(p.y-y),0) /
    recent.reduce((sum,p) => sum + (p.x-x)**2,0);
  if (!(loss > 1e-12)) return {...result,flat:true};
  return {...result,loss,remaining:Math.max(0,(last.y-target)/loss - (distance-last.x))};
}

export function forecast(records,set) {
  const winter = directional(set);
  const target = targetFor(set);
  const {samples,distance,date,reported} = timeline(records,set);
  // Retain low spots even in partial or unlocated sessions. Correct a bad
  // measurement in History and give replacement tires a new set name.
  let low = null;
  for (const r of records) {
    if (r.setName !== set) continue;
    r.readings.forEach((row,i) => row.forEach((value,j) => {
      if (Number.isFinite(value) && (!low || value < low.value)) {
        low = {value,date:r.date,tire:tires[i],side:j%2 ? 'Outer' : 'Inner'};
      }
    }));
  }
  const trends = tires.flatMap((_,i) => ['Inner','Outer','Mean'].map(side =>
    series(samples,i,side,distance,target)));
  const edges = trends.filter(t => t.side !== 'Mean');
  const supported = edges.filter(t => t.remaining !== null);
  const first = supported.sort((a,b) => a.remaining - b.remaining)[0];
  const observed = low !== null && low.value <= target;
  const complete = supported.length === edges.length;
  const remaining = observed || first?.remaining === 0 ? 0 : complete ? first.remaining : null;
  const warning = !observed && remaining === 0 ? 'Projected replacement point reached. Measure again now.' : treadWarning(set,low?.value);
  return {winter,target,low,observed,first,remaining,complete,trends,date,reported,warning,
    limited:edges.some(t => t.recent.length < 3)};
}
