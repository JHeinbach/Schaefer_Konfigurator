/* =====================================================================
   Ansichten der Netzwerkgeräte: Switches, Router, Firewalls, Lastverteiler, WLAN-Controller, KVM
   ---------------------------------------------------------------------
   Jede Ansicht: { ohr, stoff, vorn(bl), hinten(bl) } für blatt.js. Neutrale Geräte ohne Marken, übliche Bauformen (Annahme, nur Ansicht).
   Die Lage der Buchsen und Gerätestecker ist zugleich der Anschluss der Kabel (werkzeug/bau/verkabelung.js).
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { display, geraetestecker, lueftereinschub, netzteil, netzteilHoch, rj45, rueckwand, schlitze, sfp, usb, vga } from './teile.js';
import { portplatte, qsfpFeld, rj45Feld, sfpFeld } from './ports.js';

/* ---------- Rückseiten mit 1 HE ---------- */
/** Zwei Netzteile außen, vier Lüfter dazwischen */
function rueckZwei(bl, stecker = 'c14', farbe = S.dunkel) {
  rueckwand(bl, 1, 'zink', 1);
  const a = bl.ebene(1), strom = [-212, 126].map(x => netzteil(a, x, 2, 86, 40, stecker));
  for (let i = 0; i < 4; i++) lueftereinschub(a, -121 + i * 61, 3, 58, 38, 0, farbe);
  return { strom };
}
/** Festes Netzteil: Gerätestecker, zwei kleine Lüfter, Erdungsschraube */
function rueckFest(bl) {
  rueckwand(bl, 1, 'zink', 1);
  const a = bl.ebene(1), strom = [geraetestecker(a, 146, HE / 2, 0)];
  for (const x of [-170, -126]) a.luefter(x, HE / 2, 36, 0);
  schlitze(a, -60, 60, 13, 31, 0, 4);
  if (!a.fern) {
    a.scheibe('Erdungsschraube', S.gold, 196, HE / 2, 0, [[9, 1], [6, 3]]);
    a.platte('Typenschild', S.weiss, 78, 116, 12, 32, 0, 0.2);
  }
  return { strom };
}

/* ---------- Fronten mit 1 HE ---------- */
/** Leuchten und Verwaltungsbuchse links neben einem Portfeld, das nach rechts versetzt ist */
function verwaltung(bl, y0 = 0, x = -199) {
  if (bl.fern) return [rj45(bl, x, y0 + 26, 2)];
  bl.platte('Statusleuchte', S.gruen, x - 8, x - 5.6, y0 + 36, y0 + 38.4, 2, 2.4);
  bl.platte('Statusleuchte', S.blau, x - 2, x + 0.4, y0 + 36, y0 + 38.4, 2, 2.4);
  const p = rj45(bl, x, y0 + 26, 2);
  usb(bl, x, y0 + 11, 2);
  return [p];
}
/** 24 Ports links, daneben freie Fläche mit Schlitzen, rechts 4 Uplinks */
function front24(bl, stoff, poe) {
  const p = rj45Feld(bl, 0, { stoff, spalten: 12, uplinks: 4, versatz: 26, rahmen: poe ? S.gold : undefined });
  const mgmt = verwaltung(bl);
  schlitze(bl, 28, 128, 13, 32, 2, 5);
  if (poe) bl.text('PoE', 28, 34, 24, 7, 2, { farbe: '#E8B04A' });
  return { ...p, mgmt };
}
const switch24 = poe => ({ ohr: poe ? S.graphit : S.dunkel, stoff: S.mittel, vorn: bl => front24(bl, poe ? S.graphit : S.dunkel, poe), hinten: rueckFest });

/* ---------- Modulare Switches ---------- */
/** Linienkarte: Portfeld mit Auswurfhebeln außen */
function karte(bl, art, y0, stoff = S.dunkel) {
  const p = art === 'qsfp' ? qsfpFeld(bl, y0, { stoff, uplinks: 4 }) : art === 'sfp' ? sfpFeld(bl, y0, { stoff, uplinks: 4 }) : rj45Feld(bl, y0, { stoff });
  for (const s of [-1, 1]) {
    bl.platte('Kartenhebel', S.taste, s * 211 - 3, s * 211 + 3, y0 + 8, y0 + 36, 2, 9, 1);
    if (!bl.fern) bl.platte('Kartenverschluss', S.hebel, s * 211 - 1.5, s * 211 + 1.5, y0 + 30, y0 + 35, 9, 9.6);
  }
  return p;
}
/** Steuerkarte: Leuchten, Verwaltung, Konsole, USB */
function steuerkarte(bl, y0, x0 = -214, x1 = 214) {
  bl.platte('Steuerkarte', S.graphit, x0, x1, y0 + 1, y0 + HE - 1, 0, 2, 1);
  if (bl.fern) return;
  bl.leds('zeile|8', x0 + 14, y0 + 18, Math.min(90, (x1 - x0) * 0.35), 6, 2);
  const xm = (x0 + x1) / 2;
  for (const x of [xm - 6, xm + 12]) rj45(bl, x, y0 + HE / 2, 2);
  usb(bl, xm + 32, y0 + HE / 2, 2);
  schlitze(bl, xm + 46, x1 - 18, y0 + 14, y0 + 31, 2, 4);
  for (const x of [x0 + 5, x1 - 5]) bl.scheibe('Rändelschraube', S.port, x, y0 + HE / 2, 2, [[7, 4]]);
}
/** Netzteile von vorn: Lüftergitter und Griff */
function netzteileVorn(bl, n, y0, h) {
  const p = 428 / n;
  for (let i = 0; i < n; i++) {
    const x = -214 + i * p + 1, w = p - 2, d = Math.min(h - 14, w - 36);
    bl.platte('Netzteil', S.dunkel, x, x + w, y0, y0 + h, 0, 3, 1);
    bl.luefter(x + 10 + d / 2, y0 + h / 2, d, 3);
    if (bl.fern) continue;
    bl.platte('Netzteilgriff', S.taste, x + w - 14, x + w - 7, y0 + h * 0.2, y0 + h * 0.8, 3, 16, 2);
    bl.platte('Statusleuchte', S.gruen, x + w - 22, x + w - 19, y0 + h - 12, y0 + h - 9, 3, 3.4);
  }
}
/** Core-Switch: karten von unten nach oben, Steuerkarten, Netzteile unten */
function coreVorn(bl, { karten, steuer, netzHoehe, leer = 0 }) {
  const vorn = [], uplink = [];
  for (let i = 0; i < steuer; i++) steuerkarte(bl, netzHoehe + i * HE);
  karten.forEach((art, i) => {
    const p = karte(bl, art, netzHoehe + (steuer + i) * HE);
    vorn.push(...p.vorn);
    uplink.push(...p.uplink);
  });
  for (let i = 0; i < leer; i++) {
    const y = netzHoehe + (steuer + karten.length + i) * HE;
    bl.platte('Leerblende', S.dunkel, -214, 214, y + 1, y + HE - 1, 0, 2, 1);
    schlitze(bl, -170, 170, y + 14, y + 31, 2, 4);
  }
  return { vorn, uplink };
}
/** Rückseite mit Lüftereinschüben in Spalten und Reihen, darunter die Gerätestecker */
function coreHinten(bl, he, { n, spalten, reihen, y0 = 94, xs }) {
  rueckwand(bl, he, 'zink', 1);
  const strom = [], h = H(he), dx = 424 / spalten, dy = (h - y0 - 4) / reihen, a = bl.ebene(1);
  for (let i = 0; i < spalten; i++) for (let j = 0; j < reihen; j++) {
    const x = -212 + i * dx, y = y0 + j * dy;
    lueftereinschub(a, x + 1, y + 1, dx - 2, dy - 2, 0, S.dunkel);
    if (!a.fern) a.platte('Griffmulde', S.tief, x + dx / 2 - 22, x + dx / 2 + 22, y + dy - 8, y + dy - 4.5, 3, 3.05, 1);
  }
  for (let i = 0; i < n; i++) {
    const x = xs(i);
    if (!bl.fern) bl.platte('Steckerfeld', S.graphit, x - 30, x + 30, 18, 68, 1, 1.6, 2);
    strom.push(geraetestecker(bl, x, 43, 1.6, 'c20'));
  }
  return { strom };
}

/* ---------- Firewall, Router, Rechner im Netz ---------- */
/** Gruppe aus RJ45 (r), SFP (s) und QSFP (q) in zwei Reihen ab x0; Rückgabe Felder und nächste freie Stelle */
function gruppe(x0, art, spalten) {
  const [b, h, p] = { r: [11.8, 10.4, 15], s: [14.4, 9.4, 18], q: [19.4, 10, 23.6] }[art], l = [];
  for (let i = 0; i < spalten; i++) for (const j of [1, 0]) l.push({ x: x0 + p / 2 + i * p, y: 10.5 + j * 17.5, b, h, art });
  return { l, ende: x0 + spalten * p };
}
const punkte = (l, y0) => l.map(f => [f.x, y0 + f.y + 1, 2]);

const firewall = {
  ohr: S.hell,
  stoff: S.hell,
  vorn(bl) {
    const a = gruppe(22.5, 'r', 8), c = gruppe(154, 's', 3);
    portplatte(bl, 0, S.hell, [...a.l, ...c.l], { rahmen: S.mittel, gruppen: [[23, 142], [155, 207]] });
    display(bl, 'text|Firewall|#BFE6FF|#0D2C44', -187, 11, 64, 22, 2);
    if (!bl.fern) {
      bl.leds('zeile|6', -104, 19, 60, 6, 2);
      schlitze(bl, -104, -44, 9, 16, 2, 2);
      usb(bl, -26, 11, 2);
      rj45(bl, -4, 14, 2);
    }
    return { vorn: punkte(a.l, 0), uplink: [[163, 29, 2]] };
  },
  hinten: bl => rueckZwei(bl),
};
const firewall2 = {
  ohr: S.hell,
  stoff: S.hell,
  vorn(bl) {
    const h = H(2), oben = HE, a = gruppe(-120, 'r', 8), c = gruppe(8, 's', 6), d = gruppe(122, 'q', 2);
    bl.gitter('Frontgitter', S.hell, -214, 214, 1, HE - 1, 0, 2, { rand: [14, 7], loch: 5, teilung: 6.4 });
    if (bl.flach) portplatte(bl, oben, S.hell, [...a.l, ...c.l, ...d.l], { rahmen: S.mittel });
    else {
      portplatte(bl, oben, S.hell, [...a.l, ...c.l, ...d.l], { rahmen: S.mittel, gruppen: [[-119, -1], [9, 115], [123, 168]] });
      if (!bl.fern) bl.leds('ports|8', -120, oben + 18.4, 120, 3.2, 2);
    }
    display(bl, 'text|Firewall|#BFE6FF|#0D2C44', -204, oben + 13, 58, 20, 2);
    if (!bl.fern) {
      rj45(bl, 186, oben + 29, 2);
      usb(bl, 186, oben + 12, 2);
      bl.leds('zeile|6', -204, h - 7, 58, 4, 2);
    }
    return { vorn: punkte([...a.l, ...c.l], oben), uplink: punkte(d.l, oben) };
  },
  hinten(bl) {
    rueckwand(bl, 2, 'zink', 1);
    const a = bl.ebene(1), strom = [2, 45].map(y => netzteil(a, 126, y, 86, 40));
    for (let i = 0; i < 4; i++) lueftereinschub(a, -212 + i * 82, 3, 80, 81, 0, S.dunkel);
    return { strom };
  },
};
const router = {
  ohr: S.graphit,
  stoff: S.mittel,
  vorn(bl) {
    const a = gruppe(-60, 's', 4), c = gruppe(24, 'r', 3);
    portplatte(bl, 0, S.graphit, [...a.l, ...c.l], { gruppen: [[-59, 11], [25, 68]] });
    // zwei Kartenplätze rechts
    for (const y of [3, 23]) {
      bl.platte('Kartenplatz', 'alu', 82, 206, y, y + 18, 2, 3, 0.6);
      if (bl.fern) continue;
      for (const x of [98, 118, 138, 158]) sfp(bl, x, y + 9, 3);
      bl.scheibe('Rändelschraube', S.port, 200, y + 9, 3, [[6, 4]]);
      bl.scheibe('Rändelschraube', S.port, 86, y + 9, 3, [[6, 4]]);
    }
    const mgmt = [rj45(bl, -196, 12, 2), rj45(bl, -178, 12, 2)];
    if (!bl.fern) {
      usb(bl, -156, 12, 2);
      bl.leds('zeile|6', -204, 30, 66, 6, 2);
      schlitze(bl, -132, -72, 9, 35, 2, 6);
    }
    return { vorn: punkte(a.l, 0), uplink: punkte(c.l.slice(0, 2), 0), mgmt };
  },
  hinten: bl => rueckZwei(bl),
};
/** Lastverteiler und WLAN-Controller: Gitter, Anzeige, wenige schnelle Ports */
function dienst(titel, farbe, { r, s, q }) {
  return {
    ohr: farbe,
    vorn(bl) {
      const a = gruppe(-120, 'r', r), c = gruppe(a.ende + 8, 's', s), d = q ? gruppe(c.ende + 8, 'q', q) : { l: [], ende: c.ende }, ende = d.ende + 8;
      const alle = [...a.l, ...c.l, ...d.l];
      portplatte(bl, 0, farbe, alle, { x1: ende, gruppen: [[-119, a.ende - 1], [a.ende + 9, c.ende - 1]] });
      bl.gitter('Frontgitter', farbe, ende, 214, 1, H(1), 0, 2, { rand: [7, 7], loch: 5, teilung: 6.4, r: 1 });
      display(bl, `text|${titel}|#BFE6FF|#0D2C44`, -204, 12, 62, 21, 2);
      if (!bl.fern) bl.leds('zeile|4', -204, 36.4, 40, 4, 2);
      return { vorn: punkte(a.l.concat(q ? c.l : []), 0), uplink: punkte(q ? d.l : c.l, 0) };
    },
    hinten: bl => rueckZwei(bl),
  };
}
const kvm = {
  ohr: S.dunkel,
  vorn(bl) {
    bl.platte('Gerätefront', S.dunkel, -214, 214, 1.4, H(1) - 1, 0, 4, 3);
    if (bl.fern) return {};
    bl.text('1 bis 32', -200, 25, 60, 9, 4);
    for (let i = 0; i < 16; i++) for (const j of [0, 1]) {
      const x = -128 + i * 13.4;
      bl.platte('Wahltaste', S.rahmenHell, x, x + 10.4, 8 + j * 15, 19 + j * 15, 4, 5, 1);
      bl.platte('Tastenleuchte', (i * 3 + j) % 5 ? S.gruen : S.blau, x + 3.6, x + 6.8, 15.4 + j * 15, 16.8 + j * 15, 5, 5.2);
    }
    bl.anzeige('text|01|#FF6A4D|#1A0F0E', 104, 13, 30, 18, 4);
    usb(bl, 156, 28, 4);
    usb(bl, 156, 15, 4);
    bl.scheibe('Ein-Taste', S.taste, 194, HE / 2, 4, [[11, 1.4]]);
    return {};
  },
  hinten(bl) {
    rueckwand(bl, 1, S.dunkel, 1);
    const a = bl.ebene(1), netz = [], strom = [geraetestecker(a, 190, HE / 2, 0), geraetestecker(a, -190, HE / 2, 0)];
    for (let i = 0; i < 16; i++) for (const j of [1, 0]) { const x = -112 + i * 15.6; if (!a.fern) rj45(a, x, 13 + j * 17.5); }
    if (a.fern) for (const j of [1, 0]) a.platte('Ports', S.tief, -118, 128, 8 + j * 17.5, 18 + j * 17.5, 0, 0.2);
    vga(a, 152, HE / 2);
    usb(a, -160, 30);
    usb(a, -160, 14);
    netz.push(rj45(a, -140, 14));
    const mgmt = [rj45(a, -140, 31)];
    return { strom, netz, mgmt };
  },
};

export const NETZ = {
  n1: switch24(false),
  n2: switch24(true),
  na: { ohr: S.dunkel, stoff: S.mittel, vorn: bl => rj45Feld(bl), hinten: bl => rueckZwei(bl) },
  n4: {
    ohr: S.graphit,
    stoff: S.mittel,
    vorn: bl => rj45Feld(bl, 0, { stoff: S.graphit, uplinks: 6, rahmen: S.gold }),
    hinten: bl => rueckZwei(bl),
  },
  n5: { ohr: S.dunkel, stoff: S.mittel, vorn: bl => sfpFeld(bl), hinten: bl => rueckZwei(bl) },
  nb: { ohr: S.dunkel, stoff: S.mittel, vorn: bl => qsfpFeld(bl), hinten: bl => rueckZwei(bl) },
  n6: { ohr: S.graphit, stoff: S.mittel, vorn: bl => qsfpFeld(bl, 0, { stoff: S.graphit, breit: 20.4, hoch: 11.4 }), hinten: bl => rueckZwei(bl, 'c14', S.graphit) },
  n8: {
    ohr: S.graphit,
    stoff: S.mittel,
    vorn(bl) {
      const oben = qsfpFeld(bl, HE, { stoff: S.graphit, breit: 21.6, hoch: 12.4 }), unten = qsfpFeld(bl, 0, { stoff: S.graphit, breit: 21.6, hoch: 12.4 });
      return { vorn: [...oben.vorn, ...unten.vorn], uplink: [...oben.uplink, ...unten.uplink] };
    },
    hinten(bl) {
      rueckwand(bl, 2, 'zink', 1);
      const a = bl.ebene(1), strom = [-212, 142].map(x => netzteilHoch(a, x, 2, 70, 84, 'c20'));
      for (let i = 0; i < 4; i++) lueftereinschub(a, -138 + i * 69.5, 3, 67, 82, 0, S.graphit);
      return { strom };
    },
  },
  nd: {
    ohr: S.dunkel,
    stoff: S.mittel,
    vorn(bl) {
      const p = coreVorn(bl, { karten: ['qsfp', 'qsfp', 'sfp', 'rj'], steuer: 1, netzHoehe: 2 * HE });
      netzteileVorn(bl, 4, 2, 2 * HE - 4);
      return p;
    },
    hinten: bl => coreHinten(bl, 7, { n: 4, spalten: 3, reihen: 1, xs: i => -160 + i * 107 }),
  },
  nc: {
    ohr: S.dunkel,
    stoff: S.mittel,
    vorn(bl) {
      const p = coreVorn(bl, { karten: ['qsfp', 'qsfp', 'qsfp', 'rj', 'rj'], steuer: 1, netzHoehe: 2 * HE });
      netzteileVorn(bl, 4, 2, 2 * HE - 4);
      return p;
    },
    hinten: bl => coreHinten(bl, 8, { n: 4, spalten: 3, reihen: 2, xs: i => -160 + i * 107 }),
  },
  ne: {
    ohr: S.hell,
    stoff: S.hell,
    vorn(bl) {
      const p = coreVorn(bl, { karten: ['rj', 'rj', 'rj', 'rj', 'sfp'], steuer: 2, netzHoehe: 3 * HE });
      netzteileVorn(bl, 4, 1.5 * HE, 1.5 * HE - 2);
      bl.gitter('Lufteinlass', S.hell, -214, 214, 1, 1.5 * HE - 2, 0, 2, { rand: [12, 9], loch: 5, teilung: 6.6, r: 1 });
      return p;
    },
    hinten(bl) {
      rueckwand(bl, 10, S.hell, 1);
      const a = bl.ebene(1), h = H(10), strom = [];
      lueftereinschub(a, 60, 150, 152, h - 160, 0, S.dunkel, 2);
      for (let j = 0; j < 5; j++) schlitze(a, -190, 30, 160 + j * 54, 200 + j * 54, 0, 5);
      for (let i = 0; i < 4; i++) {
        const x = -160 + i * 107;
        a.platte('Steckerfeld', S.graphit, x - 34, x + 34, 40, 112, 0, 1, 2);
        strom.push(geraetestecker(a, x, 76, 1, 'c20'));
      }
      return { strom };
    },
  },
  n9: {
    ohr: S.dunkel,
    stoff: S.mittel,
    vorn(bl) {
      const p = coreVorn(bl, { karten: ['qsfp', 'qsfp', 'qsfp', 'qsfp', 'sfp', 'sfp', 'rj', 'rj'], steuer: 2, netzHoehe: 3 * HE });
      netzteileVorn(bl, 4, 1.5 * HE + 1, 1.5 * HE - 3);
      netzteileVorn(bl, 4, 2, 1.5 * HE - 3);
      return p;
    },
    hinten: bl => coreHinten(bl, 13, { n: 6, spalten: 3, reihen: 3, xs: i => -178 + i * 71.2 }),
  },
  nr: router,
  nf: firewall,
  ng: firewall2,
  nl: dienst('Verteiler', S.dunkel, { r: 1, s: 4, q: 2 }),
  nw: dienst('WLAN', S.graphit, { r: 2, s: 2, q: 0 }),
  nk: kvm,
};

