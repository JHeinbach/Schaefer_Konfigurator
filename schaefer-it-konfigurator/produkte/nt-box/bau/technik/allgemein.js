/* =====================================================================
   Baukasten für Fronten und Rückseiten jeder Höhe von 1 bis 20 HE
   ---------------------------------------------------------------------
   Damit entstehen die eigenen Geräte des Anwenders. ansichtFuer(t) liefert { ohr, vorn(bl), hinten(bl) } nach t.front:
     server | speicher | switch | patch | usv | blende | leer
   t.farbe bestimmt Front und Befestigungswinkel. Die Rückseite trägt so viele Gerätestecker, wie t.netzteile nennt.
   ===================================================================== */
import { HE, H, S, farbeVon } from './blatt.js';
import { bedienteil, display, griff, keystone, laufwerke, lueftereinschub, netzteil, rj45, rueckwand, sfp, slot, geraetestecker, dose } from './teile.js';
import { rj45Feld } from './ports.js';

const hell = farbe => { const n = parseInt(farbe.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
/** Farbe um f aufhellen (> 0) oder abdunkeln (< 0) */
export function toenen(farbe, f) {
  const n = parseInt(farbe.slice(1), 16), ziel = f > 0 ? 255 : 0, q = Math.abs(f);
  return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * (1 - q) + ziel * q).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/* ---------- Rückseiten ---------- */
/** Netzteile unten rechts, bei 1 HE nebeneinander, sonst zweireihig. Rückgabe: Mitten der Stecker und linke Grenze */
export function netzteile(bl, he, n, stecker = 'c14') {
  const spalten = he === 1 ? n : Math.ceil(n / 2), w = spalten <= 2 ? 86 : spalten <= 4 ? 64 : 52, strom = [];
  for (let i = 0; i < n; i++) {
    const sp = he === 1 ? i : Math.floor(i / 2), y = he === 1 ? 2 : 2 + (i % 2) * 43;
    strom.push(netzteil(bl, 212 - (sp + 1) * (w + 2), y, w, 40, stecker));
  }
  return { strom, grenze: n ? 210 - spalten * (w + 2) : 210 };
}
/** Rückseite eines Servers oder Speichers: Netzteile, Netzwerk, Verwaltung, Karten, darüber Lüfter */
export function rueckServer(bl, { he, netzteile: n = 0, stecker }) {
  rueckwand(bl, he);
  const a = bl.ebene(1.2), h = H(he), { strom, grenze } = netzteile(a, he, n, stecker), netz = [], mgmt = [];
  if (grenze > -100) {
    const x = Math.max(-175, Math.min(-74, grenze - 60));
    mgmt.push(rj45(a, x - 30, 12));
    for (const i of [0, 1]) netz.push(sfp(a, x + i * 19, 12));
    if (he === 1) slot(a, -212, 24, Math.min(100, grenze + 208), 14);
    else for (let i = 0; i < 3 && -212 + (i + 1) * 52 < grenze; i++) slot(a, -212 + i * 52, 34, 48, 14, 0, i ? 'leer' : 'qsfp');
  }
  if (he > 2) {
    const reihen = Math.max(1, Math.floor((h - 90) / 90)), hoch = (h - 92) / reihen;
    for (let j = 0; j < reihen; j++) lueftereinschub(a, -212, 90 + j * hoch, 424, hoch - 3, 0, S.dunkel, Math.max(3, Math.floor(424 / hoch)));
  }
  return { strom, netz, mgmt };
}
/** Rückseite eines Switches: Netzteile außen, Lüfter dazwischen */
function rueckSwitch(bl, { he, netzteile: n = 0, stecker }) {
  rueckwand(bl, he, 'zink', 1);
  const a = bl.ebene(1), { strom, grenze } = netzteile(a, he, n, stecker), h = H(he), breite = grenze + 208;
  if (breite > 40) for (let j = 0; j < Math.min(3, he); j++) lueftereinschub(a, -210, 3 + j * HE, breite, 39, 0, S.dunkel, Math.max(1, Math.floor(breite / 60)));
  if (he > 3) lueftereinschub(a, -210, 3 * HE + 3, 420, h - 3 * HE - 6, 0, S.dunkel, Math.max(1, Math.round(420 / (h - 3 * HE))));
  return { strom };
}
/** Rückseite ohne Einschübe: Blech mit den Gerätesteckern */
function rueckGlatt(bl, { he, netzteile: n = 0, stecker }) {
  rueckwand(bl, he, S.dunkel, 1);
  const strom = [];
  for (let i = 0; i < n; i++) strom.push(geraetestecker(bl, 190 - i * 44, HE / 2, 1, stecker));
  return { strom };
}

/* ---------- Fronten ---------- */
const FRONTEN = {
  server(bl, { he, farbe }) {
    const h = H(he), f = `pulver:${farbe}`, dunkel = hell(farbe) < 110, rahmen = dunkel ? S.rahmen : S.rahmenHell;
    bl.platte('Gerätefront', f, -214, -199.5, 2, h - 2, -1, 2.4);
    if (he === 1) {
      laufwerke(bl, { x0: -196, y0: 3, nx: 4, ny: 1, dx: 94, dy: 39, stoff: rahmen });
      bedienteil(bl, 198, h);
      return;
    }
    if (he === 2) {
      laufwerke(bl, { x0: -196, y0: 6, nx: 24, ny: 1, dx: 15.8, dy: 77, hoch: true, stoff: rahmen });
      bedienteil(bl, 200, h);
      return;
    }
    laufwerke(bl, { x0: -196, y0: 4, nx: 24, ny: 1, dx: 15.8, dy: 77, hoch: true, stoff: rahmen });
    bedienteil(bl, 200, 2 * HE);
    bl.gitter('Frontgitter', f, -214, 214, 2 * HE - 2, h - 2, 0, 3, { rand: [12, 9], loch: 7, teilung: 8.2, r: 3 });
    if (he > 3) for (const s of [-1, 1]) griff(bl, s * 196, 2 * HE + 14, s * 196, Math.min(h - 16, 2 * HE + 130), 3, 30);
  },
  speicher(bl, { he, farbe }) {
    const h = H(he), reihen = he === 1 ? 1 : Math.floor((h - 4) / 27.8), dy = he === 1 ? 39 : 27.8, y0 = (h - reihen * dy) / 2 + 0.8;
    bl.platte('Gerätefront', `pulver:${farbe}`, -214, 214, 1, h - 0.6, -1, 0.4);
    laufwerke(bl, { x0: -205, y0, nx: 4, ny: reihen, dx: 102.6, dy, stoff: S.rahmenHell, taste: S.tasteHell });
  },
  switch(bl, { he, farbe }) {
    const vorn = [], uplink = [], karten = Math.min(he, 8);
    for (let i = 0; i < he; i++) {
      const y = (he - 1 - i) * HE;
      if (i >= karten) { bl.gitter('Leerplatz', `pulver:${farbe}`, -214, 214, y + 1, y + HE - 1.2, 0, 2, { rand: [24, 9], loch: 4, teilung: 5.4, form: 'rund' }); continue; }
      const p = rj45Feld(bl, y, { stoff: `pulver:${farbe}` });
      vorn.push(...p.vorn);
      uplink.push(...p.uplink);
      if (he > 2) for (const s of [-1, 1]) bl.platte('Kartenhebel', S.taste, s * 211 - 3, s * 211 + 3, y + 8, y + 36, 2, 9, 1);
    }
    return { vorn, uplink };
  },
  patch(bl, { he, farbe }) {
    const vorn = [], hinten = [], stoff = `pulver:${farbe}`;
    for (let r = he - 1; r >= 0; r--) {
      const y0 = r * HE, l = [];
      for (let i = 0; i < 24; i++) { const x = -203.1 + i * 17.4 + Math.floor(i / 6) * 2; l.push(x); vorn.push([x, y0 + 17.5, 2.4]); hinten.push([x, y0 + 17.5, -36]); }
      bl.blech('Patchfeld Front', stoff, -214, 214, y0 + 1, y0 + HE - 1.2, 0, 2, { r: 1, loecher: bl.flach ? [] : l.map(x => [x, y0 + 16.5, 14.8, 14.4]) });
      if (bl.fern) for (let k = 0; k < 4; k++) bl.platte('Ports', S.tief, l[k * 6] - 7, l[k * 6 + 5] + 7, y0 + 11, y0 + 23, 2, 2.3);
      else for (const x of l) keystone(bl, x, y0 + 17.5, 2.4);
      bl.nummern(24, 'n', l[0] - 8.7, y0 + 32, l[23] - l[0] + 17.4, 7, 2);
    }
    return { vorn, hinten };
  },
  usv(bl, { he, farbe }) {
    const h = H(he), f = `pulver:${farbe}`, hoch = Math.min(h - 14, 92), breit = he === 1 ? 74 : 104;
    bl.gitter('Frontgitter', f, -214, 214 - breit - 24, 1, h, 0, 5, { rand: [10, he === 1 ? 6 : 10], loch: 6, teilung: 7.4, r: 2 });
    bl.platte('Bedienfeld', f, 214 - breit - 24, 214, 1, h, 0, 5, 2);
    display(bl, 'tafel|Netz|100 %', 214 - breit - 12, h - 7 - hoch, breit - (he === 1 ? 14 : 16), hoch, 5, he === 1 ? 0 : 3);
    if (he > 2) for (const s of [-1]) griff(bl, s * 200, 24, s * 200, Math.min(h - 20, 120), 5, 28);
  },
  blende(bl, { he, farbe, name }) {
    const h = H(he);
    bl.platte('Frontplatte', `pulver:${farbe}`, -214, 214, 0.6, h, 0, 2, 1);
    if (name) bl.text(name, -90, h / 2 - 7, 180, 14, 2, { farbe: hell(farbe) < 130 ? '#C9CED3' : '#2B2F33' });
  },
  leer(bl, { he, farbe, name }) {
    const h = H(he);
    bl.platte('Gerätefront', `pulver:${farbe}`, -214, 214, 1, h - 0.6, 0, 6, 4);
    if (!bl.fern) bl.platte('Statusleuchte', S.gruen, 196, 200, h / 2 - 1, h / 2 + 1, 6, 6.4);
    if (name) bl.text(name, -200, h / 2 - 8, 220, 16, 6, { farbe: hell(farbe) < 130 ? '#C9CED3' : '#2B2F33' });
  },
};

/** Ansicht eines Geräts nach seiner Frontart; name steht nur auf glatten Fronten */
export function ansichtFuer(t) {
  const front = FRONTEN[t.front] ? t.front : 'server', a = { he: t.he, farbe: t.farbe || '#24272B', name: String(t.name || '').replace(/\|/g, '/').slice(0, 40) };
  const hinten = { server: rueckServer, speicher: rueckServer, switch: rueckSwitch, usv: rueckUsv }[front] || rueckGlatt;
  return {
    ohr: `pulver:${a.farbe}`,
    rumpf: front !== 'blende' || t.netzteile > 0,
    vorn: bl => FRONTEN[front](bl, a),
    hinten: front === 'patch' || (front === 'blende' && !t.netzteile) ? bl => { if (bl.flach) rueckGlatt(bl, { he: t.he }); return {}; } : bl => hinten(bl, t),
  };
}
/** Rückseite einer USV: Netzeingang, Ausgangsdosen, Lüfter */
function rueckUsv(bl, { he, netzteile: n = 0, stecker }) {
  rueckwand(bl, he, S.dunkel, 1);
  const a = bl.ebene(1), strom = [], h = H(he);
  for (let i = 0; i < n; i++) strom.push(geraetestecker(a, 190 - i * 42, HE / 2, 0, stecker));
  const frei = 190 - Math.max(1, n) * 42;
  for (let i = 0; i < 8 && frei - i * 30 > -90; i++) dose(a, frei - i * 30, HE / 2, 0, 'c13');
  a.luefter(-160, h / 2, Math.min(h - 8, 90), 0);
  return { strom };
}
void farbeVon;
