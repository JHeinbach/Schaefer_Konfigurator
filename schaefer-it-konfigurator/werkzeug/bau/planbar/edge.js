/* Planbar: Filialschrank, Micro DC, Mini DC (Aufbau eines Eintrags: ../planbar.js).
   Maße und feste Belegung kommen aus filialPlan() und edgePlan() in ../edge.js, ohne ein 3D-Modell zu rechnen.
   Zusätzlich zu den Feldern in planbar.js: schutzart(v), schall(v) in dB(A), hinweis(v) (was neben, vor oder unter dem Schrank zu beachten ist) */
import { filialeBauen, filialPlan, edgeBauen, edgePlan, STUFEN, AUSSEN } from '../edge.js';
import { PDU_ARTEN } from '../pdu-arten.js';
import { platzTiefe } from '../belegung.js';
import { kuehler } from '../kuehldaten.js';
import { mass } from '../masse.js';

const ANLEITUNG = 'Bedienungsanleitung Edge Rack/Row (21.12.2023) S. 13–23', SEITEN = 'Produktseiten SCHÄFER IT-Systems';
/** Slot-InCooler: Nennwerte je Gerät aus kuehldaten.js (Cooling-Katalog S. 35, 7 kW bei 18/24 °C) */
const SLOT = kuehler('slot-incooler', {});
/** Filterlüfter 250 × 250 mm des Filialschranks */
const LUEFTER = kuehler('filterluefter', { groesse: 'gross' });
/** Eigenverbrauch des InRack DLC, höchstens (Cooling-Katalog S. 61) */
const DLC_WATT = 2000;
/** Kühlung je Bauart; der Kühler steht im Gehäuse, die Wärme geht über Wasser nach außen oder (Luft) in den Raum */
const KUEHLUNG = {
  luft: { art: 'luft', m3hLuft: null, m3hWasser: null, watt: null, beleg: `${SEITEN}: Lüftermodule in der Fronttür, bis 2 kW bei 15 K` },
  slot: { art: 'wasser', m3hLuft: SLOT.m3hLuft, m3hWasser: SLOT.m3h, watt: SLOT.watt, beleg: 'Cooling-Katalog S. 35: Slot-InCooler, je Rack 7 kW bei Wasser 18/24 °C' },
  side: { art: 'wasser', beleg: 'Cooling-Katalog S. 41: SideCooler Enterprise, Wassermenge anteilig zur Leistung des Systems' },
  dlc: { art: 'wasser', m3hWasser: null, beleg: `${SEITEN}: SideCooler und InRack DLC, Wassermenge nicht veröffentlicht. Eigenverbrauch: Cooling-Katalog S. 41 und 61` },
};
/** Gewicht ohne Einbauten in kg, nur wo die Anleitung S. 14 denselben Aufbau nennt: Typ 4 (vier Racks, SideCooler, USV 30 kVA).
    Typ 1 (498 kg) und Typ 2 (878 kg) haben größere USV-Anlagen als Micro DC 6 und Mini DC 10 und gelten dafür nicht */
const GEWICHT = { mini: { 30: 1374 } };
/** Traglast je Rack in kg (Datenblatt iQdata Edge Computing 0090/03.24) und eines Sockelgestells samt Schrank (Flyer 0244/06.26) */
const TRAGLAST = 1800;
const TRAGLAST_GESTELL = 2000;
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
    traglast: v => TRAGLAST * edgePlan(v, art).racks,
    leergewicht: v => GEWICHT[art]?.[v.leistung] ?? null,
    luft: v => (stufe(v).kuehlung === 'luft' ? { vorn: 0.05, hinten: 0.04, seiten: 0, oben: 0, unten: 0, getrennt: false } : { vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: true }),
    kuehlung(v) {
      const S = stufe(v), k = KUEHLUNG[S.kuehlung], kw = +v.leistung;
      const daten = { ...k, kw, wo: S.kuehlung === 'luft' ? 'raum' : 'rack', aussen: AUSSEN[v.leistung] || null };
      if (S.kuehlung === 'slot') {
        const racks = edgePlan(v, art).racks;
        for (const feld of ['m3hLuft', 'm3hWasser', 'watt']) daten[feld] = k[feld] * racks;
      }
      if (S.teile.includes('s')) {
        const nenn = kuehler('sidecooler-enterprise', { hoehe: v.hoehe, tiefe: v.tiefe });
        daten.m3hLuft = nenn.m3hLuft;
        daten.watt = nenn.watt + (S.kuehlung === 'dlc' ? DLC_WATT : 0);
        if (S.kuehlung === 'side') daten.m3hWasser = Math.round(nenn.m3h * kw / nenn.kwNenn * 10) / 10;
      }
      return daten;
    },
    strom(v) {
      const S = stufe(v), eigen = this.kuehlung(v).watt || 0;
      return { watt: eigen, kw: +v.leistung, phasen: S.phasen, ampere: VORSICHERUNG[art][v.leistung] ?? null, wege: 2, usvKva: v.usv === 'nein' ? 0 : S.kva, minuten: v.usv === 'nein' ? 0 : S.minuten, minutenBei: v.usv === 'nein' ? 0 : S.kva * S.cosphi, pdu: PDU_ARTEN[v.pdu] ? v.pdu : null, beleg: `${ANLEITUNG}; ${SEITEN}` };
    },
    schutzart: v => (stufe(v).kuehlung === 'luft' ? null : 'IP54'),   // Datenblatt 0090/03.24; beim Micro DC 2 mit Lüftermodulen nicht genannt
    schall: v => (['luft', 'dlc'].includes(stufe(v).kuehlung) ? null : art === 'mini' && v.leistung === '30' ? 70 : 82),   // Anleitung S. 13 und 14: höchstens 82 dB(A), vier Racks höchstens 70 dB(A); für 2 und 50 kW nicht genannt
    hinweis(v) {
      const S = stufe(v), l = [];
      if (S.kuehlung === 'luft') l.push(ueberstand('haube'));
      if (S.kuehlung === 'dlc') {
        if (v.usv !== 'nein') l.push('Die USV mit 50 kVA steht als eigenes Gerät neben dem Schrank.');
        l.push('Zahl und Typ der PDUs für 50 kW klärt SCHÄFER.');
      }
      if (String(v.sockel)[0] === 'g') l.push(`Das Sockelgestell trägt je Schrank höchstens ${TRAGLAST_GESTELL.toLocaleString('de-DE')} kg, Schrank und Geräte zusammen.`);
      return l.join(' ');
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
    traglast: () => TRAGLAST,   // IS-1 Rahmen, Rack-Katalog S. 16
    luft: v => (v.tuer === 'glas' ? { vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: false } : { vorn: 0.03, hinten: 0, seiten: 0.06, oben: 0, unten: 0, getrennt: false }),
    // Flyer 0141/03.21: „passive Klimatisierungslösung über drehzahlgeregelte Ventilatoren mit Filtern“. Die 1,5 kW der Produktseite setzen also den Filterlüfter voraus,
    // mit Glastür gibt es deshalb keinen belegten Wert. Luftmenge des Filterlüfters 7680500 freiblasend
    kuehlung: v => (v.tuer === 'glas' ? null : { kw: 1.5, art: 'luft', m3hLuft: LUEFTER.m3hLuft, m3hWasser: null, watt: LUEFTER.watt, wo: 'raum', beleg: 'Produktseite IT-Schrank für Filialen: bis 1,5 kW mit Filterlüfter; Datenblatt Filterlüfter 7680500, 250 m³/h freiblasend' }),
    strom: v => ({ watt: v.tuer === 'glas' ? 0 : LUEFTER.watt, kw: null, phasen: +v.pdus ? (PDU_ARTEN[v.pdu]?.phasen3 ? 3 : 1) : 1, ampere: null, wege: +v.pdus || 1, pdu: +v.pdus ? v.pdu : null }),
    schutzart: v => (v.schutzart === '54' ? 'IP54' : 'IP20'),
    schall: v => (v.tuer === 'glas' ? null : LUEFTER.schallVoll),
    hinweis: v => (v.tuer === 'glas' ? 'Ohne Lüfter ist keine Kühlleistung belegt. Bitte anfragen.' : ueberstand('haubeKlein')),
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
