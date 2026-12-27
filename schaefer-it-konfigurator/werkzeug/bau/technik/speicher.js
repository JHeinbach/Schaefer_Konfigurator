/* =====================================================================
   Ansichten: Speicher und Bandbibliotheken
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { display, geraetestecker, griff, laufwerke, lueftereinschub, netzteil, rj45, rueckwand, schlitze, sfp, usb } from './teile.js';

/** Zwei Steuereinheiten übereinander oder nebeneinander, Netzteile außen */
function rueckSteuerung(bl, he, { T14 = 'c14' } = {}) {
  rueckwand(bl, he, 'zink', 0.2);
  const a = bl.ebene(1.2), strom = [netzteil(a, 126, 2, 86, 40, T14), netzteil(a, 126, 45, 86, 40, T14)], netz = [], mgmt = [];
  for (const j of [0, 1]) {
    const y0 = 2 + j * 43;
    bl.platte('Steuereinheit', 'alu', -214, 122, y0, y0 + 41, 0.2, 1.2, 1);
    const k = a;
    if (!k.fern) {
      for (const x of [-206, 112]) k.platte('Einschubhebel', S.taste, x - 3, x + 3, y0 + 5, y0 + 36, 0, 8, 1);
      schlitze(k, -196, -110, y0 + 24, y0 + 38, 0, 4);
      usb(k, 90, y0 + 12);
      for (let i = 0; i < 3; i++) k.platte('Statusleuchte', S.gruen, 60 + i * 7, 62 + i * 7, y0 + 30, y0 + 32, 0, 0.4);
    }
    for (let i = 0; i < 4; i++) sfp(k, -188 + i * 19, y0 + 12);
    if (!j) {
      mgmt.push(rj45(k, -74, 12));
      for (const i of [0, 1]) netz.push(sfp(k, -40 + i * 19, 12));
    } else { rj45(k, -74, y0 + 10); for (const i of [0, 1]) sfp(k, -40 + i * 19, y0 + 10); }
    for (let i = 0; i < 2; i++) sfp(k, 24 + i * 22, y0 + 12, 0, 18);
  }
  return { strom, netz, mgmt };
}
/** Höhere Speicher: vier Netzteile unten, Steuereinheiten, Lüfter */
function rueckSpeicherHoch(bl, he, { n = 4, stecker = 'c14' } = {}) {
  rueckwand(bl, he, 'zink', 0.6);
  const a = bl.ebene(1.2), h = H(he), strom = [], plaetze = n === 4 ? [0, 1, 2, 3] : [0, 3];
  for (let i = 0; i < 4; i++) {
    if (plaetze.includes(i)) strom.push(netzteil(a, -214 + i * 107, 3, 104, 40, stecker));
    else lueftereinschub(a, -214 + i * 107, 3, 104, 40, 0, S.dunkel, 2);
  }
  bl.platte('Steuereinheit', 'alu', -214, 214, 45, 2 * HE - 2 + 20, 0.6, 1.2);
  const mgmt = [rj45(a, -130, 56)], netz = [0, 1].map(i => sfp(a, -96 + i * 19, 56));
  for (let i = 0; i < 6; i++) sfp(a, 20 + i * 24, 56, 0, 18);
  if (!a.fern) { usb(a, -160, 56); schlitze(a, 20, 170, 72, 98, 0, 5); schlitze(a, -200, -60, 72, 98, 0, 5); }
  const y0 = 112, reihe = h - y0 - 3;
  for (let i = 0; i < 4; i++) lueftereinschub(a, -213 + i * 107, y0, 105, Math.min(reihe, 105), 0, S.dunkel, 1);
  if (reihe > 112) a.gitter('Abluftgitter', 'zink', -213, 213, y0 + 107, h - 3, 0, 1, { rand: 5, loch: 4.6, teilung: 5.6 });
  return { strom, netz, mgmt };
}

function platten12(bl) {
  laufwerke(bl, { x0: -205, y0: 3, nx: 4, ny: 3, dx: 102.6, dy: 27.8, stoff: S.rahmenHell, taste: S.tasteHell });
}
function platten24(bl) {
  const h = H(2);
  for (const s of [-1, 1]) bl.platte('Seitenblende', S.hell, s > 0 ? 201 : -214, s > 0 ? 214 : -201, 1.4, h - 1, -1, 4, 2);
  laufwerke(bl, { x0: -199, y0: 6, nx: 24, ny: 1, dx: 16.6, dy: 77, hoch: true, stoff: S.rahmenHell, taste: S.tasteHell });
  if (!bl.fern) for (let i = 0; i < 3; i++) bl.platte('Statusleuchte', i ? S.blau : S.gruen, -209, -206, 60 + i * 7, 62.4 + i * 7, 4, 4.4);
}
/** Flash-Speicher: 28 schmale Module hinter einem leuchtenden Rand */
function flash(bl) {
  const h = H(3);
  bl.platte('Gerätefront', S.graphit, -214, 214, 1.4, h - 1, -1, 1, 2);
  laufwerke(bl, { x0: -196, y0: 10, nx: 28, ny: 1, dx: 14, dy: 108, hoch: true, stoff: 'kunststoff:#2A2C30', taste: S.hebel, dz: 1 });
  bl.platte('Leuchtband', S.blau, -196, 196, 120.6, 122, 1, 1.8);
  for (const s of [-1, 1]) bl.platte('Griffblende', S.dunkel, s > 0 ? 199 : -213, s > 0 ? 213 : -199, 6, h - 6, 1, 14, 3);
}
/** Toplader: Platten von oben, vorn Gitter und zwei Griffe. boden = Schubladen übereinander */
function toplader(he, boden) {
  return bl => {
    const h = H(he), hoch = (h - 6) / boden;
    for (let j = 0; j < boden; j++) {
      const y0 = 3 + j * hoch;
      bl.gitter('Schubladenfront', S.dunkel, -214, 214, y0, y0 + hoch - 2, 0, 3, { rand: [46, 14], loch: 5.5, teilung: 6.8, r: 4 });
      for (const s of [-1, 1]) {
        griff(bl, s * 188, y0 + hoch * 0.2, s * 188, y0 + hoch * 0.8, 3, 30);
        if (!bl.fern) bl.platte('Verriegelung', S.hebel, s * 206 - 4, s * 206 + 4, y0 + hoch / 2 - 12, y0 + hoch / 2 + 12, 3, 9, 2);
      }
      if (!bl.fern) for (let i = 0; i < 4; i++) bl.platte('Statusleuchte', i === 3 ? S.blau : S.gruen, -30 + i * 18, -26 + i * 18, y0 + hoch - 9.5, y0 + hoch - 7, 3, 3.4);
      if (!bl.fern) bl.text(boden > 1 ? `Schublade ${boden - j}` : 'Platten von oben', 60, y0 + hoch - 12.5, 80, 8, 3, { farbe: '#B9BFC5' });
    }
  };
}
/** Bestehender Speicher 4 HE: Gitter mit Tragegriffen */
function speicher4(bl) {
  const h = H(4);
  bl.gitter('Frontgitter', S.dunkel, -214, 214, 3, h - 3, 0, 1.2, { rand: [12, 14], loch: 5.5, teilung: 6.6, r: 4 });
  for (const s of [-1, 1]) griff(bl, s * 150, 40, s * 150, h - 40, 1.2, 32.8);
  if (!bl.fern) for (let i = 0; i < 6; i++) bl.platte('Statusleuchte', i === 5 ? 'led:#FFB437' : S.gruen, -57 + i * 10, -54 + i * 10, h - 12, h - 9.6, 1.2, 1.6);
}
/** Kleiner Netzwerkspeicher: vier Einschübe, Tasten und USB rechts */
function nas(bl) {
  const h = H(1);
  bl.platte('Gerätefront', S.rahmen, -214, 214, 1.4, h - 1, -1, 2, 2);
  laufwerke(bl, { x0: -208, y0: 5, nx: 4, ny: 1, dx: 92, dy: 34.6, stoff: S.rahmenHell, taste: S.taste, dz: 2 });
  if (bl.fern) return;
  bl.scheibe('Ein-Taste', S.blau, 200, 30, 2, [[9.5, 0.8]]);
  bl.scheibe('Ein-Taste', S.taste, 200, 30, 2, [[7, 1.8]]);
  usb(bl, 200, 12, 2);
  for (let i = 0; i < 4; i++) bl.platte('Statusleuchte', i ? S.gruen : S.blau, 172 + i * 5, 174 + i * 5, 34, 36, 2, 2.4);
  for (let i = 0; i < 2; i++) bl.platte('Taste', S.taste, 171 + i * 9, 177 + i * 9, 24, 28, 2, 2.8, 1);
}
function rueckNas(bl) {
  rueckwand(bl, 1);
  const a = bl.ebene(1.2), strom = [geraetestecker(a, 188, 22, 0, 'c14')], netz = [], mgmt = [];
  for (let i = 0; i < 3; i++) a.luefter(-150 + i * 46, 22, 38, 0);
  for (let i = 0; i < 4; i++) { const p = rj45(a, 20 + i * 18, 13); if (i < 2) netz.push(p); }
  mgmt.push(rj45(a, 104, 13));
  usb(a, 126, 10); usb(a, 126, 18);
  schlitze(a, 14, 134, 28, 38, 0, 3);
  a.platte('Blindplatte', 'alu', 150, 166, 6, 38, 0, 0.8);
  return { strom, netz, mgmt };
}
/** Bandbibliothek: Magazine links und rechts, Anzeige in der Mitte */
function band(he) {
  return bl => {
    const h = H(he), reihen = he === 3 ? 1 : 2, hoch = (h - 16) / reihen;
    bl.platte('Bibliotheksfront', S.rahmen, -214, 214, 1.4, h - 1, 0, 8, 4);
    for (const s of [-1, 1]) for (let r = 0; r < reihen; r++) {
      const y0 = 10 + r * hoch;
      bl.platte('Magazin', S.tief, s * 130 - 74, s * 130 + 74, y0, y0 + hoch - 6, 8, 10, 2);
      if (bl.fern) continue;
      const n = Math.floor((hoch - 18) / 22);
      for (let i = 0; i < n; i++) {
        bl.platte('Magazinfach', S.mittel, s * 130 - 66, s * 130 + 66, y0 + 8 + i * 22, y0 + 26 + i * 22, 10, 11, 1);
        bl.platte('Griffmulde', S.tief, s * 130 - 16, s * 130 + 16, y0 + 20 + i * 22, y0 + 24 + i * 22, 11, 11.1);
      }
    }
    display(bl, 'bildschirm|Archiv', -42, h - (he === 3 ? 64 : 84), 84, he === 3 ? 52 : 62, 8);
    if (bl.fern) return;
    for (let i = 0; i < 4; i++) bl.scheibe('Taste', S.taste, -27 + i * 18, he === 3 ? 52 : 160, 8, [[11, 2]]);
    for (let i = 0; i < 4; i++) bl.platte('Statusleuchte', i === 3 ? 'led:#FFB437' : S.gruen, -28 + i * 18, -25.5 + i * 18, he === 3 ? 36 : 144, he === 3 ? 38.4 : 146.4, 8, 8.4);
    bl.platte('Kassettenschacht', S.tief, -40, 40, 14, 24, 8, 8.4, 1);
    if (he > 3) for (let i = 0; i < 4; i++) bl.platte('Kassettenschacht', S.tief, -40, 40, 40 + i * 20, 50 + i * 20, 8, 8.4, 1);
  };
}
function rueckBand(he) {
  return bl => {
    rueckwand(bl, he, 'zink', 0.6);
    const strom = [netzteil(bl.ebene(0), 40, 4), netzteil(bl.ebene(0), 128, 4)], netz = [sfp(bl, -120, 20)], a = bl.ebene(0.6), h = H(he);
    rj45(a, -96, 20);
    usb(a, -76, 20);
    const n = he === 3 ? 1 : 3;
    for (let j = 0; j < n; j++) {
      const y0 = 50 + j * 68;
      a.platte('Bandlaufwerk', S.mittel, 40, 210, y0, y0 + 62, 0, 2, 1);
      a.luefter(176, y0 + 31, 52, 2);
      for (const i of [0, 1]) sfp(a, 62 + i * 22, y0 + 18, 2);
      if (!a.fern) for (const x of [46, 204]) a.scheibe('Rändelschraube', S.port, x, y0 + 54, 2, [[8, 6]]);
    }
    for (let j = 0; j < (he === 3 ? 1 : 3); j++) a.platte('Wartungsklappe', 'alu', -210, 30, 50 + j * 68, Math.min(h - 4, 112 + j * 68), 0, 0.8, 2);
    return { strom, netz };
  };
}

export const SPEICHER = {
  da: { ohr: S.hell, vorn: platten12, hinten: bl => rueckSteuerung(bl, 2) },
  d1: { ohr: S.hell, vorn: platten24, hinten: bl => rueckSteuerung(bl, 2) },
  d3: { ohr: S.graphit, vorn: flash, hinten: rueckFlash },
  db: { ohr: S.hell, vorn: speicher4, hinten: bl => rueckSpeicherHoch(bl, 4) },
  d6: { ohr: S.dunkel, vorn: toplader(4, 1), hinten: bl => rueckSpeicherHoch(bl, 4, { n: 2 }) },
  d9: { ohr: S.dunkel, vorn: toplader(5, 2), hinten: bl => rueckSpeicherHoch(bl, 5, { n: 2, stecker: 'c20' }) },
  dn: { ohr: S.dunkel, vorn: nas, hinten: rueckNas },
  dt: { ohr: S.mittel, vorn: band(3), hinten: rueckBand(3) },
  dl: { ohr: S.mittel, vorn: band(6), hinten: rueckBand(6) },
};
/** Flash-Speicher: zwei Steuereinheiten übereinander, daneben je ein Netzteil */
function rueckFlash(bl) {
  rueckwand(bl, 3);
  const a = bl.ebene(1.2), strom = [], netz = [], mgmt = [];
  for (const j of [0, 1]) {
    const y0 = 2 + j * 65;
    strom.push(netzteil(a, 126, y0 + 10, 86, 40));
    a.platte('Steuereinheit', 'alu', -214, 122, y0, y0 + 63, 0, 1.6, 1);
    const k = a.ebene(1.6);
    if (!j) mgmt.push(rj45(k, -190, y0 + 14)); else rj45(k, -190, y0 + 14);
    for (let i = 0; i < 4; i++) { const p = sfp(k, -160 + i * 19, y0 + 14); if (!j && i < 2) netz.push(p); }
    for (let i = 0; i < 4; i++) { k.platte('Slotblech', S.port, -200 + i * 72, -134 + i * 72, y0 + 32, y0 + 48, 0, 0.8); for (const q of [0, 1]) sfp(k, -184 + i * 72 + q * 30, y0 + 40, 0.8, 18); }
    schlitze(k, -70, 80, y0 + 6, y0 + 24, 0, 4);
    if (!k.fern) k.platte('Einschubhebel', S.hebel, 98, 104, y0 + 8, y0 + 54, 0, 9, 1);
  }
  return { strom, netz, mgmt };
}
