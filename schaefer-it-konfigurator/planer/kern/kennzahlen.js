/* =====================================================================
   Kennzahlen: Summen je Raum und Projekt für Anzeige, Prüfung und Ausgabe
   ---------------------------------------------------------------------
   kuehlung = Kühler im Raum bei 38 °C Rückluft; eigenKw, eigenWatt = Schränke mit eigenem Kühlkreis, sie zählen nicht zur Last des Raums
   kw = IT-Last ohne die Verluste der USV-Anlagen (usvWatt). watt = gesamte Wärme aller Geräte samt USV: danach richtet sich die Kühlung
   raumKennzahlen(p, raum) → { racks, geraete, he, heFrei, watt, usvWatt, kw, kg, kuehler, kuehlung (kW), kuehlerWatt, kaeltereserve (kW), usvKw, flaeche (m²), kwJeRack, kwJeM2, pdus, gaenge, schraenke: Map Schrank-ID → Anzahl, zaehlung }
   projektKennzahlen(p, { alle }) summiert die Räume im Angebot
   ===================================================================== */
import { gaenge, lesenRaum, zaehlen } from '../../werkzeug/bau/raumplan.js';
import { TECHNIK } from '../../werkzeug/bau/technik.js';
import { kuehlerDaten } from '../../werkzeug/bau/auslegung.js';
import { freieObjekte, kuehlerPlanKw, kuehltSelbst, raumWerte, schrankDaten } from './bruecke.js';
import { formVon } from './raumform.js';
import { merken } from './merken.js';

/** Verlustwärme fest angeschlossener USV-Anlagen und Netzumschalter in einem Schrank (W), wie `bedarf` in auslegung.js: ohne eigenes Netzteil, also Teil der Versorgung */
const usvVerlust = d => d.b.plaetze.reduce((a, q) => { const t = TECHNIK[q.id]; return a + (t?.gruppe === 'strom' && !t.netzteile ? t.watt : 0); }, 0);

/** PDUs eines frei stehenden Schranks: nach Merkmal, bei Micro DC und Mini DC fest zwei je Rack */
const pduZahl = d => (d.v.pdus == null ? (d.v.pdu ? 2 * d.felder.length : 0) : Number(d.v.pdus) || 0);

const gemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum), l = lesenRaum(w.plan), z = zaehlen(l, w), frei = freieObjekte(p, raum), schrankZahl = new Map();
  for (const q of raum.reihen) for (const t of q.plaetze) if (t.typ !== 'K' && t.typ !== 'L') schrankZahl.set(t.typ, (schrankZahl.get(t.typ) || 0) + 1);
  const k = { racks: z.racks, geraete: z.geraete, he: z.he, heFrei: z.heFrei, ouFrei: 0, watt: z.watt, kg: z.kg, kuehler: z.kuehler, kuehlung: z.kuehlung, kuehlerWatt: z.luefter, eigenKw: 0, eigenWatt: 0, usvKw: 0, usvWatt: 0, pdus: z.pdu16 + z.pdu32 };
  for (const o of frei) {
    if (o.daten) {
      schrankZahl.set(o.schrank.id, (schrankZahl.get(o.schrank.id) || 0) + 1);
      k.racks++; k.geraete += o.daten.s.geraete; k.he += o.daten.felder.reduce((a, b) => a + b, 0); k.heFrei += o.daten.frei; k.watt += o.daten.s.watt; k.kg += o.daten.s.kg; k.pdus += pduZahl(o.daten);
    }
    if (kuehltSelbst(o.daten)) { k.eigenKw += o.daten.kuehlung.kw; k.eigenWatt += o.daten.s.watt; }
    const kwPlan = kuehlerPlanKw(o); if (kwPlan) { k.kuehler++; k.kuehlung += kwPlan; k.kuehlerWatt += o.eintrag.kuehlung(o.werte)?.watt || 0; }
  }
  for (const q of raum.reihen) for (const t of q.plaetze) { const s = schraenke.find(x => x.id === t.typ), d = s && schrankDaten(p, s); if (kuehltSelbst(d)) { k.eigenKw += d.kuehlung.kw; k.eigenWatt += d.s.watt; } }
  for (const g of raum.klima?.geraete || []) { k.kuehler++; k.kuehlung += g.kw; }
  // OCP Racks zählen in OpenU, nicht in Höheneinheiten
  for (const s of schraenke) { const n = schrankZahl.get(s.id), d = n && schrankDaten(p, s); if (n && d.eintrag.weite === 21) { k.heFrei -= n * d.frei; k.ouFrei += n * d.frei; } }
  for (const s of schraenke) { const n = schrankZahl.get(s.id); if (n) k.usvKw += n * schrankDaten(p, s).b.plaetze.filter(x => x.id === 'uv').length * 25; }
  for (const s of schraenke) { const n = schrankZahl.get(s.id); if (n) k.usvWatt += n * usvVerlust(schrankDaten(p, s)); }
  const { flaeche } = formVon(raum), kw = (k.watt - k.usvWatt) / 1000;
  return { ...k, kw, flaeche, kwJeRack: k.racks ? kw / k.racks : 0, kwJeM2: flaeche ? kw / flaeche : 0, kaeltereserve: k.kuehlung - (k.watt - k.eigenWatt) / 1000, kuehlerKw: kuehlerDaten(w).kwPlan, gaenge: gaenge(l, w).filter(g => g.passt).length, schraenke: schrankZahl, zaehlung: z };
}, 2);
export const raumKennzahlen = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p);

const SUMMEN = ['racks', 'geraete', 'he', 'heFrei', 'ouFrei', 'watt', 'kw', 'kg', 'kuehler', 'kuehlung', 'kuehlerWatt', 'eigenKw', 'eigenWatt', 'usvKw', 'usvWatt', 'flaeche', 'pdus', 'gaenge'];
export function projektKennzahlen(p, { alle = false } = {}) {
  const l = p.raeume.filter(r => alle || r.imAngebot).map(r => raumKennzahlen(p, r)), k = Object.fromEntries(SUMMEN.map(n => [n, l.reduce((a, x) => a + x[n], 0)]));
  return { ...k, raeume: l.length, kwJeRack: k.racks ? k.kw / k.racks : 0, kaeltereserve: k.kuehlung - (k.watt - k.eigenWatt) / 1000 };
}
