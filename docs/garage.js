export const tires = [...'ABCD'];
export const corners = ['Front left', 'Front right', 'Rear left', 'Rear right'];
export const points = ['V', 'F', 'O', 'R'];
export const directional = set => /\bwinter\b/i.test(set);
export function rotationPlan(set, [fl,fr,rl,rr]) {
  return (directional(set) ? [rl,rr,fl,fr] : [rr,rl,fl,fr]).join('');
}
export function changesSides(before,after) {
  return Boolean(before && after && [...before].some((letter,i) => after.indexOf(letter)%2 !== i%2));
}

// An outgoing plan is not evidence that a tire was already remounted.
export function lastOnCar(records, set) {
  const record = records.find(r => r.setName === set || r.incomingSet === set);
  if (!record) return null;
  if (record.incomingSet === set) return record.installed;
  return ['remove','swap'].includes(record.operation) ? record.before : record.after;
}
export const operations = { swap:'Tire swap', measure: 'Tread measurement', rotate: 'Tire rotation', install: 'Install tires', remove: 'Remove tires' };
export const names = { ...operations, 'oil-change': 'Oil change', maintenance: 'Other service', fueling: 'Fuel fill-up',
  odometer: 'Odometer', 'oil-level': 'Oil level', 'oil-top-up': 'Oil top-up', 'oil-life': 'Oil life',
  gap: 'History gap', 'tire-change': 'Tire change', observation: 'Inspection' };

export function mean(values) {
  return values.length && values.every(Number.isFinite) ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

export function stats(values) {
  const actual = values.filter(Number.isFinite);
  return { average: mean(values), inner: mean(values.filter((_, i) => i % 2 === 0)),
    outer: mean(values.filter((_, i) => i % 2)), min: actual.length ? Math.min(...actual) : null, count: actual.length };
}

export function ordered(records) {
  return records.slice().reverse().sort((a, b) => b.date.localeCompare(a.date) ||
    (b.createdAt.localeCompare(a.createdAt)));
}

export function setNames(records) {
  return [...new Set([...records.filter(r => r.kind === 'tires').flatMap(r => [r.setName,r.incomingSet]).filter(Boolean), 'Summer', 'Winter'])];
}

export function placement(records,set) {
  const last = records.find(r => r.setName === set || r.incomingSet === set);
  if (!last) return null;
  return last.incomingSet === set ? {date:last.date,operation:'install',after:last.installed} : last;
}

// Only a seasonal handoff closes the interval. Intermediate measurements,
// rotations and service odometers must never shorten it.
export function season(records, end) {
  const start = records.find(r => r.kind === 'tire-change' ||
    (r.kind === 'gap' && ['all','tires'].includes(r.historyType)) ||
    ['install','remove','swap'].includes(r.operation));
  const matches = start && (start.incomingSet ?? (start.operation === 'install' ? start.setName : null)) === end.setName;
  const result = {start:matches ? start : null, distance:end.seasonDistance ?? null, reported:end.seasonDistance != null};
  if (!matches || start.odometer == null || end.odometer == null) return result;
  const factor = start.odometerUnit === end.odometerUnit ? 1 : start.odometerUnit === 'mi' ? 1.609344 : 1/1.609344;
  const distance = end.odometer - start.odometer * factor;
  return {...result, distance:distance < 0 ? null : distance, conflict:distance < 0, reported:false};
}

export function withSeasons(records) {
  return records.map((record,i) => ['swap','remove'].includes(record.operation) ?
    {...record, season:season(records.slice(i+1),record)} : record);
}

export function latestReadings(records, set) {
  const sessions = records.filter(r => r.setName === set);
  return tires.map((_, i) => sessions.find(r => r.readings[i].some(Number.isFinite))?.readings[i] ?? Array(8).fill(null));
}

// Stop counting when the set comes off. Do not bridge unknown installs,
// missing odometers at handoffs, or a gap in the recorded tire history.
export function tireUsage(records, set, unit) {
  let mounted = null, start = null, distance = null;
  for (const record of records.slice().reverse()) {
    if (record.kind === 'tire-change' || (record.kind === 'gap' && ['all', 'tires'].includes(record.historyType))) {
      mounted = start = null;
      continue;
    }
    const km = record.odometerUnit === unit ? record.odometer : null;
    if (['remove','swap'].includes(record.operation) && mounted !== record.setName) {
      mounted = record.incomingSet ?? null;
      start = km;
      continue;
    }
    if (mounted === set && km != null) {
      if (start !== null && km < start) return {mounted:null, distance:null, conflict:true};
      if (start !== null) distance = (distance ?? 0) + km - start;
      start = km;
    }
    if (record.kind === 'tires') {
      const next = record.operation === 'remove' ? null : record.incomingSet ?? record.setName;
      if (mounted !== next) start = km;
      mounted = next;
    }
  }
  return { mounted, distance };
}

// Full-to-full consumption includes all intervening partial fills. An
// incomplete quantity or unknown tank state breaks the chain.
export function economy(records) {
  let start = null, litres = 0, covered = 0, total = 0;
  const intervals = [];
  for (const r of records.slice().reverse()) {
    if (r.kind === 'gap' && ['fueling', 'all'].includes(r.historyType)) start = null;
    if (r.kind !== 'fueling') continue;
    if (r.fuelAmount === null || r.tankStatus === 'unknown') start = null;
    litres += r.fuelAmount * ({ L: 1, 'US gal': 3.785411784, 'Imp gal': 4.54609 })[r.fuelUnit];
    if (r.tankStatus !== 'full') continue;
    const end = r.odometer === null ? null : r.odometer * (r.odometerUnit === 'mi' ? 1.609344 : 1);
    if (start !== null && end !== null && end > start) {
      covered += end - start;
      total += litres;
      intervals.unshift({ date: r.date, km: end - start, litres, rate: 100 * litres / (end - start) });
    }
    start = end;
    litres = 0;
  }
  return { intervals, average: covered ? 100 * total / covered : null };
}
