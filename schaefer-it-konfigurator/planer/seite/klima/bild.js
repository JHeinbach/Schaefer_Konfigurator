/* =====================================================================
   Bild der Klimasimulation zum Speichern: Ansicht mit Überschrift, Farbleiste und Hinweis
   ---------------------------------------------------------------------
   klimaBild({ bild, titel, text, art: 'raum' | 'plan', api, hoehe (m), breite, hoehePx }) → Promise<Blob> (PNG)
     bild aus useBild() (simulation.js), api nur für art 'raum' (szene/motor.js)
   ===================================================================== */
import { zahl } from '../format.js';
import { css } from './farben.js';
import { waermeplan } from './waermeplan.js';

const SCHRIFT = "'Open Sans', 'Segoe UI', system-ui, sans-serif";
const KOPF = 96;
const FUSS = 104;

/** Farbleiste waagerecht mit Marken */
function leiste(ctx, s, x, y, b, h) {
  for (let i = 0; i < b; i++) {
    ctx.fillStyle = css(s.farbe(s.von + (s.bis - s.von) * i / (b - 1)));
    ctx.fillRect(x + i, y, 1.5, h);
  }
  ctx.fillStyle = '#4A5157';
  ctx.font = `600 20px ${SCHRIFT}`;
  ctx.textBaseline = 'top';
  let ende = -Infinity;
  for (const m of s.marken) {
    const text = `${m.text}${m.grenze ? ` ${m.grenze}` : ''}`;
    const mx = x + b * (m.wert - s.von) / (s.bis - s.von);
    const breit = ctx.measureText(text).width;
    const links = Math.min(x + b - breit, Math.max(x, mx - breit / 2));
    ctx.fillRect(mx - 1, y + h, 2, 6);
    if (links < ende + 14) continue;
    ctx.textAlign = 'left';
    ctx.fillText(text, links, y + h + 10);
    ende = links + breit;
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.einheit, x - 12, y + h / 2);
}

/** Name und wärmster Eintritt über jedem Schrank */
function schilder(ctx, bild, api, x0, y0, b, h) {
  const kamera = api.camera.clone();
  kamera.aspect = b / h;
  kamera.updateProjectionMatrix();
  kamera.updateMatrixWorld();
  const boden = (api.aktuell.raum?.doppelboden || 0) / 1000;
  const v = new api.THREE.Vector3();
  const belegt = [];
  const je = new Map(bild.racks.map(q => [q.id, q.max]));
  ctx.textBaseline = 'middle';
  for (const q of [...bild.aufgabe.racks].sort((p, r) => je.get(r.id) - je.get(p.id))) {
    v.set(q.x, boden + q.h + 0.12, q.z).project(kamera);
    if (v.z > 1) continue;
    const text = `${q.name}  ${zahl(je.get(q.id), 1)}°`;
    ctx.font = `700 22px ${SCHRIFT}`;
    const breit = ctx.measureText(text).width + 40;
    const [px, py] = [x0 + (v.x + 1) / 2 * b - breit / 2, y0 + (1 - v.y) / 2 * h - 36];
    if (px < x0 || px + breit > x0 + b || py < y0 || belegt.some(k => px < k[0] + k[2] + 4 && px + breit + 4 > k[0] && Math.abs(py - k[1]) < 40)) continue;
    belegt.push([px, py, breit]);
    ctx.fillStyle = 'rgba(22,25,28,.88)';
    ctx.beginPath();
    ctx.roundRect(px, py, breit, 36, 8);
    ctx.fill();
    ctx.fillStyle = css(bild.skalaT.farbe(je.get(q.id)));
    ctx.fillRect(px + 10, py + 10, 10, 16);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(text, px + 28, py + 19);
  }
}

export async function klimaBild({ bild, titel, text = '', art = 'raum', api, hoehe = 1.2, breite = 2400, hoehePx = 1500 }) {
  const c = Object.assign(document.createElement('canvas'), { width: breite, height: hoehePx });
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, breite, hoehePx);
  const h = hoehePx - KOPF - FUSS;
  if (art === 'plan') {
    ctx.save();
    ctx.translate(0, KOPF);
    waermeplan(ctx, { ...bild, hoehe, breite, hoehePx: h, rand: 40 });
    ctx.restore();
  } else {
    const foto = await createImageBitmap(await api.foto({ breite, hoehe: h, hintergrund: '#FFFFFF' }));
    ctx.drawImage(foto, 0, KOPF);
    foto.close();
    schilder(ctx, bild, api, 0, KOPF, breite, h);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#16191C';
  ctx.font = `300 40px ${SCHRIFT}`;
  ctx.fillText(titel, 40, KOPF / 2 + 4);
  const nach = 40 + ctx.measureText(titel).width + 28;
  ctx.fillStyle = '#6C747B';
  ctx.font = `400 24px ${SCHRIFT}`;
  ctx.fillText(text, nach, KOPF / 2 + 8);
  leiste(ctx, bild.skala, 100, hoehePx - FUSS + 26, 900, 22);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6C747B';
  ctx.font = `400 20px ${SCHRIFT}`;
  ctx.fillText('Simulation für die Planung, ersetzt keine Abnahme.', breite - 40, hoehePx - FUSS / 2);
  return new Promise(ja => c.toBlob(ja, 'image/png'));
}
