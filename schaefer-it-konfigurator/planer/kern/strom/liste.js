/* Stromkreisliste als CSV: ein Anschluss je Zeile (Semikolon, Komma als Dezimalzeichen, mit Kennung für Excel) */
const zahl = (x, stellen = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: stellen, useGrouping: false });
const zelle = x => {
  const t = String(x ?? '');
  const s = /^[=+\-@\t]/.test(t) ? `'${t}` : t;
  return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const DREHFELD = ['L1 L2 L3', 'L2 L3 L1', 'L3 L1 L2'];

/** v = versorgung(projekt, raum) */
export function kreiseCsv(v) {
  const kopf = ['Verteilung', 'Verbraucher', 'Anschluss', 'Reihenfolge der Phasen', 'Strom L1 in A', 'Strom L2 in A', 'Strom L3 in A', 'Sicherung in A', 'Leitung', 'Länge in m', 'Spannungsfall in %'];
  const zeilen = v.anschluesse.map(a => [v.uv[a.uv]?.name || '', a.v.name, a.zwei ? (a.seite ? 'B' : 'A') : '', DREHFELD[a.drehung], ...a.strom.map(x => zahl(x)), a.nennText.replace(' A', ''), a.leitung.name, zahl(a.leitung.laenge), zahl(a.fallGesamt, 2)]);
  return `﻿${[kopf, ...zeilen].map(z => z.map(zelle).join(';')).join('\r\n')}\r\n`;
}
