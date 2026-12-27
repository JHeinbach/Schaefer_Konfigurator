/* =====================================================================
   Ansichten der Stromtechnik: USV, Batterien, Netzumschalter, Steckdosenleiste, Gleichrichter
   ---------------------------------------------------------------------
   Rückgabe: strom = Gerätestecker hinten, ein und aus = feste Klemmen (Kabelverschraubung), bat = Batteriestecker.
   Neutrale Geräte ohne Marken, übliche Bauformen (Annahme, nur Ansicht).
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { batterie, display, dose, geraetestecker, griff, klemmkasten, lueftereinschub, rj45, rueckwand, schlitze, slot, usb } from './teile.js';

const SCHWARZ = S.dunkel;
/** Front mit Wabengitter über die ganze Breite */
const waben = (bl, he, x0 = -214, x1 = 214) => bl.gitter('Frontgitter', SCHWARZ, x0, x1, 1, H(he), 0, 5, { rand: [12, he === 1 ? 7 : 11], loch: 7, teilung: 8.6, r: 2 });
/** Bedienfeld einer USV: Anzeige, vier Tasten, Leuchten */
function bedienfeld(bl, he, x0, x1) {
  const h = H(he), hoch = Math.min(h - 16, he === 2 ? 54 : 62), y = h - 9 - hoch;
  bl.platte('Bedienfeld', S.graphit, x0, x1, 1, h, 0, 5, 2);
  display(bl, 'tafel|Online|100 %', x0 + 12, y, x1 - x0 - 44, hoch, 5, he === 1 ? 2 : 4);
  if (bl.fern) return;
  if (he > 1) {
    bl.leds('zeile|4', x0 + 12, y - 14, 50, 5, 5);
    bl.scheibe('Ein-Taste', S.gruen, x1 - 16, y - 11, 5, [[13, 0.8]]);
    bl.scheibe('Ein-Taste', S.taste, x1 - 16, y - 11, 5, [[10, 1.6]]);
  }
}
/** Rückseite einer kleinen USV: Netzstecker, Dosen, Lüfter, Karte, USB */
function rueckKlein(bl, he) {
  rueckwand(bl, he, SCHWARZ, 1);
  const a = bl.ebene(1), h = H(he), strom = [geraetestecker(a, 190, he === 1 ? HE / 2 : 24, 0, 'c20')];
  const reihen = he === 1 ? [HE / 2] : [24, 60];
  for (const y of reihen) {
    for (let i = 0; i < 4; i++) dose(a, 56 + i * 29, y, 0, 'c13');
    dose(a, 20, y, 0, 'c19');
  }
  const d = Math.min(h - 6, 76);
  a.luefter(-172, h / 2, d, 0);
  if (he > 1) a.luefter(-88, h / 2, d, 0);
  const x = he === 1 ? -140 : -42;
  slot(a, x, he === 1 ? 10 : 50, he === 1 ? 70 : 40, 24, 0, 'rj');
  if (!a.fern) {
    usb(a, he === 1 ? -52 : -30, he === 1 ? 30 : 34, 0);
    if (he > 1) rj45(a, -30, 18);
    else rj45(a, -52, 15);
  }
  return { strom };
}
/** Batteriemodul: Gitterfront mit Griffen, hinten Stecker zum Weiterverbinden */
const batterieFront = bl => {
  waben(bl, 3);
  const h = H(3);
  bl.platte('Schild', S.graphit, -46, 46, h / 2 - 12, h / 2 + 12, 5, 6, 3);
  bl.text('Batterie', -40, h / 2 - 7, 80, 14, 6);
  for (const s of [-1, 1]) griff(bl, s * 186, 34, s * 186, h - 34, 5, 30);
  return {};
};
/** Schaltfeld: Leistungsschalter mit Hebel und Beschriftung */
function schalter(bl, x, y0, y1, titel, b = 54, z = 0) {
  const ym = (y0 + y1) / 2, xm = x + b / 2;
  bl.platte('Leistungsschalter', S.mittel, x, x + b, y0, y1, z, z + 16, 3);
  bl.platte('Schalthebel', S.taste, xm - 10, xm + 10, ym - 4, ym + 30, z + 16, z + 34, 2);
  if (!bl.fern) {
    bl.platte('Schaltkulisse', S.tief, xm - 12, xm + 12, ym - 34, ym - 6, z + 16, z + 16.1, 2);
    bl.text(titel, x + 5, y0 + 6, b - 10, 13, z + 16, { farbe: '#E3E7EA', grund: '#4B4F55' });
  }
}

export const STROM = {
  u1: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      waben(bl, 1, -214, 100);
      bedienfeld(bl, 1, 100, 214);
      return {};
    },
    hinten: bl => rueckKlein(bl, 1),
  },
  u2: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      waben(bl, 2, -214, 76);
      bedienfeld(bl, 2, 76, 214);
      return {};
    },
    hinten: bl => rueckKlein(bl, 2),
  },
  ua: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      waben(bl, 3, -214, 60);
      bedienfeld(bl, 3, 60, 214);
      griff(bl, -196, 34, -196, H(3) - 34, 5, 20);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 3, SCHWARZ, 1);
      const bat = [batterie(bl, 150, 100), batterie(bl, 150, 34)];
      for (const x of [-29, 71]) bl.luefter(x, 91, 62, 1);
      if (!bl.fern) {
        slot(bl, 60, 18, 40, 24, 1, 'rj');
        usb(bl, 30, 24, 1);
      }
      const [ein, aus] = klemmkasten(bl, -140, 64, 2, 20);
      return { bat, ein: [ein], aus: [aus] };
    },
  },
  ub: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn: batterieFront,
    hinten(bl) {
      rueckwand(bl, 3, SCHWARZ, 1);
      if (!bl.fern) {
        bl.platte('Typenschild', S.weiss, -170, -90, 40, 96, 1, 1.2);
        bl.platte('Sicherungsschalter', S.mittel, 40, 84, 36, 100, 1, 9, 2);
        bl.platte('Schalthebel', S.tief, 54, 70, 66, 86, 9, 15, 1);
      }
      return { bat: [batterie(bl, 150, 100), batterie(bl, 150, 34)] };
    },
  },
  ul: {
    ohr: S.hell,
    stoff: S.hell,
    vorn(bl) {
      const h = H(3);
      bl.platte('Frontplatte', S.hell, -214, 214, 1, h, 0, 4, 2);
      for (const s of [-1, 1]) griff(bl, s * 190, 30, s * 190, h - 30, 4, 32, { stoff: 'schwarz' });
      display(bl, 'tafel|48 V|96 %', -160, 62, 74, 48, 4);
      if (bl.fern) return {};
      bl.leds('zeile|6', -160, 40, 74, 6, 4);
      bl.platte('Klemmenfeld', S.tief, -60, 40, 34, 110, 4, 5, 3);
      for (const [x, stoff, t] of [[-34, S.rot, '+'], [14, S.tief, '-']]) {
        bl.platte('Polabdeckung', stoff, x - 17, x + 17, 46, 100, 5, 22, 3);
        bl.text(t, x - 8, 66, 16, 16, 22, { farbe: '#FFFFFF' });
      }
      bl.platte('Batterieschalter', S.mittel, 62, 104, 38, 108, 4, 16, 2);
      bl.platte('Schalthebel', S.tief, 74, 92, 74, 96, 16, 26, 1);
      for (let i = 0; i < 2; i++) rj45(bl, 132, 60 + i * 26, 4);
      bl.scheibe('Ein-Taste', S.taste, 156, 74, 4, [[13, 2]]);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 3, S.hell, 1);
      schlitze(bl, -150, 150, 40, 96, 1, 6);
      return {};
    },
  },
  ug: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      const h = H(6);
      bl.platte('USV-Front', S.rahmen, -214, 214, 1.4, h - 1, 0, 6, 4);
      bl.platte('Anzeigerahmen', S.tief, -196, -36, 118, 238, 6, 8, 4);
      bl.anzeige('tafel|Online|96 %', -190, 124, 148, 108, 8);
      ['Netz', 'Bypass', 'Last'].forEach((n, i) => schalter(bl, 16 + i * 66, 118, 238, n, 54, 6));
      for (const x of [-150, -60]) bl.luefter(x, 60, 80, 6);
      bl.scheibe('Bypass-Schalter', 'kunststoff:#D8401F', 116, 60, 6, [[42, 7], [28, 20]]);
      if (!bl.fern) {
        bl.platte('Schaltstellung', S.weiss, 114.6, 117.4, 62, 72, 33, 33.2);
        bl.text('Handbypass', 80, 88, 72, 12, 6);
        bl.leds('zeile|6', -190, 246, 80, 7, 6);
        schlitze(bl, 20, 74, 34, 86, 6, 5);
      }
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 6, SCHWARZ, 1);
      const bat = [batterie(bl, 150, 60)], l = klemmkasten(bl, -60, 170, 3, 34);
      if (!bl.fern) {
        schlitze(bl, 60, 190, 130, 220, 1, 8);
        schlitze(bl, -190, 60, 30, 80, 1, 5);
      }
      return { bat, ein: [l[0], l[1]], aus: [l[2]] };
    },
  },
  uv: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      const h = H(3);
      bl.platte('Modulfront', S.rahmen, -214, 214, 1.4, h - 1, 0, 5, 3);
      for (let i = 0; i < 3; i++) bl.luefter(-102 + i * 100, 64, 96, 5);
      for (const s of [-1, 1]) griff(bl, s * 186, 30, s * 186, 100, 5, 27);
      bl.leds('zeile|4', 152, 116, 24, 6, 5);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 3, SCHWARZ, 1);
      for (let i = 0; i < 3; i++) bl.luefter(-102 + i * 100, 64, 96, 1);
      return {};
    },
  },
  us: {
    ohr: S.graphit,
    stoff: SCHWARZ,
    vorn(bl) {
      const h = H(2);
      bl.platte('Frontplatte', S.graphit, -214, 214, 1, h, 0, 4, 2);
      display(bl, 'tafel|Quelle 1|100 %', -196, 24, 92, 48, 4, 3);
      schalter(bl, 84, 8, h - 8, 'Quelle 1', 58, 4);
      schalter(bl, 148, 8, h - 8, 'Quelle 2', 58, 4);
      if (bl.fern) return {};
      // Übersicht: zwei Quellen, ein Ausgang
      const linie = (x0, x1, y0, y1, stoff) => bl.platte('Leitungsbild', stoff, x0, x1, y0, y1, 4, 4.3);
      linie(-66, 0, 62, 64, S.gruen);
      linie(-66, 0, 24, 26, S.weiss);
      linie(0, 14, 62, 64, S.gruen);
      linie(12, 14, 44, 64, S.gruen);
      linie(12, 60, 42, 44, S.gruen);
      for (const [x, y, f] of [[-66, 63, S.gruen], [-66, 25, S.blau], [60, 43, S.gruen]]) bl.scheibe('Statusleuchte', f, x, y, 4, [[8, 1.4]]);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 2, SCHWARZ, 1);
      const l = klemmkasten(bl, 118, 44, 3, 25);
      lueftereinschub(bl, -208, 6, 148, 74, 1, S.graphit, 2);
      if (!bl.fern) rj45(bl, -30, 30, 1);
      return { ein: [l[0], l[1]], aus: [l[2]] };
    },
  },
  ut: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    vorn(bl) {
      bl.platte('Frontplatte', SCHWARZ, -214, 214, 1, H(1), 0, 3, 1);
      display(bl, 'tafel|Quelle A|100 %', -40, 9, 74, 26, 3, 2);
      if (bl.fern) return {};
      for (const [x, t] of [[-190, 'Quelle A'], [-124, 'Quelle B']]) {
        bl.scheibe('Statusleuchte', t.endsWith('A') ? S.gruen : S.blau, x, 30, 3, [[7, 1.2]]);
        bl.text(t, x + 6, 25, 44, 10, 3);
        bl.platte('Taste', S.taste, x - 4, x + 40, 9, 18, 3, 4.6, 1);
      }
      rj45(bl, 90, HE / 2, 3);
      rj45(bl, 112, HE / 2, 3);
      usb(bl, 136, HE / 2, 3);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 1, SCHWARZ, 1);
      const a = bl.ebene(1), strom = [190, -190].map(x => geraetestecker(a, x, HE / 2, 0, 'c20'));
      for (let i = 0; i < 8; i++) dose(a, 104 - i * 29, HE / 2, 0, 'c13');
      dose(a, -136, HE / 2, 0, 'c19');
      if (!a.fern) for (const x of [136, 154]) a.platte('Sicherung', S.tief, x - 7, x + 7, 10, 34, 0, 5, 1);
      return { strom };
    },
  },
  uh: {
    ohr: SCHWARZ,
    stoff: SCHWARZ,
    rahmen: false,
    vorn(bl) {
      bl.platte('Frontplatte', S.mittel, -214, 214, 1, H(1), 0, 3, 1);
      for (let i = 0; i < 8; i++) dose(bl, -150 + i * 31, HE / 2, 3, 'c13');
      for (let i = 0; i < 2; i++) dose(bl, 104 + i * 36, HE / 2, 3, 'c19');
      if (bl.fern) { bl.platte('Dosen', S.tief, -163, 156, 12, 32, 3, 3.2); return {}; }
      bl.platte('Schalterrahmen', S.tief, -204, -176, 10, 34, 3, 4.4, 2);
      bl.platte('Wippschalter', S.rot, -201, -179, 13, 31, 4.4, 7, 2);
      bl.platte('Sicherung', S.tief, 176, 190, 10, 34, 3, 8, 1);
      bl.platte('Statusleuchte', S.gruen, 200, 203, 21, 24, 3, 3.6);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 1, SCHWARZ, 1);
      return { strom: [geraetestecker(bl, 180, HE / 2, 1, 'c20')] };
    },
  },
  ur: {
    ohr: S.hell,
    stoff: S.hell,
    vorn(bl) {
      const h = H(2);
      bl.platte('Verteilfeld', S.hell, -214, 214, HE + 1, h, 0, 3, 1);
      for (let i = 0; i < 4; i++) {
        const x = -212 + i * 80;
        bl.platte('Gleichrichtermodul', SCHWARZ, x, x + 78, 2, 43, 0, 6, 1);
        bl.luefter(x + 24, 22.5, 36, 6);
        if (bl.fern) continue;
        bl.platte('Griff', S.taste, x + 66, x + 71, 8, 37, 6, 20, 1);
        for (let k = 0; k < 3; k++) bl.platte('Statusleuchte', k ? S.gruen : S.blau, x + 52, x + 55, 30 - k * 8, 33 - k * 8, 6, 6.4);
      }
      display(bl, 'tafel|54,0 V|85 %', 114, 9, 66, 28, 3);
      if (bl.fern) return {};
      rj45(bl, 198, 24, 3);
      for (let i = 0; i < 14; i++) {
        const x = -198 + i * 20;
        bl.platte('Leitungsschutzschalter', S.weiss, x, x + 17.6, HE + 5, h - 5, 3, 12, 1);
        bl.platte('Schalthebel', S.tief, x + 5, x + 12.6, HE + 20, HE + 30, 12, 20, 1);
      }
      bl.platte('Klemmen', S.gold, 100, 200, HE + 12, HE + 20, 3, 8);
      for (let i = 0; i < 6; i++) bl.scheibe('Klemmschraube', S.port, 108 + i * 17, HE + 16, 8, [[9, 4]]);
      return {};
    },
    hinten(bl) {
      rueckwand(bl, 2, S.hell, 1);
      const a = bl.ebene(1), strom = [188, -188].map(x => geraetestecker(a, x, 24, 0, 'c20'));
      for (let i = 0; i < 5; i++) schlitze(a, -140 + i * 58, -92 + i * 58, 14, 74, 0, 7);
      return { strom };
    },
  },
};
