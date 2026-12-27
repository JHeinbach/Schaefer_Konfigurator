/* =====================================================================
   Ansichten der Patchfelder: Kupfer, Glasfaser, modular, Spleißbox, Telefon
   ---------------------------------------------------------------------
   Rückgabe von vorn(bl): vorn = Mitte jeder Buchse 2,4 mm vor der Lochebene, hinten = Kabelanschluss 36 mm dahinter (gleiche Reihenfolge).
   Module und Kupplungen nach IEC 60603-7 (RJ45) und IEC 61754-20 (LC-Duplex). Rahmen und Schienen sind übliche Bauformen (Annahme, nur Ansicht).
   ===================================================================== */
import { HE, H, S } from './blatt.js';
import { keystone, lcDuplex, rueckwand } from './teile.js';

/** Gehäusetiefe hinter der Front */
const RUMPF = 34;
const HINTEN = -36;
const VORN = 2.4;

/** Mitten von n Plätzen mit Abstand dx, nach je sechs 2 mm Lücke */
function plaetze(n, dx) {
  const x0 = (-(n - 1) / 2) * dx - (Math.ceil(n / 6) - 1);
  return Array.from({ length: n }, (_, i) => x0 + i * dx + Math.floor(i / 6) * 2);
}
/** Dunkle Flächen statt einzelner Buchsen in der Fernansicht */
function fernPorts(bl, xs, y, b, h, stoff = S.tief) {
  for (let k = 0; k < xs.length; k += 6) bl.platte('Ports', stoff, xs[k] - b / 2, xs[Math.min(k + 5, xs.length - 1)] + b / 2, y - h / 2, y + h / 2, 2, 2.3);
}
/** Reihe von Buchsen: art 'rj' | 'lc' | 'tel'. Gibt die Ausschnitte zurück */
function reihe(bl, xs, y, art, aus) {
  const lc = art === 'lc', l = [];
  for (const x of xs) {
    l.push([x, y - 1 + (lc ? 1 : 0), lc ? 13.4 : art === 'tel' ? 13.2 : 14.8, lc ? 10 : 14.4]);
    aus.vorn.push([x, y, VORN]);
    aus.hinten.push([x, y, HINTEN]);
  }
  if (bl.fern) fernPorts(bl, xs, y, lc ? 13 : 14.6, lc ? 9.6 : 12, lc ? S.tuerkis : S.tief);
  else for (const x of xs) lc ? lcDuplex(bl, x, y, VORN) : keystone(bl, x, y, VORN);
  return l;
}
const platte = (bl, loecher, stoff = S.dunkel) => bl.blech('Patchfeld Front', stoff, -214, 214, 1, H(1) - 0.4, 0, 2, { r: 1, loecher: bl.flach ? [] : loecher });

/** Rückseite: Buchsen von hinten, davor die Kabelabfangschiene. z = 0 der Zeichnung liegt bei der Einbautiefe */
function rueck(reihen, art) {
  return function hinten(bl) {
    if (bl.fern) return {};
    const a = bl.ebene(RUMPF - this.tiefe);
    if (bl.flach) rueckwand(a, 1, 'zink', 0.4);
    for (const { xs, y } of reihen) for (const x of xs) {
      if (art === 'lc') a.platte('LC-Kupplung', S.tuerkis, -x - 6.2, -x + 6.2, y - 4.6, y + 4.6, 0, 2);
      else {
        a.platte('Modul Rückseite', 'kunststoff:#7D8288', -x - 7, -x + 7, y - 6.6, y + 6.6, 0, 1.6);
        a.platte('Kabeltülle', S.rahmen, -x - 3.4, -x + 3.4, y - 3.4, y + 3.4, 1.6, 2);
      }
    }
    if (bl.flach) bl.platte('Kabelabfangschiene', 'edelstahl', -210, 210, 4, 7, -3, 0);
    return {};
  };
}
/** Schiene zum Abfangen der Kabel hinter dem Feld */
const schiene = T => (b, g) => {
  b.kasten('Kabelabfangschiene', 'zink', -210, 210, 4, 7, -T, -RUMPF, { in: g, still: true });
};
function feld(vorn, reihen, art, T = 110) {
  const a = { ohr: S.dunkel, rahmen: false, rumpfTiefe: RUMPF, vorn, tiefe: T, extra: schiene(T) };
  a.hinten = rueck(reihen, art).bind(a);
  return a;
}

const X24 = plaetze(24, 17.4), X48 = plaetze(24, 16.6), X12 = plaetze(12, 16.6), X25 = Array.from({ length: 25 }, (_, i) => (i - 12) * 16.2);
const neu = () => ({ vorn: [], hinten: [] });

const kupfer24 = feld(bl => {
  const aus = neu();
  platte(bl, reihe(bl, X24, 17.5, 'rj', aus));
  bl.nummern(24, 'n', X24[0] - 8.7, 32, 24 * 17.4 + 6, 7, 2);
  return aus;
}, [{ xs: X24, y: 17.5 }], 'rj');

/** Zwei Reihen: Spalte für Spalte, oben vor unten */
function zweireihig(xs, art, yo, yu) {
  return bl => {
    const o = neu(), u = neu(), aus = neu();
    platte(bl, [...reihe(bl, xs, yo, art, o), ...reihe(bl, xs, yu, art, u)]);
    xs.forEach((_, i) => {
      aus.vorn.push(o.vorn[i], u.vorn[i]);
      aus.hinten.push(o.hinten[i], u.hinten[i]);
    });
    bl.nummern(xs.length, 'k', xs[0] - 8.3, (yo + yu) / 2 - 1.65, xs.at(-1) - xs[0] + 16.6, 3.4, 2);
    return aus;
  };
}
const kupfer48 = feld(zweireihig(X48, 'rj', 31, 11.5), [{ xs: X48, y: 31 }, { xs: X48, y: 11.5 }], 'rj');
const glas24 = feld(bl => {
  const aus = neu();
  platte(bl, reihe(bl, X48, 20, 'lc', aus));
  bl.nummern(24, 'n', X48[0] - 8.3, 32, 24 * 16.6 + 6, 7, 2);
  return aus;
}, [{ xs: X48, y: 20 }], 'lc');
const glas12 = feld(bl => {
  const aus = neu();
  platte(bl, reihe(bl, X12, 20, 'lc', aus));
  bl.nummern(12, 'n', X12[0] - 8.3, 32, 12 * 16.6 + 2, 7, 2);
  for (const s of [-1, 1]) {
    bl.platte('Blindplatte', S.graphit, s * 156 - 44, s * 156 + 44, 11, 30, 2, 2.8, 1);
    for (const q of [-38, 38]) bl.scheibe('Schraube', S.port, s * 156 + q, 20.5, 2.8, [[5, 1.2]]);
  }
  return aus;
}, [{ xs: X12, y: 20 }], 'lc');
const glas48 = feld(zweireihig(X48, 'lc', 31, 13), [{ xs: X48, y: 31 }, { xs: X48, y: 13 }], 'lc');
/** Hohe Dichte: drei Reihen, 72 × LC-Duplex */
const Y3 = [35.4, 22.2, 9];
const glas72 = feld(bl => {
  const r = Y3.map(() => neu()), l = Y3.flatMap((y, j) => reihe(bl, X48, y, 'lc', r[j]));
  platte(bl, l);
  if (!bl.fern) ['A', 'B', 'C'].forEach((t, j) => bl.text(t, -212, Y3[j] - 4, 8, 8, 2));
  return { vorn: X48.flatMap((_, i) => r.map(q => q.vorn[i])), hinten: X48.flatMap((_, i) => r.map(q => q.hinten[i])) };
}, Y3.map(y => ({ xs: X48, y })), 'lc');

/** Vier Einsätze: Kupfer, Kupfer, Glasfaser, MPO */
const EINSATZ = [-160.5, -53.5, 53.5, 160.5];
const XM = EINSATZ.map(m => Array.from({ length: 6 }, (_, i) => m + (i - 2.5) * 15.6));
const modular = feld(bl => {
  const aus = neu();
  platte(bl, EINSATZ.map(m => [m, 22, 98, 34]));
  EINSATZ.forEach((m, k) => {
    bl.platte('Einsatz', k < 2 ? S.graphit : S.hell, m - 51, m + 51, 4, 40, -2, 2.6, 1);
    const e = bl.ebene(0.6);
    if (k < 3) {
      const o = neu();
      reihe(e, XM[k], 20, k < 2 ? 'rj' : 'lc', o);
      aus.vorn.push(...o.vorn);
      aus.hinten.push(...o.hinten);
    } else for (const x of XM[k]) {
      aus.vorn.push([x, 20, VORN]);
      aus.hinten.push([x, 20, HINTEN]);
      if (bl.fern) continue;
      e.platte('MPO-Kupplung', S.tuerkis, x - 6.6, x + 6.6, 14.6, 25.4, 0, VORN);
      e.platte('MPO-Öffnung', S.tief, x - 4.6, x + 4.6, 17, 23, VORN, VORN + 0.05);
    }
    for (const s of [-1, 1]) bl.scheibe('Schnellverschluss', S.taste, m + s * 46.5, 34, 2.6, [[5.4, 2]]);
    if (!bl.fern) bl.platte('Beschriftungsstreifen', S.weiss, m - 40, m + 40, 31, 37, 2.6, 2.8);
  });
  return aus;
}, XM.map(xs => ({ xs, y: 20 })), 'rj');

/** Spleißbox: ausziehbares Gehäuse, 24 × LC-Duplex, hinten Kabelverschraubungen */
const spleissbox = {
  ohr: S.hell,
  stoff: S.hell,
  rahmen: false,
  vorn(bl) {
    const aus = neu(), l = reihe(bl, X48.map(x => x * 0.93), 20, 'lc', aus);
    bl.blech('Frontplatte', S.hell, -214, 214, 1, H(1) - 0.4, 0, 2, { r: 1, loecher: bl.flach ? [] : l });
    bl.nummern(24, 'n', -188, 32, 376, 7, 2);
    for (const s of [-1, 1]) {
      bl.scheibe('Schnellverschluss', S.tief, s * 204, 20, 2, [[11, 3]]);
      if (!bl.fern) bl.platte('Schlitz', S.port, s * 204 - 4, s * 204 + 4, 19.4, 20.6, 5, 5.1);
    }
    return aus;
  },
  hinten(bl) {
    rueckwand(bl, 1, S.hell, 0.8);
    const a = bl.ebene(0.8);
    for (const x of [-170, -130, 130, 170]) {
      a.scheibe('Kabelverschraubung', x < 0 ? S.taste : S.tief, x, HE / 2, 0, [[27, 6], [22, 9]]);
      if (!a.fern && x < 0) a.scheibe('Kabelöffnung', S.tief, x, HE / 2, 15, [[11, 0.1]]);
    }
    return {};
  },
};
/** Telefonfeld: 50 schmale Buchsen in zwei Reihen */
const telefon = feld(zweireihig(X25, 'tel', 31, 11.5), [{ xs: X25, y: 31 }, { xs: X25, y: 11.5 }], 'rj');

export const PATCH = { pa: kupfer24, pb: kupfer48, p1: glas12, pl: glas24, p5: glas48, p7: glas72, pm: modular, ps: spleissbox, pt: telefon };
