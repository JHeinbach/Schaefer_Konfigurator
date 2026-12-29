/* =====================================================================
   Bedienfeld des TITANUS RACK·SENS, einmal beschrieben für 3D (geraete.js) und 2D (einbauten.js)
   ---------------------------------------------------------------------
   Lage der Teile: Katalogfoto Security S. 23 (1 HE) und S. 24 (2 HE), über die Frontbreite 482,6 eingemessen (± 3 mm).
   m = Höhe der Bedienzeile (Mitte der Front), h = Höhe der Front, z = Vorderseite der Frontplatte.
   ===================================================================== */
import { griff } from './teile.js';

const ORANGE = 'led:#F08A24';
const ROT = 'led:#E8332A';
const GRUEN = 'led:#5BE04B';
const AUS = 'kunststoff:#5A5F64';
const LINIE = 'kunststoff:#A9AEB2';

/** Runde Taste mit weißem Ring */
function taste(bl, x, m, z) {
  bl.scheibe('Taste Ring', 'weiss', x, m, z, [[18, 0.8]]);
  bl.scheibe('Taste', 'schwarz', x, m, z + 0.8, [[13.6, 0.6]]);
  bl.scheibe('Tastenzeichen', 'weiss', x, m, z + 1.4, [[5, 0.1]]);
}

export function titanusFront(bl, h, z = 2) {
  const m = h / 2;
  for (const s of [-1, 1]) griff(bl, s * 213, m - 17, s * 213, m + 17, z, 26, { d: 10 });
  if (bl.fern) return;
  bl.text('Fire Protection System', -205, h - 11, 52, 9.75, z, { farbe: '#DDE1E4' });
  bl.text('TITANUS RACK·SENS', -205, 3.4, 52, 9.75, z, { farbe: '#4DB98A' });
  for (const y of [m - 1, m + 10]) bl.platte('Statuszeichen', AUS, -121, -115, y - 1.6, y + 1.6, z, z + 0.2, 0.6);
  for (let i = 0; i < 5; i++) {
    const y = m - 11.4 + i * 5.7;
    bl.platte('Meldung', ORANGE, -105, -100.5, y - 1.6, y + 1.6, z, z + 0.2, 0.8);
    bl.platte('Alarmstufe', i === 4 ? GRUEN : ROT, -51.5, -47, y - 1.6, y + 1.6, z, z + 0.2, 0.8);
    bl.platte('Alarmmeldung', ROT, -4, 1, y - 1.4, y + 1.4, z, z + 0.2, 0.6);
  }
  for (let i = 0; i < 10; i++) bl.platte('Rauchpegel', 'led:#F2C86A', -69.5, -64.5, m - 13 + i * 2.6, m - 10.8 + i * 2.6, z, z + 0.2);
  bl.scheibe('Sammelanzeige', 'kunststoff:#7E1F1B', -20, m, z, [[18.5, 0.6]]);
  for (const [x, y] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) bl.scheibe('Leuchte', 'led:#FF5A4C', -20 + x, m + y, z + 0.6, [[3.4, 0.4]]);
  bl.platte('Verbindungslinie', LINIE, 6, 25, m - 0.25, m + 0.25, z, z + 0.1);
  bl.platte('Verbindungslinie', LINIE, 48, 69, m - 0.25, m + 0.25, z, z + 0.1);
  bl.platte('Temperaturanzeige', 'schwarz', 27, 46.5, m - 7, m + 7, z, z + 0.4, 0.6);
  bl.text('24', 0.75, m - 6.8, 72, 13.5, z + 0.4, { farbe: '#FF4438' });
  taste(bl, 79, m, z);
  taste(bl, 109, m, z);
  bl.scheibe('Schlüsselschalter', 'schwarz', 141, m, z, [[17, 2.5]]);
  bl.scheibe('Schließzylinder', 'chrom', 141, m, z + 2.5, [[11, 2], [8, 0.6]]);
  bl.platte('Schlüsselkanal', 'schwarz', 140.4, 141.6, m - 3, m + 3, z + 5.1, z + 5.2);
  bl.platte('Zierlinie', 'kunststoff:#1F6B4C', -205, 205, 2.4, 2.9, z, z + 0.1);
}
