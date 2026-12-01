export async function api(path, options) {
  const response = await fetch('/api/' + path + '/', options);
  if (!response.ok) throw new Error('API ' + response.status);
  return response.json();
}

export function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function saveStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function localDate() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

function csvCell(value) {
  const text = String(value);
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function exportSessions(sessions) {
  const rows = [['Ville et spot', 'Date', 'Durée (min)', 'Pollution visible', 'Note'],
    ...sessions.map(({ spot, date, duration, observation, notes }) => [spot, date, duration, observation, notes])];
  const csv = rows.map(row => row.map(csvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'horizon-2046-sessions-surf.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
