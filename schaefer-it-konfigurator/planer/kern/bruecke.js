/* =====================================================================
   Brücke: übersetzt das Datenmodell des Planers in die Werte, mit denen werkzeug/bau/ rechnet und baut
   ---------------------------------------------------------------------
   schrankWerteVon(p, schrank)   alle Merkmale eines Schranks samt Bestückung, wie planbar.bauen() und belegung() sie erwarten
   schrankDaten(p, schrank)      Belegung, Summen, PDU, Maße, Luft und Kühlung eines Schranks (gemerkt)
   raumWerte(p, raum, ansicht)   w für raumBauen(), pruefen(), technik() … (Listen statt Kurztexte)
   freieObjekte(p, raum)         Schränke und Produkte außerhalb der Reihen: [{ objekt, produkt, name, werte, masse, daten }]
   grundflaeche(…)               Rechteck einer gedrehten Grundfläche in Raumkoordinaten
   ===================================================================== */
import { TECHNIK, techVon } from './technik.js';
import { belegung, schreiben, schubladeHe } from '../../werkzeug/bau/belegung.js';
import { PDU_REIHEN, RUECKLUFT, bedarf, kuehlerDaten, pduFuer, pduPruefen } from '../../werkzeug/bau/auslegung.js';
import { kuehler, kuehlleistung } from '../../werkzeug/bau/kuehldaten.js';
import { pduReihe } from '../../werkzeug/bau/raumplan.js';
import { einbetten, planbar } from '../../werkzeug/bau/planbar.js';
import { fertig } from './produkte.js';
import { UMLUFT } from './luft/annahmen.js';
import { geraeteAnmelden } from './geraete.js';
import { merken } from './merken.js';

/** Merkmale, die sich aus der Bestückung ergeben: SCHÄFER-Einbauten sind Artikel und werden im Schrank gezählt */
export function einbauMerkmale(bestueckung, zaehlt = {}, werte = {}) {
  const n = id => bestueckung.filter(e => e.geraet === id).length;
  return { rangier: n('xr'), buerstenblenden: n('xb'), auszugboeden: n('xa'), fachboeden: n('xf'), schublade: n('xs') ? String(schubladeHe({ ...werte, schublade: '' })) : 'ohne', leuchte: n('xl') ? 'ja' : 'nein', brand: n('xt') ? '1' : 'ohne', monitoring: n('xm') ? 'ja' : 'nein', blenden: n('x0'), ...Object.fromEntries(Object.entries(zaehlt).map(([id, merkmal]) => [merkmal, n(id)])) };
}
const alsText = bestueckung => schreiben(bestueckung.map(e => ({ he: e.he, id: e.geraet })));

/** Felder (HE je Abteil) eines Schranks nach seinen Merkmalen */
export const felderVon = (produkt, werte) => planbar(produkt)?.felder(werte) || [];

/** Micro DC und Mini DC bringen Überwachung (xm) und Brandfrüherkennung (xt) fest mit: dort gilt das Merkmal des Produkts, nicht die Zahl der eingebauten Geräte */
const festeTeile = (eintrag, werte) => eintrag?.ohne?.(werte) || {};
/** Belegung samt eigener Angaben je Gerät (Name, Leistung, Gewicht) */
function belegungMit(schrank, werte) {
  // Feste Überwachung und Brandfrüherkennung stehen schon in vorbelegt(), wie planVon() in edge.js
  const eintrag = planbar(schrank.produkt), fest = festeTeile(eintrag, werte), w = { ...werte, ...(fest.xm ? { monitoring: 'nein' } : {}), ...(fest.xt ? { brand: 'ohne' } : {}) };
  const b = eintrag.belegung ? eintrag.belegung(w, TECHNIK) : belegung({ ...w, platzTiefe: eintrag.platzTiefe(w) }, eintrag.felder(w), eintrag.vorbelegt(werte));
  const je = new Map(schrank.bestueckung.map(e => [`${e.he}|${e.geraet}`, e]));
  return { ...b, plaetze: b.plaetze.map(q => ({ ...q, einbau: je.get(`${q.he}|${q.id}`) || null })) };
}
const wattVon = q => q.einbau?.watt ?? techVon(q.id)?.watt ?? 0;
const kgVon = q => q.einbau?.kg ?? techVon(q.id)?.kg ?? 0;
/** Bedarf an den PDUs mit eigenen Leistungsangaben */
const bedarfMit = (plaetze, pdus) => bedarf(plaetze, { wege: String(pdus) === '1' ? 1 : 2, watt: wattVon, hoechst: (q, t) => q.einbau?.watt ?? t.wattMax ?? t.watt });

/** Werte eines Schranks; geraete = Liste der eigenen Geräte (nur für die Merkregel: ändert sie sich, wird neu gerechnet) */
const werteGemerkt = merken((schrank, geraete) => {
  void geraete;
  const e = planbar(schrank.produkt), w = fertig(schrank.produkt, schrank.werte), v = { ...w, ...einbauMerkmale(schrank.bestueckung, e?.zaehlt, w), bestueckung: alsText(schrank.bestueckung) };
  const fest = festeTeile(e, w); if (fest.xm) v.monitoring = w.monitoring; if (fest.xt) v.brand = w.brand;
  if (!felderVon(schrank.produkt, v).length) return v;
  const b = belegungMit(schrank, { ...v, blenden: v.blenden }), reihe = v.pdus && v.pdus !== '0' ? pduReihe(v.pduart) : null;
  if (schrank.auto.pdu && reihe) v.pduart = pduFuer(reihe, bedarfMit(b.plaetze, v.pdus)).nr;
  if (schrank.auto.blenden && v.schottung === 'ja') v.blenden += b.frei;
  return v;
});
export const schrankWerteVon = (p, schrank) => { geraeteAnmelden(p.geraete); return werteGemerkt(schrank, p.geraete); };

const datenGemerkt = merken((schrank, geraete, p) => {
  const e = planbar(schrank.produkt), v = schrankWerteVon(p, schrank);
  return { ...datenAus(schrank, v), v, eintrag: e, masse: e.masse(v), felder: e.felder(v), einheit: e.einheit, vorbelegt: e.vorbelegt(v), platzTiefe: e.platzTiefe(v), traglast: e.traglast(v), leergewicht: e.leergewicht(v), luft: e.luft(v), kuehlung: e.kuehlung(v), strom: e.strom(v) };
}, 1);
/** Belegung, Summen und PDU: { b, s: { geraete, he, kg, watt, usv }, pdu, frei, blenden } */
function datenAus(schrank, v) {
  const b = belegungMit(schrank, v), s = { geraete: 0, he: 0, kg: 0, watt: 0, usv: 0 };
  for (const q of b.plaetze) {
    s.he += q.hoehe;
    const t = techVon(q.id); if (!t) continue;
    s.geraete++; s.kg += kgVon(q); s.watt += wattVon(q); s.usv += t.usv || 0;
  }
  const d = bedarfMit(b.plaetze, v.pdus), blenden = b.plaetze.filter(q => q.id === 'x0').length;
  return { b, s, bedarf: d, pdu: pduReihe(v.pduart) ? pduPruefen(v.pduart, d) : { ...pduFuer('eingang', d), nr: null }, frei: b.frei + blenden, blenden };
}
export const schrankDaten = (p, schrank) => { geraeteAnmelden(p.geraete); return datenGemerkt(schrank, p.geraete, p); };

/* ---------- Raum ---------- */
/** Umrechteck einer Grundfläche b × t, um dreh Grad gedreht, Mitte x, z */
export function grundflaeche({ x, z, dreh = 0 }, { breite, tiefe }) {
  const w = dreh * Math.PI / 180, c = Math.abs(Math.cos(w)), s = Math.abs(Math.sin(w)), hb = (breite * c + tiefe * s) / 2, ht = (breite * s + tiefe * c) / 2;
  return { x0: x - hb, x1: x + hb, z0: z - ht, z1: z + ht };
}
/** Schränke und Produkte, die frei im Raum stehen */
const freiGemerkt = merken((raum, schraenke, geraete, p) => raum.objekte.flatMap(objekt => {
  if (objekt.art === 'schrank') {
    const schrank = schraenke.find(s => s.id === objekt.schrank); if (!schrank) return [];
    const daten = schrankDaten(p, schrank);
    return [{ objekt, schrank, produkt: schrank.produkt, name: objekt.name || schrank.name, werte: { ...daten.v, verkabelung: raum.w.verkabelung }, masse: daten.masse, daten, eintrag: daten.eintrag }];
  }
  if (objekt.art === 'produkt') {
    const eintrag = planbar(objekt.produkt), werte = fertig(objekt.produkt, objekt.werte);
    return [{ objekt, schrank: null, produkt: objekt.produkt, name: objekt.name || eintrag.name, werte, masse: eintrag.masse(werte), daten: null, eintrag }];
  }
  return [];
}), 2);
export const freieObjekte = (p, raum) => freiGemerkt(raum, p.schraenke, p.geraete, p);

/** Schranktypen, wie raumplan.js sie liest */
const typenGemerkt = merken((schraenke, geraete, p) => Object.fromEntries(schraenke.map(s => {
  const d = schrankDaten(p, s), is1 = s.produkt === 'is1-rack', je = new Map();
  return [s.id, {
    name: s.name, farbe: s.farbe, produkt: s.produkt, werte: d.v, auto: { pdu: false, blenden: false },
    /** Mit Zusatzgeräten (TITANUS, RMS) rutscht nur wenig: dafür einmal neu rechnen */
    daten: (zusatz = {}) => { const key = JSON.stringify(zusatz); if (!je.has(key)) je.set(key, key === '{}' ? d : { ...d, ...datenAus(s, { ...d.v, ...zusatz }), v: { ...d.v, ...zusatz } }); return je.get(key); },
    ...(is1 ? {} : { setzen: (b, { pos, in: ziel, tueren }) => einbetten(b, s.produkt, d.v, { pos, in: ziel, grob: true, tueren }) }),
  }];
})), 1);
export const typenVon = p => typenGemerkt(p.schraenke, p.geraete, p);

const haeufigste = (l, sonst) => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? sonst; };
/** Schottung gilt im Raum nur, wenn alle IS-1 der Reihen Schottsets haben */
const schottVon = (racks, sonst) => { const l = racks.filter(v => v.schottung !== undefined); return l.length ? (l.every(v => v.schottung === 'ja') ? 'ja' : 'nein') : sonst; };
/** Kühlleistung eines frei stehenden Kühlers bei der Rückluft, mit der geplant wird (kW) */
export function kuehlerPlanKw(o) {
  if (o.eintrag.gruppe !== 'kuehlung') return 0;
  if (o.produkt.startsWith('sidecooler-')) { const art = o.produkt.slice(11); if (art !== 'dx') return kuehlerDaten({ kuehlerart: art, hoehe: o.werte.hoehe, tiefe: o.werte.tiefe }).kwPlan * Math.min(1, kuehler(o.produkt, o.werte).m3hLuft / kuehler(o.produkt, o.werte).m3hLuftNenn); }
  const k = kuehler(o.produkt, o.werte); return !k ? 0 : k.art === 'wasser' ? Math.min(k.kwNenn, kuehlleistung(k, { luftEin: RUECKLUFT }).kw) : k.kw || 0;
}
/** Schrank mit eigenem Kühlkreis: seine Wärme kommt nicht in den Raum */
export const kuehltSelbst = daten => Boolean(daten?.kuehlung?.kw) && daten.kuehlung.wo === 'rack';
const fremdVon = (raum, frei) => ({
  watt: frei.reduce((a, o) => a + (o.daten && !kuehltSelbst(o.daten) ? o.daten.s.watt : 0), 0),
  kuehler: [...frei.map(kuehlerPlanKw).filter(kw => kw > 0), ...(raum.klima?.geraete || []).map(g => g.kw)],
});
const raumGemerkt = merken((raum, schraenke, geraete, p) => {
  const typen = typenVon(p), racks = raum.reihen.flatMap(q => q.plaetze).map(t => typen[t.typ]?.werte).filter(Boolean), w = raum.w;
  const plan = raum.reihen.map(q => ({ id: q.id, x: q.x / 100, z: q.z / 100, r: q.r, plaetze: q.plaetze.map(t => t.typ) }));
  const objekte = [
    ...raum.objekte.filter(o => o.art === 'tuer').map(o => ({ id: o.id, art: 'T', a: o.wand, b: o.pos / 100, weite: o.breite, fest: true })),
    ...raum.objekte.filter(o => o.art === 'saeule' || o.art === 'block').map(o => { const f = grundflaeche(o, o); return { id: o.id, art: 'S', a: (f.x0 + f.x1) / 200, b: (f.z0 + f.z1) / 200, breite: f.x1 - f.x0, tiefe: f.z1 - f.z0, hoehe: o.hoehe, name: o.name || (o.art === 'block' ? 'Gesperrte Fläche' : ''), fest: true }; }),
    ...freieObjekte(p, raum).filter(o => o.eintrag.aufstellung !== 'wand' || !(o.objekt.y > 1800)).map(o => { const f = grundflaeche(o.objekt, o.masse); return { id: o.objekt.id, art: 'S', a: (f.x0 + f.x1) / 200, b: (f.z0 + f.z1) / 200, breite: f.x1 - f.x0, tiefe: f.z1 - f.z0, name: o.name, unsichtbar: true, fest: true }; }),
    ...(raum.klima?.geraete || []).map(g => { const f = grundflaeche(g, UMLUFT); return { id: g.id, art: 'S', a: (f.x0 + f.x1) / 200, b: (f.z0 + f.z1) / 200, breite: f.x1 - f.x0, tiefe: f.z1 - f.z0, hoehe: UMLUFT.hoehe, name: g.name || 'Umluftgerät', fest: true }; }),
  ];
  return {
    ...w, raumbreite: raum.breite, raumtiefe: raum.tiefe, raumhoehe: String(raum.hoehe), doppelboden: String(raum.doppelboden), breite: haeufigste(racks.map(v => v.breite), '800'), fuehrung: haeufigste(racks.map(v => v.kabel).filter(Boolean), 'manager'),
    schottung: schottVon(racks, w.schottung), fremd: fremdVon(raum, freieObjekte(p, raum)),
    pduart: 'eingang', schloss: 'griff', gang: '1200', plan, objekte, typen, waende: 'ja', ansicht: 'zu', luft: 'nein', bodenbild: 'zu',
  };
}, 2);
/** ansicht: { waende, ansicht: 'zu' | 'auf' | 'ohne', luft, bodenbild: 'zu' | 'auf' } und jede technische Einstellung zum Ausblenden (z. B. trasse: 'ohne') */
export const raumWerte = (p, raum, ansicht = null) => { geraeteAnmelden(p.geraete); const w = raumGemerkt(raum, p.schraenke, p.geraete, p); return ansicht ? { ...w, ...ansicht } : w; };
/** Nur zur Auswahl in der Oberfläche */
export const PDU_BAUREIHEN = Object.keys(PDU_REIHEN);
