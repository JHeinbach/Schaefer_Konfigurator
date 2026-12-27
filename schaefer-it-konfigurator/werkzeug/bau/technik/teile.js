/* =====================================================================
   Gemeinsame Teile der IT-Geräte: Laufwerke, Buchsen, Netzteile, Lüfter, Griffe
   ---------------------------------------------------------------------
   Alle Funktionen zeichnen auf ein Blatt (blatt.js) und gelten damit für 3D-Modell und 2D-Zeichnung.
   Buchsen und Stecker geben ihren Mittelpunkt [x, y, z] zurück; dort setzen die Kabel an.
   Maße der Stecker und Buchsen: 19-Zoll-Raster nach IEC 60297-3-100, Gerätestecker nach IEC 60320 (C14 27 × 20 mm, C20 33 × 25 mm), RJ45 nach IEC 60603-7,
   SFP-Käfig 14 mm, QSFP/OSFP-Käfig 19 bis 23 mm breit. Alles andere sind übliche Bauformen (Annahme, nur Ansicht).
   ===================================================================== */
import { langloch, rechteck } from '../kern.js';
import { N } from '../masse.js';
import { HE, HALB, H, S } from './blatt.js';

const LB = N.lochbreite / 2;

/* ---------- Gehäuse ---------- */
/** Gehäusekasten hinter der Front, nur im 3D-Modell. front: dunkler Rahmen direkt hinter der Lochebene */
export function gehaeuse(b, g, he, T, { stoff = 'zink', front = true } = {}) {
  const h = H(he), o = { in: g, still: true };
  b.kasten('Gerätegehäuse', stoff, -217, 217, 0.6, h, -T, front ? -14 : -1, o);
  if (front) b.kasten('Frontrahmen', S.tief, -217, 217, 0.6, h, -14, -1, o);
}
/** Befestigungswinkel links und rechts mit Schrauben */
export function ohren(bl, he, stoff = S.dunkel) {
  const h = H(he), ys = he === 1 ? [HE / 2] : [N.loch1, he * HE - N.loch1];
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 217 : -HALB;
    if (bl.flach || bl.fern) bl.platte('Montagelasche', stoff, x0, x0 + 24.3, 0.6, h, 0, 2);
    else bl.b.prisma('Montagelasche', stoff, { o: [x0, 0.6, bl.dz], t: 2, kontur: rechteck(0, 0, 24.3, h - 0.6, 1), loecher: ys.map(y => langloch(s * LB - x0, y - 0.6, 10, 6.6)), in: bl.g, still: true });
    for (const y of ys) {
      bl.scheibe('Geräteschraube', 'zink', s * LB, y, 2, [[11, 1.6], [8, 1.2]]);
      if (!bl.fern) bl.platte('Kreuzschlitz', S.tief, s * LB - 2, s * LB + 2, y - 0.5, y + 0.5, 4.78, 4.82);
    }
  }
}
/** Dunkle Fläche, auf der die Teile einer Front sitzen; in der 2D-Zeichnung der Grund */
export const grund = (bl, he, stoff = S.tief) => { if (bl.flach) bl.platte('Frontrahmen', stoff, -217, 217, 0.6, H(he), -14, -1); };
/** Rückwand über die ganze Höhe */
export const rueckwand = (bl, he, stoff = 'zink', t = 1.2, y0 = 0.6, y1 = H(he)) => bl.platte('Rückwand', stoff, -217, 217, y0, y1, 0, t);

/* ---------- Buchsen ---------- */
export function rj45(bl, x, y, z = 0) {
  if (bl.fern) return [x, y, z + bl.dz + 0.9];
  bl.platte('RJ45-Buchse', S.port, x - 7.6, x + 7.6, y - 6.6, y + 6.6, z, z + 0.8);
  bl.platte('RJ45 innen', S.tief, x - 5.9, x + 5.9, y - 4.9, y + 4.6, z + 0.8, z + 0.9);
  if (!bl.flach) bl.platte('RJ45 Kontakte', S.gold, x - 4, x + 4, y + 2.6, y + 3.8, z + 0.9, z + 0.93);
  bl.platte('RJ45 Rastnase', S.port, x - 1.6, x + 1.6, y - 4.9, y - 3.4, z + 0.9, z + 0.94);
  return [x, y, z + bl.dz + 0.9];
}
export function sfp(bl, x, y, z = 0, breit = 14) {
  if (bl.fern) return [x, y, z + bl.dz + 1.1];
  bl.platte('SFP-Käfig', S.port, x - breit / 2 - 0.8, x + breit / 2 + 0.8, y - 5.6, y + 5.6, z, z + 1);
  bl.platte('SFP innen', S.tief, x - breit / 2, x + breit / 2, y - 4.6, y + 4.6, z + 1, z + 1.1);
  return [x, y, z + bl.dz + 1.1];
}
export function usb(bl, x, y, z = 0, hoch = false) {
  if (bl.fern) return;
  const [b, h] = hoch ? [5.6, 13] : [13, 5.6];
  bl.platte('USB-Buchse', S.port, x - b / 2, x + b / 2, y - h / 2, y + h / 2, z, z + 0.8);
  bl.platte('USB innen', S.tief, x - b / 2 + 0.7, x + b / 2 - 0.7, y - h / 2 + 0.7, y + h / 2 - 0.7, z + 0.8, z + 0.85);
  bl.platte('USB Zunge', S.blauDose, x - (hoch ? 1.6 : 4.8), x + (hoch ? 0 : 4.8), y - (hoch ? 4.8 : 0), y + (hoch ? 4.8 : 1.6), z + 0.85, z + 0.88);
}
export function vga(bl, x, y, z = 0) {
  if (bl.fern) return;
  bl.platte('VGA-Buchse', S.port, x - 15.5, x + 15.5, y - 6, y + 6, z, z + 0.8);
  bl.platte('VGA-Stecker', S.blauDose, x - 8.6, x + 8.6, y - 4.2, y + 4.2, z + 0.8, z + 4, 2.5);
  for (const s of [-1, 1]) bl.scheibe('Bolzen', S.port, x + s * 12.4, y, z + 0.8, [[4.6, 4]]);
}
/** Gerätestecker IEC 60320: C14 (10 A) oder C20 (16 A), quer = waagerecht. Rückgabe Mitte, 1,4 mm vor der Fläche */
export function geraetestecker(bl, x, y, z = 0, art = 'c14', hochkant = false) {
  const [b, h] = (hochkant ? [[22, 28], [26, 34]] : [[28, 22], [34, 26]])[art === 'c20' ? 1 : 0];
  bl.platte(art === 'c20' ? 'C20-Stecker' : 'C14-Stecker', S.tief, x - b / 2, x + b / 2, y - h / 2, y + h / 2, z, z + 1.4, 2);
  if (bl.fern) return [x, y, z + bl.dz + 1.4];
  bl.platte('Steckermulde', S.rahmenHell, x - b / 2 + 3, x + b / 2 - 3, y - h / 2 + 3, y + h / 2 - 3, z + 1.4, z + 1.45, 1.5);
  for (const [dx, dy] of [[-7, -1.5], [0, 3], [7, -1.5]]) bl.platte('Kontakt', S.port, x + dx * (hochkant ? 0.75 : 1) - 0.9, x + dx * (hochkant ? 0.75 : 1) + 0.9, y + dy - 2.2, y + dy + 2.2, z + 1.45, z + 1.5);
  return [x, y, z + bl.dz + 1.4];
}
/** Dose C13 oder C19 */
export function dose(bl, x, y, z = 0, art = 'c13') {
  const [b, h] = art === 'c19' ? [30, 24] : [25, 19];
  bl.platte(art === 'c19' ? 'C19-Dose' : 'C13-Dose', S.rahmen, x - b / 2, x + b / 2, y - h / 2, y + h / 2, z, z + 1.6, 3);
  if (bl.fern) return [x, y, z + bl.dz + 1.6];
  for (const [dx, dy] of [[-6.5, -2], [0, 3.4], [6.5, -2]]) bl.platte('Schlitz', S.tief, x + dx - (art === 'c19' && dx ? 2.6 : 1), x + dx + (art === 'c19' && dx ? 2.6 : 1), y + dy - (art === 'c19' ? 1 : 2.4), y + dy + (art === 'c19' ? 1 : 2.4), z + 1.6, z + 1.65);
  return [x, y, z + bl.dz + 1.6];
}
/** Doppelkupplung LC, Glasfaser */
export function lcDuplex(bl, x, y, z, { stoff = S.tuerkis, tief = 12.4 } = {}) {
  bl.platte('LC-Kupplung', stoff, x - 6.6, x + 6.6, y - 4.9, y + 4.9, z - tief, z);
  if (!bl.fern) for (const q of [-3.1, 3.1]) bl.platte('LC-Öffnung', S.tief, x + q - 2.2, x + q + 2.2, y - 2.8, y + 2.8, z, z + 0.05);
}
/** RJ45-Modul eines Patchfelds */
export function keystone(bl, x, y, z, stoff = 'kunststoff:#7D8288') {
  bl.platte('Keystone-Modul', stoff, x - 7.3, x + 7.3, y - 7.1, y + 7.1, z - 14.4, z);
  if (bl.fern) return;
  bl.platte('RJ45 innen', S.tief, x - 5.9, x + 5.9, y - 4.9, y + 4.4, z, z + 0.05);
  if (!bl.flach) bl.platte('RJ45 Kontakte', S.gold, x - 4, x + 4, y + 2.4, y + 3.6, z + 0.05, z + 0.08);
}
/** Metallrahmen um Ausschnitte eines Blechs: [[Mitte x, Mitte y, Breite, Höhe] …] */
export function buchsenrahmen(bl, l, z, stoff = S.port) {
  if (bl.fern) return;
  for (const [x, y, b, h] of l) {
    if (bl.flach) {
      bl.platte('Buchsenrahmen', stoff, x - b / 2 - 0.8, x + b / 2 + 0.8, y - h / 2 - 0.8, y + h / 2 + 0.8, z, z + 0.2);
      bl.platte('Buchse innen', S.tief, x - b / 2, x + b / 2, y - h / 2, y + h / 2, z, z + 0.3);
    } else bl.blech('Buchsenrahmen', stoff, x - b / 2 - 0.8, x + b / 2 + 0.8, y - h / 2 - 0.8, y + h / 2 + 0.8, z, 0.5, { loecher: [[x, y, b, h]] });
  }
}

/* ---------- Netzteile, Lüfter, Karten ---------- */
/** Netzteil im Einschub: Gerätestecker links, Lüfter rechts, Bügelgriff, Entriegelung, Leuchte. Rückgabe: Mitte des Steckers */
export function netzteil(bl, x0, y0, w = 86, h = 40, stecker = 'c14') {
  const ym = y0 + h / 2, schmal = w < 78;
  bl.platte('Netzteil', 'zink', x0, x0 + w, y0, y0 + h, 0, 3);
  const p = geraetestecker(bl, schmal ? x0 + w / 2 - 4 : x0 + 20, ym, 3, stecker);
  if (schmal) {
    if (bl.fern) return p;
    bl.platte('Griff', S.taste, x0 + w - 5, x0 + w - 1.5, y0 + 6, y0 + h - 6, 3, 13);
    bl.platte('Statusleuchte', S.gruen, x0 + 2, x0 + 5, y0 + h - 6, y0 + h - 3, 3, 3.4);
    return p;
  }
  bl.luefter(x0 + w - 25, ym, 34, 3);
  if (bl.fern) { bl.platte('Lüfter', S.tief, x0 + w - 42, x0 + w - 8, ym - 17, ym + 17, 3, 3.3); return p; }
  bl.platte('Griff', S.taste, x0 + w - 5, x0 + w - 1.5, y0 + 6, y0 + h - 6, 3, 13);
  bl.platte('Entriegelung', S.hebel, x0 + 38, x0 + 42, y0 + 3, y0 + 13, 3, 7, 1);
  bl.platte('Statusleuchte', S.gruen, x0 + 38.4, x0 + 41.4, y0 + h - 7, y0 + h - 4, 3, 3.4);
  return p;
}
/** Hohes Netzteil großer Gehäuse: Stecker unten, Lüfter oben */
export function netzteilHoch(bl, x0, y0, w = 70, h = 85, stecker = 'c20') {
  const xm = x0 + w / 2;
  bl.platte('Netzteil', 'zink', x0, x0 + w, y0, y0 + h, 0, 3);
  const p = geraetestecker(bl, xm, y0 + 18, 3, stecker);
  const d = Math.min(w - 12, h - 40);
  bl.luefter(xm, y0 + h - d / 2 - 5, d, 3);
  if (bl.fern) return p;
  bl.platte('Griff', S.taste, x0 + 3, x0 + 7, y0 + 32, y0 + h - 8, 3, 14, 1);
  bl.platte('Entriegelung', S.hebel, x0 + w - 8, x0 + w - 4, y0 + 34, y0 + 48, 3, 8, 1);
  bl.platte('Statusleuchte', S.gruen, x0 + w - 7.5, x0 + w - 4.5, y0 + h - 8, y0 + h - 5, 3, 3.4);
  return p;
}
/** Lüftereinschub: Platte, Gitter, Griffmulde, Leuchte */
export function lueftereinschub(bl, x0, y0, w, h, z = 0, stoff = S.dunkel, n = 1) {
  bl.platte('Lüftereinschub', stoff, x0, x0 + w, y0, y0 + h, z, z + 3, 1);
  const dq = Math.min(h - 6, w / n - 4), dh = Math.min(w - 6, h / n - 4), quer = dq >= dh, d = quer ? dq : dh;
  for (let i = 0; i < n; i++) bl.luefter(quer ? x0 + ((i + 0.5) * w) / n : x0 + w / 2, quer ? y0 + h / 2 : y0 + ((i + 0.5) * h) / n, d, z + 3);
  if (bl.fern) return;
  bl.platte('Entriegelung', S.hebel, x0 + 1.5, x0 + 4.5, y0 + 3, y0 + 13, z + 3, z + 6, 1);
}
/** Slotblech einer Erweiterungskarte mit Lüftungsschlitzen; karte: 'leer' | 'qsfp' | 'rj' */
export function slot(bl, x0, y0, w, h, z = 0, karte = 'leer') {
  const quer = w > h;
  bl.platte('Slotblech', 'alu', x0, x0 + w, y0, y0 + h, z, z + 0.8);
  if (karte === 'leer') bl.platte('Slotblech Lüftung', S.tief, x0 + (quer ? 5 : w * 0.3), x0 + w - (quer ? 5 : w * 0.3), y0 + (quer ? h * 0.34 : 8), y0 + h - (quer ? h * 0.34 : 8), z + 0.8, z + 0.85);
  else if (quer) for (const q of [0.3, 0.7]) (karte === 'rj' ? rj45 : sfp)(bl, x0 + w * q, y0 + h / 2, z + 0.8, 18);
}

/* ---------- Laufwerke ---------- */
/** Ein Laufwerksrahmen. hoch: stehend mit Hebel über die Länge, sonst liegend mit Entriegelung rechts */
export function laufwerk(bl, x, y, w, h, { hoch = false, stoff = S.rahmen, taste = S.taste } = {}) {
  bl.platte('Laufwerksrahmen', stoff, x, x + w, y, y + h, -1, 3.4);
  if (bl.fern) { if (!hoch) bl.platte('Laufwerk Lüftung', S.tief, x + 5, x + w - 18, y + 3, y + h - 3, 3.4, 3.45); return; }
  if (hoch) {
    bl.platte('Entriegelung', taste, x + 1.8, x + w - 1.8, y + h - 14, y + h - 2, 3.4, 5, 0.8);
    bl.platte('Hebel', taste, x + w * 0.5 - 1.1, x + w * 0.5 + 1.1, y + 10, y + h - 15, 3.4, 4.2);
    const n = Math.max(2, Math.round((h - 24) / 10));
    for (let k = 0; k < n; k++) for (const s of bl.flach ? [0] : [-1, 1]) bl.platte('Lüftungsschlitz', S.tief, x + w / 2 + (s ? s * w * 0.3 : 0) - (s ? 1.6 : w * 0.38), x + w / 2 + (s ? s * w * 0.3 : 0) + (s ? 1.6 : w * 0.38), y + 13 + k * 10, y + 20 + k * 10, 3.4, 3.45);
    return;
  }
  bl.platte('Entriegelung', taste, x + w - 13, x + w - 1.8, y + 1.6, y + h - 1.6, 3.4, 5, 0.8);
  const n = Math.max(3, Math.round((w - 24) / 13)), q = (w - 24) / n;
  for (let k = 0; k < n; k++) bl.platte('Lüftungsschlitz', S.tief, x + 5 + k * q, x + 5 + k * q + q - 2.4, y + 3, y + h - 3, 3.4, 3.45);
  if (h > 20) bl.platte('Hebel', taste, x + 5, x + w - 15, y + h / 2 - 1.2, y + h / 2 + 1.2, 3.45, 4.3);
}
/** Feld aus nx × ny Laufwerken mit Statusleuchten */
export function laufwerke(bl, { x0, y0, nx, ny, dx, dy, hoch = false, stoff, taste, dz = 0 }) {
  const f = dz ? bl.ebene(dz) : bl;
  if (f.fern && hoch && nx > 6) {
    // Fernansicht: ein Feld je Reihe, Hebelband oben, wenige Fugen
    const b = nx * dx - 1.4;
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * dy, h = dy - 1.6;
      f.platte('Laufwerksrahmen', stoff || S.rahmen, x0, x0 + b, y, y + h, -1, 3.4);
      f.platte('Entriegelung', taste || S.taste, x0, x0 + b, y + h - 13, y + h - 3, 3.4, 4);
      for (let i = 2; i < nx; i += 2) f.platte('Fuge', S.tief, x0 + i * dx - 2, x0 + i * dx, y, y + h, 3.4, 4.1);
    }
    return;
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = x0 + i * dx, y = y0 + j * dy;
    laufwerk(f, x, y, dx - 1.4, dy - 1.6, { hoch, stoff, taste });
    if (f.fern) continue;
    f.platte('Statusleuchte', S.gruen, x + 2.2, x + 3.9, y + 3.6, y + 5, 3.45, 3.8);
    if ((i * 5 + j * 3) % 7) f.platte('Statusleuchte', S.blau, x + 5.4, x + 7.1, y + 3.6, y + 5, 3.45, 3.8);
  }
}
/** Waagerechte Lüftungsschlitze in n Reihen */
export function schlitze(bl, x0, x1, y0, y1, z, n) {
  if (bl.fern) return bl.platte('Lüftungsschlitze', S.tief, x0, x1, y0, y1, z, z + 0.1);
  const p = (y1 - y0) / n;
  for (let i = 0; i < n; i++) bl.platte('Lüftungsschlitz', S.tief, x0, x1, y0 + i * p, y0 + i * p + p * 0.62, z, z + 0.05);
}

/* ---------- Bedienung ---------- */
/** Bedienteil rechts neben den Laufwerken: Ein-Taste mit Leuchtring, USB, Leuchten */
export function bedienteil(bl, x, h, y0 = 0) {
  bl.platte('Bedienteil', S.rahmen, x - 8, x + 8, y0 + 2, y0 + h - 2, -1, 3);
  if (bl.fern) return;
  bl.scheibe('Ein-Taste', S.blau, x, y0 + h - 10, 3, [[8, 1]]);
  bl.scheibe('Ein-Taste', S.taste, x, y0 + h - 10, 3, [[6, 1.6]]);
  usb(bl, x, y0 + 12, 3, true);
}
/** Bügelgriff, senkrecht oder waagerecht */
export function griff(bl, x0, y0, x1, y1, z, tiefe = 33, { d = 9, stoff = 'alu' } = {}) {
  if (bl.flach) return bl.stab('Griff', stoff, d, [[x0, y0, z + tiefe], [x1, y1, z + tiefe]]);
  bl.stab('Griff', stoff, d, [[x0, y0, z], [x0, y0, z + tiefe], [x1, y1, z + tiefe], [x1, y1, z]], 12);
}
/** Anzeige in einem Rahmen mit Tasten daneben */
export function display(bl, art, x0, y0, b, h, z = 0, tasten = 0) {
  bl.platte('Anzeigerahmen', S.tief, x0 - 3, x0 + b + 3 + (tasten ? 13 : 0), y0 - 3, y0 + h + 3, z, z + 1.2, 2);
  bl.anzeige(art, x0, y0, b, h, z + 1.2);
  if (!bl.fern) for (let i = 0; i < tasten; i++) bl.platte('Taste', S.taste, x0 + b + 4, x0 + b + 12, y0 + ((i + 0.15) * h) / tasten, y0 + ((i + 0.85) * h) / tasten, z + 1.2, z + 2.4, 1);
}
/** Steckverbinder der Batterien: rot und schwarz nebeneinander */
export function batterie(bl, x, y) {
  if (bl.fern) {
    bl.platte('Batteriestecker', S.tief, x - 24, x + 24, y - 9, y + 9, 0, 16);
    return [x, y, bl.dz + 16];
  }
  bl.platte('Batteriestecker', S.rot, x - 24, x - 1, y - 9, y + 9, 0, 16, 2);
  bl.platte('Batteriestecker', S.tief, x + 1, x + 24, y - 9, y + 9, 0, 16, 2);
  return [x, y, bl.dz + 16];
}
/** Klemmkasten mit n Verschraubungen für festen Anschluss. Rückgabe: Mitten der Verschraubungen */
export function klemmkasten(bl, x, y, n, d = 30) {
  const w = n * (d + 18) + 20;
  bl.platte('Klemmkasten', S.mittel, x - w / 2, x + w / 2, y - 34, y + 34, 0, 46, 3);
  return Array.from({ length: n }, (_, i) => {
    const xx = x + (i - (n - 1) / 2) * (d + 18);
    bl.scheibe('Kabelverschraubung', 'messing', xx, y, 46, [[d + 6, 7], [d, 12]]);
    if (bl.flach) bl.scheibe('Kabelöffnung', S.tief, xx, y, 65, [[d * 0.7, 0.1]]);
    return [xx, y, bl.dz + 65];
  });
}
