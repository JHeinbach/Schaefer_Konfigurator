/* =====================================================================
   Skizze: kleine Zeichnung eines Raums für Listen und Karten, ohne das ganze Projekt zu laden
   ---------------------------------------------------------------------
   raumSkizze(p, raum) → { b, t, h, teile: [[art, x, z, breite, tiefe, hoehe, farbe, dreh]] } in mm, Mitte des Raums = 0
     art: 'r' Schrank · 'k' SideCooler · 'p' anderes Gerät · 's' Säule oder gesperrte Fläche · 't' Raumtür · 'g' eingehauster Kaltgang
   projektKopf(p) → { raeume, racks, kw, skizze }: Angaben für die Projektliste (hier und auf dem Server gleich)
   kopfLaden(json) prüft einen gespeicherten oder gesendeten Kopf, fremde Angaben fallen weg (Server)
   ===================================================================== */
import { punkt, reihenMasse } from '../geometrie.js';
import { freieObjekte, raumWerte } from '../bruecke.js';
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { raumKennzahlen, projektKennzahlen } from '../kennzahlen.js';
import { merken } from '../merken.js';

const TEILE_MAX = 600;
const KUEHLER_FARBE = '#2E9BEA';
const GERAET_FARBE = '#7D8A94';
const rund = n => Math.round(n);

function reihenTeile(p, raum) {
  const teile = [];
  for (const reihe of raum.reihen) {
    const { breiten, orte } = reihenMasse(p, raum, reihe);
    const quer = reihe.r % 2 === 1;
    const tiefe = Number(raum.w.tiefe);
    reihe.plaetze.forEach((platz, i) => {
      if (platz.typ === 'L') return;
      const [x, z] = punkt(reihe, orte[i], 0);
      const kuehler = platz.typ === 'K';
      const farbe = kuehler ? KUEHLER_FARBE : p.schraenke.find(s => s.id === platz.typ)?.farbe || GERAET_FARBE;
      teile.push([kuehler ? 'k' : 'r', rund(x), rund(z), quer ? tiefe : rund(breiten[i]), quer ? rund(breiten[i]) : tiefe, Number(raum.w.hoehe), farbe, 0]);
    });
  }
  return teile;
}

function objektTeile(p, raum) {
  const teile = [];
  for (const o of raum.objekte) {
    if (o.art === 'saeule') teile.push(['s', rund(o.x), rund(o.z), o.breite, o.tiefe, raum.hoehe, '', rund(o.dreh)]);
    if (o.art === 'block') teile.push(['s', rund(o.x), rund(o.z), o.breite, o.tiefe, o.hoehe, '', rund(o.dreh)]);
    if (o.art === 'tuer') {
      const quer = o.wand % 2 === 1;
      const x = quer ? (o.wand === 1 ? 1 : -1) * raum.breite / 2 : o.pos;
      const z = quer ? o.pos : (o.wand === 2 ? 1 : -1) * raum.tiefe / 2;
      teile.push(['t', rund(x), rund(z), quer ? 0 : o.breite, quer ? o.breite : 0, 2000, '', 0]);
    }
  }
  for (const f of freieObjekte(p, raum)) {
    const farbe = f.schrank?.farbe || GERAET_FARBE;
    teile.push([f.schrank ? 'r' : 'p', rund(f.objekt.x), rund(f.objekt.z), rund(f.masse.breite), rund(f.masse.tiefe), rund(f.masse.hoehe), farbe, rund(f.objekt.dreh)]);
  }
  return teile;
}

/** Eingehauste Kaltgänge als Fläche zwischen den Reihen */
function gangTeile(p, raum) {
  if (raum.w.einhausung !== 'kalt') return [];
  const w = raumWerte(p, raum);
  return gaenge(w.plan, w).filter(g => g.passt).map(g => {
    const laenge = g.bis - g.von;
    const mitte = (g.von + g.bis) / 2;
    const lage = g.laengs === 'x' ? [mitte, g.mitte, laenge, g.gang] : [g.mitte, mitte, g.gang, laenge];
    return ['g', ...lage.map(rund), Number(raum.w.hoehe), '', 0];
  });
}

const gemerkt = merken((raum, schraenke, geraete, p) => ({
  b: raum.breite,
  t: raum.tiefe,
  h: raum.hoehe,
  teile: [...gangTeile(p, raum), ...reihenTeile(p, raum), ...objektTeile(p, raum)].slice(0, TEILE_MAX),
}), 2);
export const raumSkizze = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);

/** Der Raum, der das Projekt am besten zeigt: im Angebot und mit den meisten Schränken */
function hauptraum(p) {
  const l = p.raeume.filter(r => r.imAngebot);
  return (l.length ? l : p.raeume).reduce((a, r) => (!a || raumKennzahlen(p, r).racks > raumKennzahlen(p, a).racks ? r : a), null);
}

export function projektKopf(p) {
  const k = projektKennzahlen(p);
  const raum = hauptraum(p);
  return { raeume: p.raeume.length, racks: k.racks, kw: Math.round(k.kw * 10) / 10, skizze: raum ? raumSkizze(p, raum) : null };
}

/* ---------- Prüfen ---------- */
const zahl = (v, min, max, sonst = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : sonst;
};
function teilLaden(t) {
  if (!Array.isArray(t) || !['r', 'k', 'p', 's', 't', 'g'].includes(t[0])) return null;
  const farbe = /^#[0-9a-fA-F]{6}$/.test(t[6]) ? t[6] : '';
  return [t[0], zahl(t[1], -60000, 60000), zahl(t[2], -60000, 60000), zahl(t[3], 0, 60000), zahl(t[4], 0, 60000), zahl(t[5], 0, 10000), farbe, zahl(t[7], -360, 360)];
}
export function skizzeLaden(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.teile)) return null;
  return { b: zahl(s.b, 1000, 60000, 8000), t: zahl(s.t, 1000, 60000, 6000), h: zahl(s.h, 1000, 10000, 3000), teile: s.teile.slice(0, TEILE_MAX).map(teilLaden).filter(Boolean) };
}
export const kopfLaden = k => ({
  raeume: Math.round(zahl(k?.raeume, 0, 1000)),
  racks: Math.round(zahl(k?.racks, 0, 100000)),
  kw: zahl(k?.kw, 0, 1e6),
  skizze: skizzeLaden(k?.skizze),
});
