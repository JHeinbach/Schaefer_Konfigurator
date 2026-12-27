/* =====================================================================
   2D-Fronten der SCHÄFER-Einbauten (Kennungen x… aus belegung.js) für die Schrankansicht
   ---------------------------------------------------------------------
   Das 3D-Modell steht in einbau.js und geraete.js; hier nur die Zeichnung mit denselben Maßen (masse.js, Katalog Rack S. 78 bis 85).
   EINBAU_ANSICHTEN[id](werte, he) → { name, he, key, vorn(bl), hinten(bl) }. werte: Merkmale des Racks (rangierart, schublade, brand, farbe), he: Höhe, 0 = aus den Merkmalen.
   ===================================================================== */
import { N } from '../masse.js';
import { HE, HALB, H, S } from './blatt.js';
import { rj45 } from './teile.js';

const LB = N.lochbreite / 2;
const lackVon = werte => (String(werte.farbe || '').includes('9005') ? 'lack:9005' : 'lack:7035');

/** 19-Zoll-Frontplatte mit SnapIn-Verschluss (1 HE ein Verschluss je Seite in der Mitte) oder Schrauben M6 */
function platte(bl, he, stoff, { snap = false, y0 = 0.4 } = {}) {
  bl.platte('Frontplatte', stoff, -HALB, HALB, y0, H(he) + 0.4, 0, 1.5, 1);
  befestigung(bl, he, snap);
}
function befestigung(bl, he, snap, z = 1.5) {
  for (const s of [-1, 1]) for (const y of snap && he === 1 ? [HE / 2] : [N.loch1, he * HE - N.loch1]) {
    if (snap) {
      bl.scheibe('SnapIn-Verschluss', S.tief, s * LB, y, z, [[12, 3]]);
      bl.platte('Schlitz', S.taste, s * LB - 4, s * LB + 4, y - 0.7, y + 0.7, z + 3, z + 3.1);
    } else {
      bl.scheibe('Schraube M6', 'edelstahl', s * LB, y, z, [[11, 3]]);
      bl.platte('Kreuzschlitz', S.tief, s * LB - 2, s * LB + 2, y - 0.5, y + 0.5, z + 3, z + 3.1);
    }
  }
}
/** Rückseite einer Blende: glattes Blech */
const rueckBlech = (he, stoff) => bl => bl.platte('Rückseite', stoff, -HALB, HALB, 0.4, H(he) + 0.4, 0, 1, 1);

/** Fachboden 1 HE: Winkel links und rechts, Vorderkante des Tableaus */
function boden(name, auszug) {
  return werte => {
    const stoff = lackVon(werte), breit = auszug ? 422 : 448;
    const zeichnen = bl => {
      for (const s of [-1, 1]) bl.platte('Befestigungslasche', 'zink', s > 0 ? 226 : -HALB, s > 0 ? HALB : -226, 1, 43, 0, 1.5, 1);
      if (auszug) for (const s of [-1, 1]) for (const [a, h] of [[0, 35], [3.2, 27], [6.4, 19]]) bl.platte('Teleskopschiene', 'edelstahl', s * (223 - a) - 1.5, s * (223 - a) + 1.5, 23 - h / 2, 23 + h / 2, -3 - a, -1 - a);
      bl.platte('Tableau Vorderkante', stoff, -breit / 2, breit / 2, 1, 43, 0, 1, 1);
      bl.platte('Kante', S.taste, -breit / 2 + 2, breit / 2 - 2, 41.2, 41.8, 1, 1.1);
      befestigung(bl, 1, false);
    };
    return { name, he: 1, key: `${stoff}`, vorn: zeichnen, hinten: zeichnen };
  };
}

export const EINBAU_ANSICHTEN = {
  /** LED-Innenleuchte 448 × 54,5; im Plan 1 HE */
  xl: () => ({
    name: 'LED-Innenleuchte',
    he: 1,
    key: '',
    vorn(bl) {
      for (const s of [-1, 1]) bl.platte('Haltewinkel', 'zink', s > 0 ? 224 : -HALB, s > 0 ? HALB : -224, 4, 40, 0, 1.5, 1);
      bl.platte('Leuchtengehäuse', 'alu', -224, 224, 1, 43.5, 1.5, 20, 3);
      bl.platte('Lichtfeld', 'kunststoff:#F7F9F4', -196, 186, 8, 36, 20, 21, 4);
      for (let i = 0; i < 24; i++) bl.platte('LED', 'kunststoff:#FFF2B8', -190 + i * 15.8, -182 + i * 15.8, 19, 25, 21, 21.1, 2);
      bl.scheibe('Schalter', S.tief, 206, 22, 20, [[14, 2]]);
      befestigung(bl, 1, false);
    },
    hinten: rueckBlech(1, 'alu'),
  }),
  xr(werte, he) {
    const art = werte.rangierart || 'kunststoff', n = he || (art === 'stahl2' ? 2 : 1), stoff = lackVon(werte);
    return {
      name: `Rangierpanel ${n} HE`,
      he: n,
      key: `${art}${stoff}${n}`,
      vorn(bl) {
        platte(bl, n, stoff);
        const m = (n * HE) / 2, stahl = art.startsWith('stahl'), hoch = art === 'stahl2' ? 80 : 40, farbe = stahl ? stoff : art.startsWith('chrom') ? 'chrom' : S.tief, b = stahl ? 12.5 : 14;
        for (const x of [-180, -90, 0, 90, 180]) {
          if (stahl) {
            bl.platte('Schattenfuge', S.taste, x - b - 1.2, x + b + 1.2, m - hoch / 2 - 1.2, m + hoch / 2 + 1.2, 1.5, 60, 2);
            bl.platte('Rangierbügel', farbe, x - b, x + b, m - hoch / 2, m + hoch / 2, 1.5, 70, 2);
            continue;
          }
          const d = art === 'kunststoff' ? 5 : 6, k = hoch / 2 - d / 2;
          bl.stab('Rangierbügel', farbe, d, [[x + 4, m + k, 56], [x - b, m + k, 56], [x - b, m - k, 56], [x + b, m - k, 56], [x + b, m + k, 56], [x + 10, m + k, 56]]);
        }
      },
      hinten: rueckBlech(n, stoff),
    };
  },
  xb(werte) {
    const stoff = lackVon(werte);
    return {
      name: 'Kabeleinführblende 1 HE',
      he: 1,
      key: stoff,
      vorn(bl) {
        platte(bl, 1, stoff, { snap: true });
        const B = HALB - 34;
        bl.platte('Bürstenhalter', 'kunststoff:#6E7170', -B, B, 24, 37.4, 1.5, 2.6, 1);
        bl.platte('Lamellen', S.tief, -B, B, 0.8, 24, 1.5, 2);
        for (let i = 1; i < 56; i++) bl.platte('Lamelle', S.rahmenHell, -B + (i * 2 * B) / 56 - 0.5, -B + (i * 2 * B) / 56 + 0.5, 0.8, 24, 2, 2.1);
      },
      hinten: rueckBlech(1, stoff),
    };
  },
  xs(werte, he) {
    const n = he || Number(werte.schublade) || 1, stoff = lackVon(werte);
    return {
      name: `Dokumentenschublade ${n} HE`,
      he: n,
      key: `${n}${stoff}`,
      vorn(bl) {
        const h = H(n), m = (n * HE) / 2;
        for (const s of [-1, 1]) bl.platte('Befestigungslasche', n === 1 ? 'zink' : stoff, s > 0 ? 220 : -HALB, s > 0 ? HALB : -220, 0.4, h, 0, 1.5, 1);
        bl.platte('Schubladenfront', stoff, -220.5, 220.5, 1.5, h - 0.5, 0, 3.4, 1);
        befestigung(bl, n, false);
        if (n === 1) {
          bl.stab('Bügelgriff', S.tief, 8, [[-60, m, 30], [60, m, 30]]);
          bl.scheibe('Zylinderschloss', 'chrom', 196.5, m, 3.4, [[19, 3], [13, 1]]);
          bl.platte('Schlüsselschlitz', S.tief, 195.8, 197.2, m - 4, m + 4, 7.4, 7.5);
        } else {
          bl.platte('Hebelschloss', S.tief, -58, 58, m - 14, m + 14, 3.4, 8, 6);
          bl.platte('Hebel', S.taste, -50, 26, m - 7, m + 7, 8, 12, 4);
          bl.scheibe('Zylinder', 'chrom', 42, m, 8, [[14, 2]]);
        }
      },
      hinten: rueckBlech(n, 'zink'),
    };
  },
  xa: boden('Fachboden Vollauszug', true),
  xf: boden('Fachboden fest', false),
  xt(werte, he) {
    const n = he || Number(werte.brand) || 1;
    return {
      name: 'TITANUS RACK·SENS',
      he: n,
      key: String(n),
      vorn(bl) {
        const h = H(n), m = h / 2, st = 'kunststoff:#2D3136';
        bl.platte('Frontplatte RAL 7021', st, -HALB, HALB, 0.4, h, 0, 2, 2);
        for (const s of [-1, 1]) for (const y of [6, h - 6]) bl.scheibe('Schraube M6', 'edelstahl', s * LB, y, 2, [[10, 3]]);
        ['Betrieb', 'Service', 'Frei', 'Voralarm', 'Alarm', 'Störung'].forEach((t, i) => {
          bl.scheibe('Statusanzeige', i ? S.taste : S.gruen, -190 + i * 34, 27, 2, [[5, 1]]);
          bl.text(t, -206 + i * 34, 13, 32, 6, 2);
        });
        bl.text('TITANUS RACK·SENS', 32, h - 12, 74, 8, 2);
        for (let i = 0; i < 6; i++) bl.platte('Lufteinlass', S.tief, 120 + i * 13, 127 + i * 13, m - 8, m + 8, 2, 2.1, 1);
        if (n < 2) return;
        bl.scheibe('Löschdüse', S.gold, 180, h - 18, 2, [[22, 6], [14, 8]]);
        bl.scheibe('Schlüsselschalter', 'chrom', -150, h - 22, 2, [[20, 4], [14, 3]]);
        bl.scheibe('Handauslösung', 'kunststoff:#F2C21A', -100, h - 22, 2, [[26, 4], [18, 5]]);
      },
      hinten: rueckBlech(n, 'zink'),
    };
  },
  xm: () => ({
    name: 'iQdata RMS 842+',
    he: 1,
    key: '',
    vorn(bl) {
      const st = 'lack:9005', B = 440, m = HE / 2;
      bl.platte('19-Zoll-Winkel', st, -HALB, HALB, 0.4, 44, -1.5, 0, 1);
      bl.platte('Gehäuse', st, -B / 2, B / 2, 0.4, 44, 0, 0.5);
      for (const s of [-1, 1]) for (const y of [N.loch1, HE - N.loch1]) bl.scheibe('Schraube M6', 'edelstahl', s * LB, y, 0, [[10, 3]]);
      rj45(bl, -B / 2 + 30, m - 2, 0.5);
      rj45(bl, -B / 2 + 66, m - 2, 0.5);
      bl.text('LAN', -B / 2 + 18, 35, 24, 5, 0.5);
      bl.text('CAN', -B / 2 + 54, 35, 24, 5, 0.5);
      for (let i = 0; i < 8; i++) rj45(bl, -B / 2 + 150 + Math.floor(i / 2) * 16.4, 13.6 + (i % 2) * 16, 0.5);
      bl.platte('1-Wire', S.taste, -8, 4, 14, 26, 0.5, 1.5, 1);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) bl.scheibe('Lüftungsloch', S.tief, 20 + i * 6, 14 + j * 6, 0.5, [[2.6, 0.1]]);
      bl.text('iQdata RMS 842+', B / 2 - 120, 29, 92, 8, 0.5);
      bl.scheibe('Betriebs-LED', S.gruen, B / 2 - 14, 34, 0.5, [[4, 0.8]]);
    },
    hinten: rueckBlech(1, 'lack:9005'),
  }),
  x0(werte, he) {
    const n = he || 1, stoff = lackVon(werte);
    return { name: `Blindblende ${n} HE`, he: n, key: `${n}${stoff}`, vorn: bl => platte(bl, n, stoff, { snap: true }), hinten: rueckBlech(n, stoff) };
  },
};
