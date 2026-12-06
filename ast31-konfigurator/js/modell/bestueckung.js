/* =====================================================================
   AST31 – Beispielbestückung (nicht im Lieferumfang)
   ---------------------------------------------------------------------
   Werkzeug an der Lochwand (Hammer, Schraubendreher, Zange, Maulschlüssel an Haken) und Sichtlagerkästen auf den
   Verstellböden – zeigt, wofür die Teile da sind. Abschaltbar im Menü „Szene“.
   ===================================================================== */
import * as THREE from 'three';
import { MASS } from '../daten.js';
import { anordnung } from '../regeln.js';
import { W } from './werkstoff.js';
import { quader, rundQuader, zylinder, gruppe, netz } from './teile.js';

const ZL = -406;   // Vorderfläche der Lochwand

function haken(x, y) {
  return gruppe('Haken', zylinder(2.5, 48, 'z', x, y, ZL + 24, W.zink(), 'Hakenschaft', 10), zylinder(2.5, 18, 'y', x, y + 9, ZL + 47, W.zink(), 'Hakenspitze', 10));
}
function hammer(x, y) {
  return gruppe('Hammer', haken(x - 30, y), haken(x + 30, y),
    zylinder(14, 250, 'y', x, y - 105, ZL + 40, W.holzStiel(), 'Hammerstiel', 16),
    quader(x - 55, x + 55, y + 22, y + 52, ZL + 26, ZL + 56, W.zink(), 'Hammerkopf'));
}
function schraubendreher(x, y) {
  const g = gruppe('Schraubendreher', quader(x - 80, x + 80, y - 6, y + 6, ZL, ZL + 60, W.kunststoff(), 'Werkzeugleiste'));
  [[-60, W.gelb()], [-20, W.rot()], [20, W.gelb()], [60, W.rot()]].forEach(([dx, m], i) => {
    g.add(zylinder(14, 95, 'y', x + dx, y + 55, ZL + 35, m, 'Griff', 6), zylinder(3 + (i % 2), 110 + i * 15, 'y', x + dx, y - 55 - i * 7, ZL + 35, W.chrom(), 'Klinge', 10));
  });
  return g;
}
function zange(x, y) {
  const g = gruppe('Kombizange', haken(x, y));
  for (const s of [-1, 1]) {
    const griff = quader(-7, 7, -150, 0, -5, 5, W.rot(), 'Zangengriff'); griff.position.set(x + s * 18, y - 30, ZL + 44); griff.rotation.z = s * 0.12; g.add(griff);
  }
  g.add(quader(x - 14, x + 14, y - 30, y + 30, ZL + 38, ZL + 50, W.zink(), 'Zangenkopf'));
  return g;
}
function schluessel(x, y) {
  const g = gruppe('Maulschlüssel');
  for (let i = 0; i < 5; i++) {
    const l = 120 + i * 25, xx = x + i * 28;
    g.add(haken(xx, y), quader(xx - 6, xx + 6, y - l, y + 10, ZL + 40, ZL + 46, W.chrom(), 'Schlüsselschaft'), quader(xx - 12, xx + 12, y - l - 22, y - l, ZL + 40, ZL + 46, W.chrom(), 'Maul'));
  }
  return g;
}
function sichtlagerkasten(x0, x1, mat) {
  // Gr. 3 nach Bauart: Kasten mit Griff- und Sichtöffnung vorn (H 125, T 230)
  const g = gruppe('Sichtlagerkasten', rundQuader(x0, x1, 1.5, 85, 400 - 235, 398, 4, mat, 'Kasten'),
    rundQuader(x0, x1, 85, 125, 400 - 235, 400 - 120, 4, mat, 'Kasten Rückwand'));
  g.add(quader(x0 + 3, x1 - 3, 50, 72, 397.5, 398.6, W.weiss(), 'Etikett'));
  return g;
}

/** Werkzeug an die Lochwände, Kästen auf die Verstellböden (boeden: { schale } aus aufbau.js) */
export function bestueckungBauen(s, boeden) {
  const g = gruppe('Beispielbestückung');
  if (s.aufbau === 'ohne') return g;
  const a = anordnung(s), H = s.hoehe, B = s.breite, iw = B - 2 * MASS.portal.saeule.b;
  a.lw.forEach((yu, i) => {
    const y = H + yu, mitte = y + 300;   // Haken oben in der Lochwand, Werkzeug hängt innerhalb der 380 mm
    if (i === 0) {
      g.add(hammer(-iw / 2 + 110, mitte));
      if (B >= 1500) { g.add(schraubendreher(-iw / 2 + 330, mitte - 40)); g.add(zange(0, mitte)); g.add(schluessel(iw / 2 - 300, mitte + 20)); }
      else { g.add(schraubendreher(60, mitte - 40)); g.add(zange(iw / 2 - 70, mitte)); }
    } else {
      g.add(schluessel(-iw / 2 + 60, mitte + 20));
      if (B >= 1500) g.add(hammer(iw / 2 - 160, mitte));
    }
  });
  const farben = [W.blau(), W.gelb(), W.rot(), W.blau()];
  boeden.forEach(({ schale }, i) => {
    const bw = B - 2 * MASS.portal.saeule.b - 8, n = Math.max(2, Math.floor((bw - 20) / 160));
    const kw = (bw - 20) / n;
    for (let k = 0; k < n; k++) schale.add(sichtlagerkasten(-bw / 2 + 10 + k * kw + 3, -bw / 2 + 10 + (k + 1) * kw - 3, farben[i % farben.length]));
  });
  return g;
}
