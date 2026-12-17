/* =====================================================================
   Kleiderspind KL26 – Strichzeichnungen der Auswahl
   ---------------------------------------------------------------------
   Statt Fotos zeigt die Auswahl kleine SVG-Skizzen des Spinds, die sich nach der übrigen Auswahl richten (Anzahl, Breite,
   Fachhöhe, Unterbau). Übrige Merkmale liefern '' (ohne Bild; Farben erscheinen ohnehin als Farbfelder).
   Inhalt: piktogramm(merkmal, wert, werte) · Schloss · Türlüftung
   ===================================================================== */
import { abteilArt, istDoppel } from './spind-innen.js';

// Piktogramme der Auswahl: schlichte Strichzeichnungen des Spinds
// Aufgerufen von aufbau.js (piktogramm im Vertrag produkt.js). Rückgabe: SVG als Text oder '' (kein Bild)
export function piktogramm(cid, vid, werte) {
  if (!['produktgruppe', 'anzahl-abteile', 'abteilbreite', 'fachhoehe', 'unterbau', 'tuermuster', 'schloss'].includes(cid)) return '';
  if (cid === 'tuermuster') return tuerPiktogramm(vid);
  if (cid === 'schloss') return schlossPiktogramm(vid);
  const gruppe = cid === 'produktgruppe' ? vid : werte.produktgruppe || 'kl26';
  const doppel = istDoppel(gruppe);
  const n = cid === 'anzahl-abteile' ? Number(vid) : cid === 'produktgruppe' ? (doppel ? 2 : 3) : Number(werte['anzahl-abteile']) || 3;
  const breit = cid === 'abteilbreite' ? vid === '400' : werte.abteilbreite === '400' && cid !== 'produktgruppe';
  const halb = cid === 'fachhoehe' ? vid === 'halb' : cid === 'produktgruppe' ? vid === 'kl26-g' : werte.fachhoehe === 'halb';
  const unter = cid === 'unterbau' ? vid : 'bodenstehend';
  const w = (breit ? 13 : 10) * n * (cid === 'produktgruppe' && doppel ? 1.3 : 1), x0 = 32 - w / 2, hoch = 36;
  const sockel = { bodenstehend: 0, fuesse: 5, sockel: 3, sitzbank: 9 }[unter] || 0;
  const y0 = 46 - sockel - hoch;
  let p = `<rect x="${x0}" y="${y0}" width="${w}" height="${hoch}" rx="1"/>`;
  for (let i = 1; i < n; i++) p += `<path d="M${x0 + i * w / n} ${y0}v${hoch}"/>`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w / n, xl = x0 + i * w / n, wa = w / n;
    // Schloss an der Schließseite; Doppel-Abteile gegenläufig (Schlösser zur Mitte des Paares)
    const sx = doppel ? (i % 2 === 0 ? xl + wa - 2.4 : xl + 2.4) : cx;
    if (halb) p += `<path d="M${xl} ${y0 + hoch / 2}h${wa}"/><path d="M${cx - 1.5} ${y0 + hoch * 0.25}h3M${cx - 1.5} ${y0 + hoch * 0.75}h3" stroke-width="1.6"/>`;
    else p += `<path d="M${sx - 1.2} ${y0 + hoch / 2}h2.4" stroke-width="1.6"/>`;
    // Einteilung der Produktgruppe: Hutboden und Kleiderstange oder 4 Fachböden; SW: Straße (getönt) und Arbeit
    if (cid === 'produktgruppe') {
      if (abteilArt(gruppe, i) === 'faecher') for (let k = 1; k <= 4; k++) p += `<path d="M${xl + 1.5} ${y0 + hoch * k / 5}h${wa - 3}" stroke-opacity=".55"/>`;
      else if (!halb) p += `<path d="M${xl + 1.5} ${y0 + 7}h${wa - 3}M${xl + 2.5} ${y0 + 10}h${wa - 5}" stroke-opacity=".55"/>`;
      if (gruppe === 'kl26-sw' && i % 2 === 0) p += `<rect x="${xl + 1.2}" y="${y0 + 12}" width="${wa - 2.4}" height="${hoch - 14}" fill="currentColor" fill-opacity=".18" stroke="none"/>`;
    }
  }
  if (unter === 'fuesse') for (const x of [x0 + 1.5, x0 + w - 1.5]) p += `<path d="M${x} ${46 - sockel}v${sockel}"/>`;
  if (unter === 'sockel') p += `<rect x="${x0 + 1}" y="${46 - sockel}" width="${w - 2}" height="${sockel}"/>`;
  if (unter === 'sitzbank') p += `<path d="M${x0 - 3} ${46 - sockel + 2}h${w + 6}M${x0} ${46 - sockel + 2}v${sockel - 2}M${x0 + w} ${46 - sockel + 2}v${sockel - 2}"/>`;
  p += '<path d="M6 46.5h52" stroke="currentColor" stroke-opacity=".35"/>';
  return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
}
/** Schloss (Merkmal „schloss“): Drehverschluss mit Knauf bzw. Zylinderschloss mit Schlüsselschlitz, auf einer Türkante */
function schlossPiktogramm(m) {
  let p = '<rect x="22" y="5" width="20" height="40" rx="1"/>';
  p += m === 'zs' ? '<circle cx="27" cy="25" r="2.6"/><path d="M27 23.6v2.8" stroke-width="1.2"/>' : '<circle cx="27" cy="25" r="2.6"/><path d="M27 21.6v6.8" stroke-width="2"/>';
  p += '<path d="M6 46.5h52" stroke="currentColor" stroke-opacity=".35"/>';
  return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
}
/** Eine Tür mit ihrer Lüftung (Merkmal „tuermuster“) */
function tuerPiktogramm(m) {
  let p = '<rect x="22" y="5" width="20" height="40" rx="1"/><path d="M25.5 25v3" stroke-width="1.6"/>';
  const reihe = (ys, xs, zeichen) => ys.forEach(y => xs.forEach(x => { p += zeichen(x, y); }));
  if (m === 'kiemen') reihe([9.5, 12.5, 15.5, 34.5, 37.5, 40.5], [28], (x, y) => `<path d="M${x} ${y}h8"/>`);
  if (m === 's-lochung') reihe([9.5, 12, 14.5, 35.5, 38, 40.5], [27, 30, 33, 36], (x, y) => `<circle cx="${x}" cy="${y}" r=".75" fill="currentColor" stroke="none"/>`);
  if (m === 'lochung') reihe([10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40], [30, 34], (x, y) => `<circle cx="${x}" cy="${y}" r=".7" fill="currentColor" stroke="none"/>`);
  p += '<path d="M6 46.5h52" stroke="currentColor" stroke-opacity=".35"/>';
  return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
}
