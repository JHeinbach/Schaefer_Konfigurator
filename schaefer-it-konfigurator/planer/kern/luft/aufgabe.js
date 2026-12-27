/* =====================================================================
   Aufgabe: macht aus Projekt, Raum und Lastfall reine Zahlen für die Simulation
   ---------------------------------------------------------------------
   aufgabe(p, raum, fall) → { raum, racks, kuehler, umluft, platten, gaenge, klotz, kreise, fall, meldungen }
   Alle Längen in m, Nullpunkt in Raummitte auf dem fertigen Boden (wie die 3D-Ansicht). Temperaturen °C, Luftmengen m³/s, Leistung W.
   r 0–3 = Richtung der Front wie bei den Reihen (0 vorn +z, 1 rechts +x, 2 hinten −z, 3 links −x). Das Ergebnis lässt sich an den Worker schicken.

   Lastfall (FALL): Was-wäre-wenn, ändert die Planung nicht. null heißt „wie geplant“
   ===================================================================== */
import { TECHNIK, waermeInLuft } from '../../../werkzeug/bau/technik.js';
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { grundflaeche, freieObjekte, raumWerte, schrankDaten } from '../bruecke.js';
import { eckenReihe, platzMitte, reihenMasse } from '../geometrie.js';
import { annahmenVon, platzName, schrankVon } from '../modell.js';
import { ANNAHME as A } from './annahmen.js';

export const FALL = {
  last: 100,            // % der typischen Last
  lastJe: {},           // Platz-ID → % (statt last)
  zuluft: null,         // °C, null = Annahme des Projekts
  wasser: 18,           // Vorlauf Kaltwasser °C
  aussen: 35,           // Außenluft °C (nur DX)
  regel: 'zuluft',      // Kühler regeln auf 'zuluft' oder 'rueckluft'
  luefter: 0,           // Drehzahl der Kühler in %, 0 = automatisch
  einhausung: null,     // 'ohne' | 'kalt' | 'warm'
  schottung: null,      // 'ja' | 'nein': Blindblenden und Schottsets
  platten: 25,          // freier Querschnitt der Lochplatten in %
  ausfall: null,        // null | { art: 'kuehler', ids } | { art: 'strom' } | { art: 'wasser' }
};
const zahl = (v, min, max, sonst) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : sonst);
const eins = (v, werte, sonst) => (werte.includes(v) ? v : sonst);

/** Lastfall prüfen und auffüllen */
export function fallLaden(f = {}) {
  const a = f?.ausfall;
  const kennung = /^[a-z][a-z0-9-]{1,60}$/i;
  return {
    last: zahl(f?.last, 0, 200, FALL.last),
    lastJe: Object.fromEntries(Object.entries(f?.lastJe || {}).filter(([k, v]) => kennung.test(k) && Number.isFinite(Number(v))).slice(0, 2000).map(([k, v]) => [k, zahl(v, 0, 400, 100)])),
    zuluft: zahl(f?.zuluft, 10, 35, null),
    wasser: zahl(f?.wasser, 4, 30, FALL.wasser),
    aussen: zahl(f?.aussen, -20, 45, FALL.aussen),
    regel: eins(f?.regel, ['zuluft', 'rueckluft'], 'zuluft'),
    luefter: zahl(f?.luefter, 0, 100, 0),
    einhausung: eins(f?.einhausung, ['ohne', 'kalt', 'warm'], null),
    schottung: eins(f?.schottung, ['ja', 'nein'], null),
    platten: zahl(f?.platten, 5, 80, FALL.platten),
    ausfall: a?.art === 'kuehler' && Array.isArray(a.ids) ? { art: 'kuehler', ids: a.ids.filter(x => typeof x === 'string' && kennung.test(x)).slice(0, 200) } : ['strom', 'wasser'].includes(a?.art) ? { art: a.art } : null,
  };
}

const m = v => v / 1000;
const dreh90 = grad => ((Math.round((Number(grad) || 0) / 90) % 4) + 4) % 4;

/** Höheneinheiten eines Schranks: Luft, Wärme und Undichtheit je HE. faktor = Last, dicht = Blindblenden und Schottung vorhanden (null = wie geplant) */
function schichten(d, h, faktor, dicht) {
  const e = m(d.einheit || 44.45);
  const n = d.felder.reduce((a, b) => a + b, 0);
  const y0 = Math.max(0.03, (h - n * e) / 2);
  const he = Array.from({ length: n }, (_, i) => ({ y0: y0 + i * e, y1: y0 + (i + 1) * e, v: 0, w: 0, hinten: 0, vorn: 0, leck: 0, zu: false, kg: 0 }));
  const geplant = d.v.schottung === 'ja' || d.v.schottung === undefined;
  const schott = dicht ?? geplant;
  const luft = A.luftMin + (1 - A.luftMin) * faktor;
  for (const q of d.b.plaetze) {
    const t = TECHNIK[q.id];
    const zeilen = he.slice(q.he - 1, q.he - 1 + q.hoehe);
    if (!zeilen.length) continue;
    if (q.id === 'x0' && dicht === false) continue;
    const watt = q.einbau?.watt ?? t?.watt ?? 0;
    const warm = t?.watt ? waermeInLuft(t) * watt / t.watt : watt;
    const menge = (t?.luft?.m3h || 0) / 3600 * (t?.watt ? watt / t.watt : 1);
    const kg = q.einbau?.kg ?? t?.kg ?? 0;
    for (const z of zeilen) {
      z.zu = true;
      z.kg += kg / zeilen.length;
      if (t?.luft?.richtung === 'vh' && menge > 0) {
        z.v += menge * luft / zeilen.length;
        z.w += warm * faktor / zeilen.length;
      } else if (t?.luft?.richtung === 'hv') z.vorn += warm * faktor / zeilen.length;
      else z.hinten += warm * faktor / zeilen.length;
    }
  }
  const zeta = Math.sqrt(A.leckZeta / 2);
  const rest = (schott ? A.leckDicht : A.leckUeblich) / zeta;
  for (const z of he) {
    if (dicht === true) z.zu = true;
    z.leck = rest / n + (z.zu ? 0 : A.leckOffen / zeta);
  }
  return { he, offen: he.filter(z => !z.zu).length, schott };
}

/** Warmgänge: zwei Reihen, die sich den Rücken zukehren */
function warmgaenge(p, raum) {
  const aus = [];
  const e = raum.reihen.map(q => eckenReihe(p, raum, q));
  raum.reihen.forEach((a, i) => raum.reihen.forEach((b, j) => {
    const x = a.r === 2 && b.r === 0;
    if (!x && !(a.r === 3 && b.r === 1)) return;
    const [P, Q] = [e[i], e[j]];
    const ab = x ? Q.z0 - P.z1 : Q.x0 - P.x1;
    if (ab < 600 || ab > 3000) return;
    const [a0, a1, b0, b1] = x ? [P.x0, P.x1, Q.x0, Q.x1] : [P.z0, P.z1, Q.z0, Q.z1];
    if (Math.abs(a0 - b0) > 1 || Math.abs(a1 - b1) > 1) return;
    aus.push({ a: i, b: j, laengs: x ? 'x' : 'z', gang: ab, mitte: x ? (P.z1 + Q.z0) / 2 : (P.x1 + Q.x0) / 2, von: a0, bis: a1 });
  }));
  return aus;
}
export const warmgangMoeglich = (p, raum) => warmgaenge(p, raum).length > 0;

const KUEHLER_NAMEN = { enterprise: 'SideCooler', dx: 'SideCooler DX', hpc: 'SideCooler HPC' };
const istKuehler = id => /^sidecooler-/.test(id || '');

export function aufgabe(p, raum, wunsch = {}) {
  const fall = fallLaden(wunsch);
  const w = raumWerte(p, raum);
  const annahmen = annahmenVon(p);
  const zuluft = fall.zuluft ?? annahmen.zuluft;
  const dicht = fall.schottung === null ? null : fall.schottung === 'ja';
  const racks = [];
  const kuehler = [];
  const klotz = [];
  const kreise = [];
  const meldungen = [];

  const rackDazu = ({ id, platz, name, schrank, x, z, r, reihe, nr, links, rechts }) => {
    const d = schrankDaten(p, schrank);
    const masse = d.masse;
    const faktor = (fall.lastJe[platz] ?? fall.last) / 100;
    const grund = { id, name, typ: schrank.id, typName: schrank.name, x: m(x), z: m(z), r, b: m(masse.breite), t: m(masse.tiefe), h: m(masse.hoehe) };
    const kasten = grundflaeche({ x, z, dreh: r * 90 }, masse);
    const watt = d.s.watt * faktor;
    const eigen = d.kuehlung;
    if (eigen && eigen.wo === 'rack' && ['wasser', 'dx'].includes(eigen.art) && !d.luft.vorn) {
      // Geschlossene Lösung mit eigenem Kreislauf: gibt keine Wärme an den Raum
      kreise.push({ ...grund, watt, kw: eigen.kw || 0, v: (eigen.m3hLuft || 0) / 3600, zuluft, redundant: eigen.redundant || 0, volumen: grund.b * grund.t * grund.h * 0.5, kg: d.s.kg });
      klotz.push(quader(kasten, 0, grund.h));
      return;
    }
    if (!d.felder.length) {
      klotz.push(quader(kasten, 0, grund.h));
      return;
    }
    const s = schichten(d, grund.h, faktor, dicht);
    racks.push({
      ...grund, reihe, nr, links, rechts, watt, kgBlech: d.leergewicht || A.blechKg, kg: d.s.kg, offen: s.offen, schott: s.schott,
      loch: { vorn: Math.max(0.02, d.luft.vorn ?? 0.86), hinten: Math.max(0.02, d.luft.hinten ?? 0.86), oben: d.luft.oben ?? 0.03 }, he: s.he, v: s.he.reduce((a, q) => a + q.v, 0),
      waerme: s.he.reduce((a, q) => a + q.w + q.hinten + q.vorn, 0), rueck: null,
    });
  };

  // Reihen
  raum.reihen.forEach((reihe, nr) => {
    const { breiten } = reihenMasse(p, raum, reihe);
    reihe.plaetze.forEach((platz, i) => {
      const [x, z] = platzMitte(p, raum, reihe, i);
      const name = platzName(raum, reihe, platz);
      if (platz.typ === 'K') {
        const art = w.kuehlerart;
        kuehler.push({
          id: platz.id, name: `Kühler ${name}`, x: m(x), z: m(z), r: reihe.r, b: m(breiten[i]), t: m(w.tiefe), h: m(w.hoehe), reihe: nr,
          produkt: `sidecooler-${art}`, bauart: KUEHLER_NAMEN[art], werte: art === 'dx' ? { hoehe: w.hoehe, tiefe: w.tiefe, kw: 25 } : { hoehe: art === 'hpc' ? 2200 : w.hoehe, tiefe: w.tiefe },
        });
        return;
      }
      if (platz.typ === 'L') return;
      const schrank = schrankVon(p, platz.typ);
      if (!schrank) return;
      const nachbar = q => {
        const t = reihe.plaetze[q];
        const s = t && t.typ !== 'K' && t.typ !== 'L' ? schrankVon(p, t.typ) : null;
        if (s?.produkt !== 'is1-rack' || schrank.produkt !== 'is1-rack') return false;
        const [a, b] = [schrankDaten(p, schrank), schrankDaten(p, s)];
        return a.v.seiten === 'nein' && b.v.seiten === 'nein' && a.masse.hoehe === b.masse.hoehe && a.masse.tiefe === b.masse.tiefe;
      };
      rackDazu({ id: platz.id, platz: platz.id, name, schrank, x, z, r: reihe.r, reihe: nr, nr: i, links: nachbar(i - 1), rechts: nachbar(i + 1) });
    });
  });

  // Freie Schränke, Produkte, Säulen
  for (const o of freieObjekte(p, raum)) {
    const r = dreh90(o.objekt.dreh);
    if (o.schrank) {
      rackDazu({ id: o.objekt.id, platz: o.objekt.id, name: o.name, schrank: o.schrank, x: o.objekt.x, z: o.objekt.z, r, reihe: null, nr: null, links: false, rechts: false });
      continue;
    }
    const lage = { x: m(o.objekt.x), z: m(o.objekt.z), r, b: m(o.masse.breite), t: m(o.masse.tiefe), h: m(o.masse.hoehe) };
    if (istKuehler(o.produkt)) kuehler.push({ id: o.objekt.id, name: o.name, ...lage, reihe: null, produkt: o.produkt, bauart: o.name, werte: { ...o.werte, bauform: 'O' } });
    else if (o.produkt === 'backcooler') {
      const ziel = racks.map(q => ({ q, ab: Math.hypot(q.x - lage.x, q.z - lage.z) })).sort((a, b) => a.ab - b.ab)[0];
      if (ziel && ziel.ab < 1.2) ziel.q.rueck = { id: o.objekt.id, name: o.name, produkt: 'backcooler', bauart: 'BackCooler', werte: o.werte };
    } else if (o.eintrag.aufstellung !== 'wand' && !(o.objekt.y > 300)) klotz.push(quader(grundflaeche(o.objekt, o.masse), 0, lage.h));
  }
  for (const o of raum.objekte) if (o.art === 'saeule' || o.art === 'block') klotz.push(quader(grundflaeche(o, o), 0, o.art === 'saeule' ? m(raum.hoehe) : Math.min(m(o.hoehe), m(raum.hoehe))));

  // Umluftgeräte mit Luft durch den Doppelboden
  const umluft = (raum.klima?.geraete || []).map((g, i) => ({ id: g.id, name: g.name || `Umluftgerät ${i + 1}`, x: m(g.x), z: m(g.z), r: dreh90(g.dreh), b: 1, t: 0.9, h: 1.95, kw: g.kw, v: g.m3h / 3600, bauart: 'Umluftgerät' }));
  const platten = [];
  if (umluft.length) for (const q of racks) {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r];
    const [mx, mz] = [q.x + dx * (q.t / 2 + 0.3), q.z + dz * (q.t / 2 + 0.3)];
    const [hb, ht] = dx ? [0.3, q.b / 2] : [q.b / 2, 0.3];
    platten.push({ x0: mx - hb, x1: mx + hb, z0: mz - ht, z1: mz + ht, r: q.r });
  }

  // Einhausung
  const art = fall.einhausung ?? raum.w.einhausung;
  const kalt = gaenge(w.plan, w).filter(g => g.passt);
  const offene = art === 'kalt' ? kalt : art === 'warm' ? warmgaenge(p, raum) : [];
  if (art !== 'ohne' && raum.reihen.length && !offene.length) meldungen.push(art === 'kalt' ? 'Kein Gang passt für die Kaltgangeinhausung.' : 'Kein Gang passt für die Warmgangeinhausung.');
  const gang = offene.map(g => {
    const quer = [m(g.mitte - g.gang / 2), m(g.mitte + g.gang / 2)];
    const laengs = [m(g.von), m(g.bis)];
    const x = g.laengs === 'x';
    return { art, laengs: g.laengs, reihen: [g.a, g.b], x0: x ? laengs[0] : quer[0], x1: x ? laengs[1] : quer[1], z0: x ? quer[0] : laengs[0], z1: x ? quer[1] : laengs[1], h: m(w.hoehe) };
  });

  // Luftzonen: Reihen, die sich gegenüberstehen, teilen sich die Kaltluft
  const zone = raum.reihen.map((_, i) => i);
  for (const g of gaenge(w.plan, w)) zone[g.b] = zone[g.a];
  for (const q of [...racks, ...kuehler]) q.zone = q.reihe === null ? -1 : zone[q.reihe];

  if (!kuehler.length && !umluft.length && !racks.some(q => q.rueck) && racks.length) meldungen.push('Im Raum steht noch kein Kühler.');
  return {
    raum: { id: raum.id, x0: -m(raum.breite) / 2, x1: m(raum.breite) / 2, z0: -m(raum.tiefe) / 2, z1: m(raum.tiefe) / 2, h: m(raum.hoehe) },
    racks, kuehler, umluft, platten, gaenge: gang, klotz, kreise, fall, zuluft, klasse: raum.klima?.klasse || 'A1', meldungen,
  };
}
const quader = (f, y0, y1) => ({ x0: m(f.x0), x1: m(f.x1), z0: m(f.z0), z1: m(f.z1), y0, y1 });
/** Kurzer Text, der sich nur ändert, wenn sich das Rechenergebnis ändern kann */
export function kennung(a) {
  const s = JSON.stringify(a, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : ['name', 'typName', 'bauart', 'meldungen'].includes(k) ? undefined : v));
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) + 1;
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
