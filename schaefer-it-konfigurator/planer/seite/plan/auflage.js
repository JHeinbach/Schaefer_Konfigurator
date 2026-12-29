/* =====================================================================
   Auflage über dem Grundriss: Auswahl, Griffe, Hilfslinien, Maße, Geister, Lineale
   ---------------------------------------------------------------------
   auflage(ctx, { p, raum, palette, dpr }) zeichnet und merkt sich, was man anfassen kann:
   griffBei(x, y)  { art: 'reihenende' | 'groesse' | 'masspunkt' | 'mass' | 'reihe' | 'fuge', … } in Bildpunkten
   ===================================================================== */
import { zahl } from '../format.js';
import { z } from '../zustand.js';
import { kastenVon, kollisionenVon, masseObjekt, massListe, punkt, raumKasten, reihenBild, tuerLage, WAND } from './geo.js';
import { ansicht, LINEAL, nullpunkt, s, versteckt } from './stand.js';

const SCHRIFT = "'Open Sans', system-ui, sans-serif";
const HILFE = '#D6336C';
let griffe = [];
/** Griff unter dem Zeiger, der zuletzt gezeichnete gewinnt */
export function griffBei(x, y) {
  for (let i = griffe.length - 1; i >= 0; i--) {
    const g = griffe[i];
    if (x >= g.x - g.b && x <= g.x + g.b && y >= g.y - g.h && y <= g.y + g.h) return g;
  }
  return null;
}

/* ---------- Hilfen in Bildpunkten ---------- */
function linie(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5);
  ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
  ctx.stroke();
}
export function schild(ctx, x, y, text, { grund, farbe = '#fff', fett = true, rand } = {}) {
  ctx.font = `${fett ? 600 : 400} 11px ${SCHRIFT}`;
  const b = ctx.measureText(text).width + 10;
  ctx.fillStyle = grund;
  ctx.beginPath();
  ctx.roundRect(x - b / 2, y - 9, b, 18, 4);
  ctx.fill();
  if (rand) { ctx.strokeStyle = rand; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.fillStyle = farbe;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  return b;
}
function vieleck(ctx, punkte) {
  ctx.beginPath();
  punkte.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
/** Ecken eines gedrehten Rechtecks im Bild */
function rechteck(n, x, zz, breite, tiefe, dreh, mehr = 0) {
  const w = dreh * Math.PI / 180;
  const [c, q] = [Math.cos(w), Math.sin(w)];
  const [b, t] = [breite / 2 * n.s + mehr, tiefe / 2 * n.s + mehr];
  return [[-b, -t], [b, -t], [b, t], [-b, t]].map(([u, v]) => [n.ox + x * n.s + u * c + v * q, n.oz + zz * n.s - u * q + v * c]);
}
/** Umriss eines Teils im Bild */
export function umriss(p, raum, n, e, mehr = 0) {
  if (e.art === 'objekt') {
    const o = raum.objekte.find(x => x.id === e.id);
    if (!o) return null;
    if (o.art === 'mass') return [[n.ox + o.x * n.s, n.oz + o.z * n.s], [n.ox + o.x2 * n.s, n.oz + o.z2 * n.s]];
    if (o.art === 'tuer') {
      const l = tuerLage(raum, o);
      const w = l.dreh * Math.PI / 180;
      return rechteck(n, l.x - Math.sin(w) * WAND / 2, l.z - Math.cos(w) * WAND / 2, o.breite, WAND, l.dreh, mehr);
    }
    const m = masseObjekt(p, raum, o);
    return rechteck(n, o.x, o.z, m.breite, m.tiefe, o.dreh || 0, mehr);
  }
  const k = kastenVon(p, raum, e);
  return k && rechteck(n, (k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2, k.x1 - k.x0, k.z1 - k.z0, 0, mehr);
}
export const reiheVonPlatz = (raum, id) => raum.reihen.find(q => q.plaetze.some(t => t.id === id));

/* ---------- Teile ---------- */
function masse(ctx, p, raum, n, palette) {
  const zoneMin = 46;
  for (const m of massListe(p, raum)) {
    let [x0, y0, x1, y1] = [n.ox + m.x0 * n.s, n.oz + m.z0 * n.s, n.ox + m.x1 * n.s, n.oz + m.z1 * n.s];
    const lang = Math.hypot(x1 - x0, y1 - y0);
    const an = s.schwebt?.art === 'mass' && s.schwebt.m.id === m.id;
    const offen = s.eingabe?.id === m.id;
    if (!m.aussen && lang < 22) continue;
    if (m.aussen === 'oben') y0 = y1 = y0 - WAND * n.s - 18;
    if (m.aussen === 'links') x0 = x1 = x0 - WAND * n.s - 18;
    ctx.strokeStyle = an ? palette.marke : palette.mass;
    ctx.globalAlpha = an || m.aussen ? 0.9 : 0.55;
    ctx.lineWidth = 1;
    linie(ctx, x0, y0, x1, y1);
    const quer = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    for (const [x, y] of [[x0, y0], [x1, y1]]) linie(ctx, x - 3.5, y + 3.5, x + 3.5, y - 3.5);
    ctx.globalAlpha = 1;
    if (offen || (!m.aussen && lang < 26)) continue;
    const text = zahl(m.mm);
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    ctx.save();
    ctx.translate(x, y);
    if (!quer && (m.aussen || lang > zoneMin)) ctx.rotate(-Math.PI / 2);
    const b = schild(ctx, 0, 0, text, an ? { grund: palette.marke } : { grund: m.aussen ? palette.grund : palette.boden, farbe: palette.mass });
    ctx.restore();
    const dreht = !quer && (m.aussen || lang > zoneMin);
    griffe.push({ art: 'mass', m, x, y, b: dreht ? 11 : b / 2 + 2, h: dreht ? b / 2 + 2 : 11 });
  }
}
function freieMasse(ctx, raum, n, palette, aus) {
  for (const o of raum.objekte) {
    if (o.art !== 'mass' || aus.has(o.id)) continue;
    const [x0, y0, x1, y1] = [n.ox + o.x * n.s, n.oz + o.z * n.s, n.ox + o.x2 * n.s, n.oz + o.z2 * n.s];
    const gewaehlt = z.auswahl.some(e => e.id === o.id);
    ctx.strokeStyle = gewaehlt ? palette.marke : palette.text;
    ctx.lineWidth = gewaehlt ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [u, v] = [(y1 - y0) / l * 5, -(x1 - x0) / l * 5];
    for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.moveTo(x - u, y - v); ctx.lineTo(x + u, y + v); }
    ctx.stroke();
    if (s.eingabe?.id === o.id) continue;
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const b = schild(ctx, x, y, zahl(Math.round(Math.hypot(o.x2 - o.x, o.z2 - o.z))), { grund: palette.boden, farbe: palette.text });
    griffe.push({ art: 'mass', m: { id: o.id, objekt: o, mm: Math.hypot(o.x2 - o.x, o.z2 - o.z), titel: 'Länge der Maßlinie' }, x, y, b: b / 2 + 2, h: 10 });
  }
}
function griff(ctx, x, y, palette, rund) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = palette.marke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (rund) ctx.arc(x, y, 5, 0, 7); else ctx.roundRect(x - 4.5, y - 4.5, 9, 9, 2);
  ctx.fill();
  ctx.stroke();
}
function auswahl(ctx, p, raum, n, palette) {
  const einzeln = z.auswahl.length === 1 && z.auswahl[0];
  ctx.strokeStyle = palette.marke;
  for (const e of z.auswahl) {
    const u = umriss(p, raum, n, e, e.art === 'reihe' ? 4 : 1.5);
    if (!u || u.length < 3) continue;
    ctx.lineWidth = 2;
    vieleck(ctx, u);
    ctx.stroke();
    if (e.art === 'platz' && z.auswahl.length < 400) { ctx.fillStyle = palette.marke; ctx.globalAlpha = 0.12; ctx.fill(); ctx.globalAlpha = 1; }
  }
  if (s.zieht || s.werkzeug !== 'wahl') return;
  // Enden der gewählten Reihe: ziehen verlängert, Klick öffnet das Menü
  const reihe = einzeln && (einzeln.art === 'reihe' ? raum.reihen.find(q => q.id === einzeln.id) : einzeln.art === 'platz' ? reiheVonPlatz(raum, einzeln.id) : null);
  if (reihe) {
    const { laenge } = reihenBild(p, raum, reihe);
    if (einzeln.art === 'platz') {
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      vieleck(ctx, umriss(p, raum, n, { art: 'reihe', id: reihe.id }, 4));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    for (const seite of [-1, 1]) {
      const [x, zz] = punkt(reihe, seite * (laenge / 2 + (seite < 0 ? 50 : 18) / n.s), 0);
      const [bx, by] = [n.ox + x * n.s, n.oz + zz * n.s];
      const an = s.schwebt?.art === 'reihenende' && s.schwebt.seite === seite;
      ctx.fillStyle = an ? palette.marke : '#fff';
      ctx.strokeStyle = palette.marke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = an ? '#fff' : palette.marke;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by); ctx.lineTo(bx + 4, by); ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by + 4);
      ctx.stroke();
      griffe.push({ art: 'reihenende', reihe: reihe.id, seite, x: bx, y: by, b: 12, h: 12 });
    }
  }
  const o = einzeln?.art === 'objekt' && raum.objekte.find(x => x.id === einzeln.id);
  if (o?.art === 'mass') {
    for (const [i, x, zz] of [[1, o.x, o.z], [2, o.x2, o.z2]]) {
      const [bx, by] = [n.ox + x * n.s, n.oz + zz * n.s];
      griff(ctx, bx, by, palette, true);
      griffe.push({ art: 'masspunkt', id: o.id, i, x: bx, y: by, b: 9, h: 9 });
    }
  }
  if (o?.art === 'block' || o?.art === 'saeule') {
    const e = rechteck(n, o.x, o.z, o.breite, o.tiefe, o.dreh || 0);
    const klein = Math.min(o.breite, o.tiefe) * n.s < 30;
    [[0, -1, -1], [1, 1, -1], [2, 1, 1], [3, -1, 1]].forEach(([i, u, v]) => {
      griff(ctx, ...e[i], palette);
      griffe.push({ art: 'groesse', id: o.id, u, v, x: e[i][0], y: e[i][1], b: 8, h: 8 });
      if (klein) return;
      const f = e[(i + 1) % 4];
      const [mx, my] = [(e[i][0] + f[0]) / 2, (e[i][1] + f[1]) / 2];
      griff(ctx, mx, my, palette);
      const [a, b] = [[0, -1], [1, 0], [0, 1], [-1, 0]][i];
      griffe.push({ art: 'groesse', id: o.id, u: a, v: b, x: mx, y: my, b: 8, h: 8 });
    });
  }
}
function geister(ctx, n, palette) {
  for (const g of s.geister) {
    const u = rechteck(n, g.x, g.z, g.breite, g.tiefe, g.dreh || 0);
    vieleck(ctx, u);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = g.schlecht ? palette.fehler : g.farbe || palette.marke;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g.schlecht ? palette.fehler : palette.marke;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(g.weg ? [3, 3] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    // Front
    if (g.front !== false) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...u[3]); ctx.lineTo(...u[2]); ctx.stroke(); }
  }
}
function hilfen(ctx, p, raum, n, palette) {
  ctx.strokeStyle = HILFE;
  ctx.lineWidth = 1;
  for (const l of s.linien) linie(ctx, n.ox + l.x0 * n.s, n.oz + l.z0 * n.s, n.ox + l.x1 * n.s, n.oz + l.z1 * n.s);
  for (const a of s.abstaende) {
    const [x0, y0, x1, y1] = [n.ox + a.x0 * n.s, n.oz + a.z0 * n.s, n.ox + a.x1 * n.s, n.oz + a.z1 * n.s];
    if (Math.hypot(x1 - x0, y1 - y0) < 6) continue;
    ctx.strokeStyle = HILFE;
    linie(ctx, x0, y0, x1, y1);
    const quer = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    for (const [x, y] of [[x0, y0], [x1, y1]]) (quer ? linie(ctx, x, y - 4, x, y + 4) : linie(ctx, x - 4, y, x + 4, y));
    schild(ctx, (x0 + x1) / 2, (y0 + y1) / 2, zahl(a.mm), { grund: HILFE });
  }
  if (s.fuge) {
    const { reihe, laengs } = s.fuge;
    const { T } = reihenBild(p, raum, reihe);
    const [a, b] = [punkt(reihe, laengs, -T / 2 - 12 / n.s), punkt(reihe, laengs, T / 2 + 12 / n.s)];
    ctx.strokeStyle = palette.marke;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(n.ox + a[0] * n.s, n.oz + a[1] * n.s);
    ctx.lineTo(n.ox + b[0] * n.s, n.oz + b[1] * n.s);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
function messung(ctx, n, palette) {
  const m = s.messung;
  if (!m?.a || !m.b) return;
  const [x0, y0, x1, y1] = [n.ox + m.a.x * n.s, n.oz + m.a.z * n.s, n.ox + m.b.x * n.s, n.oz + m.b.z * n.s];
  const [dx, dz] = [Math.abs(m.b.x - m.a.x), Math.abs(m.b.z - m.a.z)];
  ctx.strokeStyle = HILFE;
  if (dx > 1 && dz > 1) {
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([4, 3]);
    linie(ctx, x0, y0, x1, y0);
    linie(ctx, x1, y0, x1, y1);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (Math.abs(x1 - x0) > 60) schild(ctx, (x0 + x1) / 2, y0, zahl(dx), { grund: palette.boden, farbe: HILFE });
    if (Math.abs(y1 - y0) > 30) schild(ctx, x1, (y0 + y1) / 2, zahl(dz), { grund: palette.boden, farbe: HILFE });
  }
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.fillStyle = HILFE; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); }
  if (Math.hypot(dx, dz) > 1) schild(ctx, (x0 + x1) / 2, (y0 + y1) / 2, `${zahl(Math.round(Math.hypot(dx, dz)))} mm`, { grund: HILFE });
}
/** Lineale zählen ab der hinteren linken Raumecke, wie die Bodenplatten */
function lineale(ctx, p, raum, n, palette) {
  const { breite: B, hoehe: H } = s;
  const stufen = [100, 200, 600, 1200, 3000, 6000, 12000, 30000];
  const schritt = stufen.find(x => x * n.s >= 58) || 30000;
  const fein = schritt / (schritt % 600 ? 2 : schritt === 600 ? 6 : schritt === 1200 ? 2 : 5);
  ctx.fillStyle = palette.boden;
  ctx.fillRect(0, 0, B, LINEAL);
  ctx.fillRect(0, 0, LINEAL, H);
  const [x0, y0] = [n.ox - raum.breite / 2 * n.s, n.oz - raum.tiefe / 2 * n.s];
  // Ausdehnung der Auswahl
  ctx.fillStyle = palette.marke;
  ctx.globalAlpha = 0.18;
  for (const e of z.auswahl.slice(0, 40)) {
    const k = kastenVon(p, raum, e);
    if (!k || e.art === 'raum') continue;
    ctx.fillRect(n.ox + k.x0 * n.s, 0, (k.x1 - k.x0) * n.s, LINEAL);
    ctx.fillRect(0, n.oz + k.z0 * n.s, LINEAL, (k.z1 - k.z0) * n.s);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.text2;
  ctx.strokeStyle = palette.linie;
  ctx.lineWidth = 1;
  ctx.font = `400 10px ${SCHRIFT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const text = v => zahl(v / 1000, v % 1000 ? 1 : 0);
  for (let i = Math.floor((LINEAL - x0) / n.s / fein); x0 + i * fein * n.s < B; i++) {
    const x = x0 + i * fein * n.s;
    if (x < LINEAL) continue;
    const gross = Math.abs((i * fein) % schritt) < 1;
    linie(ctx, x, LINEAL - (gross ? 9 : 4), x, LINEAL);
    if (gross) ctx.fillText(`${i < 0 ? '−' : ''}${text(Math.abs(i * fein))}`, x + 3, 8);
  }
  for (let i = Math.floor((LINEAL - y0) / n.s / fein); y0 + i * fein * n.s < H; i++) {
    const y = y0 + i * fein * n.s;
    if (y < LINEAL) continue;
    const gross = Math.abs((i * fein) % schritt) < 1;
    linie(ctx, LINEAL - (gross ? 9 : 4), y, LINEAL, y);
    if (gross) { ctx.save(); ctx.translate(8, y - 3); ctx.rotate(-Math.PI / 2); ctx.fillText(`${i < 0 ? '−' : ''}${text(Math.abs(i * fein))}`, 0, 0); ctx.restore(); }
  }
  ctx.fillStyle = palette.boden;
  ctx.fillRect(0, 0, LINEAL, LINEAL);
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.text2;
  ctx.fillText('m', LINEAL / 2, LINEAL / 2);
  ctx.strokeStyle = palette.raster2;
  linie(ctx, LINEAL, 0, LINEAL, H);
  linie(ctx, 0, LINEAL, B, LINEAL);
  if (s.zeiger) {
    ctx.strokeStyle = HILFE;
    const [x, y] = [n.ox + s.zeiger.x * n.s, n.oz + s.zeiger.z * n.s];
    if (x > LINEAL) linie(ctx, x, 0, x, LINEAL);
    if (y > LINEAL) linie(ctx, 0, y, LINEAL, y);
  }
}

/* ---------- Alles ---------- */
export function auflage(ctx, { p, raum, palette, dpr }) {
  griffe = [];
  const a = ansicht();
  const n = nullpunkt(raum);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, s.breite, s.hoehe);
  const aus = versteckt();
  // Was sich überschneidet, bekommt einen roten Rand
  if (!s.zieht || s.vorschau) {
    ctx.strokeStyle = palette.fehler;
    ctx.lineWidth = 2;
    for (const id of kollisionenVon(p, raum)) {
      if (aus.has(id)) continue;
      const u = umriss(p, raum, n, { art: raum.reihen.some(q => q.id === id) ? 'reihe' : 'objekt', id }, 1);
      if (u) { vieleck(ctx, u); ctx.stroke(); }
    }
  }
  if (a.ebenen.masse && !s.zieht) masse(ctx, p, raum, n, palette);
  if (a.ebenen.masse) freieMasse(ctx, raum, n, palette, aus);
  // Zeiger über einem Teil oder einer Wand
  const w = s.schwebt;
  if (w && !s.zieht) {
    if (w.wand != null) {
      const k = raumKasten(raum);
      const d = WAND / 2;
      const [x0, z0, x1, z1] = [[k.x0, k.z0 - d, k.x1, k.z0 - d], [k.x1 + d, k.z0, k.x1 + d, k.z1], [k.x0, k.z1 + d, k.x1, k.z1 + d], [k.x0 - d, k.z0, k.x0 - d, k.z1]][w.wand];
      ctx.strokeStyle = palette.marke;
      ctx.lineWidth = Math.max(4, WAND * n.s);
      ctx.beginPath();
      ctx.moveTo(n.ox + x0 * n.s, n.oz + z0 * n.s);
      ctx.lineTo(n.ox + x1 * n.s, n.oz + z1 * n.s);
      ctx.stroke();
    } else if (['platz', 'reihe', 'objekt'].includes(w.art) && w.id && !z.auswahl.some(e => e.id === w.id)) {
      const u = umriss(p, raum, n, w, w.art === 'reihe' ? 4 : 1);
      if (u) { ctx.strokeStyle = palette.marke; ctx.lineWidth = 1.5; vieleck(ctx, u); ctx.stroke(); }
    }
  }
  auswahl(ctx, p, raum, n, palette);
  // Buchstaben der Reihen lassen sich anfassen
  for (const q of raum.reihen) {
    if (aus.has(q.id) || !a.ebenen.namen) continue;
    const [x, zz] = punkt(q, -reihenBild(p, raum, q).laenge / 2 - 30 / n.s, 0);
    if (!griffe.some(g => g.art === 'reihenende' && g.reihe === q.id && g.seite < 0 && Math.hypot(g.x - n.ox - x * n.s, g.y - n.oz - zz * n.s) < 14)) griffe.push({ art: 'reihe', id: q.id, x: n.ox + x * n.s, y: n.oz + zz * n.s, b: 12, h: 12 });
  }
  geister(ctx, n, palette);
  hilfen(ctx, p, raum, n, palette);
  messung(ctx, n, palette);
  if (s.rahmen) {
    const { a: r0, b: r1, art } = s.rahmen;
    const [x0, y0, x1, y1] = [n.ox + r0.x * n.s, n.oz + r0.z * n.s, n.ox + r1.x * n.s, n.oz + r1.z * n.s];
    ctx.fillStyle = art === 'ecke' ? palette.grund : palette.marke;
    ctx.globalAlpha = art === 'ecke' ? 0.85 : 0.1;
    ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette.marke;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.min(x0, x1) + 0.5, Math.min(y0, y1) + 0.5, Math.abs(x1 - x0), Math.abs(y1 - y0));
    if (art) schild(ctx, (x0 + x1) / 2, Math.max(y0, y1) + 16, `${zahl(Math.abs(r1.x - r0.x))} × ${zahl(Math.abs(r1.z - r0.z))}`, { grund: palette.marke });
  }
  if (a.lineale) lineale(ctx, p, raum, n, palette);
  if (s.hinweis && s.zeiger) {
    const [x, y] = [n.ox + s.zeiger.x * n.s, n.oz + s.zeiger.z * n.s];
    ctx.font = `600 11px ${SCHRIFT}`;
    schild(ctx, x + 18 + ctx.measureText(s.hinweis).width / 2, y + 24, s.hinweis, { grund: palette.chip, farbe: palette.chiptext });
  }
}
