/* =====================================================================
   Planbar: Zubehör, das in oder an Schränken sitzt (Aufbau eines Eintrags: ../planbar.js)
   ---------------------------------------------------------------------
   strom(v) einer Steckdosenleiste: { watt, kw, phasen, ampere, wege, stecker, dosen: { c13, c19, schuko } }
     watt = Eigenverbrauch der Messtechnik, kw = Wirkleistung, die sie tragen kann: Phasen · A · 230 V · cos φ 0,95 (wie einspeisung() in auslegung.js)
   strom(v) der übrigen Geräte: { watt, kw, phasen, ampere, wege, beleg }

   Belege
     Steckdosenleisten  Power-Katalog S. 24 bis 27 (iFlex), S. 35 und 37 (EasyNet): Nennströme und Steckertyp. iFlex-Datenblatt S. 2: Eigenverbrauch Smart unter 3 W, Basic etwa 0 W
     xFlex              Eigenverbrauch A: wie iFlex, im Datenblatt nicht genannt
     TITANUS RACK·SENS  Security-Katalog S. 23 und 24: 24 V DC, in Ruhe 160 mA, bei Alarm 205 mA (1 HE) und 270 mA (2 HE), 6,4 kg
     Monitoring RMS     Monitoring-Katalog S. 8 bis 10: Zentralen 3 bis 10 W, Erweiterung 3 bis 10 W, 64DI 1 W; 0,5 / 0,7 / 1,2 / 0,5 / 0,6 kg
     LED-Leuchten       Gesamtkatalog: 7,2 W (0,5 HE) und 15 W (1 HE)
     Filterlüfter       kuehldaten.js (Produktdatenblatt Filterlüfter 2019)
   ===================================================================== */
import { filterBauen, filterMasse } from '../fluessig-produkt.js';
import { zubehoerBauen, elockBauen, titanusBauen, rmsBauen } from '../zubehoer-produkt.js';
import { easynetBauen, easynetTyp, iflexBauen, iflexTyp, xflexBauen } from '../pdu-produkt.js';
import { COSPHI, VOLT } from '../auslegung.js';

/** Ampere und Phasen je Stecker am Eingang (Kennungen aus pdu-arten.js und easynet-arten.js) */
const EINGANG = {
  c14: { ampere: 10, phasen: 1, name: 'IEC 60320 C14' },
  c20: { ampere: 16, phasen: 1, name: 'IEC 60320 C20' },
  schuko: { ampere: 16, phasen: 1, name: 'CEE 7/7 (Schutzkontakt)' },
  cee1: { ampere: 16, phasen: 1, name: 'IEC 60309 1ph/N/PE 6h' },
  cee1gross: { ampere: 32, phasen: 1, name: 'IEC 60309 1ph/N/PE 6h' },
  cee3: { ampere: 16, phasen: 3, name: 'IEC 60309 3ph/N/PE 6h' },
  cee3gross: { ampere: 32, phasen: 3, name: 'IEC 60309 3ph/N/PE 6h' },
};
const wirkleistung = (phasen, ampere) => (phasen * ampere * VOLT * COSPHI) / 1000;

/** Einspeisung und Dosen einer Steckdosenleiste */
function leiste(eingang, watt, c13, c19, schuko) {
  const e = EINGANG[eingang] || EINGANG.c20;
  return { watt, kw: wirkleistung(e.phasen, e.ampere), phasen: e.phasen, ampere: e.ampere, wege: 1, stecker: e.name, dosen: { c13, c19, schuko } };
}
/** Kleinverbraucher am 230-V-Netz */
const klein = (watt, beleg) => ({ watt, kw: watt / 1000, phasen: 1, ampere: Math.round((watt / VOLT) * 100) / 100, wege: 1, beleg });
const teil = (name, bauen, rest = {}) => ({ name, gruppe: 'zubehoer', aufstellung: 'rack', masse: v => bauen(v).masse, bauen: v => bauen(v), ...rest });

const LEUCHTEN = { leuchte: 7.2, leuchte1: 15 };
const RMS_KG = { 222: 0.5, 442: 0.7, 842: 1.2 };
const FILTER_WATT = { klein: 19, gross: 45 };
const anzahl = v => Math.max(0, Number(v) || 0);

export const ZUBEHOER = {
  filterluefter: teil('Filterlüfter', filterBauen, {
    masse: filterMasse,
    bauen: (v, { grob = false } = {}) => filterBauen(v, { grob }),
    strom: v => (v.art === 'luefter' && FILTER_WATT[v.groesse] ? klein(FILTER_WATT[v.groesse], 'K: Produktdatenblatt Filterlüfter (2019), 50 Hz') : null),
  }),
  'zubehoer-19-zoll': teil('19-Zoll-Zubehör', zubehoerBauen, {
    strom: v => (LEUCHTEN[v.teil] ? klein(LEUCHTEN[v.teil], 'K: Gesamtkatalog, LED-Innenleuchten') : null),
  }),
  'e-lock': teil('e-lock Zutrittskontrolle', elockBauen),
  titanus: teil('TITANUS RACK·SENS', titanusBauen, {
    // Spitze bei Alarm, 24 V DC aus dem eigenen Netzteil
    strom: v => klein(24 * (Number(v.he) === 2 ? 0.27 : 0.205), 'K: Security-Katalog S. 23 und 24, Stromaufnahme bei Alarm'),
    leergewicht: () => 6.4,
  }),
  'monitoring-rms': teil('Monitoring RMS', rmsBauen, {
    strom: v => klein(10 + anzahl(v.ext) * 10 + anzahl(v.di), 'K: Monitoring-Katalog S. 8 bis 10, Höchstwerte'),
    leergewicht: v => (RMS_KG[v.geraet] || 1.2) + anzahl(v.ext) * 0.5 + anzahl(v.di) * 0.6,
  }),
  'iflex-pdu': teil('iFlex Rack PDU', iflexBauen, {
    strom(v) {
      const a = iflexTyp(v);
      return leiste(a.eingang, a.art === 'basic' ? 0 : 3, a.c13, a.c19, a.schuko);
    },
  }),
  'xflex-pdu': teil('xFlex Rack PDU', xflexBauen, {
    strom: v => leiste(v.eingang, v.art === 'basic' ? 0 : 3, anzahl(v.c13), anzahl(v.c19), anzahl(v.schuko)),
  }),
  'easynet-pdu': teil('EasyNet Rack PDU', easynetBauen, {
    strom(v) {
      const a = easynetTyp(v);
      return leiste(a.eingang, 0, a.c13, a.c19, a.schuko);
    },
  }),
};
