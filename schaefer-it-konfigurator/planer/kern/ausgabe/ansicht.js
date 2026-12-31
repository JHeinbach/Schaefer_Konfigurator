/* =====================================================================
   Ansichten von vorn und hinten: ganze Reihen und einzelne Schränke mit Belegung, maßstäblich
   ---------------------------------------------------------------------
   schrankAnsicht(p, schrank, seite)       → { breite, hoehe, tiefe, senkrecht, felder: [Feld], geraete: [Geraet] }
     Feld   { x, y, breite, hoehe, n, einheit, start, weite }      Geraet { x, y, breite, hoehe, he, n, id, name, watt, kg, auto }
     Maße in mm, Nullpunkt links unten am Schrank, x nach rechts, y nach oben, so wie man davor steht
   reihenAnsicht(p, raum, reihe, seite)    → { titel, seite, laenge, boden (Doppelboden), hoehe (Raum), teile: [Teil] }
     Teil   { art: 'schrank' | 'kuehler' | 'luecke', x, breite, hoehe, nr, name, watt, schrank, ansicht }, Nullpunkt links am Reihenende auf dem Doppelboden
   ansichtSvg(a, { massstab, bilder, masse, namen, rand }) → { svg, breite, hoehe } in mm auf dem Papier; a von reihenAnsicht oder alsReihe(schrankAnsicht)
     bilder = { rahmen: Map, geraet: (id, seite, werte) → Adresse } ersetzt die schlichten Flächen durch die Bilder aus dem 3D-Modell
   Lage der Höheneinheiten: schrankplan.js (schrankmasse), dieselbe Quelle wie Rack-Editor und Angebot. Läuft ohne DOM.
   ===================================================================== */
import { mass } from '../../../werkzeug/bau/masse.js';
import { schrankDaten } from '../bruecke.js';
import { reihenMasse } from '../geometrie.js';
import { buchstabe, platzName, schrankVon } from '../modell.js';
import { heText, nameDes, schrankmasse } from '../schrankplan.js';
import { techVon } from '../technik.js';

/** Breite der Gerätefront in mm: 19 Zoll nach IEC 60297, 21 Zoll nach OCP */
export const WEITE = { 19: 482.6, 21: mass('ocp', 'geraet').b };
/** Rand der Bilder aus frontbild() in mm (FRONTRAND in szene/motor.js) */
export const BILDRAND = 40;

export function schrankAnsicht(p, s, seite = 'vorn') {
  const d = schrankDaten(p, s);
  const m = schrankmasse(d.eintrag, d.v);
  const v = seite === 'hinten' ? -1 : 1;
  const felder = m.felder.map(f => ({ x: m.breite / 2 + v * f.x - WEITE[f.weite] / 2, y: f.y, breite: WEITE[f.weite], hoehe: f.n * f.einheit, n: f.n, einheit: f.einheit, start: f.start, weite: f.weite }));
  const geraete = [];
  for (const q of d.b.plaetze) {
    const f = felder.find(x => q.he >= x.start && q.he < x.start + x.n);
    if (!f) continue;
    geraete.push({
      x: f.x, y: f.y + (q.he - f.start) * f.einheit, breite: f.breite, hoehe: q.hoehe * f.einheit, he: q.he, n: q.hoehe, ort: heText(d.eintrag, m.felder, q.he, q.hoehe),
      id: q.id, name: q.einbau?.name || nameDes(p, q.id), watt: q.einbau?.watt ?? techVon(q.id)?.watt ?? 0, kg: q.einbau?.kg ?? techVon(q.id)?.kg ?? 0, auto: !q.einbau,
    });
  }
  return { schrank: s, seite, breite: m.breite, hoehe: m.hoehe, tiefe: m.tiefe, senkrecht: m.senkrecht, felder, geraete: geraete.sort((a, b) => b.he - a.he), werte: d.v, daten: d };
}

export function reihenAnsicht(p, raum, reihe, seite = 'vorn') {
  const { laenge, breiten, orte } = reihenMasse(p, raum, reihe);
  const teile = reihe.plaetze.map((t, i) => {
    const mitte = seite === 'hinten' ? laenge / 2 - orte[i] : laenge / 2 + orte[i];
    const grund = { platz: t.id, x: mitte - breiten[i] / 2, breite: breiten[i], nr: platzName(raum, reihe, t) };
    if (t.typ === 'L') return { ...grund, art: 'luecke', hoehe: 0, name: 'Lücke' };
    if (t.typ === 'K') return { ...grund, art: 'kuehler', hoehe: Number(raum.w.hoehe), name: 'SideCooler' };
    const s = schrankVon(p, t.typ);
    if (!s) return { ...grund, art: 'luecke', hoehe: 0, name: '' };
    const ansicht = schrankAnsicht(p, s, seite);
    const [breite, hoehe] = ansicht.senkrecht ? [ansicht.daten.masse.breite, ansicht.daten.masse.hoehe] : [ansicht.breite, ansicht.hoehe];
    return { ...grund, art: 'schrank', breite, hoehe, name: s.name, watt: ansicht.daten.s.watt, kg: ansicht.daten.s.kg, schrank: s, ansicht };
  });
  return { titel: `Reihe ${buchstabe(raum.reihen.indexOf(reihe))}`, seite, laenge, boden: raum.doppelboden, hoehe: raum.hoehe, teile: teile.sort((a, b) => a.x - b.x), raum, reihe };
}
/** Ein einzelner Schrank als „Reihe“ mit einem Platz, damit ansichtSvg ihn zeichnen kann */
export const alsReihe = a => ({ titel: a.schrank.name, seite: a.seite, laenge: a.breite, boden: 0, hoehe: a.hoehe, einzeln: true, teile: [{ art: 'schrank', x: 0, breite: a.breite, hoehe: a.hoehe, nr: '', name: a.schrank.name, schrank: a.schrank, ansicht: a }] });

/* ---------- SVG ---------- */
const F = { text: '#1A1A1A', leise: '#666A6E', linie: '#1A1A1A', mass: '#4D4D4D', boden: '#C9CDD0', schrank: '#2A2D30', innen: '#141618', geraet: '#8C939A', blende: '#3A3E42', kuehler: '#DCEBF3', kuehlerlinie: '#2F7FA8' };
const xml = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = v => String(Math.round(v * 1000) / 1000);
const de = v => Math.round(v).toLocaleString('de-DE');
const kurz = (t, breit, h) => { const max = Math.floor(breit / (h * 0.56)); return t.length <= max ? t : max > 2 ? `${t.slice(0, max - 1).trimEnd()}…` : ''; };
const text = (x, y, t, { h = 2.3, f = F.text, fett, anker = 'middle', dreh } = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${n(h)}" fill="${f}"${fett ? ' font-weight="600"' : ''}${anker === 'start' ? '' : ` text-anchor="${anker}"`}${dreh ? ` transform="rotate(${dreh} ${n(x)} ${n(y)})"` : ''}>${xml(t)}</text>`;
/** Maßlinie mit Schrägstrichen; senkrechte Maße lesen sich von rechts */
function masslinie(x0, y0, x1, y1, t) {
  const quer = y0 === y1;
  const lang = quer ? Math.abs(x1 - x0) : Math.abs(y1 - y0);
  const k = 0.8;
  const enden = [[x0, y0], [x1, y1]].map(([x, y]) => `M${n(x - k)} ${n(y + k)}L${n(x + k)} ${n(y - k)}`).join('');
  const passt = t.length * 1.25 < lang - 0.6;
  return `<path d="M${n(x0)} ${n(y0)}L${n(x1)} ${n(y1)}${enden}" fill="none" stroke="${F.mass}" stroke-width=".13"/>${passt ? (quer ? text((x0 + x1) / 2, y0 - 0.8, t, { h: 2.1, f: F.mass }) : text(x0 - 0.8, (y0 + y1) / 2, t, { h: 2.1, f: F.mass, dreh: -90 })) : ''}`;
}

/** Platz außen herum in mm auf dem Papier */
export const AUSSEN = { links: 9, rechts: 9, oben: 2, unten: 17 };
const aussenVon = (a, { masse = true, namen = true } = {}) => ({ links: masse ? AUSSEN.links : 4.5, rechts: masse ? AUSSEN.rechts : 1, oben: AUSSEN.oben, unten: a.einzeln ? (masse ? 7 : 1) : (namen ? 11 : 1) + (masse ? 6 : 0) });
/** Kleinster Nenner aus der Liste, mit dem die Ansicht in breite × hoehe passt */
export function massstabFuer(a, breite, hoehe, liste, o = {}) {
  const r = aussenVon(a, o);
  const hoch = Math.max(...a.teile.map(t => t.hoehe), 0) + BILDRAND + a.boden;
  return liste.find(m => a.laenge / m + r.links + r.rechts <= breite && hoch / m + r.oben + r.unten <= hoehe) || Math.ceil(Math.max(a.laenge / Math.max(1, breite - r.links - r.rechts), hoch / Math.max(1, hoehe - r.oben - r.unten)));
}

function schrankInnen(a, x0, y0, k, m, bilder) {
  const aus = [];
  const rahmen = bilder?.rahmen?.get(`${a.schrank.id}|${a.seite}`);
  const [b, h] = [a.breite * k, a.hoehe * k];
  if (rahmen) {
    const r = BILDRAND * k;
    aus.push(`<image href="${rahmen}" x="${n(x0 - r)}" y="${n(y0 - h - r)}" width="${n(b + 2 * r)}" height="${n(h + r)}" preserveAspectRatio="none"/>`);
  } else {
    aus.push(`<rect x="${n(x0)}" y="${n(y0 - h)}" width="${n(b)}" height="${n(h)}" fill="${F.schrank}"/>`);
    for (const f of a.felder) aus.push(`<rect x="${n(x0 + f.x * k)}" y="${n(y0 - (f.y + f.hoehe) * k)}" width="${n(f.breite * k)}" height="${n(f.hoehe * k)}" fill="${F.innen}"/>`);
  }
  for (const g of a.geraete) {
    const [x, y, gb, gh] = [x0 + g.x * k, y0 - (g.y + g.hoehe) * k, g.breite * k, g.hoehe * k];
    const bild = bilder?.geraet?.(g.id, a.seite, a.werte);
    aus.push(bild ? `<image href="${bild}" x="${n(x)}" y="${n(y)}" width="${n(gb)}" height="${n(gh)}" preserveAspectRatio="none"/>` : `<rect x="${n(x)}" y="${n(y)}" width="${n(gb)}" height="${n(gh)}" fill="${g.auto ? F.blende : F.geraet}" stroke="#fff" stroke-opacity=".5" stroke-width=".08"/>`);
  }
  for (const f of a.felder) for (let i = 1; i <= f.n; i++) if (i === 1 || i % 5 === 0) {
    const h1 = Math.min(1.9, Math.max(1.1, f.einheit * k * 1.3));
    if (m) aus.push(text(x0 + f.x * k - 0.5, y0 - (f.y + (i - 0.5) * f.einheit) * k + h1 * 0.35, String(i), { h: h1, f: '#C3C7CA', anker: 'end' }));
  }
  return aus.join('');
}

export function ansichtSvg(a, { massstab = 25, bilder = null, masse = true, namen = true, skala = false } = {}) {
  const k = 1 / massstab;
  const r = aussenVon(a, { masse, namen });
  const hoch = Math.max(...a.teile.map(t => t.hoehe), 0);
  const breite = a.laenge * k + r.links + r.rechts;
  const hoehe = (hoch + BILDRAND + a.boden) * k + r.oben + r.unten;
  const y0 = r.oben + (hoch + BILDRAND) * k; // Oberkante Boden, auf dem die Schränke stehen
  const x0 = r.links;
  const out = [];
  // Boden: Linie, darunter der Doppelboden bis zum Rohboden
  if (!a.einzeln) {
    out.push(`<path d="M${n(x0 - 5)} ${n(y0)}H${n(x0 + a.laenge * k + 5)}" stroke="${F.linie}" stroke-width=".3"/>`);
    if (a.boden) {
      out.push(`<rect x="${n(x0 - 5)}" y="${n(y0)}" width="${n(a.laenge * k + 10)}" height="${n(Math.min(a.boden, 30) * k)}" fill="${F.boden}"/><path d="M${n(x0 - 5)} ${n(y0 + a.boden * k)}H${n(x0 + a.laenge * k + 5)}" stroke="${F.linie}" stroke-width=".3"/>`);
    }
  }
  for (const t of a.teile) {
    const x = x0 + t.x * k;
    const [b, h] = [t.breite * k, t.hoehe * k];
    if (t.art === 'luecke') out.push(`<path d="M${n(x)} ${n(y0)}V${n(y0 - 200 * k)}M${n(x + b)} ${n(y0)}V${n(y0 - 200 * k)}" stroke="${F.leise}" stroke-width=".13" stroke-dasharray=".8 .6"/>`);
    else if (t.art === 'kuehler') {
      const bild = bilder?.rahmen?.get(`K|${a.seite}`);
      const q = BILDRAND * k;
      if (bild) out.push(`<image href="${bild}" x="${n(x - q)}" y="${n(y0 - h - q)}" width="${n(b + 2 * q)}" height="${n(h + q)}" preserveAspectRatio="none"/>`);
      else out.push(`<rect x="${n(x)}" y="${n(y0 - h)}" width="${n(b)}" height="${n(h)}" fill="${F.kuehler}" stroke="${F.kuehlerlinie}" stroke-width=".2"/>${text(x + b / 2 + 0.8, y0 - h / 2, 'SideCooler', { h: Math.min(2.4, b * 0.5), f: F.kuehlerlinie, dreh: -90 })}`);
    } else if (t.ansicht.senkrecht) out.push(`<rect x="${n(x)}" y="${n(y0 - h)}" width="${n(b)}" height="${n(h)}" fill="${F.schrank}"/>`);
    else out.push(schrankInnen(t.ansicht, x, y0, k, true, bilder));
    if (!a.einzeln && !bilder) out.push(`<rect x="${n(x)}" y="${n(y0 - h)}" width="${n(b)}" height="${n(h)}" fill="none" stroke="${F.linie}" stroke-width=".2"/>`);
  }
  let y = y0 + a.boden * k;
  if (namen && !a.einzeln) {
    for (const t of a.teile) {
      const mitte = x0 + (t.x + t.breite / 2) * k;
      const breit = t.breite * k;
      if (t.art === 'luecke') continue;
      out.push(text(mitte, y + 3.6, kurz(t.nr, breit, 2.3), { h: 2.3, fett: true }));
      if (t.art === 'schrank') out.push(text(mitte, y + 6.6, kurz(t.name, breit - 0.6, 2), { h: 2, f: F.leise }), text(mitte, y + 9.4, kurz(t.watt ? `${(t.watt / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kW` : 'ohne Geräte', breit, 2), { h: 2, f: F.leise }));
      else out.push(text(mitte, y + 6.6, kurz('Kühler', breit + 1, 1.8), { h: 1.8, f: F.leise }));
    }
    y += 11;
  }
  if (masse) {
    const unten = y + (a.einzeln ? 4 : 1.5);
    if (a.einzeln) out.push(masslinie(x0, unten, x0 + a.laenge * k, unten, de(a.laenge)));
    else {
      let bis = null;
      const l = [...a.teile];
      for (const t of l) { out.push(masslinie(x0 + t.x * k, unten, x0 + (t.x + t.breite) * k, unten, de(t.breite))); bis = t; }
      if (bis) out.push(masslinie(x0, unten + 4, x0 + a.laenge * k, unten + 4, de(a.laenge)));
    }
    const links = x0 - 6;
    if (hoch) out.push(masslinie(links, y0, links, y0 - hoch * k, de(hoch)));
    if (a.boden) out.push(masslinie(links, y0 + a.boden * k, links, y0, de(a.boden)));
  }
  if (skala) out.push(massleiste(x0, hoehe - 1, k));
  return { breite, hoehe, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n(breite)}mm" height="${n(hoehe)}mm" viewBox="0 0 ${n(breite)} ${n(hoehe)}" font-family="'Open Sans', Arial, sans-serif" role="img" aria-label="${xml(`${a.titel}, Ansicht von ${a.seite}, Maßstab 1 zu ${massstab}`)}">${out.join('')}</svg>` };
}
/** Maßstabsleiste 1 m: gilt auch, wenn das Bild in einer Folie anders groß ist */
export const massleiste = (x, y, k) => `<path d="M${n(x)} ${n(y)}h${n(1000 * k)}M${n(x)} ${n(y - 1)}v2M${n(x + 1000 * k)} ${n(y - 1)}v2" fill="none" stroke="${F.mass}" stroke-width=".2"/>${text(x + 1000 * k + 1.5, y + 0.8, '1 m', { h: 2.1, f: F.mass, anker: 'start' })}`;
