/* Bildausschnitt aus dem Grundriss: planBild(p, raum, kasten) → SVG-Text. kasten in mm im Raum, null = der ganze Raum.
   Gezeichnet wird mit planSvg() des Bereichs Raum, hier kommen nur der Ausschnitt und der Rahmen um die Stelle dazu */
import { planSvg, umfang } from '../plan/planbild.js';

const MASSSTAB = 50;
const VERHAELTNIS = 1.6;   // Breite zu Höhe des Bildes
const EBENEN = { masse: false, raster: false, vorlage: false };

export function planBild(p, raum, kasten) {
  const k = umfang(p, raum);
  const [breite, hoehe] = [(k.x1 - k.x0) / MASSSTAB + 4, (k.z1 - k.z0) / MASSSTAB + 4];
  const svg = planSvg(p, raum, { breite, hoehe, massstab: MASSSTAB, ebenen: EBENEN, schriftfeld: false, legende: false, rahmen: false });
  const x = v => breite / 2 + (v - (k.x0 + k.x1) / 2) / MASSSTAB;
  const z = v => hoehe / 2 + (v - (k.z0 + k.z1) / 2) / MASSSTAB;
  let sicht = { x: 0, y: 0, b: breite, h: hoehe };
  let marke = '';
  if (kasten) {
    const [mx, my] = [x((kasten.x0 + kasten.x1) / 2), z((kasten.z0 + kasten.z1) / 2)];
    const rand = 1400 / MASSSTAB;
    const b = Math.min(Math.max((kasten.x1 - kasten.x0) / MASSSTAB + 2 * rand, ((kasten.z1 - kasten.z0) / MASSSTAB + 2 * rand) * VERHAELTNIS, 4200 / MASSSTAB), Math.max(breite, hoehe * VERHAELTNIS));
    sicht = { x: mx - b / 2, y: my - b / VERHAELTNIS / 2, b, h: b / VERHAELTNIS };
    marke = `<rect x="${x(kasten.x0) - 1}" y="${z(kasten.z0) - 1}" width="${(kasten.x1 - kasten.x0) / MASSSTAB + 2}" height="${(kasten.z1 - kasten.z0) / MASSSTAB + 2}" rx="1.4" fill="none" stroke="#E39A00" stroke-width="${b / 130}"/>`;
  }
  const zahlen = [sicht.x, sicht.y, sicht.b, sicht.h].map(v => v.toFixed(2)).join(' ');
  return svg.replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${zahlen}" preserveAspectRatio="xMidYMid meet">`).replace(/<\/svg>\s*$/, `${marke}</svg>`);
}
