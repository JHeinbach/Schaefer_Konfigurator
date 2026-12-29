/* =====================================================================
   Wärmeplan: Grundriss mit Temperatur als Bild (2D)
   ---------------------------------------------------------------------
   waermeplan(ctx, { aufgabe, raster, auswertung, skala, hoehe (m über Boden), breite, hoehePx, dunkel, vergleich, gewaehlt })
     zeichnet und liefert { zuRaum(px, py) → [x, z] m, rackBei(px, py) → Schrank | null }
   Dieselbe Zeichnung nutzt das Modul und klimaBild() (bild.js) für gespeicherte Bilder.
   ===================================================================== */
import { wertBei } from '../../kern/luft/feld.js';
import { zahl } from '../format.js';
import { css, palette } from './farben.js';

const SCHRIFT = "'Open Sans', 'Segoe UI', system-ui, sans-serif";
const kasten = q => {
  const [b, t] = q.r % 2 ? [q.t, q.b] : [q.b, q.t];
  return [q.x - b / 2, q.z - t / 2, b, t];
};

export function waermeplan(ctx, { aufgabe: a, raster: r, auswertung: w, skala, hoehe = 1.2, breite, hoehePx, dunkel = false, vergleich = null, gewaehlt = null, rand = 28 }) {
  const { raum } = a;
  const [B, T] = [raum.x1 - raum.x0, raum.z1 - raum.z0];
  const m = Math.min((breite - 2 * rand) / B, (hoehePx - 2 * rand) / T);
  const [ox, oz] = [(breite - B * m) / 2, (hoehePx - T * m) / 2];
  const px = x => ox + (x - raum.x0) * m;
  const pz = z => oz + (z - raum.z0) * m;
  const grund = dunkel ? '#2A2E31' : '#FFFFFF';
  ctx.save();
  ctx.fillStyle = grund;
  ctx.fillRect(0, 0, breite, hoehePx);

  // Wärmebild in kleiner Auflösung rechnen und weich vergrößern
  const [nx, nz] = [Math.max(2, Math.min(480, r.nx * 3)), Math.max(2, Math.min(480, r.nz * 3))];
  const klein = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: nx, height: nz }) : new OffscreenCanvas(nx, nz);
  const kc = klein.getContext('2d');
  const bild = kc.createImageData(nx, nz);
  const feld = vergleich || (skala.art === 'v' ? r.tempo : r.T);
  const werte = new Float32Array(nx * nz);
  const FARBEN = 512;
  const tafel = palette(skala, FARBEN);
  const jeGrad = (FARBEN - 1) / (skala.bis - skala.von);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const v = wertBei(r, feld, raum.x0 + (i + 0.5) * B / nx, hoehe, raum.z0 + (k + 0.5) * T / nz);
    werte[i + nx * k] = v;
    const f = 4 * Math.min(FARBEN - 1, Math.max(0, Math.round((v - skala.von) * jeGrad)));
    const c = 4 * (i + nx * k);
    for (let q = 0; q < 4; q++) bild.data[c + q] = tafel[f + q];
  }
  // Linien gleicher Temperatur bei 27 °C und der erlaubten Grenze
  if (skala.art === 'T') for (const marke of skala.marken.filter(q => q.grenze)) for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const c = i + nx * k;
    const o = werte[c] > marke.wert;
    if (o !== werte[c + 1] > marke.wert || o !== werte[c + nx] > marke.wert) for (let q = 0; q < 3; q++) bild.data[4 * c + q] *= 0.62;
  }
  kc.putImageData(bild, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(klein, ox, oz, B * m, T * m);

  ctx.lineWidth = Math.max(2, m * 0.06);
  ctx.strokeStyle = dunkel ? '#AEB8C0' : '#2B3238';
  ctx.strokeRect(ox - ctx.lineWidth / 2, oz - ctx.lineWidth / 2, B * m + ctx.lineWidth, T * m + ctx.lineWidth);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const q of a.klotz) {
    ctx.fillStyle = dunkel ? '#4A545C' : '#8C969E';
    ctx.fillRect(px(q.x0), pz(q.z0), (q.x1 - q.x0) * m, (q.z1 - q.z0) * m);
  }
  for (const q of a.gaenge) {
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(20,25,30,.7)';
    ctx.strokeRect(px(q.x0), pz(q.z0), (q.x1 - q.x0) * m, (q.z1 - q.z0) * m);
    ctx.setLineDash([]);
  }
  const text = (t, x, z, groesse, fett, farbe) => {
    ctx.font = `${fett ? 700 : 600} ${groesse}px ${SCHRIFT}`;
    ctx.fillStyle = farbe;
    ctx.fillText(t, x, z);
  };
  for (const q of [...a.kuehler, ...a.umluft]) {
    const [x, z, b, t] = kasten(q);
    ctx.fillStyle = 'rgba(12,60,92,.88)';
    ctx.fillRect(px(x) + 1, pz(z) + 1, b * m - 2, t * m - 2);
    const mitte = [px(q.x), pz(q.z)];
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r];
    const l = Math.min(b, t) * m * 0.3;
    ctx.strokeStyle = '#BFE8FF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mitte[0] - dx * l, mitte[1] - dz * l);
    ctx.lineTo(mitte[0] + dx * l, mitte[1] + dz * l);
    ctx.lineTo(mitte[0] + dx * l * 0.3 + dz * l * 0.5, mitte[1] + dz * l * 0.3 + dx * l * 0.5);
    ctx.moveTo(mitte[0] + dx * l, mitte[1] + dz * l);
    ctx.lineTo(mitte[0] + dx * l * 0.3 - dz * l * 0.5, mitte[1] + dz * l * 0.3 - dx * l * 0.5);
    ctx.stroke();
  }
  const je = new Map((w?.racks || []).map(q => [q.id, q]));
  const schrift = Math.min(13, Math.max(8, m * 0.2));
  for (const q of a.racks) {
    const [x, z, b, t] = kasten(q);
    const e = je.get(q.id);
    ctx.fillStyle = dunkel ? 'rgba(18,23,27,.8)' : 'rgba(255,255,255,.82)';
    ctx.fillRect(px(x) + 1, pz(z) + 1, b * m - 2, t * m - 2);
    ctx.lineWidth = q.id === gewaehlt ? 3 : 1;
    ctx.strokeStyle = q.id === gewaehlt ? '#009FE3' : dunkel ? '#6A757E' : '#5B656D';
    ctx.strokeRect(px(x) + 1, pz(z) + 1, b * m - 2, t * m - 2);
    // Balken an der Tür in der Farbe des wärmsten Eintritts
    if (e) {
      const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r];
      const d = Math.max(4, m * 0.09);
      ctx.fillStyle = css((skala.art === 'T' ? skala : { farbe: () => [120, 130, 138] }).farbe(e.max));
      if (dx) ctx.fillRect(px(q.x) + dx * (b * m / 2) - (dx > 0 ? d : 0), pz(z) + 1, d, t * m - 2);
      else ctx.fillRect(px(x) + 1, pz(q.z) + dz * (t * m / 2) - (dz > 0 ? d : 0), b * m - 2, d);
    }
    const f = dunkel ? '#ECF0F3' : '#16191C';
    text(q.name, px(q.x), pz(q.z) - schrift * 0.65, schrift, false, f);
    if (e) text(`${zahl(e.max, 1)}°`, px(q.x), pz(q.z) + schrift * 0.7, schrift * 1.1, true, f);
  }
  ctx.restore();
  return {
    zuRaum: (x, y) => [raum.x0 + (x - ox) / m, raum.z0 + (y - oz) / m],
    rackBei(x, y) {
      const [rx, rz] = [raum.x0 + (x - ox) / m, raum.z0 + (y - oz) / m];
      return a.racks.find(q => {
        const [x0, z0, b, t] = kasten(q);
        return rx >= x0 && rx <= x0 + b && rz >= z0 && rz <= z0 + t;
      }) || null;
    },
  };
}
