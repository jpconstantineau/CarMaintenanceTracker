const paths = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  rotate: '<path d="M3 11a9 9 0 0 1 15.5-5L21 9m0-6v6h-6M21 13A9 9 0 0 1 5.5 18L3 15m0 6v-6h6"/><circle cx="12" cy="12" r="3"/>',
  tires: '<circle cx="12" cy="12" r="9.7"/><circle cx="12" cy="12" r="6.1"/><circle cx="12" cy="12" r="1.4"/><path d="M12 6v5m6-1-5 2m3 5-3-4m-5 4 3-4m-5-3 5 2"/>',
  history: '<path d="M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2"/>',
  insights: '<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="3"/>',
  settings: '<circle cx="12" cy="12" r="3.3"/><path d="m10 2-.6 2.4-2.1 1.2L5 5 2.6 9 4.4 11v2L2.6 15 5 19l2.3-.6 2.1 1.2L10 22h4l.6-2.4 2.1-1.2 2.3.6 2.4-4-1.8-2v-2l1.8-2L19 5l-2.3.6-2.1-1.2L14 2z"/>',
  maintenance: '<path d="M14 4a5.8 5.8 0 0 0-4 7L3 18a2.3 2.3 0 0 0 3 3l7.2-7.2A6.1 6.1 0 0 0 21 6l-4 4-3-1-1-3 4-4z"/>',
  'oil-change': '<path d="M3 10h11l3 3 4-3 1 1-5 7H8L3 14zM7 6h6m-3 0v4m-7 0V8H1m20 8s-3 4 0 4 0-4 0-4Z"/>',
  fueling: '<path d="M4 21V4q0-1 1-1h8q1 0 1 1v17M2 21h14M4 11h10m0 2h2a2 2 0 0 1 2 2v2q0 3 3 2V8l-4-4m2 2v3l2 1"/>',
  odometer: '<path d="M3 18a10 10 0 1 1 18 0H3zm9-4 5-6M6 12l1 .5M12 6v1"/><circle cx="12" cy="14" r="1.4"/>',
  measure: '<path d="m2 15 13-13 7 7L9 22zm4-4 3 3m0-6 2 2m1-5 3 3"/>',
  transfer: '<path d="M3 8h17l-5-5M21 16H4l5 5"/>',
  download: '<path d="M12 3v12l-5-5m5 5 5-5M3 15v5h18v-5"/>',
  upload: '<path d="M12 15V3L7 8m5-5 5 5M3 15v5h18v-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  next: '<path d="m9 6 6 6-6 6"/>', right: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  edit: '<path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="12" r="3"/><path d="m9 11 6-5M9 13l6 5"/>'
};

export function icon(key) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[key] || paths.maintenance}</svg>`;
}
export function badge(key) {
  const type = ['install','remove','tire-change','swap'].includes(key) ? 'tires' : key.startsWith('oil-') ? 'oil-change' : key;
  return `<span class="badge ${type}">${icon(type)}</span>`;
}
export function esc(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
export const number = n => n == null ? '—' : n.toLocaleString('en-CA', {maximumFractionDigits: 2});
export const depth = n => n == null ? '—' : n.toFixed(2);
export const dateLabel = d => d.length < 10 ? d : new Date(d + 'T12:00').toLocaleDateString('en-US', {year:'numeric', month:'short',day:'numeric'});
export function today() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

export function options(values, selected) {
  return values.map(value => {
    const [key, label] = Array.isArray(value) ? value : [value, value];
    return `<option value="${esc(key)}"${key === selected ? ' selected' : ''}>${esc(label)}</option>`;
  }).join('');
}
export function button(action, label, symbol = '', css = 'secondary') {
  return `<button type="button" class="${css}" data-do="${esc(action)}">${symbol ? icon(symbol) : ''}${esc(label)}</button>`;
}
export function field(name, label, value, extra = '') {
  return `<label>${esc(label)}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
}
export function select(name, label, values, selected) {
  return `<label>${esc(label)}<select name="${name}">${options(values, selected)}</select></label>`;
}
export function table(headers, rows) {
  return `<div class="scroll" tabindex="0" role="region" aria-label="${esc(headers.join(', '))}"><table><thead><tr>${headers.map(h => '<th scope="col">'+esc(h)+'</th>').join('')}</tr></thead><tbody>${rows.map(row => '<tr>'+row.map(v => '<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
