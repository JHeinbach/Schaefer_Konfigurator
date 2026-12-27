/* =====================================================================
   Auslegung: rechnet Strom, Kühlung und Rohrweiten der Planung. Nur Zahlen, kein 3D
   ---------------------------------------------------------------------
   Strom: Jedes Rack hat zwei PDUs an zwei Einspeisungen. Fällt eine aus, trägt die andere alles; deshalb muss EINE PDU für die ganze Last reichen.
   Kühlung: Nennleistungen bei 18/24 °C Wasser aus dem Cooling-Katalog, abhängig von der Bauhöhe.
   Quellen: Cooling-Katalog S. 41 (SideCooler Enterprise), 45 (HPC), 49 (DX), 69 (Kaltwassersätze); Power-Katalog S. 24–27 (iFlex);
   Annahmen: Wirkleistungsfaktor 0,95 · höchstens 1,5 m/s in den Rohren (Richtwert für Hauptverteilungen) · Gewicht und Leistung der IT-Geräte (technik.js)
   Inhalt: einspeisung · bedarf · pduFuer · KUEHLER, kuehlerDaten · KWS, kaltwassersaetze · ROHRE, rohrFuer
   ===================================================================== */
import { TECHNIK } from './technik.js';
import { PDU_ARTEN } from './pdu-arten.js';

export const COSPHI = 0.95, VOLT = 230;
/** Was eine PDU laut Einspeisung tragen kann (kW Wirkleistung) */
export function einspeisung(nr) { const a = PDU_ARTEN[nr], ampere = a.eingang.endsWith('gross') ? 32 : 16, phasen = a.phasen3 ? 3 : 1; return { ampere, phasen, kw: phasen * ampere * VOLT * COSPHI / 1000, name: phasen > 1 ? `3 × ${ampere} A` : `${ampere} A` }; }
/** iFlex-Baureihen: je zwei Größen, 3 × 16 A und 3 × 32 A */
export const PDU_REIHEN = { basic: ['7860112', '7860124'], eingang: ['7860206', '7860208'], schalten: ['7860216', '7860218'], alles: ['7860226', '7860228'], ausgang: ['7860236', '7860238'] };
/** Bedarf einer Bestückung an den PDUs: Leistung in W, Dosen je Seite A und B. Fest angeschlossene Geräte (USV) zählen nicht mit */
export function bedarf(plaetze) {
  const z = { watt: 0, c13: [0, 0], c19: [0, 0] }; for (const { id } of plaetze) { const t = TECHNIK[id]; if (!t?.netzteile) continue; z.watt += t.watt; const d = t.stecker === 'c20' ? z.c19 : z.c13; d[0] += Math.ceil(t.netzteile / 2); d[1] += Math.floor(t.netzteile / 2); } return z;
}
/** Trägt diese PDU den Bedarf allein? Rückgabe: { nr, kw, watt, last (0–1), dosen, passt } */
export function pduPruefen(nr, b) { const e = einspeisung(nr), a = PDU_ARTEN[nr], dosen = a.c13 >= Math.max(...b.c13) && a.c19 >= Math.max(...b.c19); return { nr, ...e, watt: b.watt, last: b.watt / 1000 / e.kw, dosen, passt: dosen && b.watt / 1000 <= e.kw }; }
/** Kleinste passende PDU der Baureihe, sonst die größte mit passt: false */
export function pduFuer(reihe, b) { const l = (PDU_REIHEN[reihe] || PDU_REIHEN.eingang).map(nr => pduPruefen(nr, b)); return l.find(x => x.passt) || l.at(-1); }

/** SideCooler: Nennleistung (kW) und Wasser (m³/h) bei 18/24 °C, Ventilatormodule, Stromaufnahme (W) */
export const KUEHLER = {
  enterprise: { 2000: { kw: 30, m3h: 4.5, module: 5, watt: 850 }, 2200: { kw: 40, m3h: 5.8, module: 6, watt: 1020 } }, hpc: { 2200: { kw: 60, m3h: 8.5, module: 5, watt: 2650 } }, dx: { 2000: { kw: 25, m3h: 0, module: 5, watt: 1050 }, 2200: { kw: 25, m3h: 0, module: 6, watt: 1050 } },
};
export const kuehlerDaten = w => { const a = KUEHLER[w.kuehlerart] || KUEHLER.enterprise; return a[w.hoehe] || Object.values(a)[0]; };

/** Kaltwassersätze mit freier Kühlung, 24/18 °C: Kühlleistung (kW), Bestellnummern Slave (eigenständig) und Master (führt einen Verbund) */
export const KWS = [{ kw: 11.3, slave: 'B7802700', master: 'B7802740', name: '11 kW' }, { kw: 14.9, slave: 'B7802710', master: 'B7802750', name: '15 kW' }, { kw: 26.9, slave: 'B7802720', master: 'B7802760', name: '27 kW' }, { kw: 47, slave: 'B7802730', master: 'B7802770', name: '47 kW' }];
/** Kleinste Größe mit der geringsten Stückzahl; reserve = ein Gerät mehr als nötig. Bei mehreren führt ein Master die übrigen */
export function kaltwassersaetze(kw, reserve = true) { if (!(kw > 0)) return { n: 0, slave: 0, master: 0, art: 0 }; const noetig = Math.ceil(kw / KWS.at(-1).kw), art = KWS.findIndex(k => Math.ceil(kw / k.kw) === noetig), n = noetig + (reserve ? 1 : 0); return { n, noetig, art, ...KWS[art], master: n > 1 ? 1 : 0, slave: n > 1 ? n - 1 : 1, nrMaster: KWS[art].master, nrSlave: KWS[art].slave, einzel: KWS[art].kw, leistung: n * KWS[art].kw }; }

/** Stahlrohre: Nennweite, Außen- und Innendurchmesser, Dämmdicke (mm) */
export const ROHRE = [[32, 42.4, 37.2, 19], [40, 48.3, 43.1, 19], [50, 60.3, 54.5, 25], [65, 76.1, 70.3, 25], [80, 88.9, 82.5, 32], [100, 114.3, 107.1, 32], [125, 139.7, 131.7, 32], [150, 168.3, 159.3, 32], [200, 219.1, 206.5, 32]].map(([dn, da, di, d]) => ({ dn, da, di, daemmung: d, aussen: da + 2 * d }));
export const TEMPO = 1.5, tempo = (m3h, r) => m3h / 3600 / (Math.PI / 4 * (r.di / 1000) ** 2);
/** Kleinstes Rohr, in dem das Wasser höchstens 1,5 m/s schnell fließt */
export const rohrFuer = (m3h, hoechstens = TEMPO) => ROHRE.find(r => tempo(m3h, r) <= hoechstens) || ROHRE.at(-1);
/** Anschluss je Kühler: Anschluss-Set 1 1/2" = DN 40 (Cooling-Katalog S. 41 und 45) */
export const STICH = ROHRE.find(r => r.dn === 40);
