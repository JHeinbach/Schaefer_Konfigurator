/* =====================================================================
   Auslegung: rechnet Strom, Kühlung und Rohrweiten der Planung. Nur Zahlen, kein 3D
   ---------------------------------------------------------------------
   Strom: Jedes Rack hat zwei PDUs an zwei Einspeisungen. Fällt eine aus, trägt die andere alles; deshalb muss EINE PDU für die ganze Last reichen, auf jeder Phase und in jeder 16-A-Gruppe.
   Kühlung: Nennleistungen bei 18/24 °C Wasser aus dem Cooling-Katalog, abhängig von der Bauhöhe; geplant wird mit der Leistung bei 38 °C Rückluft (kwPlan).
   Quellen: Cooling-Katalog S. 41 (SideCooler Enterprise), 45 (HPC), 49 (DX), 69 (Kaltwassersätze); Power-Katalog S. 24–27 (iFlex);
   Annahmen: Wirkleistungsfaktor 0,95 · höchstens 1,5 m/s in den Sammelleitungen (Richtwert für Hauptverteilungen); der Abzweig je Kühler folgt dem Anschluss-Set DN 40, beim HPC sind das 1,6 m/s · Gewicht und Leistung der IT-Geräte (technik.js)
   Inhalt: einspeisung · bedarf · pduPruefen, pduFuer · KUEHLER, kuehlerDaten · KWS, kaltwassersaetze · ROHRE, rohrFuer · zutritt
   ===================================================================== */
import { TECHNIK } from './technik.js';
import { PDU_ARTEN } from './pdu-arten.js';
import { kuehler, kuehlleistung } from './kuehldaten.js';

export const COSPHI = 0.95, VOLT = 230;
/** Was eine PDU laut Einspeisung tragen kann (kW Wirkleistung) */
export function einspeisung(nr) { const a = PDU_ARTEN[nr], ampere = a.eingang.endsWith('gross') ? 32 : 16, phasen = a.phasen3 ? 3 : 1; return { ampere, phasen, kw: phasen * ampere * VOLT * COSPHI / 1000, name: phasen > 1 ? `3 × ${ampere} A` : `${ampere} A` }; }
/** iFlex-Baureihen: je zwei Größen, 3 × 16 A und 3 × 32 A */
export const PDU_REIHEN = { basic: ['7860112', '7860124'], eingang: ['7860206', '7860208'], schalten: ['7860216', '7860218'], alles: ['7860226', '7860228'], ausgang: ['7860236', '7860238'] };
/** Bedarf einer Bestückung an den PDUs: typische und höchste Leistung in W, Stecker je Seite A und B. Fest angeschlossene Geräte (USV) zählen nicht mit.
    wege: Zahl der PDUs. Bei einer PDU stecken alle Netzteile auf Seite A. watt(q, t), hoechst(q, t): eigene Angaben je Gerät */
export function bedarf(plaetze, { wege = 2, watt = (q, t) => t.watt, hoechst = (q, t) => t.wattMax ?? t.watt } = {}) {
  const z = { watt: 0, wattMax: 0, c13: [0, 0], c19: [0, 0], wege, geraete: [] };
  for (const q of plaetze) {
    const t = TECHNIK[q.id]; if (!t?.netzteile) continue;
    const w = watt(q, t), m = Math.max(w, hoechst(q, t)), a = wege === 1 ? t.netzteile : Math.ceil(t.netzteile / 2), typ = t.stecker === 'c20' ? 'c19' : 'c13';
    z.watt += w; z.wattMax += m; z[typ][0] += a; z[typ][1] += t.netzteile - a; z.geraete.push({ typ, watt: w, wattMax: m, seiten: [a, t.netzteile - a] });
  }
  return z;
}
/** Jede Dosengruppe ist mit 16 A abgesichert (Power-Katalog S. 18 und 24–27: 3 × 16 A und 6 × 16 A) */
export const GRUPPE_A = 16;
const ampere = watt => watt / VOLT / COSPHI;
/** Stecker einer Seite auf die Gruppen verteilen: der größte zuerst, immer dorthin, wo Gruppe und Phase danach am wenigsten ausgelastet sind.
    Die andere Seite ist ausgefallen, das Gerät zieht also alles über diese Seite. Rückgabe: { gruppen, phasen in A, last (0–1), wo } */
function verteilen(nr, b, seite, feld) {
  const a = PDU_ARTEN[nr], e = einspeisung(nr), k = a.gruppen, gruppen = new Array(k).fill(0), phasen = new Array(e.phasen).fill(0), phase = i => i % e.phasen, frei = { c13: teilen(a.c13, k), c19: teilen(a.c19, k) };
  const stecker = b.geraete.flatMap(g => (g.seiten[seite] ? new Array(g.seiten[seite]).fill({ typ: g.typ, i: ampere(g[feld] / g.seiten[seite]) }) : [])).sort((x, y) => y.i - x.i);
  for (const s of stecker) {
    const last = i => Math.max((gruppen[i] + s.i) / GRUPPE_A, (phasen[phase(i)] + s.i) / e.ampere) + (gruppen[i] + s.i) * 1e-4;
    let wahl = -1; for (let i = 0; i < k; i++) if (frei[s.typ][i] > 0 && (wahl < 0 || last(i) < last(wahl) - 1e-9)) wahl = i;
    if (wahl < 0) wahl = gruppen.indexOf(Math.min(...gruppen)); else frei[s.typ][wahl]--;
    gruppen[wahl] += s.i; phasen[phase(wahl)] += s.i;
  }
  const g = Math.max(0, ...gruppen) / GRUPPE_A, p = Math.max(0, ...phasen) / e.ampere;
  return { gruppen, phasen, last: Math.max(g, p), wo: p >= g - 1e-9 ? { art: 'phase', nr: phasen.indexOf(Math.max(...phasen)) + 1, a: Math.max(...phasen), max: e.ampere } : { art: 'gruppe', nr: gruppen.indexOf(Math.max(...gruppen)) + 1, a: Math.max(...gruppen), max: GRUPPE_A } };
}
const teilen = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
/** Trägt diese PDU den Bedarf allein, wenn die andere ausfällt? Geprüft werden Dosen, Summe, jede Phase und jede 16-A-Gruppe.
    Rückgabe: { nr, kw, watt, last (0–1, die engste Stelle), wo (engste Stelle), dosen, passt, hoechst: dasselbe bei Höchstleistung } */
export function pduPruefen(nr, b) {
  const e = einspeisung(nr), a = PDU_ARTEN[nr], dosen = a.c13 >= Math.max(...b.c13) && a.c19 >= Math.max(...b.c19);
  const rechnen = feld => { const l = [0, 1].map(s => verteilen(nr, b, s, feld)).sort((x, y) => y.last - x.last)[0], last = Math.max(l.last, b[feld] / 1000 / e.kw); return { watt: b[feld], last, wo: l.wo, phasen: l.phasen, gruppen: l.gruppen, passt: dosen && last <= 1 + 1e-9 }; };
  return { nr, ...e, dosen, ...rechnen('watt'), hoechst: rechnen('wattMax') };
}
/** Kleinste PDU der Baureihe, die auch die Höchstleistung trägt; sonst die kleinste für die typische Leistung; sonst die größte mit passt: false */
export function pduFuer(reihe, b) { const l = (PDU_REIHEN[reihe] || PDU_REIHEN.eingang).map(nr => pduPruefen(nr, b)); return l.find(x => x.hoechst.passt) || (l.at(-1).passt ? l.at(-1) : l.find(x => x.passt) || l.at(-1)); }
/** „Phase L2 mit 18,3 A, erlaubt sind 16 A“ */
export const engpass = wo => `${wo.art === 'phase' ? `Phase L${wo.nr}` : `Dosengruppe B${wo.nr}`} mit ${wo.a.toLocaleString('de-DE', { maximumFractionDigits: 1 })} A, erlaubt sind ${wo.max} A`;

/** SideCooler: Nennleistung (kW) und Wasser (m³/h) bei 18/24 °C, Ventilatormodule, Stromaufnahme (W) */
export const KUEHLER = {
  enterprise: { 2000: { kw: 30, m3h: 4.5, module: 5, watt: 850 }, 2200: { kw: 40, m3h: 5.8, module: 6, watt: 1020 } }, hpc: { 2200: { kw: 60, m3h: 8.5, module: 5, watt: 2650 } }, dx: { 2000: { kw: 28, m3h: 0, module: 5, watt: 1050 }, 2200: { kw: 28, m3h: 0, module: 6, watt: 1050 } },
};
/** Rückluft, mit der der Raum geplant wird: Zuluft 23 °C (Vorlauf 18 °C + 5 K) und 15 K über den Servern (Bedienungsanleitung SideCooler CW S. 36). Die Nennleistung gilt erst bei 41 bis 45 °C Rückluft */
export const RUECKLUFT = 38;
/** Tiefe 1.000 mm: Der Katalog nennt dieselbe Leistung wie bei 1.200 mm, die Anleitung von 2022 (S. 37) nur 25 und 26 kW. Geplant wird mit dem kleineren Wert */
const FLACH = { 2000: 25, 2200: 26 };
const plan = new Map();
/** kw = Nennleistung laut Katalog, kwPlan = Leistung bei RUECKLUFT, mit der Raumprüfung und Kennzahlen rechnen */
export function kuehlerDaten(w) {
  const art = KUEHLER[w.kuehlerart] ? w.kuehlerart : 'enterprise', a = KUEHLER[art], hoehe = a[w.hoehe] ? String(w.hoehe) : Object.keys(a)[0], tiefe = String(w.tiefe || 1200), s = [art, hoehe, tiefe].join();
  if (!plan.has(s)) {
    const d = a[hoehe], k = kuehler(`sidecooler-${art}`, { hoehe, tiefe, module: d.module, kw: 25 });
    const kw = Math.min(d.kw, kuehlleistung(k, { luftEin: RUECKLUFT }).kw, art === 'enterprise' && tiefe === '1000' ? FLACH[hoehe] : Infinity);
    plan.set(s, { ...d, kwPlan: Math.floor(kw * 10) / 10 });
  }
  return plan.get(s);
}

/** Kaltwassersätze mit freier Kühlung, 24/18 °C: Kühlleistung (kW), Bestellnummern Slave (eigenständig) und Master (führt einen Verbund) */
export const KWS = [{ kw: 11.3, slave: 'B7802700', master: 'B7802740', name: '11 kW' }, { kw: 14.9, slave: 'B7802710', master: 'B7802750', name: '15 kW' }, { kw: 26.9, slave: 'B7802720', master: 'B7802760', name: '27 kW' }, { kw: 47, slave: 'B7802730', master: 'B7802770', name: '47 kW' }];
/** Kleinste Größe mit der geringsten Stückzahl; reserve = ein Gerät mehr als nötig. Bei mehreren führt ein Master die übrigen */
export function kaltwassersaetze(kw, reserve = true) { if (!(kw > 0)) return { n: 0, slave: 0, master: 0, art: 0 }; const noetig = Math.ceil(kw / KWS.at(-1).kw), art = KWS.findIndex(k => Math.ceil(kw / k.kw) === noetig), n = noetig + (reserve ? 1 : 0); return { n, noetig, art, ...KWS[art], master: n > 1 ? 1 : 0, slave: n > 1 ? n - 1 : 1, nrMaster: KWS[art].master, nrSlave: KWS[art].slave, einzel: KWS[art].kw, leistung: n * KWS[art].kw }; }

/** Stahlrohre: Nennweite, Außen- und Innendurchmesser (DIN EN 10220), Dämmdicke in mm. Die Dämmdicke ist angenommen: Die Anleitungen verlangen nur, das Rohrnetz „ausreichend gegen Schwitzwasser“ zu dämmen (SideCooler CW S. 22) */
export const ROHRE = [[32, 42.4, 37.2, 19], [40, 48.3, 43.1, 19], [50, 60.3, 54.5, 25], [65, 76.1, 70.3, 25], [80, 88.9, 82.5, 32], [100, 114.3, 107.1, 32], [125, 139.7, 131.7, 32], [150, 168.3, 159.3, 32], [200, 219.1, 206.5, 32]].map(([dn, da, di, d]) => ({ dn, da, di, daemmung: d, aussen: da + 2 * d }));
export const TEMPO = 1.5, tempo = (m3h, r) => m3h / 3600 / (Math.PI / 4 * (r.di / 1000) ** 2);
/** Kleinstes Rohr, in dem das Wasser höchstens 1,5 m/s schnell fließt */
export const rohrFuer = (m3h, hoechstens = TEMPO) => ROHRE.find(r => tempo(m3h, r) <= hoechstens) || ROHRE.at(-1);
/** Anschluss je Kühler: Anschluss-Set 1 1/2" = DN 40 (Cooling-Katalog S. 41 und 45) */
export const STICH = ROHRE.find(r => r.dn === 40);

/* ---------- Zutrittskontrolle: Steuergeräte zu den e-lock Griffen (Security-Katalog S. 12 bis 17) ---------- */
const GRIFFE_JE_ACCESS = 2;      // Access Unit HID, S. 16
const GRIFFE_JE_LOCKING = 8;     // Locking Unit 1150, S. 17
const GERAETE_JE_CONTROL = 32;   // Access Units je Control Unit, S. 16; für die Locking Unit nennt der Katalog keine Grenze, dieselbe angenommen
const GERAETE_JE_NETZTEIL = 3;   // Access und Control Units je Netzteil, S. 16 und 17
/** Steuergeräte: art = Griff („funk“, „kabel“, „basic“; „allein“ und „griff“ brauchen keine), griffe = Zahl der Griffe je Schrank oder Abteil.
    Verkabelte Griffe hängen an der Access Unit im selben Schrank. Funk: ein Empfänger reicht für 1.200 Griffe, weitere nur für die Reichweite */
export function zutritt(art, griffe) {
  const alle = griffe.reduce((a, n) => a + n, 0);
  const access = art === 'kabel' ? griffe.reduce((a, n) => a + Math.ceil(n / GRIFFE_JE_ACCESS), 0) : 0;
  const funk = art === 'funk' && alle ? 1 : 0;
  const locking = art === 'basic' ? Math.ceil(alle / GRIFFE_JE_LOCKING) : 0;
  const geraete = access + funk + locking;
  const control = Math.ceil(geraete / GERAETE_JE_CONTROL);
  return { access, funk, locking, control, netzteil: Math.ceil((geraete + control) / GERAETE_JE_NETZTEIL) };
}
