/* =====================================================================
   Kennzahlen: Summen je Raum und Projekt für Anzeige, Prüfung und Ausgabe
   ---------------------------------------------------------------------
   raumKennzahlen(p, raum) → { racks, geraete, he, heFrei, watt, kw, kg, kuehler, kuehlung (kW), kuehlerWatt, kaeltereserve (kW), usvKw, flaeche (m²), kwJeRack, kwJeM2, pdus, gaenge, schraenke: Map Schrank-ID → Anzahl, zaehlung }
   projektKennzahlen(p, { alle }) summiert die Räume im Angebot
   ===================================================================== */
import { gaenge, lesenRaum, zaehlen } from '../../werkzeug/bau/raumplan.js';
import { kuehlerDaten } from '../../werkzeug/bau/auslegung.js';
import { freieObjekte, raumWerte, schrankDaten } from './bruecke.js';
import { merken } from './merken.js';

const gemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum), l = lesenRaum(w.plan), z = zaehlen(l, w), frei = freieObjekte(p, raum), schrankZahl = new Map();
  for (const q of raum.reihen) for (const t of q.plaetze) if (t.typ !== 'K' && t.typ !== 'L') schrankZahl.set(t.typ, (schrankZahl.get(t.typ) || 0) + 1);
  const k = { racks: z.racks, geraete: z.geraete, he: z.he, heFrei: z.heFrei, watt: z.watt, kg: z.kg, kuehler: z.kuehler, kuehlung: z.kuehlung, kuehlerWatt: z.luefter, usvKw: 0, pdus: z.pdu16 + z.pdu32 };
  for (const o of frei) {
    if (o.daten) {
      schrankZahl.set(o.schrank.id, (schrankZahl.get(o.schrank.id) || 0) + 1);
      k.racks++; k.geraete += o.daten.s.geraete; k.he += o.daten.felder.reduce((a, b) => a + b, 0); k.heFrei += o.daten.frei; k.watt += o.daten.s.watt; k.kg += o.daten.s.kg; k.pdus += Number(o.werte.pdus) || 0;
    }
    const q = o.eintrag.kuehlung(o.werte); if (q?.kw && o.eintrag.gruppe === 'kuehlung') { k.kuehler++; k.kuehlung += q.kw; k.kuehlerWatt += q.watt || 0; }
  }
  for (const s of schraenke) { const n = schrankZahl.get(s.id); if (n) k.usvKw += n * schrankDaten(p, s).b.plaetze.filter(x => x.id === 'uv').length * 25; }
  const flaeche = raum.breite * raum.tiefe / 1e6, kw = k.watt / 1000;
  return { ...k, kw, flaeche, kwJeRack: k.racks ? kw / k.racks : 0, kwJeM2: flaeche ? kw / flaeche : 0, kaeltereserve: k.kuehlung - kw, kuehlerKw: kuehlerDaten(w).kw, gaenge: gaenge(l, w).filter(g => g.passt).length, schraenke: schrankZahl, zaehlung: z };
}, 2);
export const raumKennzahlen = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);

const SUMMEN = ['racks', 'geraete', 'he', 'heFrei', 'watt', 'kw', 'kg', 'kuehler', 'kuehlung', 'kuehlerWatt', 'usvKw', 'flaeche', 'pdus', 'gaenge'];
export function projektKennzahlen(p, { alle = false } = {}) {
  const l = p.raeume.filter(r => alle || r.imAngebot).map(r => raumKennzahlen(p, r)), k = Object.fromEntries(SUMMEN.map(n => [n, l.reduce((a, x) => a + x[n], 0)]));
  return { ...k, raeume: l.length, kwJeRack: k.racks ? k.kw / k.racks : 0, kaeltereserve: k.kuehlung - k.kw };
}
