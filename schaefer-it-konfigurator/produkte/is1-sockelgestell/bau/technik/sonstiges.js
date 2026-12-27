/* =====================================================================
   Ansichten der übrigen Geräte: Konsole, Monitor, Tischgerät, Industrie-PC, Einplatinenrechner, Telefonanlage, Zeitserver, Kühleinschub
   ---------------------------------------------------------------------
   Neutrale Geräte ohne Marken, übliche Bauformen (Annahme, nur Ansicht).
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { display, geraetestecker, griff, lueftereinschub, rj45, rueckwand, schlitze, slot, usb, vga } from './teile.js';

/** Schublade mit Tastatur und Bildschirm, geschlossen */
const konsole = {
  ohr: S.dunkel,
  stoff: S.dunkel,
  vorn(bl) {
    bl.platte('Schubladenfront', S.rahmen, -214, 214, 1.4, H(1) - 1, 0, 14, 3);
    bl.platte('Griffmulde', S.tief, -52, 52, 10, 32, 14, 14.1, 4);
    if (!bl.fern) bl.platte('Griffleiste', S.rahmenHell, -48, 48, 27, 31, 14.1, 16, 1);
    bl.text('Konsole', 70, 16, 60, 11, 14);
    for (const s of [-1, 1]) bl.platte('Verriegelung', S.taste, s * 188 - 11, s * 188 + 11, 14, 30, 14, 17, 2);
    return {};
  },
  hinten(bl) {
    if (bl.flach) rueckwand(bl, 1, S.dunkel, 0);
    if (!bl.fern) {
      vga(bl, 0, 20, -3.2);
      usb(bl, -34, 20);
      schlitze(bl, 100, 190, 12, 32, 0, 4);
    }
    return { strom: [stecker(bl, -106, 20)], netz: [rj45(bl, 60, 20)] };
  },
};
/** Gerätestecker, der 1,6 mm vor der Rückwand endet */
function stecker(bl, x, y) {
  geraetestecker(bl, x, y, 0.2);
  return [x, y, bl.dz + 1.6];
}
const monitor = {
  ohr: S.dunkel,
  stoff: S.dunkel,
  vorn(bl) {
    const h = H(8);
    bl.platte('Monitorrahmen', S.rahmen, -214, 214, 1, h, 0, 6, 4);
    bl.platte('Bildschirmrand', S.tief, -206, 206, 20, h - 8, 6, 6.4, 3);
    bl.anzeige('bildschirm|Leitstand', -200, 26, 400, h - 40, 6.4);
    if (bl.fern) return {};
    for (let i = 0; i < 4; i++) bl.platte('Taste', S.taste, 120 + i * 18, 132 + i * 18, 8, 12, 6, 7.2, 1);
    bl.platte('Statusleuchte', S.gruen, 198, 201, 8.5, 11.5, 6, 6.6);
    return {};
  },
  hinten(bl) {
    const h = H(8);
    rueckwand(bl, 8, S.dunkel, 1);
    schlitze(bl, -170, 170, h - 90, h - 40, 1, 6);
    for (const sx of [-50, 50]) for (const y of [h / 2 - 50, h / 2 + 50]) bl.scheibe('Halterung', S.port, sx, y, 1, [[14, 3], [8, 5]]);
    if (!bl.fern) {
      vga(bl, -60, 40, 1);
      usb(bl, -20, 40, 1);
    }
    return { strom: [geraetestecker(bl, 60, 40, 1)] };
  },
};
/** Fachboden mit einem kleinen Tischgerät */
const fachboden = {
  ohr: S.dunkel,
  rumpf: false,
  vorn(bl) {
    const T = 400;
    bl.platte('Fachboden', S.dunkel, -217, 217, 1, 3, -T, -2);
    bl.platte('Fachboden Vorderkante', S.dunkel, -217, 217, 1, 20, -2, 0);
    for (const s of [-1, 1]) bl.platte('Seitenwand', S.dunkel, s * 216 - 1, s * 216 + 1, 3, 46, -T, -2);
    // Tischgerät mit eigenem Netzteil
    bl.platte('Tischgerät', S.weiss, -120, 90, 6, 48, -230, -24, 5);
    bl.platte('Gerätefuß', S.tief, -110, 80, 3, 6, -220, -34);
    bl.platte('Netzteil', S.tief, 120, 180, 3, 34, -220, -90, 4);
    if (bl.fern) return {};
    for (let i = 0; i < 6; i++) bl.platte('Statusleuchte', i % 4 === 3 ? S.blau : S.gruen, -104 + i * 13, -99 + i * 13, 32, 34, -24, -23.6);
    bl.platte('Zierstreifen', S.rahmenHell, -112, 82, 14, 15.4, -24, -23.8);
    bl.scheibe('Ein-Taste', S.taste, 70, 34, -24, [[9, 1.4]]);
    return {};
  },
  hinten(bl) {
    const a = bl.ebene(-170);
    if (bl.flach) {
      bl.platte('Fachboden', S.dunkel, -217, 217, 1, 3, -2, 0);
      for (const s of [-1, 1]) bl.platte('Seitenwand', S.dunkel, s * 216 - 1, s * 216 + 1, 3, 46, -2, 0);
      a.platte('Tischgerät', S.weiss, -90, 120, 6, 48, -2, 0, 5);
    }
    const netz = [rj45(a, 60, 26), rj45(a, 40, 26)];
    // Steckdose am hinteren Rand: hier endet das Netzkabel
    bl.platte('Kabelhalter', S.taste, 128, 164, 3, 30, -14, -1.4);
    return { netz, strom: [geraetestecker(bl, 146, 16, -1.4)] };
  },
};
const industriePc = {
  ohr: S.hell,
  stoff: S.hell,
  vorn(bl) {
    const h = H(4);
    bl.platte('Frontplatte', S.hell, -214, 214, 1, h, 0, 4, 2);
    bl.gitter('Filtergitter', S.hell, -200, -40, 16, h - 16, 4, 2, { rand: 10, loch: 5, teilung: 6.6, form: 'rund', r: 2 });
    bl.platte('Klappe', S.hell, -30, 172, 16, h - 16, 4, 8, 4);
    for (const s of [-1, 1]) griff(bl, s * 200, 34, s * 200, h - 34, 4, 32, { stoff: 'schwarz' });
    if (bl.fern) return {};
    bl.platte('Klappenfuge', S.taste, -30, 172, h - 46, h - 45, 8, 8.1);
    bl.scheibe('Schloss', S.port, 154, h - 31, 8, [[16, 2], [12, 1]]);
    bl.platte('Schlüsselschlitz', S.tief, 153.2, 154.8, h - 35, h - 27, 11, 11.1);
    bl.leds('zeile|4', -14, h - 34, 44, 6, 8);
    bl.platte('Laufwerksfach', S.rahmen, -16, 132, 82, 122, 8, 9, 1);
    bl.platte('Laufwerksfach', S.rahmen, -16, 132, 38, 78, 8, 9, 1);
    for (const y of [102, 58]) bl.platte('Entriegelung', S.taste, 112, 126, y - 5, y + 5, 9, 11, 1);
    usb(bl, -2, 27, 8);
    usb(bl, 18, 27, 8);
    return {};
  },
  hinten(bl) {
    rueckwand(bl, 4, S.hell, 1);
    const a = bl.ebene(1), h = H(4);
    for (let i = 0; i < 9; i++) slot(a, -206 + i * 21, 52, 18, 112, 0, 'leer');
    a.platte('Netzteil', 'zink', 4, 158, 78, h - 12, 0, 2);
    a.luefter(106, 122, 76, 2);
    const strom = [geraetestecker(a, 38, 122, 2)], netz = [rj45(a, 20, 40), rj45(a, 40, 40)];
    if (!a.fern) {
      vga(a, 80, 40);
      for (const x of [110, 128]) usb(a, x, 40);
    }
    return { strom, netz };
  },
};
/** Fünf stehende Einplatinenrechner hinter einem Blech mit Ausschnitten */
const einplatinen = {
  ohr: S.dunkel,
  stoff: S.dunkel,
  rahmen: false,
  vorn(bl) {
    const xs = Array.from({ length: 5 }, (_, i) => -166 + i * 83), vorn = [], l = [];
    for (const x of xs) {
      l.push([x - 20, 22, 16.4, 14.6], [x + 1, 22, 14.4, 16], [x + 20, 22, 14.4, 16]);
      vorn.push([x - 20, 22, 2.4]);
    }
    bl.blech('Frontplatte', S.dunkel, -214, 214, 1, H(1), 0, 2, { r: 1, loecher: bl.flach ? [] : l });
    if (bl.fern) return { vorn, uplink: [] };
    for (const [i, x] of xs.entries()) {
      bl.platte('RJ45-Buchse', S.port, x - 28, x - 12, 14.8, 29.2, -18, 2.1);
      bl.platte('RJ45 innen', S.tief, x - 25.9, x - 14.1, 17.2, 26.8, 2.1, 2.4);
      for (const q of [1, 20]) {
        bl.platte('USB-Buchse', S.port, x + q - 7, x + q + 7, 14.2, 29.8, -18, 2.1);
        for (const y of [18, 26]) {
          bl.platte('USB innen', S.tief, x + q - 6, x + q + 6, y - 2.6, y + 2.6, 2.1, 2.2);
          bl.platte('USB Zunge', S.blauDose, x + q - 4.8, x + q + 4.8, y, y + 1.6, 2.2, 2.3);
        }
      }
      bl.text(String(i + 1), x - 36, 32.6, 9, 8, 2);
      bl.platte('Statusleuchte', S.gruen, x + 30, x + 32, 35, 37, 2, 2.4);
      bl.scheibe('Rändelschraube', S.port, x + 36, 9, 2, [[7, 4]]);
      bl.scheibe('Rändelschraube', S.port, x - 36, 9, 2, [[7, 4]]);
    }
    return { vorn };
  },
  hinten(bl) {
    rueckwand(bl, 1, S.dunkel, 1);
    schlitze(bl, -190, 120, 14, 32, 1, 4);
    return { strom: [geraetestecker(bl, 146, HE / 2, 1)] };
  },
};
/** Telefonanlage: Steuerteil und Baugruppen mit RJ45 */
const telefonanlage = {
  ohr: S.hell,
  stoff: S.hell,
  vorn(bl) {
    const h = H(3), vorn = [];
    bl.platte('Frontplatte', S.hell, -214, 214, 1, h, 0, 2, 2);
    display(bl, 'text|08:15|#BFE6FF|#0D2C44', -200, h - 40, 60, 24, 2);
    if (!bl.fern) {
      bl.leds('zeile|4', -200, h - 58, 60, 6, 2);
      usb(bl, -192, 40, 2);
      rj45(bl, -166, 40, 2);
      schlitze(bl, -200, -142, 10, 26, 2, 3);
    }
    for (let k = 0; k < 4; k++) {
      const y = 8 + k * 30;
      bl.platte('Baugruppe', k === 3 ? S.graphit : S.weiss, -124, 206, y, y + 27, 2, 4, 1);
      if (bl.fern) { bl.platte('Ports', S.tief, -96, 96, y + 7, y + 20, 4, 4.2); }
      for (let i = 0; i < 12; i++) {
        const x = -92 + i * 16.4 + Math.floor(i / 4) * 4, p = rj45(bl, x, y + 13.5, 4);
        if (k < 3) vorn.push(p);
      }
      if (bl.fern) continue;
      for (const x of [-114, 196]) bl.scheibe('Rändelschraube', S.port, x, y + 13.5, 4, [[8, 4]]);
      bl.leds('zeile|4', 124, y + 11, 44, 5, 4);
    }
    return { vorn };
  },
  hinten(bl) {
    rueckwand(bl, 3, S.hell, 1);
    const a = bl.ebene(1);
    lueftereinschub(a, -200, 26, 160, 80, 0, S.dunkel, 2);
    schlitze(a, 0, 110, 40, 92, 0, 6);
    return { strom: [netzteilFest(a, 146, 30)] };
  },
};
/** Eingebautes Netzteil: Gerätestecker und Schalter untereinander */
function netzteilFest(bl, x, y) {
  const p = geraetestecker(bl, x, y);
  if (!bl.fern) {
    bl.platte('Schalterrahmen', S.tief, x - 11, x + 11, y + 20, y + 40, 0, 1.4, 1);
    bl.platte('Wippschalter', S.rot, x - 8, x + 8, y + 23, y + 37, 1.4, 4, 1);
  }
  return p;
}
const zeitserver = {
  ohr: S.dunkel,
  stoff: S.dunkel,
  vorn(bl) {
    bl.platte('Frontplatte', S.dunkel, -214, 214, 1, H(1), 0, 3, 1);
    display(bl, 'text|12:00:00|#7DF2B0|#0B1F16', -150, 10, 128, 25, 3);
    if (bl.fern) return {};
    ['Zeit', 'Netz', 'Alarm'].forEach((t, i) => {
      bl.platte('Statusleuchte', i === 2 ? S.rahmenHell : S.gruen, -204, -200, 33 - i * 10, 36 - i * 10, 3, 3.6);
      bl.text(t, -196, 30 - i * 10, 28, 8, 3);
    });
    for (const [x, y] of [[0, 22], [32, 22], [16, 32], [16, 12]]) bl.platte('Taste', S.taste, x - 7, x + 7, y - 4, y + 4, 3, 5, 1);
    for (const x of [44, 62]) bl.platte('Taste', S.tasteHell, x, x + 14, 18, 26, 3, 5, 1);
    for (const x of [100, 120, 140]) rj45(bl, x, HE / 2, 3);
    usb(bl, 168, HE / 2, 3);
    return {};
  },
  hinten(bl) {
    rueckwand(bl, 1, 'zink', 1);
    const a = bl.ebene(1), netz = [rj45(a, 60, HE / 2), rj45(a, 40, HE / 2)];
    if (!a.fern) {
      for (const x of [-190, -166, -142]) a.scheibe('Koaxbuchse', S.gold, x, HE / 2, 0, [[14, 2], [9.6, 9]]);
      a.platte('Klemmleiste', 'kunststoff:#3C8C4A', -112, -58, 14, 28, 0, 9, 1);
      usb(a, 10, HE / 2);
    }
    return { netz, strom: [geraetestecker(a, 146, HE / 2)] };
  },
};
/** Kühleinschub: Ausblasgitter vorn, Ansaugung und Rohranschlüsse hinten */
const kuehlung = {
  ohr: S.hell,
  stoff: S.hell,
  vorn(bl) {
    const h = H(5);
    bl.platte('Frontplatte', S.hell, -214, 214, 1, h, 0, 3, 2);
    bl.platte('Ausblas', S.tief, -204, 112, 14, h - 14, 3, 3.4, 2);
    const n = bl.fern ? 5 : 11, p = (h - 32) / n;
    for (let i = 0; i < n; i++) bl.platte('Lamelle', 'alu', -202, 110, 16 + i * p, 16 + i * p + p * 0.42, 3.4, 9);
    bl.platte('Bedienfeld', S.rahmen, 122, 206, 14, h - 14, 3, 6, 3);
    display(bl, 'text|22 °C|#BFE6FF|#0D2C44', 132, h - 62, 64, 34, 6);
    if (bl.fern) return {};
    for (let i = 0; i < 3; i++) bl.platte('Taste', S.taste, 134 + i * 22, 150 + i * 22, h - 88, h - 76, 6, 8, 1);
    bl.leds('zeile|4', 132, h - 106, 64, 6, 6);
    bl.scheibe('Ein-Taste', S.gruen, 164, 46, 6, [[18, 0.8]]);
    bl.scheibe('Ein-Taste', S.taste, 164, 46, 6, [[15, 1.8]]);
    return {};
  },
  hinten(bl) {
    const h = H(5);
    rueckwand(bl, 5, S.hell, 1);
    const a = bl.ebene(1);
    lueftereinschub(a, -206, 60, 300, 150, 0, S.dunkel, 2);
    for (const [x, d] of [[126, 22], [170, 30]]) {
      a.scheibe('Kältemittelanschluss', S.gold, x, h - 50, 0, [[d + 8, 6], [d, 14]]);
      if (!a.fern) a.scheibe('Rohröffnung', S.tief, x, h - 50, 14 + 6, [[d * 0.55, 0.1]]);
    }
    a.scheibe('Kondensatablauf', S.taste, 126, 80, 0, [[22, 4], [16, 12]]);
    if (!a.fern) schlitze(a, -206, 94, 16, 44, 0, 4);
    return { strom: [geraetestecker(a, 170, 36)] };
  },
};

export const SONSTIGES = { uk: konsole, om: monitor, of: fachboden, oi: industriePc, or: einplatinen, oa: telefonanlage, ot: zeitserver, ok: kuehlung };
