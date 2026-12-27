/* Planbar: Filialschrank, Micro DC, Mini DC (Aufbau eines Eintrags: ../planbar.js).
   Maße und feste Belegung kommen aus filialPlan() und edgePlan() in ../edge.js, ohne ein 3D-Modell zu rechnen.
   Zusätzlich zu den Feldern in planbar.js: schutzart(v), schall(v) in dB(A), hinweis(v) (was neben oder vor dem Schrank steht) */
import { filialeBauen, filialPlan, edgeBauen, edgePlan, STUFEN, AUSSEN } from '../edge.js';
import { PDU_ARTEN } from '../pdu-arten.js';
import { platzTiefe } from '../belegung.js';
import { KUEHLER } from '../auslegung.js';
import { mass } from '../masse.js';

const ANLEITUNG = 'Bedienungsanleitung Edge Rack/Row (21.12.2023) S. 13–23', SEITEN = 'Produktseiten SCHÄFER IT-Systems';
/** Kühlung je Bauart; der Kühler steht im Gehäuse, die Wärme geht über Wasser nach außen oder (Luft) in den Raum */
const KUEHLUNG = {
  luft: { art: 'luft', m3hLuft: null, m3hWasser: null, watt: null, beleg: `${SEITEN}: Lüftermodule in der Fronttür, bis 2 kW bei 15 K` },
  slot: { art: 'wasser', m3hLuft: 4000, m3hWasser: 1.8, watt: 650, beleg: 'Cooling-Katalog 2026-04 S. 35: Slot-InCooler 10 kW' },
  side: { art: 'wasser', m3hLuft: 5000, m3hWasser: null, watt: null, beleg: 'Cooling-Katalog 2026-04 S. 45: SideCooler Enterprise, Wassermenge anteilig zur Leistung des Systems' },
  dlc: { art: 'wasser', m3hLuft: 5000, m3hWasser: null, watt: null, beleg: `${SEITEN}: SideCooler und InRack DLC` },
};
/** Gewicht ohne Einbauten in kg, nur wo die Anleitung denselben Aufbau nennt: Typ 1 (ein Rack mit Slot-InCooler), Typ 2 (zwei Racks), Typ 4 (vier Racks und SideCooler) */
const GEWICHT = { micro: { 6: 498 }, mini: { 10: 878, 30: 1374 } };
/** Vorsicherung je Aufbau in Ampere (Anleitung) */
const VORSICHERUNG = { micro: { 6: 40, 10: 63 }, mini: { 10: 63, 15: 63, 20: 63, 30: 80 } };

/** Die Haube zählt nicht zur Schranktiefe */
const ueberstand = haube => `Die Lüfterhaube steht ${mass('edge', haube)[2]} mm vor der Fronttür.`;

/** Brandfrüherkennung und Überwachung bringt das System selbst mit */
const OHNE = { xt: 'Für diese Lösung nicht vorgesehen.', xm: 'Für diese Lösung nicht vorgesehen.' };

const edgeEintrag = (art, name) => {
  const stufe = v => STUFEN[art][v.leistung];
  return {
    name, gruppe: 'loesung', aufstellung: 'boden',
    masse: v => edgePlan(v, art).masse,
    felder: v => edgePlan(v, art).felder,
    vorbelegt: v => edgePlan(v, art).vorbelegt,
    ohne: () => OHNE,
    platzTiefe: v => platzTiefe({ tiefe: edgePlan(v, art).einbautiefe }),
    traglast: v => 1800 * edgePlan(v, art).racks,   // Datenblatt iQdata Edge Computing 0090/03.24: 1.800 kg je Rack
    leergewicht: v => GEWICHT[art][v.leistung] ?? null,
    luft: v => (stufe(v).kuehlung === 'luft' ? { vorn: 0.05, hinten: 0.04, seiten: 0, oben: 0, unten: 0, getrennt: false } : { vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: true }),
    kuehlung(v) {
      const S = stufe(v), k = KUEHLUNG[S.kuehlung], n = S.kuehlung === 'slot' ? edgePlan(v, art).racks : 1, mal = x => (x === null ? null : x * n), kw = +v.leistung, hoch = +v.hoehe === 2200;
      const daten = { ...k, kw, m3hLuft: mal(k.m3hLuft), m3hWasser: mal(k.m3hWasser), watt: mal(k.watt), wo: S.kuehlung === 'luft' ? 'raum' : 'rack', aussen: AUSSEN[v.leistung] || null };
      if (S.teile.includes('s')) {
        const nenn = KUEHLER.enterprise[hoch ? 2200 : 2000];
        daten.m3hLuft = hoch ? 6000 : 5000;
        daten.watt = nenn.watt;
        if (S.kuehlung === 'side') daten.m3hWasser = Math.round(nenn.m3h * kw / nenn.kw * 10) / 10;
      }
      return daten;
    },
    strom(v) {
      const S = stufe(v), eigen = this.kuehlung(v).watt || 0;
      return { watt: eigen, kw: +v.leistung, phasen: S.phasen, ampere: VORSICHERUNG[art][v.leistung] ?? null, wege: 2, usvKva: v.usv === 'nein' ? 0 : S.kva, minuten: v.usv === 'nein' ? 0 : S.minuten, pdu: PDU_ARTEN[v.pdu] ? v.pdu : null, beleg: `${ANLEITUNG}; ${SEITEN}` };
    },
    schutzart: v => (stufe(v).kuehlung === 'luft' ? null : 'IP54'),   // Datenblatt 0090/03.24; beim Micro DC 2 mit Lüftermodulen nicht genannt
    schall: v => (art === 'mini' && v.leistung === '30' ? 70 : 82),   // Anleitung: höchstens 82 dB(A), vier Racks höchstens 70 dB(A)
    hinweis(v) {
      if (stufe(v).kuehlung === 'luft') return ueberstand('haube');
      return stufe(v).kuehlung === 'dlc' && v.usv !== 'nein' ? 'Die USV mit 50 kVA steht als eigenes Gerät neben dem Schrank.' : '';
    },
    // Außeneinheit und USV-Standgerät gehören nicht zur Grundfläche und werden im Raum nicht mitgezeichnet
    bauen: (v, { grob = false, tueren = 0 } = {}) => edgeBauen({ ...v, aussen: 'nein', nurSystem: true }, art, { grob, tueren }),
  };
};

export const EDGE = {
  filialschrank: {
    name: 'Filialschrank', gruppe: 'loesung', aufstellung: 'boden',
    masse: v => filialPlan(v).masse,
    felder: v => filialPlan(v).felder,
    vorbelegt: v => filialPlan(v).vorbelegt,
    ohne: () => OHNE,
    platzTiefe: v => platzTiefe(v),
    traglast: () => 1800,   // IS-1 Rahmen, Rack-Katalog S. 16
    luft: v => (v.tuer === 'glas' ? { vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: false } : { vorn: 0.03, hinten: 0, seiten: 0.06, oben: 0, unten: 0, getrennt: false }),
    // Produktseite: bis 1,5 kW ohne Kühlgerät. Filterlüfter 7680500: 250 m³/h, 45 W, 52 dB(A) (Cooling-Katalog)
    kuehlung: v => ({ kw: 1.5, art: 'luft', m3hLuft: v.tuer === 'glas' ? null : 250, m3hWasser: null, watt: v.tuer === 'glas' ? 0 : 45, wo: 'raum', beleg: 'Produktseite IT-Schrank für Filialen: bis 1,5 kW passiv; Filterlüfter 7680500' }),
    strom: v => ({ watt: v.tuer === 'glas' ? 0 : 45, kw: null, phasen: +v.pdus ? (PDU_ARTEN[v.pdu]?.phasen3 ? 3 : 1) : 1, ampere: null, wege: +v.pdus || 1, pdu: +v.pdus ? v.pdu : null }),
    schutzart: v => (v.schutzart === '54' ? 'IP54' : 'IP20'),
    schall: v => (v.tuer === 'glas' ? null : 52),
    hinweis: v => (v.tuer === 'glas' ? '' : ueberstand('haubeKlein')),
    // Die Palette steht vorn über: für die Planung mittig um den Nullpunkt gerückt
    bauen(v, { grob = false, tueren = 0 } = {}) {
      const b = filialeBauen(v, { grob, tueren }), vor = filialPlan(v).vor / 2;
      if (vor) { for (const g of b.wurzel.kinder) g.pos = [g.pos[0], g.pos[1], g.pos[2] - vor]; b.innen = null; }
      return b;
    },
  },
  'micro-dc': edgeEintrag('micro', 'Micro DC'),
  'mini-dc': edgeEintrag('mini', 'Mini DC'),
};
