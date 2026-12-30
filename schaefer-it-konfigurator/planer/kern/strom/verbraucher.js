/* =====================================================================
   Verbraucher: alles im Raum, was einen eigenen Abgang in der Unterverteilung braucht
   ---------------------------------------------------------------------
   verbraucherVon(p, raum) → [{
     id, art 'rack' | 'kuehler' | 'kaelte' | 'neben', name, typ,
     wege (0 = kein Anschluss, 1, 2), phasen (1 | 3), ampere (Nennstrom des Steckers oder null),
     watt, wattMax          typische und höchste Aufnahme
     strom, stromMax        A je Phase, wenn alles über einen Anschluss läuft. Schränke: aus der PDU-Rechnung (werkzeug/bau/auslegung.js pduPruefen)
     anteil [a, b]          Anteil der beiden Anschlüsse im Normalbetrieb
     nurA                   W von Geräten mit nur einem Netzteil: fallen mit Weg A aus
     pdu, dosen             Name der PDU, passt sie
     usvKw                  eigene USV im Schrank, hinweis
     zahl [a, b]            Zuleitungen je Weg (fehlt: eine), grenzeKw [a, b] was die Netzteile daran liefern, kwEinWeg bei Ausfall eines Wegs
   }]
   Leistung je Phase und je 16-A-Gruppe rechnet nur auslegung.js. Hier kommt nichts Eigenes dazu.
   ===================================================================== */
import { COSPHI, VOLT } from '../../../werkzeug/bau/auslegung.js';
import { kuehler as kuehlerDaten, kwsLeistung, kaltwassersatz } from '../../../werkzeug/bau/kuehldaten.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { hatPdu } from '../../../werkzeug/bau/raumplan.js';
import { freieObjekte, raumWerte, schrankDaten } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { merken } from '../merken.js';
import { annahmenVon, platzName, schrankVon } from '../modell.js';

/** Außentemperatur, bei der die Kältemaschinen ausgelegt werden (A) */
export const AUSLEGUNG_AUSSEN = 35;
export const ampere = watt => watt / VOLT / COSPHI;
const drei = watt => { const i = ampere(watt) / 3; return [i, i, i]; };
const summe = l => l.reduce((a, x) => a + x, 0);
/** Auf drei Phasen auffüllen; Rundungsreste der PDU-Rechnung ausgleichen */
const alsDrei = (l, watt) => { const v = [l[0] || 0, l[1] || 0, l[2] || 0]; const s = summe(v); return s > 0 ? v.map(x => x * ampere(watt) / s) : v; };

function schrankVerbraucher(id, name, schrank, d) {
  const strom = d.strom;
  const grund = { id, art: 'rack', name, typ: schrank.name, schrank: schrank.id, geraete: d.s.geraete, usvKw: strom?.usvKva ? strom.usvKva : d.s.usv || 0, hinweis: '' };
  const usvModule = d.b.plaetze.filter(q => q.id === 'uv').length;
  if (usvModule) return null;   // USV-Schrank: Teil der Versorgung, kein Verbraucher
  if (hatPdu(d) && d.pdu?.nr) {
    const { bedarf, pdu } = d;
    const eigen = strom?.watt || 0;
    if (!(bedarf.watt + eigen > 0)) return null;
    const zwei = bedarf.wege === 2;
    const aufA = summe(bedarf.geraete.map(g => g.watt * g.seiten[0] / (g.seiten[0] + g.seiten[1])));
    const nurA = summe(bedarf.geraete.filter(g => !g.seiten[1]).map(g => g.watt));
    const a = bedarf.watt > 0 ? aufA / bedarf.watt : 1;
    return {
      ...grund, wege: zwei ? 2 : 1, phasen: pdu.phasen.length === 3 ? 3 : 1, ampere: pdu.ampere, watt: bedarf.watt, wattMax: bedarf.wattMax,
      strom: alsDrei(pdu.phasen, bedarf.watt), stromMax: alsDrei(pdu.hoechst.phasen, bedarf.wattMax), anteil: zwei ? [a, 1 - a] : [1, 0], nurA: zwei ? nurA : 0,
      pdu: pdu.name, passt: pdu.passt, passtMax: pdu.hoechst.passt,
    };
  }
  // Komplettlösungen und OCP: Einspeisung nach Datenblatt, dreiphasig gleich verteilt
  const watt = d.s.watt + (strom?.watt || 0);
  if (!(watt > 0)) return null;
  const phasen = strom?.phasen === 1 ? 1 : 3;
  const i = phasen === 3 ? drei(watt) : [ampere(watt), 0, 0];
  const mit = Boolean(strom?.kw);
  const wege = mit ? Math.min(2, strom.wege || 1) : 1;
  // OCP: jeder Powershelf-Einschub hat eine eigene Zuleitung; Netz A und B teilen sich die Einschübe
  const n = mit ? strom.einspeisungen || wege : 1;
  const zahl = wege === 2 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n, 0];
  const grenzeKw = mit && strom.einspeisungen ? zahl.map(x => strom.kw * x / n) : null;
  return {
    ...grund, wege, phasen, ampere: strom?.ampere || null, watt, wattMax: watt, strom: i, stromMax: i, anteil: [zahl[0] / n, zahl[1] / n], nurA: 0, zahl, grenzeKw, kwEinWeg: strom?.kwEinWeg ?? null,
    pdu: mit ? 'Einspeisung nach Datenblatt' : 'ohne PDU', passt: !mit || watt <= strom.kw * 1000 * 1.001, passtMax: true, hinweis: mit ? '' : 'Geräte eingebaut, aber keine PDU gewählt.',
  };
}

const einKuehler = (id, name, produkt, werte, strom) => {
  const k = produkt.startsWith('sidecooler-') ? kuehlerDaten(produkt, werte) : null;
  const i = strom.phasen === 3 ? drei(strom.watt) : [ampere(strom.watt), 0, 0];
  const wege = strom.wege === 2 ? 2 : 1;
  const l = [{ id, art: 'kuehler', name, typ: planbar(produkt).name, wege, phasen: strom.phasen === 3 ? 3 : 1, ampere: strom.ampere || null, watt: strom.watt, wattMax: strom.watt, strom: i, stromMax: i, anteil: wege === 2 ? [1, 0] : [1, 0], umschalter: wege === 2, nurA: 0, pdu: '', passt: true, passtMax: true, hinweis: '' }];
  // DX: das Außengerät mit dem Verdichter hat eine eigene Zuleitung
  if (k?.art === 'dx' && k.aussenKw) l.push({ id: `${id}-aussen`, art: 'kaelte', name: `Außengerät ${name}`, typ: 'Außengerät DX', wege: 1, phasen: k.aussenPhasen, ampere: 16, watt: k.aussenKw * 1000, wattMax: k.aussenKw * 1000, strom: drei(k.aussenKw * 1000), stromMax: drei(k.aussenKw * 1000), anteil: [1, 0], nurA: 0, pdu: '', passt: true, passtMax: true, hinweis: '' });
  return l;
};

/** Kaltwassersätze: aufgestellte Geräte, sonst die aus der Auslegung (raumplan.js zaehlen) */
export function kaelteanlage(p, raum) {
  const w = raumWerte(p, raum);
  const frei = freieObjekte(p, raum).filter(o => o.produkt === 'kaltwassersatz');
  const k = raumKennzahlen(p, raum);
  if (frei.length) {
    const l = frei.map(o => ({ id: o.objekt.id, name: o.name, daten: kaltwassersatz(o.werte.art === 'inverter' ? o.werte.kwi : o.werte.kw) }));
    return { art: 'kws', geplant: true, liste: l, laufend: Math.max(1, l.length - (l.length > 1 ? 1 : 0)) };
  }
  const { kws } = k.zaehlung;
  const nass = k.kuehler > 0 && w.kuehlerart !== 'dx';
  if (w.kaltwasser === 'haus' && nass) return { art: 'haus', geplant: true, liste: [], laufend: 0 };
  if (nass && kws.n) {
    const id = String(kws.name).replace(/\D/g, '');
    return { art: 'kws', geplant: false, liste: Array.from({ length: kws.n }, (_, i) => ({ id: `kws-${i + 1}`, name: `Kaltwassersatz ${i + 1}`, daten: kaltwassersatz(id) })), laufend: kws.noetig };
  }
  return { art: w.kuehlerart === 'dx' && k.kuehler ? 'dx' : 'ohne', geplant: true, liste: [], laufend: 0 };
}

const gemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const aus = [];
  const w = raumWerte(p, raum);
  for (const reihe of raum.reihen) {
    for (const platz of reihe.plaetze) {
      const name = platzName(raum, reihe, platz);
      if (platz.typ === 'L') continue;
      if (platz.typ === 'K') {
        const produkt = `sidecooler-${w.kuehlerart}`;
        const werte = w.kuehlerart === 'dx' ? { hoehe: w.hoehe, tiefe: w.tiefe, kw: 25 } : { hoehe: w.kuehlerart === 'hpc' ? 2200 : w.hoehe, tiefe: w.tiefe };
        const strom = planbar(produkt)?.strom(werte);
        if (strom?.watt) aus.push(...einKuehler(platz.id, `Kühler ${name}`, produkt, werte, strom));
        continue;
      }
      const schrank = schrankVon(p, platz.typ);
      const v = schrank && schrankVerbraucher(platz.id, name, schrank, schrankDaten(p, schrank));
      if (v) aus.push(v);
    }
  }
  for (const o of freieObjekte(p, raum)) {
    if (o.schrank) {
      const v = schrankVerbraucher(o.objekt.id, o.name, o.schrank, o.daten);
      if (v) aus.push(v);
    } else if (o.produkt !== 'kaltwassersatz') {
      const strom = o.eintrag.strom(o.werte);
      if (strom?.watt > 0) aus.push(...einKuehler(o.objekt.id, o.name, o.produkt, o.werte, strom).map(v => (o.eintrag.gruppe === 'kuehlung' ? v : { ...v, art: v.art === 'kuehler' ? 'neben' : v.art })));
    }
  }
  const kaelte = kaelteanlage(p, raum);
  const k = raumKennzahlen(p, raum);
  const waerme = Math.max(0, k.watt - k.eigenWatt + k.kuehlerWatt) / 1000;
  kaelte.liste.forEach((g, i) => {
    const laeuft = i < kaelte.laufend;
    const punkt = kwsLeistung(g.daten, { aussen: AUSLEGUNG_AUSSEN, vorlauf: raum.strom?.energie.vorlauf ?? 18, kw: waerme / kaelte.laufend });
    const watt = laeuft ? punkt.watt : 0;
    const voll = g.daten.kwEl * 1000;
    aus.push({ id: g.id, art: 'kaelte', name: g.name, typ: `Kaltwassersatz ${g.daten.name}`, wege: 1, phasen: 3, ampere: g.daten.ampere, watt, wattMax: laeuft ? Math.max(watt, voll) : 0, reserve: !laeuft, strom: drei(watt), stromMax: drei(laeuft ? Math.max(watt, voll) : 0), anteil: [1, 0], nurA: 0, pdu: '', passt: true, passtMax: true, hinweis: laeuft ? '' : 'Reservegerät, springt ein, wenn ein anderes ausfällt.' });
  });
  const neben = annahmenVon({ annahmen }).nebenKw * 1000;
  if (neben > 0 && aus.length) aus.push({ id: 'neben', art: 'neben', name: 'Licht und Steckdosen', typ: 'Nebenverbraucher', wege: 1, phasen: 3, ampere: null, watt: neben, wattMax: neben, strom: drei(neben), stromMax: drei(neben), anteil: [1, 0], nurA: 0, pdu: '', passt: true, passtMax: true, hinweis: '' });
  return aus;
}, 3);
export const verbraucherVon = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);
