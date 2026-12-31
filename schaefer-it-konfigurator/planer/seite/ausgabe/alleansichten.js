/* =====================================================================
   Alle Ansichten eines Raums auf einmal als ZIP
   ---------------------------------------------------------------------
   alleAnsichten(p, raum, ctx) → { inhalt, name, typ }
   Darin: der Raum in 3D aus allen Blickwinkeln (4K, weißer Grund), der Grundriss und jede Reihe von vorn und hinten als Zeichnung.
   Die Zeichnungen haben bis zu 200 Bildpunkte je Zoll; der Maßstab steht im Dateinamen, die Größe in der PNG-Datei (pHYs).
   ===================================================================== */
import { zipSync } from '../../../app/vendor/three/examples/jsm/libs/fflate.module.js';
import { reihenAnsicht } from '../../kern/ausgabe/ansicht.js';
import { planSvg } from '../plan/planbild.js';
import { dateiName } from '../ui.js';
import { alsPng, reihenSvg } from './bilder.js';
import { dateiVon } from './dateien.js';
import { blickeFuer, fotoAuf, mitBuehne } from './fotos.js';
import { mitAufloesung } from './png.js';

const DPI = 200;
const PLAN = [20, 25, 50, 75, 100, 125, 150, 200, 250, 500];
export async function alleAnsichten(p, raum, ctx) {
  const teile = {};
  const blicke = blickeFuer(p, raum);
  const reihen = raum.reihen.filter(q => q.plaetze.length);
  const zahl = blicke.length + 1 + reihen.length * 2;
  let nr = 0;
  const dazu = async (name, blob, endung) => {
    teile[`${String(++nr).padStart(2, '0')}-${dateiName(name)}.${endung}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
    await ctx.weiter(nr / (zahl + 1), 'Bilder entstehen');
  };
  await ctx.weiter(0, 'Raum wird gebaut');
  await mitBuehne(p, raum, async api => {
    for (const b of blicke) await dazu(b.name, await fotoAuf(api, p, raum, { blick: b.id, breite: 3840, hoehe: 2160, hintergrund: 'weiss', guete: 0.94 }), 'jpg');
  });
  const zeichnung = async (name, z) => {
    const b = await alsPng(z.svg, z.breite, z.hoehe, DPI, 12000);
    // Sehr lange Reihen haben weniger Bildpunkte je Zoll: die wirkliche Auflösung eintragen
    await dazu(name, new Blob([mitAufloesung(new Uint8Array(await b.blob.arrayBuffer()), b.breite / z.breite * 25.4)]), 'png');
  };
  // Blatt so groß wie der Raum im gewählten Maßstab, dazu Maße und Legende
  const m = PLAN.find(q => raum.breite / q <= 400 && raum.tiefe / q <= 300) || PLAN.at(-1);
  const [breite, hoehe] = [raum.breite / m + 60, raum.tiefe / m + 110];
  await zeichnung(`Grundriss 1 zu ${m}`, { svg: planSvg(p, raum, { breite, hoehe, massstab: m, schriftfeld: false, legende: true, rahmen: false }), breite, hoehe });
  for (const reihe of reihen) for (const seite of ['vorn', 'hinten']) {
    const a = reihenAnsicht(p, raum, reihe, seite);
    await zeichnung(`${a.titel} von ${seite} 1 zu 10`, await reihenSvg(p, a, { massstab: 10 }));
  }
  return { inhalt: zipSync(teile), name: dateiVon(p, raum, 'Ansichten', 'zip'), typ: 'application/zip' };
}
