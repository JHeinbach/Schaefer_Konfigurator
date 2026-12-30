/* =====================================================================
   Kleines Raumbild für Listen: aus der Skizze im Kopf des Projekts (kern/projekt/skizze.js), ohne das Projekt zu laden
   ---------------------------------------------------------------------
   <Skizze s=${skizze} />   schräg von oben, gleiche Blickrichtung wie die Bilder der Vorlagen (werkzeug/vorlagenbilder.mjs)
   Farben: projekt.css (.skizze). Schränke dunkel mit ihrer Planfarbe obenauf, Kühler blau, eingehauste Kaltgänge hellblau durchscheinend.
   ===================================================================== */
import { html, useMemo } from '../ui.js';

const RAND = 0.05;
/** Millimeter im Raum → Bild; y nach oben */
const punkt = (x, y, z) => [0.85 * x - 0.527 * z, 0.245 * x + 0.396 * z - 0.885 * y];
const tiefe = (x, y, z) => 0.466 * x + 0.466 * y + 0.752 * z;
const pfad = l => `M${l.map(p => punkt(...p).map(Math.round).join(' ')).join('L')}Z`;

/** Farbe heller (f > 0) oder dunkler (f < 0) */
function ton(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const k = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)));
  return `rgb(${k.join(' ')})`;
}

/** Drei sichtbare Seiten eines Quaders: oben, vorn (z+), rechts (x+) */
function quader([art, x, z, b, t, h, farbe, dreh], i) {
  const w = dreh * Math.PI / 180;
  const [c, s] = [Math.cos(w), Math.sin(w)];
  const ecke = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const e = [ecke(-b / 2, -t / 2), ecke(b / 2, -t / 2), ecke(b / 2, t / 2), ecke(-b / 2, t / 2)];
  const seiten = [];
  for (let k = 0; k < 4; k++) {
    const [p, q] = [e[k], e[(k + 1) % 4]];
    const [nx, nz] = [q[1] - p[1], p[0] - q[0]];
    // Nur Seiten, die zum Betrachter zeigen
    if (nx * 0.466 + nz * 0.752 <= 1) continue;
    seiten.push({ d: pfad([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], h, q[1]], [p[0], h, p[1]]]), hell: Math.abs(nz) > Math.abs(nx) ? -0.28 : -0.08 });
  }
  const oben = pfad(e.map(([u, v]) => [u, h, v]));
  if (art === 'g') return { t: tiefe(x, h / 2, z), key: i, el: html`<g class="skizze-gang">${seiten.map(q => html`<path d=${q.d} />`)}<path d=${oben} /></g>` };
  if (art === 's') return { t: tiefe(x, h / 2, z), key: i, el: html`<g class="skizze-saeule">${seiten.map(q => html`<path d=${q.d} />`)}<path d=${oben} /></g>` };
  // Schränke sind dunkel wie im 3D-Bild, die Planfarbe liegt oben. Kühler ganz in Blau
  const seite = q => (art === 'k' ? ton(farbe, q.hell) : art === 'p' ? ton('#A9B1B7', q.hell) : q.hell < -0.2 ? '#262B30' : '#3B4248');
  return {
    t: tiefe(x, h / 2, z),
    key: i,
    el: html`<g>${seiten.map(q => html`<path d=${q.d} fill=${seite(q)} />`)}<path d=${oben} fill=${art === 'p' ? '#C5CBCF' : ton(farbe, 0.24)} /></g>`,
  };
}

function bild(s) {
  const [x, z] = [s.b / 2, s.t / 2];
  const h = Math.min(s.h, 3000);
  const ecken = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-x, h, z], [-x, h, -z], [x, h, -z]].map(p => punkt(...p));
  const [x0, x1] = [Math.min(...ecken.map(p => p[0])), Math.max(...ecken.map(p => p[0]))];
  const [y0, y1] = [Math.min(...ecken.map(p => p[1])), Math.max(...ecken.map(p => p[1]))];
  const r = (x1 - x0) * RAND;
  const teile = s.teile.filter(t => t[0] !== 't' && t[5] > 0 && t[3] > 0 && t[4] > 0).map(quader).sort((a, b) => a.t - b.t);
  const tueren = s.teile.filter(t => t[0] === 't').map(([, u, v, b, t, hh]) => {
    // Nur Türen in den beiden sichtbaren Wänden bekommen ein Türblatt
    const quer = t > 0;
    if (quer ? u > 0 : v > 0) return null;
    const w = quer ? [[u, 0, v - t / 2], [u, 0, v + t / 2], [u, hh, v + t / 2], [u, hh, v - t / 2]] : [[u - b / 2, 0, v], [u + b / 2, 0, v], [u + b / 2, hh, v], [u - b / 2, hh, v]];
    return pfad(w);
  }).filter(Boolean);
  return {
    box: `${Math.round(x0 - r)} ${Math.round(y0 - r)} ${Math.round(x1 - x0 + 2 * r)} ${Math.round(y1 - y0 + 2 * r)}`,
    boden: pfad([[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]]),
    hinten: pfad([[-x, 0, -z], [x, 0, -z], [x, h, -z], [-x, h, -z]]),
    links: pfad([[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]]),
    teile,
    tueren,
  };
}

const LEER = { b: 7200, t: 5400, h: 2800, teile: [] };
export function Skizze({ s }) {
  const q = useMemo(() => bild(s || LEER), [s]);
  return html`<svg class="skizze" viewBox=${q.box} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path class="skizze-wand" d=${q.hinten} /><path class="skizze-wand zwei" d=${q.links} />${q.tueren.map(d => html`<path class="skizze-tuer" d=${d} />`)}
    <path class="skizze-boden" d=${q.boden} />${q.teile.map(t => t.el)}</svg>`;
}
