/* =====================================================================
   Planbar: OCP Rack, InRack DLC, Manifold, ProtectaCool Rack (Aufbau eines Eintrags: ../planbar.js)
   ---------------------------------------------------------------------
   Zusätzlich zum üblichen Eintrag hat das OCP Rack:
     geraete                 Kennungen der passenden 21-Zoll-Geräte · technik: ihre Daten (../technik-ocp.js)
     lage(v)                 Einbaufelder [{ n, start, einheit, weite, y }]: im gemischten Rack zuerst 16 HE in 19 Zoll, dann 29 OU
     belegung(v, technik19)  Plan mit Plätzen, gleiche Form wie belegung() in ../belegung.js
     zaehlt                  Geräte, deren Anzahl zugleich ein Merkmal ist: { Kennung: Merkmal }
     bilanz(v, technik19)    Leistung, Wärme in Wasser und Luft, Gewicht, Leistung der Powershelves
   ===================================================================== */
import { ocpBauen, ocpMasse } from '../ocp.js';
import { dlcBauen, manifoldBauen, manifoldMasse } from '../fluessig-produkt.js';
import { OCP_TECHNIK, OCP_GERAETE, belegungOcp, bilanz, felderOcp, festOcp } from '../technik-ocp.js';
import { TECHNIK, geraet } from '../technik.js';
import { mass } from '../masse.js';
import { kuehler } from '../kuehldaten.js';

/** InRack DLC, Cooling-Katalog S. 58 bis 61 und Bedienungsanleitung: Leistung, Wassermenge, Vorsicherung; Anschluss 230 V, 1 Phase, Netz A und B, höchstens etwa 2 kW */
const DLC = {
  standard: { kw: 50, m3h: 4.5, ampere: 10 },
  extreme: { kw: 150, m3h: 15, ampere: 12 },
};
const DLC_WATT = 2000;
const dlcArt = a => DLC[a] || DLC.standard;
const dlcDaten = a => ({ kw: dlcArt(a).kw, art: 'wasser', m3hLuft: 0, m3hWasser: dlcArt(a).m3h, watt: DLC_WATT, wo: 'rack', beleg: 'K: Cooling-Katalog S. 58 bis 61, Bedienungsanleitung InRack DLC' });
const dlcStrom = a => ({ watt: DLC_WATT, kw: DLC_WATT / 1000, phasen: 1, ampere: dlcArt(a).ampere, wege: 2 });
const LOCHTUER = 0.81;   // Rack-Katalog S. 18, 19 und 25
/** Offener Anteil nach dem Modell: Seitenfeld zwischen den Blechen, Ausschnitte im Bodenrahmen und im Dach (Bürsten) */
const SEITENFELD = (mass('ocp', 'blechH')[0] - mass('ocp', 'blechV')[1]) / mass('ocp', 'mass')[2];
const BODENFELD = 0.43;
const DACHFELD = 0.03;
const einschubMasse = () => ({ breite: mass('norm', 'front'), hoehe: mass('kuehl', 'dlc')[1], tiefe: mass('kuehl', 'dlc')[2] });
const mitDlc = v => v.kuehlung === 'dlc' || v.kuehlung === 'beide';
const mitBack = v => v.kuehlung === 'back' || v.kuehlung === 'beide';
/** Nur die echte Bestückung zeigen, keine Beispielgeräte */
const echt = v => ({ ...v, beispiel: 'nein' });
const summe = (v, technik19) => bilanz(belegungOcp(echt(v), technik19).plaetze, technik19);

export const OCP = {
  'ocp-rack': {
    name: 'OCP Rack',
    gruppe: 'schrank',
    aufstellung: 'boden',
    reihe: true,
    einheit: mass('ocp', 'ou'),
    weite: 21,
    geraete: OCP_GERAETE,
    zaehlt: { op: 'powershelf', ob: 'bbu' },
    technik: OCP_TECHNIK,
    masse: ocpMasse,
    felder: v => felderOcp(v).map(f => f.n),
    lage: felderOcp,
    vorbelegt: festOcp,
    platzTiefe: () => mass('ocp', 'geraet').tiefe,
    traglast: () => mass('ocp', 'traglast'),
    leergewicht: () => mass('ocp', 'gewicht'),
    belegung: (v, technik19) => belegungOcp(echt(v), technik19),
    bilanz: summe,
    luft(v) {
      return {
        vorn: v.tuer === 'beide' ? LOCHTUER : 1,
        hinten: mitBack(v) || (v.tuer && v.tuer !== 'ohne') ? LOCHTUER : 1,
        seiten: v.seiten === 'ja' ? 0 : SEITENFELD,
        oben: DACHFELD,
        unten: BODENFELD,
        getrennt: false,
      };
    },
    kuehlung(v) {
      const dlc = mitDlc(v) ? dlcDaten(v.leistung) : null;
      if (!mitBack(v)) return dlc;
      const k = kuehler('backcooler', { breite: '600', hoehe: '2200' });
      const back = { kw: k.kw, art: k.art, m3hLuft: k.m3hLuft, m3hWasser: k.m3h ?? null, watt: k.watt, wo: 'rack', beleg: 'A: Werte des BackCoolers B 600, H 2.200; für 2.286 mm Höhe nicht veröffentlicht' };
      if (!dlc) return back;
      return { ...back, kw: back.kw + dlc.kw, m3hWasser: (back.m3hWasser || 0) + dlc.m3hWasser, watt: back.watt + dlc.watt, beleg: `${dlc.beleg} · ${back.beleg}` };
    },
    /** Einspeisung über die Powershelves: je Einschub 15 kW (N+1) und eine Zuleitung, 400 V dreiphasig, rechnerisch 22,4 A, also 32 A.
        Zwei Zuleitungen je Einschub gibt es nur mit amerikanischen 20-A-Steckern (Open Rack V3 Power Shelf Rev 1.0.1, 4.1.1).
        Netz A und B entstehen also aus mindestens zwei Einschüben. kwEinWeg = Leistung, wenn eines der Netze ausfällt. watt = Verluste der Netzteile und Pumpen */
    strom(v) {
      const s = summe(v);
      if (!s.shelfKw) return mitDlc(v) ? dlcStrom(v.leistung) : null;
      const einschuebe = Math.round(s.shelfKw / OCP_TECHNIK.op.liefert);
      return {
        watt: s.verlust + (mitDlc(v) ? DLC_WATT : 0),
        kw: s.shelfKw,
        kwEinWeg: Math.floor(einschuebe / 2) * OCP_TECHNIK.op.liefert,
        phasen: 3,
        ampere: 32,
        wege: einschuebe > 1 ? 2 : 1,
        einspeisungen: einschuebe,
        wirkungsgrad: OCP_TECHNIK.op.wirkungsgrad,
        pufferKw: s.pufferKw,
      };
    },
    bauen: (v, wie) => ocpBauen(echt(v), { ...wie, weitere: TECHNIK, geraet19: geraet }),
  },
  'inrack-dlc': {
    name: 'InRack DLC',
    gruppe: 'kuehlung',
    aufstellung: 'rack',
    masse: v => (v.ansicht === 'rack' ? { breite: 800, hoehe: 2200, tiefe: 1400 } : einschubMasse()),
    kuehlung: v => dlcDaten(v.art),
    strom: v => dlcStrom(v.art),
    bauen: (v, wie) => dlcBauen(v, wie),
  },
  manifold: { name: 'Manifold', gruppe: 'kuehlung', aufstellung: 'rack', masse: manifoldMasse, bauen: (v, wie) => manifoldBauen(v, wie) },
};
