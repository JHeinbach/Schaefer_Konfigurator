/* =====================================================================
   Planbar: SideCooler, BackCooler, Slot-InCooler, ProtectaCool, Kaltwassersatz, Einhausung (Aufbau eines Eintrags: ../planbar.js)
   ---------------------------------------------------------------------
   Alle Leistungsdaten kommen aus ../kuehldaten.js. Zusätzlich zum üblichen Eintrag:
     kuehlung(v).richtung    Seiten, zu denen kalte Luft ausbläst: 'vorn' | 'hinten' | 'links' | 'rechts' (Merkmal blasen: links | rechts | beide)
     kuehlung(v).ansaug      Seiten, an denen warme Luft ansaugt
     kuehlung(v).oeffnungen  Rechtecke in Produkt-Koordinaten für die Klimasimulation
     kaeltemaschine(v)       nur Kaltwassersatz: Kälteleistung, Wasser, Stromaufnahme
     wartung(v)              { vorn, hinten, seiten } in mm oder null, wenn der Hersteller nichts nennt
   BackCooler und Slot-InCooler gehören an ein Rack: Der Planer setzt ansicht = 'einzeln', damit das Rack nicht doppelt entsteht.
   ===================================================================== */
import { sideBauen, backBauen, slotBauen, sideMasse, backMasse, slotMasse } from '../kuehler-produkt.js';
import { protectaBauen, kwsBauen, kwsMasse } from '../fluessig-produkt.js';
import { einhausung, einhausungMasse } from '../einhausung.js';
import { kuehler, kaltwassersatz } from '../kuehldaten.js';

/** Freie Fläche der Lochtür im Verhältnis zur Schrankfläche: Tür 135 von 300 mm breit gelocht, davon 81 % frei (Rack-Katalog S. 18, 19 und 25) */
const FREI = 0.81;
const TUER = FREI * 135 / 300;
/** Seitliche Öffnungen des SideCoolers: Ausblasfenster und Ansaugschlitz im Verhältnis zur Seitenfläche */
const seitenAnteil = k => {
  const flaeche = k.oeffnungen.filter(o => ['links', 'rechts'].includes(o.seite)).reduce((s, o) => s + o.b * o.h, 0);
  return flaeche / 2;
};
const belegVon = (k, ...namen) => {
  const zeilen = namen.map(n => k.belege[n]).filter(Boolean).map(([klasse, text]) => `${klasse}: ${text}`);
  return [...new Set(zeilen)].join(' · ') || null;
};
const seiten = (k, art) => [...new Set(k.oeffnungen.filter(o => o.art === art).map(o => o.seite))];

function kuehlungAus(k) {
  return {
    kw: k.kw35 ? Math.min(k.kw, k.kw35) : k.kw,
    art: k.art,
    m3hLuft: k.m3hLuft,
    m3hWasser: k.m3h ?? null,
    watt: k.watt,
    wo: k.kreis,
    richtung: seiten(k, 'aus'),
    ansaug: seiten(k, 'an'),
    oeffnungen: k.oeffnungen,
    beleg: belegVon(k, k.kw35 ? 'kw35' : 'kw', 'm3hLuft', 'watt'),
  };
}
const stromAus = (k, v = {}) => (k.watt ? { watt: k.watt, kw: k.volt * k.ampere * (k.phasen === 3 ? Math.sqrt(3) : 1) / 1000, phasen: k.phasen, ampere: k.ampere, wege: v.netz === 'ja' ? 2 : 1 } : null);

const side = (id, art, name) => ({
  name,
  gruppe: 'kuehlung',
  aufstellung: 'boden',
  reihe: true,
  masse: sideMasse,
  luft(v) {
    const k = kuehler(id, v);
    const m = sideMasse(v);
    const auf = v.bauform || 'O';
    return { vorn: 'OH'.includes(auf) ? TUER : 0, hinten: 'OY'.includes(auf) ? TUER : 0, seiten: Math.min(1, seitenAnteil(k) / (m.hoehe * m.tiefe)), oben: 0, unten: 0, getrennt: true };
  },
  kuehlung: v => kuehlungAus(kuehler(id, v)),
  strom: v => stromAus(kuehler(id, v), v),
  leergewicht: v => kuehler(id, v).gewicht,
  bauen: (v, wie) => sideBauen(v, art, wie),
});

export const KUEHLUNG = {
  'sidecooler-enterprise': side('sidecooler-enterprise', 'enterprise', 'SideCooler Enterprise'),
  'sidecooler-hpc': side('sidecooler-hpc', 'hpc', 'SideCooler HPC'),
  'sidecooler-dx': side('sidecooler-dx', 'dx', 'SideCooler DX'),
  backcooler: {
    name: 'BackCooler',
    gruppe: 'kuehlung',
    aufstellung: 'rack',
    masse: backMasse,
    // Der Wärmeübertrager liegt hinten im ganzen Luftstrom des Racks
    luft: v => ({ vorn: v.ansicht === 'rack' ? FREI : 1, hinten: FREI, seiten: 0, oben: 0, unten: 0, getrennt: true }),
    kuehlung: v => kuehlungAus(kuehler('backcooler', v)),
    strom: v => stromAus(kuehler('backcooler', v)),
    leergewicht: v => kuehler('backcooler', v).gewicht,
    bauen: backBauen,
  },
  'slot-incooler': {
    name: 'Slot-InCooler',
    gruppe: 'kuehlung',
    aufstellung: 'rack',
    masse: slotMasse,
    luft: () => ({ vorn: 0.35, hinten: 0, seiten: 0.05, oben: 0, unten: 0, getrennt: true }),
    kuehlung: v => kuehlungAus(kuehler('slot-incooler', v)),
    strom: v => stromAus(kuehler('slot-incooler', v)),
    leergewicht: v => kuehler('slot-incooler', v).gewicht ?? null,
    bauen: slotBauen,
  },
  protectacool: { name: 'ProtectaCool Rack', gruppe: 'loesung', masse: () => ({ breite: 800, hoehe: 2000, tiefe: 1000 }), bauen: (v, wie) => protectaBauen(v, wie) },
  kaltwassersatz: {
    name: 'Kaltwassersatz',
    gruppe: 'wasser',
    aufstellung: 'aussen',
    masse: kwsMasse,
    kaeltemaschine(v) {
      const k = kaltwassersatz(v.art === 'inverter' ? v.kwi : v.kw);
      return { id: k.id, kw: k.kw, wasserEin: k.ein, wasserAus: k.aus, m3hWasser: k.m3h, watt: k.kwEl * 1000, aussen: k.aussen, freieKuehlung: v.art !== 'inverter', beleg: belegVon(k, 'kw', 'kwEl') };
    },
    strom(v) {
      const k = kaltwassersatz(v.art === 'inverter' ? v.kwi : v.kw);
      return { watt: k.kwEl * 1000, kw: k.volt * k.ampere * (k.phasen === 3 ? Math.sqrt(3) : 1) / 1000, phasen: k.phasen, ampere: k.ampere, wege: 1 };
    },
    leergewicht: v => kaltwassersatz(v.art === 'inverter' ? v.kwi : v.kw).gewicht ?? null,
    // Mindestfreiräume der Inverter-Baureihe RVS (Bedienungsanleitung Kaltwassersatz S. 32): eine Seite 1.000, die andere 500, hinten 500, vorn 1.500, bei den zwei größten 3.000. Die Anleitung gehört zu den Vorgängern 7802800 bis 7802830.
    // Für die Geräte mit Freikühlung nennen Katalog, Datenblätter und Produktseite keinen Abstand (geprüft 12/2026)
    wartung: v => (v.art === 'inverter' ? { vorn: +v.kwi >= 22 ? 3000 : 1500, hinten: 500, seiten: 1000 } : null),
    bauen: kwsBauen,
  },
  einhausung: {
    name: 'Einhausung',
    gruppe: 'einhausung',
    aufstellung: 'boden',
    masse: einhausungMasse,
    luft: () => ({ vorn: 0, hinten: 0, seiten: 0, oben: 0, unten: 0, getrennt: true }),
    bauen: (v, wie) => einhausung({ gang: +v.gang, H: +v.hoehe, T: +v.tiefe, B: +v.breite, n: +v.racks, farbe: v.farbe, tuer: v.tuer, enden: v.enden, erhoehung: v.erhoehung, led: v.led === 'ja', reihen: +v.reihen, sockel: +v.sockel }, wie),
  },
};
