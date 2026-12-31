/* =====================================================================
   Grundriss als SVG für Papier: Druck, Angebot, Präsentation
   ---------------------------------------------------------------------
   planSvg(projekt, raum, o) → SVG-Text; läuft im Browser und in Node, ohne DOM
     breite, hoehe   Blatt in mm (Vorgabe 420 × 297, A3 quer)       massstab   100 für 1:100, ohne Angabe der größte Normmaßstab, der passt
     ebenen          wie in zeichnung.js (EBENEN), fehlende nach Vorgabe  faerben  'farbe' | 'leistung' | 'frei' | 'gewicht'
     schriftfeld     true | false | { titel, nummer, bearbeiter, datum, logo (data:-Adresse) }   legende  true | false
     rahmen          Blattrand zeichnen (Vorgabe: mit Schriftfeld)
   massstabFuer(raum, breite, hoehe, o) → Nenner. Maße im viewBox sind Millimeter auf dem Papier; zum Einbetten Breite und Höhe per CSS setzen.
   ===================================================================== */
import { massListe, WAND } from './geo.js';
import { EBENEN_VORGABE, zeichnung } from './zeichnung.js';
import { FAERBUNGEN, legende as legendeVon, PALETTEN } from './farben.js';
import { raumKennzahlen } from '../../kern/kennzahlen.js';
import { kwText } from '../format.js';

export const MASSSTAEBE = [10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000];
const F = PALETTEN.druck;
const PT = 0.2; // ein Bildpunkt der Bildschirmzeichnung auf dem Papier in mm
const farbe = n => F[n] || n;
const xml = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = v => String(Math.round(v * 100) / 100);
const zahl = (v, st = 0) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st }).format(v);
/** Text ohne Messen kürzen: mittlere Zeichenbreite 0,56 der Schrifthöhe */
const kuerzen = (t, h, breit, fett) => { const max = Math.floor(breit / (h * (fett ? 0.6 : 0.55))); return t.length <= max ? t : max > 2 ? `${t.slice(0, max - 1).trimEnd()}…` : ''; };
const text = (x, y, t, { h = 2.6, f = 'text', fett, anker = 'start', dreh } = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${n(h)}" fill="${farbe(f)}"${fett ? ' font-weight="600"' : ''}${anker === 'start' ? '' : ` text-anchor="${anker}"`}${dreh ? ` transform="rotate(${dreh} ${n(x)} ${n(y)})"` : ''}>${xml(t)}</text>`;

function strich(f, m) {
  if (!f.s) return ' stroke="none"';
  return ` stroke="${farbe(f.s)}" stroke-width="${n((f.b || 1) * PT * 0.8 * m)}"${f.sa != null ? ` stroke-opacity="${f.sa}"` : ''}${f.strich ? ` stroke-dasharray="${f.strich.map(x => n(x * PT * m)).join(' ')}"` : ''}`;
}
/** Eine Form der Zeichnung; m = Maßstab, Maße in mm im Raum */
function form(f, m, dreh) {
  if (f.ab && 1 / (m * PT) < f.ab) return '';
  if (f.t === 't' || f.t === 'c') {
    let w = dreh;
    if (f.mit) { const a = ((-dreh % 360) + 540) % 360 - 180; w += a > 90 || a <= -90 ? a + 180 : a; }
    if (f.laengs === 'z') w -= 90;
    const lage = `translate(${n(f.x)} ${n(f.z)}) rotate(${n(w)})`;
    if (f.t === 'c') {
      const a = -dreh * Math.PI / 180;
      const [cx, cy] = [Math.cos(a) * f.weg * 5 * m, Math.sin(a) * f.weg * 5 * m];
      return `<g transform="${lage}"><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(2.2 * m)}" fill="${F.chip}"/><text x="${n(cx)}" y="${n(cy + 0.85 * m)}" font-size="${n(2.4 * m)}" font-weight="600" text-anchor="middle" fill="${F.chiptext}">${xml(f.text)}</text></g>`;
    }
    const h = Math.min((f.max || 99) * PT * 1.1, f.h / m);
    if (h < (f.min || 6) * PT * 0.85) return '';
    const t = f.breit ? kuerzen(f.text, h, f.breit / m, f.fett) : f.text;
    return t ? `<text transform="${lage}" y="${n(((f.um || 0) * 1.12 + 0.35) * h * m)}" font-size="${n(h * m)}" text-anchor="middle"${f.fett ? ' font-weight="600"' : ''} fill="${farbe(f.f || 'text')}">${xml(t)}</text>` : '';
  }
  const fuell = f.f ? ` fill="${farbe(f.f)}"${f.a != null && f.a < 1 ? ` fill-opacity="${f.a}"` : ''}` : ' fill="none"';
  if (f.t === 'b') {
    if (f.bis - f.von >= 360) return `<circle cx="${n(f.x)}" cy="${n(f.z)}" r="${n(f.r)}"${fuell}${strich(f, m)}/>`;
    const [a, b] = [f.von, f.bis].map(v => v * Math.PI / 180);
    return `<path d="M${n(f.x + f.r * Math.cos(a))} ${n(f.z + f.r * Math.sin(a))}A${n(f.r)} ${n(f.r)} 0 ${f.bis - f.von > 180 ? 1 : 0} 1 ${n(f.x + f.r * Math.cos(b))} ${n(f.z + f.r * Math.sin(b))}" fill="none"${strich(f, m)}/>`;
  }
  const d = (f.t === 'v' ? f.p : [f.p]).map(p => { let q = `M${n(p[0])} ${n(p[1])}`; for (let i = 2; i < p.length; i += 2) q += `L${n(p[i])} ${n(p[i + 1])}`; return q + (f.zu || f.t === 'v' ? 'Z' : ''); }).join('');
  return `<path d="${d}"${fuell}${f.t === 'v' ? ' fill-rule="evenodd"' : ''}${strich(f, m)}${f.um ? ` transform="translate(${n(f.um[0])} ${n(f.um[1])}) rotate(${n(-f.um[2])})"` : ''}/>`;
}
function vorlage(v, m) {
  const lage = `translate(${n(v.x)} ${n(v.z)}) rotate(${n(-v.dreh)}) scale(${v.mm}) translate(${n(-v.breite / 2)} ${n(-v.hoehe / 2)})`;
  const inhalt = v.art === 'bild' ? `<image href="${v.bild}" width="${n(v.breite)}" height="${n(v.hoehe)}" preserveAspectRatio="none"/>` : v.ebenen.filter(e => e.an).map(e => `<path d="${e.d}" fill="none" stroke="${F.vorlage}" stroke-width="${n(0.12 * m / v.mm)}"/>`).join('');
  return `<g transform="${lage}" opacity="${v.deckkraft}">${inhalt}</g>`;
}
/** Maßlinie mit Schrägstrichen; Punkte in mm im Raum */
function mass(x0, z0, x1, z1, t, m, versatz = [0, 0]) {
  const [a, b, c, d] = [x0 + versatz[0], z0 + versatz[1], x1 + versatz[0], z1 + versatz[1]];
  const lang = Math.hypot(c - a, d - b) / m;
  if (lang < 4) return '';
  const w = Math.atan2(d - b, c - a) * 180 / Math.PI;
  const auf = w > 90.01 || w <= -89.99 ? (w === -90 ? -90 : w + 180) : w === 90 ? -90 : w;
  const k = 0.9 * m;
  const enden = [[a, b], [c, d]].map(([x, y]) => `M${n(x - k)} ${n(y + k)}L${n(x + k)} ${n(y - k)}`).join('');
  const breit = (t.length * 1.35 + 1) * m;
  const passt = breit / m < lang - 1;
  return `<path d="M${n(a)} ${n(b)}L${n(c)} ${n(d)}${enden}" fill="none" stroke="${F.mass}" stroke-width="${n(0.13 * m)}"/>${passt ? `<g transform="translate(${n((a + c) / 2)} ${n((b + d) / 2)}) rotate(${n(auf)})"><rect x="${n(-breit / 2)}" y="${n(-1.5 * m)}" width="${n(breit)}" height="${n(3 * m)}" fill="#fff" fill-opacity=".85"/><text y="${n(0.85 * m)}" font-size="${n(2.4 * m)}" text-anchor="middle" fill="${F.mass}">${t}</text></g>` : ''}`;
}

const RAND = 8;
const FELD = 26;
/** Was außen um den Raum gebraucht wird, in mm auf dem Papier: Maßkette links und oben */
const AUSSEN = { l: 11, o: 11, r: 4, u: 4 };
export function umfang(p, raum) {
  let k = { x0: -raum.breite / 2 - WAND, x1: raum.breite / 2 + WAND, z0: -raum.tiefe / 2 - WAND, z1: raum.tiefe / 2 + WAND };
  // Draußen stehende Kaltwassersätze gehören mit aufs Blatt
  for (const o of raum.objekte) if (o.art === 'produkt') k = { x0: Math.min(k.x0, o.x - 1300), x1: Math.max(k.x1, o.x + 1300), z0: Math.min(k.z0, o.z - 1300), z1: Math.max(k.z1, o.z + 1300) };
  return k;
}
export function massstabFuer(raum, breite, hoehe, { schriftfeld = true, legende = true, rahmen = !!schriftfeld, masse = true, projekt = null } = {}) {
  const k = umfang(projekt, raum);
  const r = rahmen ? RAND : 1;
  const a = masse ? AUSSEN : { l: 1, o: 1, r: 1, u: 1 };
  const b = breite - 2 * r - a.l - a.r;
  const h = hoehe - 2 * r - a.o - a.u - (schriftfeld || legende ? FELD + 2 : 0);
  return MASSSTAEBE.find(m => (k.x1 - k.x0) / m <= b && (k.z1 - k.z0) / m <= h) || Math.ceil(Math.max((k.x1 - k.x0) / b, (k.z1 - k.z0) / h) / 100) * 100;
}

export function planSvg(projekt, raum, { breite = 420, hoehe = 297, massstab = null, ebenen = {}, faerben = 'farbe', schriftfeld = true, legende = true, rahmen = !!schriftfeld } = {}) {
  const e = { ...EBENEN_VORGABE, vorlage: false, ...ebenen };
  const m = massstab || massstabFuer(raum, breite, hoehe, { schriftfeld, legende, rahmen, masse: e.masse });
  const k = umfang(projekt, raum);
  const r = rahmen ? RAND : 1;
  const a = e.masse ? AUSSEN : { l: 1, o: 1, r: 1, u: 1 };
  const unten = schriftfeld || legende ? FELD + 2 : 0;
  const [fb, fh] = [breite - 2 * r - a.l - a.r, hoehe - 2 * r - a.o - a.u - unten];
  const [mx, my] = [r + a.l + fb / 2 - (k.x0 + k.x1) / 2 / m, r + a.o + fh / 2 - (k.z0 + k.z1) / 2 / m];

  /* ---------- Plan ---------- */
  const gruppen = zeichnung(projekt, raum, { ebenen: e, faerben }).map(g => (g.vorlage ? vorlage(g.vorlage, m) : g.l.length ? `<g transform="translate(${n(g.x)} ${n(g.z)}) rotate(${n(-g.dreh)})">${g.l.map(f => form(f, m, g.dreh)).join('')}</g>` : '')).join('');
  let masse = '';
  if (e.masse) {
    for (const x of massListe(projekt, raum)) masse += mass(x.x0, x.z0, x.x1, x.z1, zahl(x.mm), m, x.aussen === 'oben' ? [0, -WAND - 5 * m] : x.aussen === 'links' ? [-WAND - 5 * m, 0] : [0, 0]);
    for (const o of raum.objekte) if (o.art === 'mass') masse += mass(o.x, o.z, o.x2, o.z2, zahl(Math.hypot(o.x2 - o.x, o.z2 - o.z)), m);
  }
  const plan = `<g transform="translate(${n(mx)} ${n(my)}) scale(${1 / m})" stroke-linejoin="miter">${gruppen}${masse}</g>`;

  /* ---------- Legende und Schriftfeld ---------- */
  const y0 = hoehe - r - FELD;
  let fuss = '';
  const feldBreit = schriftfeld ? Math.min(150, (breite - 2 * r) * (legende ? 0.52 : 1)) : 0;
  if (legende) {
    const l = [...legendeVon(projekt, raum, faerben)];
    if (faerben === 'farbe') {
      if (raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) l.push({ farbe: F.kuehlerlinie, text: 'SideCooler', zahl: raum.reihen.reduce((s, q) => s + q.plaetze.filter(t => t.typ === 'K').length, 0) });
    }
    const platz = breite - 2 * r - feldBreit - 6;
    const spalten = Math.max(1, Math.floor(platz / 42));
    const zeilen = 4;
    const titel = faerben === 'farbe' ? 'Legende' : FAERBUNGEN[faerben].name;
    const dx = r + (rahmen ? 4 : 0);
    fuss += text(dx, y0 + 4.5, titel, { h: 2.8, fett: true });
    const zeigen = l.slice(0, spalten * zeilen);
    zeigen.forEach((q, i) => {
      const [x, y] = [dx + Math.floor(i / zeilen) * 42, y0 + 9.5 + (i % zeilen) * 4.4];
      const t = q.zahl ? `${q.zahl} × ${q.text}` : q.text;
      fuss += `<rect x="${n(x)}" y="${n(y - 2.5)}" width="3.2" height="3.2" fill="${q.farbe}"${q.voll ? '' : ' fill-opacity=".25"'} stroke="${q.farbe}" stroke-width=".25"/>${text(x + 4.8, y + 0.2, i === zeigen.length - 1 && l.length > zeigen.length ? `und ${l.length - i} weitere` : kuerzen(t, 2.5, 35), { h: 2.5 })}`;
    });
  }
  if (schriftfeld) {
    const f = typeof schriftfeld === 'object' ? schriftfeld : {};
    const z = raumKennzahlen(projekt, raum);
    const x0 = breite - r - feldBreit;
    const datum = f.datum || new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const spalte = feldBreit / 3;
    const zelle = (i, j, name, wert) => text(x0 + 3 + i * spalte, y0 + 3.6 + j * 8.6, name, { h: 1.9, f: 'text2' }) + text(x0 + 3 + i * spalte, y0 + 7.2 + j * 8.6, kuerzen(String(wert || '–'), 2.8, spalte - 5, true), { h: 2.8, fett: true });
    fuss += `<rect x="${n(x0)}" y="${n(y0)}" width="${n(feldBreit)}" height="${FELD}" fill="#fff" stroke="${F.text}" stroke-width=".25"/><path d="M${n(x0 + spalte)} ${n(y0)}v${FELD}M${n(x0 + 2 * spalte)} ${n(y0)}v${FELD}M${n(x0)} ${n(y0 + 8.7)}h${n(feldBreit)}M${n(x0)} ${n(y0 + 17.3)}h${n(feldBreit)}" fill="none" stroke="${F.linie}" stroke-width=".15"/>`;
    fuss += zelle(0, 0, 'Projekt', projekt.name) + zelle(1, 0, 'Kunde', projekt.kunde) + zelle(2, 0, 'Raum', f.titel || raum.name);
    fuss += zelle(0, 1, 'Maßstab', `1:${zahl(m)}`) + zelle(1, 1, 'Raum, Breite × Tiefe', `${zahl(raum.breite)} × ${zahl(raum.tiefe)} mm`) + zelle(2, 1, 'Racks und IT-Last', `${zahl(z.racks)} Racks, ${kwText(z.kw)}`);
    fuss += f.logo ? `<image href="${f.logo}" x="${n(x0 + 3)}" y="${n(y0 + 19)}" width="${n(spalte - 6)}" height="5.500" preserveAspectRatio="xMinYMid meet"/>` : zelle(0, 2, 'Erstellt von', 'SCHÄFER WERKE GmbH');
    fuss += zelle(1, 2, 'Datum', datum) + zelle(2, 2, f.nummer ? 'Plannummer' : 'Bearbeitet von', f.nummer || f.bearbeiter);
  }
  const kante = rahmen ? `<rect x="${r}" y="${r}" width="${n(breite - 2 * r)}" height="${n(hoehe - 2 * r)}" fill="none" stroke="${F.text}" stroke-width=".35"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(breite)}mm" height="${n(hoehe)}mm" viewBox="0 0 ${n(breite)} ${n(hoehe)}" font-family="'Open Sans', Arial, sans-serif" role="img" aria-label="${xml(`Grundriss ${raum.name}, Maßstab 1 zu ${m}`)}"><rect width="100%" height="100%" fill="#fff"/>${plan}${kante}${fuss}</svg>`;
}
