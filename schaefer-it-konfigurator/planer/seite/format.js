/* Zahlen, Einheiten und Datum für die Anzeige (deutsch). Leere Werte werden zu „–“ */
const formate = new Map();
/** Zahl mit fester Zahl an Nachkommastellen; stellen = null zeigt höchstens zwei */
export function zahl(n, stellen = 0) {
  if (n == null || !Number.isFinite(Number(n))) return '–';
  const k = String(stellen);
  if (!formate.has(k)) formate.set(k, new Intl.NumberFormat('de-DE', stellen == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: stellen, maximumFractionDigits: stellen }));
  const t = formate.get(k).format(Number(n));
  return t === '-0' ? '0' : t.replace('-', '−');
}
/** Leistung in kW: unter 10 kW eine Stelle, darüber ganze Zahlen */
export const kw = n => zahl(n, Math.abs(n) < 10 ? 1 : Math.abs(n) < 100 && n % 1 ? 1 : 0);
export const kwText = n => `${kw(n)} kW`;
export const wattText = w => (Math.abs(w) >= 1000 ? kwText(w / 1000) : `${zahl(w)} W`);
export const euro = (n, stellen = 0) => (n == null ? '–' : `${zahl(n, stellen)} €`);
export const prozent = (n, stellen = 0) => `${zahl(n * 100, stellen)} %`;
export const meter = (mm, stellen = 2) => `${zahl(mm / 1000, stellen)} m`;
export const kgText = kg => (kg >= 10000 ? `${zahl(kg / 1000, 1)} t` : `${zahl(kg)} kg`);
export const grad = (n, stellen = 1) => `${zahl(n, stellen)} °C`;
export const mehrzahl = (n, eins, viele) => `${zahl(n)} ${n === 1 ? eins : viele}`;
export const datum = d => (d ? new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–');
export const datumZeit = d => (d ? new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '–');
/** „gerade eben“, „vor 5 Minuten“, „gestern“, sonst Datum */
export function vorZeit(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (!Number.isFinite(s)) return '–';
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${mehrzahl(Math.floor(s / 60), 'Minute', 'Minuten')}`;
  if (s < 86400) return `vor ${mehrzahl(Math.floor(s / 3600), 'Stunde', 'Stunden')}`;
  if (s < 172800) return 'gestern';
  return datum(d);
}
/** Eingabe lesen: „1.200“, „1,5“, „2 m“ (mit einheit mm: 2 m → 2000), einfache Rechnung „600+40“. Ungültig = null */
export function zahlLesen(t, { einheit = '' } = {}) {
  let s = String(t ?? '').trim().toLowerCase().replace(/−/g, '-').replace(/\s/g, '');
  if (!s) return null;
  let faktor = 1;
  if (einheit === 'mm') { const m = s.match(/^(.*?)(mm|cm|m)$/); if (m) { s = m[1]; faktor = { mm: 1, cm: 10, m: 1000 }[m[2]]; } }
  if (einheit && s.endsWith(einheit.toLowerCase())) s = s.slice(0, -einheit.length);
  const teile = s.match(/[+\-*/]|[\d.,]+/g);
  if (!teile || teile.join('') !== s) return null;
  const lesen = x => { const y = x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(x) ? x.replace(/\./g, '') : x; const n = Number(y); return Number.isFinite(n) ? n : NaN; };
  // Punkt vor Strich, ohne Klammern
  const werte = []; let vorzeichen = 1, op = '+';
  for (const x of teile) {
    if (/^[+\-*/]$/.test(x)) { if (x === '-' && op) { vorzeichen = -vorzeichen; continue; } if (op) return null; op = x; continue; }
    if (!op) return null;
    const n = vorzeichen * lesen(x); vorzeichen = 1;
    if (op === '*') werte.push(werte.pop() * n); else if (op === '/') werte.push(werte.pop() / n); else werte.push(op === '-' ? -n : n);
    op = null;
  }
  if (op) return null;
  const n = werte.reduce((a, b) => a + b, 0) * faktor;
  return Number.isFinite(n) ? n : null;
}
