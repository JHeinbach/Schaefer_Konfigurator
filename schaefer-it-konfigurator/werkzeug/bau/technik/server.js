/* =====================================================================
   Ansichten: Server und KI-Server
   Rückgabe von vorn und hinten: Anschlüsse als Punkte auf dem Blatt (siehe blatt.js und teile.js)
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { bedienteil, display, griff, laufwerke, lueftereinschub, netzteil, netzteilHoch, rj45, rueckwand, schlitze, sfp, slot, usb, vga } from './teile.js';

const SAND = S.sand;

/* ---------- Rückseiten ---------- */
/** Server 1 und 2 HE: Netzteile rechts, Netzwerk in der Mitte, Karten links. karten: Belegung der Slots von links */
function rueckFlach(bl, he, { stecker = 'c14', karten = [] } = {}) {
  rueckwand(bl, he);
  const a = bl.ebene(1.2), xn = -40, yn = 12;
  const strom = he === 1 ? [netzteil(a, 36, 2, 86, 40, stecker), netzteil(a, 126, 2, 86, 40, stecker)] : [netzteil(a, 126, 2, 86, 40, stecker), netzteil(a, 126, 45, 86, 40, stecker)];
  const { netz, mgmt } = anschluesse(a, xn, yn);
  if (he === 1) for (const [i, x] of [-208, -150].entries()) slot(a, x, 24, 52, 14, 0, karten[i]);
  else {
    for (let i = 0; i < 6; i++) slot(a, -208 + i * 52, 34, 46, 14, 0, karten[i]);
    for (let i = 0; i < 4; i++) slot(a, -208 + i * 78, 52, 74, 14, 0, karten[6 + i]);
    a.gitter('Abluftgitter', 'zink', -210, 118, 69, H(2) - 2, 0, 1, { rand: [6, 2], loch: 4.6, teilung: 5.6 });
  }
  return { strom, netz, mgmt };
}
/** Netzwerk, Verwaltung, Bildschirm und USB der Hauptplatine. Rechts von x = −80 (von hinten gesehen) bleiben sie, damit die Glasfaser im Schrank ihre Spur behält */
function anschluesse(a, xn, yn) {
  const mgmt = [rj45(a, xn - 34, yn)], netz = [0, 1].map(i => sfp(a, xn + i * 19, yn));
  vga(a, xn - 71, yn);
  for (const i of [0, 1]) usb(a, xn - 97.5, yn - 3.4 + i * 7);
  return { netz, mgmt };
}
/** Server ab 4 HE: vier Netzteile in einer Reihe unten, darüber stehende Karten */
function rueckHoch(bl, he, { stecker = 'c14', n = 4, karten = [], gitter = true } = {}) {
  rueckwand(bl, he);
  const a = bl.ebene(1.2), h = H(he), strom = [];
  for (let i = 0; i < 4; i++) {
    const x = -214 + i * 107;
    if (i >= 4 - n) strom.push(netzteil(a, x, 3, 104, 40, stecker));
    else a.platte('Blindeinschub', S.dunkel, x, x + 104, 3, 43, 0, 2);
  }
  const { netz, mgmt } = anschluesse(a, -40, 56);
  for (let i = 0; i < 10; i++) {
    const x = -200 + i * 40;
    slot(a, x, h - 108, 20, 98, 0, 'leer');
    if (karten.includes(i)) for (const y of [h - 92, h - 70]) sfpHoch(a, x + 10, y);
  }
  if (gitter) a.gitter('Abluftgitter', 'zink', 0, 206, 48, h - 111, 0, 1, { rand: 4, loch: 4.6, teilung: 5.6 });
  return { strom, netz, mgmt };
}
const sfpHoch = (a, x, y) => { if (a.fern) return; a.platte('SFP-Käfig', S.port, x - 5.6, x + 5.6, y - 9.5, y + 9.5, 0.8, 1.8); a.platte('SFP innen', S.tief, x - 4.6, x + 4.6, y - 8.5, y + 8.5, 1.8, 1.9); };
/** KI-Server ab 6 HE: sechs hohe Netzteile unten, Netzwerkeinschub, darüber die Lüfterwand */
function rueckKi(bl, he) {
  rueckwand(bl, he);
  const a = bl.ebene(1.2), h = H(he), strom = [], netz = [], mgmt = [];
  for (let i = 0; i < 6; i++) strom.push(netzteilHoch(a, -213 + i * 71.2, 3, 69.6, 84));
  const y0 = 2 * HE + 2;
  a.platte('Netzwerkeinschub', S.dunkel, -213, 213, y0, y0 + HE - 3, 0, 2, 1);
  const n = a.ebene(2);
  usb(n, -192, y0 + 15);
  usb(n, -192, y0 + 25);
  vga(n, -162, y0 + 20);
  rj45(n, -92, y0 + 20);
  mgmt.push(rj45(n, -74, y0 + 20));
  for (const x of [-46, -24]) netz.push(sfp(n, x, y0 + 20, 0, 18));
  for (let i = 0; i < 8; i++) sfp(n, 6 + i * 26, y0 + 20, 0, 21);
  for (const s of [-1, 1]) a.platte('Einschubhebel', S.hebel, s * 206 - 3, s * 206 + 3, y0 + 6, y0 + 34, 2, 8, 1);
  const ya = 3 * HE + 2, reihen = Math.max(1, Math.round((h - ya) / 90)), hoch = (h - ya - 2) / reihen;
  for (let j = 0; j < reihen; j++) for (let i = 0; i < 5; i++) lueftereinschub(a, -213 + i * 85.4, ya + j * hoch, 83.6, hoch - 2);
  return { strom, netz, mgmt };
}

/* ---------- Fronten: Server ---------- */
const seitenleiste = (bl, h, x1 = -199) => bl.platte('Gerätefront', S.rahmen, -214, x1, 2, h - 2, -1, 2.4);
/** Leuchten und Kennschild auf der linken Leiste */
const meldeleiste = (bl, h) => { if (bl.fern) return; for (let i = 0; i < 3; i++) bl.platte('Statusleuchte', i ? S.blau : S.gruen, -208, -205.5, h - 12 - i * 6, h - 9.5 - i * 6, 2.4, 2.8); };

function server1(bl) {
  const h = H(1);
  seitenleiste(bl, h);
  meldeleiste(bl, h);
  laufwerke(bl, { x0: -196, y0: 2.6, nx: 5, ny: 2, dx: 75, dy: 19.6 });
  bedienteil(bl, 198, h);
}
function server1voll(bl) {
  const h = H(1);
  seitenleiste(bl, h);
  meldeleiste(bl, h);
  laufwerke(bl, { x0: -196, y0: 2.6, nx: 4, ny: 1, dx: 96, dy: 29, stoff: S.rahmen });
  bl.gitter('Lüftungsleiste', S.dunkel, -196, 187, 32.6, h - 1.6, -1, 3, { rand: [4, 1.6], loch: 4, teilung: 5 });
  bedienteil(bl, 198, h);
}
function server2(bl) {
  const h = H(2);
  seitenleiste(bl, h, -201.5);
  meldeleiste(bl, h);
  laufwerke(bl, { x0: -199, y0: 6, nx: 24, ny: 1, dx: 15.9, dy: 77, hoch: true });
  bedienteil(bl, 200, h);
}
function server2voll(bl) {
  const h = H(2);
  seitenleiste(bl, h);
  meldeleiste(bl, h);
  laufwerke(bl, { x0: -197, y0: 3, nx: 4, ny: 3, dx: 96, dy: 27.8, stoff: S.rahmen });
  bedienteil(bl, 200, h);
}
function server4(bl) {
  const h = H(4);
  seitenleiste(bl, h, -201.5);
  meldeleiste(bl, h);
  laufwerke(bl, { x0: -199, y0: 5, nx: 24, ny: 1, dx: 15.9, dy: 77, hoch: true });
  bedienteil(bl, 200, 2 * HE);
  bl.gitter('Frontgitter', S.dunkel, -199, 214, 2 * HE, h - 2, -1, 4, { rand: [10, 8], loch: 7, teilung: 8.2, r: 3 });
  for (const s of [-1, 1]) griff(bl, s > 0 ? 196 : -181, 2 * HE + 14, s > 0 ? 196 : -181, h - 16, 3, 30);
  display(bl, 'text|OK|#8FE3A0|#0D2C44', -40, h - 26, 80, 13, 3);
}
/** Kantenserver: alle Anschlüsse vorn, Lüftergitter, zwei Laufwerke */
function kante(he) {
  return bl => {
    const h = H(he), y0 = he === 1 ? 0 : HE;
    bl.gitter('Frontgitter', S.graphit, -214, -10, he === 1 ? 2 : 2, he === 1 ? h - 2 : h - 2, -1, 3, { rand: [10, he === 1 ? 5 : 8], loch: 6, teilung: 7.2, r: 2 });
    bl.platte('Anschlussfeld', S.graphit, -9, 214, 2, h - 2, -1, 2, 1);
    laufwerke(bl, { x0: -4, y0: y0 + 4, nx: 2, ny: 2, dx: 58, dy: 18.4, dz: 2 });
    for (let i = 0; i < 4; i++) sfp(bl, 126 + i * 17.4, y0 + 13, 2);
    for (let i = 0; i < 2; i++) rj45(bl, 127 + i * 17, y0 + 30, 2);
    usb(bl, 164, y0 + 27, 2);
    usb(bl, 164, y0 + 34, 2);
    if (!bl.fern) { bl.scheibe('Ein-Taste', S.blau, 196, y0 + 31, 2, [[9, 0.8]]); bl.scheibe('Ein-Taste', S.taste, 196, y0 + 31, 2, [[6.6, 1.6]]); }
    if (he === 2) for (let i = 0; i < 4; i++) slot(bl, -4 + i * 54, 14, 50, 16, 2, i % 2 ? 'leer' : 'qsfp');
  };
}
/** Turmgehäuse auf der Seite: links Laufwerke stehend, rechts Gitter der Turmfront */
function turm(bl) {
  const h = H(5);
  bl.platte('Turmfront', S.graphit, -214, 214, 2, h - 2, -1, 8, 6);
  const f = bl.ebene(8);
  f.gitter('Lufteinlass', S.dunkel, 6, 202, 14, h - 14, 0, 2, { rand: 9, loch: 7, teilung: 8.4, r: 5 });
  laufwerke(f, { x0: -146, y0: 14, nx: 5, ny: 2, dx: 29, dy: (h - 28) / 2, hoch: true, dz: 0 });
  f.platte('Blende optisches Laufwerk', S.rahmen, -168, -152, 60, h - 40, -0.5, 1.5, 1);
  bedienteil(f, -190, 100, 60);
  if (!f.fern) for (let i = 0; i < 3; i++) usb(f, -190, 24 + i * 11, 0);
}
/** Vier Knoten, je sechs Laufwerke */
function mehrknoten(bl) {
  const h = H(2);
  laufwerke(bl, { x0: -199, y0: 6, nx: 24, ny: 1, dx: 16.6, dy: 77, hoch: true, stoff: S.rahmen, taste: S.tasteHell });
  for (const s of [-1, 1]) {
    bl.platte('Bedienleiste', S.rahmen, s > 0 ? 201 : -214, s > 0 ? 214 : -201, 2, h - 2, -1, 3);
    if (!bl.fern) for (let i = 0; i < 2; i++) { bl.scheibe('Ein-Taste', S.blau, s * 207.5, 22 + i * 44, 3, [[8, 1]]); bl.scheibe('Ein-Taste', S.taste, s * 207.5, 22 + i * 44, 3, [[6, 1.6]]); bl.platte('Statusleuchte', S.gruen, s * 207.5 - 1.2, s * 207.5 + 1.2, 33 + i * 44, 35.4 + i * 44, 3, 3.4); }
  }
}
function rueckKnoten(bl) {
  rueckwand(bl, 2);
  const a = bl.ebene(1.2), strom = [netzteil(a, 126, 2, 86, 40, 'c20'), netzteil(a, 126, 45, 86, 40, 'c20')], netz = [], mgmt = [];
  for (const s of [-1, 1]) for (const j of [0, 1]) {
    const x0 = s < 0 ? -214 : -45, y0 = 2 + j * 43;
    a.platte('Knoten', 'alu', x0, x0 + 168, y0, y0 + 40, 0, 1.5);
    const k = a.ebene(1.5);
    const v = rj45(k, x0 + 14, y0 + 12), n = [0, 1].map(i => sfp(k, x0 + 36 + i * 18, y0 + 12));
    // Im Schrank gezeichnet werden die Kabel eines Knotens; die der anderen lägen auf denselben Spuren
    if (!j && s > 0) {
      mgmt.push(v);
      netz.push(...n);
    }
    vga(k, x0 + 86, y0 + 12);
    slot(k, x0 + 6, y0 + 22, 66, 14);
    slot(k, x0 + 76, y0 + 22, 66, 14);
    if (!k.fern) { k.platte('Einschubhebel', S.hebel, x0 + 158, x0 + 163, y0 + 6, y0 + 34, 0, 9, 1); usb(k, x0 + 118, y0 + 12); }
  }
  return { strom, netz, mgmt };
}
/** Blade-Gehäuse: stehende Einschübe mit Laufwerken und Auswurfhebel */
function blades(he, n, reihen) {
  return bl => {
    const h = H(he), unten = he === 7 ? 4 : HE + 4, oben = h - (he === 7 ? 14 : 6), dx = 424 / n, dy = (oben - unten) / reihen;
    for (let j = 0; j < reihen; j++) for (let i = 0; i < n; i++) {
      const x = -212 + i * dx, y = unten + j * dy, w = dx - 2, hoch = dy - 3;
      bl.platte('Blade', S.rahmen, x, x + w, y, y + hoch, -1, 3, 1);
      if (bl.fern) {
        bl.platte('Laufwerksrahmen', S.taste, x + 6, x + w - 6, y + hoch * 0.82, y + hoch * 0.86, 3, 4);
        bl.platte('Lüftungsschlitze', S.tief, x + 5, x + w - 5, y + 16, y + hoch * 0.39, 3, 3.2);
        continue;
      }
      const quer = w > 34 ? 2 : 1, wl = Math.min(20, (w - 5) / quer - 1.5);
      for (let q = 0; q < quer; q++) laufwerke(bl, { x0: x + 3 + q * (wl + 2), y0: y + hoch * 0.42, nx: 1, ny: 1, dx: wl + 1.4, dy: Math.min(78, hoch * 0.44), hoch: true, dz: 3 });
      schlitze(bl, x + 5, x + w / 2 - 1.5, y + 16, y + hoch * 0.39, 3, Math.round(hoch / 16));
      schlitze(bl, x + w / 2 + 1.5, x + w - 5, y + 16, y + hoch * 0.39, 3, Math.round(hoch / 16));
      bl.platte('Auswurfhebel', S.taste, x + w / 2 - 5, x + w / 2 + 5, y + 2, y + 11, 3, 10, 1.5);
      bl.platte('Statusleuchte', S.gruen, x + 3, x + 5.4, y + hoch - 6, y + hoch - 3.6, 3, 3.4);
      bl.platte('Ein-Taste', S.blau, x + 8, x + 11, y + hoch - 6.4, y + hoch - 3.4, 3, 3.6);
    }
    if (he === 10) {
      for (let i = 0; i < 6; i++) { bl.platte('Netzteil', S.dunkel, -212 + i * 70.7, -212 + i * 70.7 + 69, 2, HE, -1, 3, 1); if (!bl.fern) { schlitze(bl, -207 + i * 70.7, -166 + i * 70.7, 8, HE - 5, 3, 6); bl.platte('Entriegelung', S.hebel, -158 + i * 70.7, -152 + i * 70.7, 10, 34, 3, 8, 1); } }
    } else display(bl, 'text|7 / 8 aktiv|#9FD8FF|#0D2C44', -60, h - 11.5, 120, 8, -1);
  };
}
function rueckBlades(he) {
  return bl => {
    rueckwand(bl, he);
    const a = bl.ebene(1.2), h = H(he), strom = [], netz = [], mgmt = [], y1 = 2 * HE + 2;
    for (let i = 0; i < 6; i++) strom.push(netzteilHoch(a, -213 + i * 71.2, 3, 69.6, 84));
    for (let i = 0; i < 2; i++) {
      a.platte('Netzwerkmodul', S.dunkel, -213, 213, y1 + i * HE, y1 + (i + 1) * HE - 2, 0, 2, 1);
      const k = a.ebene(2), y = y1 + i * HE + 20;
      [-164, -143, -122, -101, -44, -23, -2, 19, 40, 61, 82, 103].forEach((x, j) => {
        const p = sfp(k, x, y, 0, 18);
        if (!i && (j === 4 || j === 5)) netz.push(p);
      });
      const v = rj45(k, -74, y);
      if (!i) mgmt.push(v);
      if (!k.fern) k.platte('Entriegelung', S.hebel, 196, 202, y - 12, y + 12, 0, 7, 1);
    }
    const ya = y1 + 2 * HE, reihen = he > 7 ? 2 : 1, hoch = (h - ya - 2) / reihen;
    for (let j = 0; j < reihen; j++) for (let i = 0; i < 5; i++) lueftereinschub(a, -213 + i * 85.4, ya + j * hoch, 83.6, hoch - 2);
    return { strom, netz, mgmt };
  };
}

/* ---------- Fronten: KI-Server ---------- */
function gpu4(bl) {
  const h = H(4);
  bl.gitter('Frontgitter', SAND, -214, 214, 58, h - 3, 0, 3, { rand: [12, 10.5], loch: 9, teilung: 10.4, r: 5, offen: true });
  if (!bl.flach && !bl.fern) for (let i = 0; i < 4; i++) bl.ebene(-0.95).luefter(-156 + i * 104, 116, 98, 0);
  laufwerke(bl, { x0: -205, y0: 4, nx: 8, ny: 2, dx: 46, dy: 25 });
  bedienteil(bl, 190, 54);
}
function gpu2(bl) {
  const h = H(2);
  seitenleiste(bl, h, -201);
  meldeleiste(bl, h);
  for (let i = 0; i < 2; i++) bl.gitter('Beschleunigerschacht', SAND, -199 + i * 139, -62 + i * 139, 3, h - 3, -1, 4, { rand: [8, 7], loch: 8, teilung: 9.4, r: 3 });
  laufwerke(bl, { x0: 80, y0: 6, nx: 7, ny: 1, dx: 15.9, dy: 77, hoch: true });
  bedienteil(bl, 203, h);
}
/** Flüssiggekühlt: glatte Front mit Einschüben, Lüfter klein, Laufwerke in der Mitte */
function kiFluessig(bl) {
  const h = H(4);
  bl.platte('Beschleunigereinschub', S.graphit, -214, 214, 2 * HE, h - 2, -1, 3, 2);
  bl.gitter('Lufteinlass', S.dunkel, -150, 150, 2 * HE + 14, h - 14, 3, 1, { rand: 6, loch: 6, teilung: 7.4, r: 3 });
  for (const s of [-1, 1]) griff(bl, s * 184, 2 * HE + 12, s * 184, h - 14, 3, 30);
  laufwerke(bl, { x0: -198, y0: 5, nx: 8, ny: 1, dx: 16.2, dy: 77, hoch: true });
  bl.platte('Rechnereinschub', S.graphit, -62, 214, 3, 2 * HE - 3, -1, 3, 2);
  for (let i = 0; i < 3; i++) slot(bl, -50 + i * 58, 12, 52, 16, 3, i ? 'leer' : 'qsfp');
  bl.gitter('Lufteinlass', S.dunkel, -52, 126, 36, 2 * HE - 8, 3, 1, { rand: 4, loch: 5, teilung: 6.2, r: 2 });
  bedienteil(bl.ebene(3), 200, 2 * HE);
  if (!bl.fern) { rj45(bl, 144, 20, 3); usb(bl, 166, 20, 3); vga(bl, 156, 50, 3); }
}
function rueckFluessig(bl) {
  const r = rueckHoch(bl, 4, { stecker: 'c20', karten: [0, 1, 2, 3], gitter: false }), a = bl.ebene(1.2);
  // Vor- und Rücklauf mit tropffreien Kupplungen, Kennring blau und rot
  for (const [x, farbe] of [[70, 'kunststoff:#1565C0'], [130, S.rot]]) {
    a.scheibe('Kühlmittelkupplung', S.port, x, 56, 0, [[27, 4], [22, 7], [17, 8]]);
    a.scheibe('Kennring', farbe, x, 56, 4, [[25, 4]]);
  }
  return r;
}
/** Große KI-Server: Gitter mit Lüftern, Rechnereinschub mit Laufwerken und Anzeige */
function ki(he, stoff = SAND) {
  return bl => {
    const h = H(he), y = 3 * HE;
    bl.gitter('Frontgitter', stoff, -214, 214, y, h - 2, 0, 4, { rand: [14, 12], loch: 9, teilung: 10.4, r: 5, offen: true });
    if (!bl.flach && !bl.fern) { const zeilen = Math.max(1, Math.round((h - y) / 100)), d = Math.min(98, (h - y - 20) / zeilen); for (let j = 0; j < zeilen; j++) for (let i = 0; i < 4; i++) bl.ebene(-0.95).luefter(-150 + i * 100, y + 10 + (j + 0.5) * ((h - y - 20) / zeilen), d, 0); }
    for (const s of [-1, 1]) griff(bl, s * 197, y + 20, s * 197, Math.min(h - 20, y + 170), 4, 32);
    bl.platte('Rechnereinschub', S.dunkel, -214, 214, 2, y - 2, -1, 1.5, 2);
    laufwerke(bl, { x0: -204, y0: HE + 6, nx: 10, ny: 1, dx: 16.4, dy: 77, hoch: true, dz: 1.5 });
    bl.gitter('Lufteinlass', S.dunkel, -30, 150, HE + 8, y - 8, 1.5, 1, { rand: 5, loch: 6, teilung: 7.2, r: 2 });
    display(bl, 'tafel|Bereit|72 %', 164, HE + 36, 40, 40, 1.5);
    for (let i = 0; i < 6; i++) slot(bl, -204 + i * 58, 12, 53, 22, 1.5, i % 2 ? 'leer' : 'qsfp');
    if (!bl.fern) { rj45(bl, 156, 24, 1.5); usb(bl, 174, 19, 1.5); usb(bl, 174, 29, 1.5); }
    bedienteil(bl.ebene(1.5), 200, HE);
  };
}

export const SERVER = {
  sa: { ohr: S.dunkel, vorn: server1, hinten: bl => rueckFlach(bl, 1) },
  s1: { ohr: S.dunkel, vorn: server1voll, hinten: bl => rueckFlach(bl, 1, { karten: ['rj'] }) },
  sb: { ohr: S.dunkel, vorn: server2, hinten: bl => rueckFlach(bl, 2, { karten: ['qsfp'] }) },
  s2: { ohr: S.dunkel, vorn: server2voll, hinten: bl => rueckFlach(bl, 2, { karten: ['rj', 'leer', 'qsfp'] }) },
  s4: { ohr: S.dunkel, vorn: server4, hinten: bl => rueckHoch(bl, 4, { karten: [0, 1] }) },
  sk: { ohr: S.graphit, vorn: kante(1), hinten: bl => rueckFlach(bl, 1) },
  sl: { ohr: S.graphit, vorn: kante(2), hinten: bl => rueckFlach(bl, 2) },
  st: { ohr: S.graphit, vorn: turm, hinten: bl => rueckHoch(bl, 5, { n: 2 }) },
  sm: { ohr: S.dunkel, vorn: mehrknoten, hinten: rueckKnoten },
  sn: { ohr: S.dunkel, vorn: blades(7, 8, 1), hinten: rueckBlades(7) },
  so: { ohr: S.dunkel, vorn: blades(10, 8, 2), hinten: rueckBlades(10) },
  k2: { ohr: SAND, vorn: gpu2, hinten: bl => rueckKi2(bl) },
  sg: { ohr: SAND, vorn: gpu4, hinten: bl => rueckHoch(bl, 4, { karten: [0, 1, 8, 9] }) },
  k4: { ohr: S.graphit, vorn: kiFluessig, hinten: rueckFluessig },
  k6: { ohr: SAND, vorn: ki(6), hinten: bl => rueckKi(bl, 6) },
  k8: { ohr: SAND, vorn: ki(8), hinten: bl => rueckKi(bl, 8) },
  kx: { ohr: SAND, vorn: ki(10), hinten: bl => rueckKi(bl, 10) },
};
/** 2 HE mit vier Beschleunigern: je zwei Netzteile außen, dazwischen Karten und Abluft */
function rueckKi2(bl) {
  rueckwand(bl, 2);
  const a = bl.ebene(1.2), strom = [];
  for (const x of [-214, 128]) for (const y of [2, 45]) strom.push(netzteil(a, x, y, 86, 40));
  const mgmt = [rj45(a, -74, 12)], netz = [0, 1].map(i => sfp(a, -40 + i * 19, 12));
  vga(a, 16, 12);
  for (const i of [0, 1]) usb(a, 48, 8.6 + i * 7);
  for (let i = 0; i < 4; i++) slot(a, -122 + i * 62, 26, 58, 15, 0, i ? 'leer' : 'qsfp');
  a.gitter('Abluftgitter', 'zink', -124, 124, 46, H(2) - 3, 0, 1, { rand: 4, loch: 5.4, teilung: 6.6 });
  return { strom, netz, mgmt };
}
