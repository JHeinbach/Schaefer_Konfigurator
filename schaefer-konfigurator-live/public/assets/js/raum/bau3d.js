/* =====================================================================
   Raumplaner – Baukörper in 3D: Böden, Wände, Türen, Tore, Fenster, Zwischenwände, Einbauten
   ---------------------------------------------------------------------
   Grundriss (mm, x/y) → Szene (m): x → x, y → z, Höhe → y. Jede Wand ist eine eigene Gruppe, damit die Bühne
   Wände vor der Kamera ausblenden kann (userData.n = Innennormale, userData.mitte).
   Inhalt
     1. Oberflächen (Bodenbeläge, Putz, Holz, Glas, Stahl)  2. Quader und Teile entlang einer Wand
     3. Türen, Tore, Fenster  4. Wand mit Öffnungen und Sockelleiste  5. Einbauten  6. Raumnamen auf dem Boden
     7. bauRaum(): alles zusammen
   ===================================================================== */
import * as THREE from 'three';
import { raumGeometrie, oeffnungenGeometrie, oeffnungHoehe, oeffnungUnten, tuerTyp } from '/shared/raumplan.js';
import { raeumeErkennen } from '/shared/raum-raeume.js';
import { BOEDEN, WANDFARBEN } from '/shared/raum-einbauten.js';

const M = v => v / 1000;

/* ---------- 1. Oberflächen ---------- */
function textur(px, malen, meter) {
  const c = document.createElement('canvas'); c.width = c.height = px; malen(c.getContext('2d'), px);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / meter, 1 / meter); return t;
}
let zufallStand = 11; const zufall = () => { zufallStand = (zufallStand * 16807) % 2147483647; return zufallStand / 2147483647; };
const koernung = (g, n, menge, hell, staerke) => { for (let i = 0; i < menge; i++) { g.fillStyle = `rgba(${hell},${hell},${hell},${staerke * zufall()})`; g.fillRect(zufall() * n, zufall() * n, 2, 2); } };
const BODEN_MALEN = {
  fliese: [1.2, (g, n) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 198 + zufall() * 10; g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(i * n / 2, j * n / 2, n / 2, n / 2); } koernung(g, n, 5000, 90, 0.06); g.strokeStyle = '#A9A59C'; g.lineWidth = n / 150; for (const k of [0, 0.5, 1]) { g.beginPath(); g.moveTo(k * n, 0); g.lineTo(k * n, n); g.moveTo(0, k * n); g.lineTo(n, k * n); g.stroke(); } }],
  estrich: [4, (g, n) => { g.fillStyle = '#B4B5B3'; g.fillRect(0, 0, n, n); for (let i = 0; i < 60; i++) { const r = n * (0.05 + zufall() * 0.2), x = zufall() * n, y = zufall() * n, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${zufall() > 0.5 ? '255,255,255' : '90,92,92'},.07)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); } koernung(g, n, 9000, 60, 0.07); }],
  holz: [1.6, (g, n) => { const h = n / 8; for (let i = 0; i < 8; i++) { const v = zufall() * 18; g.fillStyle = `rgb(${196 + v},${160 + v},${116 + v})`; g.fillRect(0, i * h, n, h); g.strokeStyle = 'rgba(120,80,40,.13)'; g.lineWidth = 1; for (let k = 0; k < 14; k++) { const y = i * h + zufall() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(n * 0.3, y + zufall() * 5, n * 0.6, y - zufall() * 5, n, y); g.stroke(); } g.fillStyle = 'rgba(80,50,25,.4)'; g.fillRect(0, i * h, n, 1.5); g.fillRect(((i * 0.37) % 1) * n, i * h, 1.5, h); } }],
  vinyl: [2, (g, n) => { g.fillStyle = '#9BA1A5'; g.fillRect(0, 0, n, n); koernung(g, n, 12000, 225, 0.2); koernung(g, n, 8000, 40, 0.14); }],
};
const bodenMat = new Map();
export function boden(art) {
  const k = BOEDEN[art] ? art : 'fliese';
  if (!bodenMat.has(k)) { const [meter, malen] = BODEN_MALEN[k]; bodenMat.set(k, new THREE.MeshStandardMaterial({ color: '#D2D2D2', roughness: k === 'fliese' ? 0.55 : k === 'holz' ? 0.6 : 0.85, map: textur(512, malen, meter), envMapIntensity: 0.55 })); }
  return bodenMat.get(k);
}
const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.6, ...extra });
const MAT = {
  krone: std('#4A525A', 0.9), leicht: std('#EFEEEA', 0.92), sockel: std('#C9CCCE', 0.6), zarge: std('#A9AEB2', 0.45, { metalness: 0.15 }), blatt: std('#E6E8E9', 0.5), tor: std('#C4C9CD', 0.5, { metalness: 0.2 }),
  rahmen: std('#F4F5F5', 0.4), profil: std('#5A6269', 0.4, { metalness: 0.4 }), griff: std('#8C9399', 0.28, { metalness: 0.85 }), pfeiler: std('#D6D8D8', 0.85), keramik: std('#FAFAFA', 0.18), stahl: std('#B9C0C5', 0.3, { metalness: 0.8 }),
  holz: std('#C39B6B', 0.55), dunkel: std('#3F464D', 0.6), heiz: std('#F3F4F4', 0.35),
  glas: new THREE.MeshPhysicalMaterial({ color: '#CFE4EE', roughness: 0.04, transparent: true, opacity: 0.26, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide }),
  glasStumpf: std('#8FC3DE', 0.5), spiegel: std('#DDE7EB', 0.12, { metalness: 0.25 }),
  sperre: new THREE.MeshBasicMaterial({ color: '#D99A2B', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
};
const wandMat = new Map();
const wand = f => { const k = WANDFARBEN[f] ? f : 'weiss'; if (!wandMat.has(k)) wandMat.set(k, std(WANDFARBEN[k].hex, 0.94)); return wandMat.get(k); };

/* ---------- 2. Quader entlang einer Wand: x = Lauf, y = Höhe, d = quer (Richtung n) in mm ---------- */
function quader(mat, x0, x1, y0, y1, d0, d1, w, schatten = false) {
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  const m = new THREE.Mesh(new THREE.BoxGeometry(M(x1 - x0), M(y1 - y0), M(Math.abs(d1 - d0))), mat), mx = (x0 + x1) / 2, md = (d0 + d1) / 2;
  m.position.set(M(w.a.x + w.dir.x * mx + w.n.x * md), M((y0 + y1) / 2), M(w.a.y + w.dir.y * mx + w.n.y * md));
  m.rotation.y = -Math.atan2(w.dir.y, w.dir.x); m.receiveShadow = true; m.castShadow = schatten;
  return m;
}
const dazu = (g, ...l) => { for (const m of l) if (m) g.add(m); };
/** Gruppe mit Ursprung auf der Wandachse an der Stelle x; lokal: x entlang der Wand, z quer (Richtung n) */
function lokal(w, x) {
  const g = new THREE.Group(); g.position.set(M(w.a.x + w.dir.x * x), 0, M(w.a.y + w.dir.y * x));
  // lokale z-Achse soll in Richtung n zeigen, x entlang dir
  g.matrixAutoUpdate = true; const spiegel = w.dir.x * w.n.y - w.dir.y * w.n.x < 0;
  g.rotation.y = -Math.atan2(w.dir.y, w.dir.x); g.userData.zs = spiegel ? -1 : 1; return g;
}
const block = (mat, b, h, t, x, y, z, schatten = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(M(b), M(h), M(t)), mat); m.position.set(M(x), M(y), M(z)); m.castShadow = schatten; m.receiveShadow = true; return m; };

/* ---------- 3. Türen, Tore, Fenster ---------- */
function griff(blattB, seite, hoehe) {
  const g = new THREE.Group();
  for (const s of [1, -1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 12).rotateX(Math.PI / 2), MAT.griff); st.position.set(M(seite * (blattB - 70)), M(hoehe), s * 0.045); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.125, 12).rotateZ(Math.PI / 2), MAT.griff); h.position.set(M(seite * (blattB - 70 - 58)), M(hoehe), s * 0.068); g.add(st, h); }
  return g;
}
/** Türblatt an der Bandseite; seite = +1: Blatt liegt in +x vom Band */
function blatt(b, h, seite) {
  const g = new THREE.Group(); g.add(block(MAT.blatt, b - 6, h - 12, 42, seite * b / 2, h / 2 + 4, 0)); g.add(griff(b, seite, 1050)); return g;
}
function tuer(o, w, H, offen) {
  const g = lokal(w, o.pos), zs = g.userData.zs, typ = tuerTyp(o), h = Math.min(oeffnungHoehe(o), H), b = o.breite, t = o.dicke, mitte = (o.von + o.bis) / 2, z = (mitte) * zs;
  const teil = (...a) => { const m = block(...a); g.add(m); return m; };
  if (typ === 'tor') {
    // Sektionaltor: geschlossen als gerillte Fläche, offen hochgefahren unter der Decke
    const auf = offen ? 1 : 0, unten = auf ? Math.max(h - 420, 300) : 0, n = Math.max(1, Math.round((h - unten) / 500)), hh = (h - unten) / n, innen = (o.richtung === 'aussen' ? o.von : o.bis) - (o.richtung === 'aussen' ? -60 : 60);
    for (let i = 0; i < n; i++) teil(MAT.tor, b - 10, hh - 14, 46, 0, unten + hh * (i + 0.5), innen * zs);
    for (const s of [1, -1]) teil(MAT.zarge, 70, h, 80, s * (b / 2 + 10), h / 2, innen * zs);
    return g;
  }
  // Zarge umfasst die Wand
  const zb = 45, zt = t + 24;
  for (const s of [1, -1]) teil(MAT.zarge, zb, h, zt, s * (b / 2 - zb / 2), h / 2, z, false);
  teil(MAT.zarge, b, zb, zt, 0, h - zb / 2, z, false);
  const auf = (o.richtung === 'aussen' ? -1 : 1) * zs, lb = b - 2 * zb, lh = h - zb, flaeche = (o.richtung === 'aussen' ? o.von : o.bis) * zs, winkel = offen ? 82 * Math.PI / 180 : 0;
  const fluegel = (xBand, seite, breite) => { const p = new THREE.Group(); p.position.set(M(xBand), 0, M(flaeche - auf * 18)); p.add(blatt(breite, lh, seite)); p.rotation.y = -auf * seite * winkel; g.add(p); };
  if (typ === 'schiebe') {
    const x = offen ? (o.anschlag === 'rechts' ? 1 : -1) * (b - 60) : 0, bl = new THREE.Group(), zz = flaeche + auf * 45;
    bl.add(block(MAT.blatt, b + 40, lh + 20, 40, 0, (lh + 20) / 2 + 8, 0)); bl.add(block(MAT.griff, 26, 320, 60, (o.anschlag === 'rechts' ? -1 : 1) * (b / 2 - 90), 1050, 0)); bl.position.set(M(x), 0, M(zz)); g.add(bl);
    teil(MAT.profil, b * 2, 55, 60, (o.anschlag === 'rechts' ? 1 : -1) * (b / 2 - 20), lh + 60, zz * 1);
  } else if (typ === 'doppel') { fluegel(-lb / 2, 1, lb / 2); fluegel(lb / 2, -1, lb / 2); }
  else if (o.anschlag === 'rechts') fluegel(lb / 2, -1, lb); else fluegel(-lb / 2, 1, lb);
  return g;
}
function fenster(o, w) {
  const g = lokal(w, o.pos), zs = g.userData.zs, u = oeffnungUnten(o), h = oeffnungHoehe(o), b = o.breite, z = (o.innen ? 0 : o.von * 0.45) * zs, r = 62;
  const teil = (...a) => g.add(block(...a, false));
  for (const s of [1, -1]) teil(MAT.rahmen, r, h, 78, s * (b / 2 - r / 2), u + h / 2, z);
  teil(MAT.rahmen, b, r, 78, 0, u + r / 2, z); teil(MAT.rahmen, b, r, 78, 0, u + h - r / 2, z);
  const felder = Math.max(1, Math.round(b / 1100)); for (let i = 1; i < felder; i++) teil(MAT.rahmen, r * 0.9, h, 74, -b / 2 + b * i / felder, u + h / 2, z);
  const glas = block(MAT.glas, b - 2 * r, h - 2 * r, 8, 0, u + h / 2, z, false); glas.receiveShadow = false; g.add(glas);
  if (!o.innen && u > 200) teil(MAT.rahmen, b + 80, 26, Math.max(120, o.dicke * 0.5 + 60), 0, u - 13, (30 - o.dicke * 0.2) * zs);   // Fensterbank innen
  return g;
}

/* ---------- 4. Wand mit Öffnungen ---------- */
/** d0/d1 = Lage quer; x0/x1 = Ausdehnung inkl. Verlängerung in den Ecken; oe = Öffnungen { o, a, b } entlang der Wand */
function wandKoerper(g, { w, x0, x1, d0, d1, H, mat, oe, sockel, schatten, krone = true }) {
  let x = x0;
  for (const { o, a, b } of oe) {
    dazu(g, quader(mat, x, a, 0, H, d0, d1, w, schatten));
    const u = Math.min(H, oeffnungUnten(o)), ob = Math.min(H, u + oeffnungHoehe(o));
    dazu(g, quader(mat, a, b, 0, u, d0, d1, w, schatten), ob < H ? quader(mat, a, b, ob, H, d0, d1, w, schatten) : null);
    x = b;
  }
  dazu(g, quader(mat, x, x1, 0, H, d0, d1, w, schatten));
  if (krone) dazu(g, quader(MAT.krone, x0, x1, H, H + 14, Math.min(d0, d1) - 1, Math.max(d0, d1) + 1, w));
  // Sockelleisten auf den Raumseiten, an Türen unterbrochen
  for (const [s, von, bis] of sockel) {
    let p = von;
    for (const { o, a, b } of oe) { if (oeffnungUnten(o) > 60) continue; dazu(g, quader(MAT.sockel, p, Math.min(a, bis), 0, 60, s, s > (d0 + d1) / 2 ? s + 12 : s - 12, w)); p = Math.max(p, b); }
    dazu(g, quader(MAT.sockel, p, bis, 0, 60, s, s > (d0 + d1) / 2 ? s + 12 : s - 12, w));
  }
}

/* ---------- 5. Einbauten (lokal: Rückseite z = 0, Front +z) ---------- */
function einbauTeil(o, H) {
  const g = new THREE.Group(), { b, t, h } = o, B = (mat, bb, hh, tt, x, y, z) => g.add(block(mat, bb, hh, tt, x, y, z));
  const zyl = (mat, r, hh, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(M(r), M(r), M(hh), 28), mat); m.position.set(M(x), M(y), M(z)); m.castShadow = m.receiveShadow = true; g.add(m); };
  if (o.art === 'treppe') { const hoch = Math.min(H, o.h || H), n = Math.max(3, Math.round(hoch / 180)), st = t / n; for (let i = 0; i < n; i++) B(MAT.pfeiler, b, hoch * (i + 1) / n, st, 0, hoch * (i + 1) / n / 2, t - st * (i + 0.5)); }
  else if (o.art === 'aufzug') { const hh = Math.min(H, 2600); B(MAT.pfeiler, b, hh, t, 0, hh / 2, t / 2); B(MAT.stahl, b * 0.55, 2100, 12, 0, 1050, t + 6); B(MAT.dunkel, 8, 2100, 16, 0, 1050, t + 8); }
  else if (o.art === 'heizkoerper') { for (let i = 0, n = Math.max(3, Math.round(b / 60)); i < n; i++) B(MAT.heiz, b / n - 12, h, t - 30, -b / 2 + b * (i + 0.5) / n, 120 + h / 2, t / 2 + 10); }
  else if (o.art === 'waschtisch') { B(MAT.keramik, b, 150, t, 0, h - 75, t / 2); zyl(MAT.keramik, 70, h - 150, 0, (h - 150) / 2, t * 0.35); B(MAT.dunkel, b * 0.7, 4, t * 0.55, 0, h + 1, t * 0.55); B(MAT.stahl, 30, 130, 30, 0, h + 65, 60); B(MAT.spiegel, b * 0.85, 700, 8, 0, 1500, 6); }
  else if (o.art === 'wc') { B(MAT.keramik, b * 0.9, 380, 160, 0, 800, 80); B(MAT.keramik, b * 0.5, 380, t * 0.55, 0, 190, t * 0.45); const m = new THREE.Mesh(new THREE.CylinderGeometry(M(b * 0.5), M(b * 0.38), 0.12, 32), MAT.keramik); m.scale.z = (t - 180) / b; m.position.set(0, 0.4, M(180 + (t - 180) / 2)); m.castShadow = true; g.add(m); }
  else if (o.art === 'dusche') { B(MAT.keramik, b, 40, t, 0, 20, t / 2); const gl = block(MAT.glas, b, 2000, 8, 0, 1040, t - 4, false); g.add(gl); B(MAT.stahl, 24, 1000, 24, 0, 1500, 40); zyl(MAT.stahl, 110, 16, 0, 2000, 200); }
  else if (o.art === 'tisch') { B(MAT.holz, b, 30, t, 0, h - 15, t / 2); for (const x of [-1, 1]) for (const z of [60, t - 60]) B(MAT.dunkel, 45, h - 30, 45, x * (b / 2 - 60), (h - 30) / 2, z); }
  else if (o.art === 'bank') { for (let i = 0; i < 3; i++) B(MAT.holz, b, 28, t / 3 - 12, 0, h - 14, t * (i + 0.5) / 3); for (const x of [-1, 1]) B(MAT.dunkel, 45, h - 28, t - 60, x * (b / 2 - 150), (h - 28) / 2, t / 2); }
  else if (o.art === 'technik') { B(MAT.zarge, b, h, t, 0, h / 2, t / 2); B(MAT.dunkel, 8, h - 80, 6, 0, h / 2, t + 3); for (const s of [1, -1]) B(MAT.griff, 16, 120, 20, s * 40, h * 0.5, t + 10); }
  else { const m = new THREE.Mesh(new THREE.PlaneGeometry(M(b), M(t)).rotateX(-Math.PI / 2), MAT.sperre); m.position.set(0, 0.006, M(t / 2)); g.add(m); }
  g.position.set(M(o.x), 0, M(o.y)); g.rotation.y = -(o.rot || 0) * Math.PI / 180;
  return g;
}

/* ---------- 6. Raumnamen auf dem Boden ---------- */
function bodenSchrift(name, zusatz, breite) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 300;
  g.textAlign = 'center'; g.fillStyle = '#2C333A'; g.font = `600 ${name.length > 16 ? 88 : 112}px 'Open Sans', sans-serif`; if (name) g.fillText(name, 512, 130, 1000);
  g.fillStyle = '#5E6870'; g.font = "400 78px 'Open Sans', sans-serif"; g.fillText(zusatz, 512, name ? 240 : 170, 1000);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(breite, breite * 300 / 1024).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.position.y = 0.008; m.userData.einmal = true; return m;
}

/* ---------- 7. Raum bauen ---------- */
/**
 * @param {any} raum  @param {{ schnitt?: number, tuerenOffen?: boolean, namen?: boolean }} o  schnitt = Wände nur bis zu dieser Höhe (mm)
 * @returns {{ gruppe: THREE.Group, waende: THREE.Group[], innen: THREE.Group[], geo: any }}
 */
export function bauRaum(raum, { schnitt = Infinity, tuerenOffen = true, namen = true } = {}) {
  const gruppe = new THREE.Group(), waende = [], innen = [], geo = raumGeometrie(raum), oe = oeffnungenGeometrie(raum, geo);
  const HR = raum.hoehe || 3000, H = Math.min(HR, schnitt), t = raum.wandstaerke || 240, putz = wand(raum.wandfarbe);
  const flaeche = (poly, mat, y) => {
    const fg = new THREE.ShapeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(M(p.x), -M(p.y))))).rotateX(-Math.PI / 2), uv = fg.attributes.uv, pos = fg.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
    const m = new THREE.Mesh(fg, mat); m.position.y = y; m.receiveShadow = true; return m;
  };
  // Böden: Grundfläche in Standardbelag, abweichende Räume darüber
  const b0 = flaeche(geo.umriss, boden(raum.boden), 0); b0.name = 'Boden'; gruppe.add(b0);
  const raeume = raeumeErkennen(raum, geo);
  for (const r of raeume) if (r.boden && r.boden !== (raum.boden || 'fliese') && raeume.length > 1) gruppe.add(flaeche(r.poly, boden(r.boden), 0.002));
  // Schwellen unter Öffnungen der Außenwand
  for (const o of oe) if (!o.innen && o.art !== 'fenster') gruppe.add(flaeche([o.a, o.b, { x: o.b.x + o.n.x * o.von, y: o.b.y + o.n.y * o.von }, { x: o.a.x + o.n.x * o.von, y: o.a.y + o.n.y * o.von }], MAT.sockel, 0.001));
  // Außenwände (Bögen in Teilstrecken)
  const versatz = new Map();
  geo.segmente.forEach((s, si) => {
    const off = versatz.get(s.wand) || 0; versatz.set(s.wand, off + s.laenge);
    const g = new THREE.Group(); g.userData.n = new THREE.Vector3(s.n.x, 0, s.n.y); g.userData.mitte = new THREE.Vector3(M((s.a.x + s.b.x) / 2), 0, M((s.a.y + s.b.y) / 2));
    const naechste = geo.segmente[(si + 1) % geo.segmente.length], aussenEcke = naechste.dir.x * s.n.x + naechste.dir.y * s.n.y > 1e-6;
    const auf = oe.filter(o => o.wand === s.wand).map(o => ({ o, a: Math.max(0, o.pos - o.breite / 2 - off), b: Math.min(s.laenge, o.pos + o.breite / 2 - off) })).filter(x => x.b > x.a).sort((p, q) => p.a - q.a);
    const w = { a: s.a, dir: s.dir, n: s.n }, voll = new THREE.Group(), stumpf = new THREE.Group(); g.add(voll, stumpf); g.userData.voll = voll; g.userData.stumpf = stumpf; stumpf.visible = false;
    // Stumpf: nur die Standfläche der Wand, wenn sie vor der Kamera steht; Türen bleiben als Lücke erkennbar
    { let x = 0; const ende = s.laenge + (aussenEcke ? (s.bogen ? 40 : t) : 0); for (const { o, a, b } of auf) if (o.art !== 'fenster') { dazu(stumpf, quader(MAT.krone, x, a, 0, 60, -t, 0, w)); x = b; } dazu(stumpf, quader(MAT.krone, x, ende, 0, 60, -t, 0, w)); for (const { o, a, b } of auf) if (o.art === 'fenster') dazu(stumpf, quader(MAT.glasStumpf, a, b, 60, 64, -t * 0.7, -t * 0.3, w)); }
    wandKoerper(voll, { w, x0: 0, x1: s.laenge + (aussenEcke ? (s.bogen ? 40 : t) : 0), d0: -t, d1: 0, H, mat: putz, oe: auf, sockel: [[0, 0, s.laenge]], schatten: false });
    if (!s.bogen) for (const { o } of auf) { if (oeffnungUnten(o) >= H) continue; if (o.art === 'fenster') { if (oeffnungUnten(o) + oeffnungHoehe(o) <= H + 1) dazu(voll, fenster(o, w)); } else if (o.art === 'tuer') dazu(voll, tuer(o, w, H, tuerenOffen)); }
    else for (const { o, a, b } of auf) if (o.art === 'fenster') dazu(voll, quader(MAT.glas, a, b, oeffnungUnten(o), Math.min(H, oeffnungUnten(o) + oeffnungHoehe(o)), -t / 2 - 6, -t / 2 + 6, w));
    gruppe.add(g); waende.push(g);
  });
  // Zwischenwände: an Ecken (Ende auf Ende) um die halbe Dicke der anderen verlängern
  for (const w of geo.innen) {
    const g = new THREE.Group(), verl = p => { let v = 0; for (const x of geo.innen) if (x.id !== w.id && [x.a, x.b].some(q => Math.hypot(p.x - q.x, p.y - q.y) < 15) && Math.abs(x.dir.x * w.dir.x + x.dir.y * w.dir.y) < 0.9) v = Math.max(v, x.dicke / 2); return v; };
    const x0 = -verl(w.a), x1 = w.laenge + verl(w.b), h = Math.min(H, w.art === 'halbhoch' ? w.hoehe || 1100 : HR), d = w.dicke / 2, ww = { a: w.a, dir: w.dir, n: w.n };
    const auf = oe.filter(o => o.wand === w.id).map(o => ({ o, a: o.pos - o.breite / 2, b: o.pos + o.breite / 2 })).sort((p, q) => p.a - q.a);
    if (w.art === 'glas') {
      wandKoerper(g, { w: ww, x0, x1, d0: -5, d1: 5, H: h, mat: MAT.glas, oe: auf, sockel: [], schatten: false, krone: false });
      let x = x0; for (const { o, a, b } of [...auf, { o: null, a: x1, b: x1 }]) { dazu(g, quader(MAT.profil, x, a, 0, 70, -30, 30, ww), quader(MAT.profil, x, a, h - 60, h, -30, 30, ww)); const n = Math.max(1, Math.round((a - x) / 1200)); for (let i = 0; i <= n; i++) { const p = x + (a - x) * i / n; dazu(g, quader(MAT.profil, Math.max(x, p - 22), Math.min(a, p + 22), 0, h, -30, 30, ww)); } x = b; }
    } else wandKoerper(g, { w: ww, x0, x1, d0: -d, d1: d, H: h, mat: w.art === 'leicht' ? MAT.leicht : putz, oe: auf, sockel: [[d, 0, w.laenge], [-d, 0, w.laenge]], schatten: true });
    for (const { o } of auf) { if (oeffnungUnten(o) >= h) continue; if (o.art === 'fenster') { if (oeffnungUnten(o) + oeffnungHoehe(o) <= h + 1) dazu(g, fenster(o, ww)); } else if (o.art === 'tuer' && oeffnungHoehe(o) <= HR) dazu(g, tuer(o, ww, h, tuerenOffen)); }
    g.userData.n = new THREE.Vector3(w.n.x, 0, w.n.y); g.userData.mitte = new THREE.Vector3(M((w.a.x + w.b.x) / 2), 0, M((w.a.y + w.b.y) / 2));
    gruppe.add(g); innen.push(g);
  }
  for (const p of raum.pfeiler || []) {
    const gp = p.form === 'rund' ? new THREE.CylinderGeometry(M(p.b / 2), M(p.b / 2), M(H), 40) : new THREE.BoxGeometry(M(p.b), M(H), M(p.t));
    const m = new THREE.Mesh(gp, MAT.pfeiler); m.position.set(M(p.x), M(H / 2), M(p.y)); m.rotation.y = -(p.rot || 0) * Math.PI / 180; m.castShadow = m.receiveShadow = true; gruppe.add(m);
    const k = new THREE.Mesh(gp.clone().scale(1.002, 1, 1.002), MAT.krone); k.scale.y = 0.014 / M(H); k.position.set(M(p.x), M(H) + 0.007, M(p.y)); k.rotation.copy(m.rotation); gruppe.add(k);
  }
  for (const o of raum.objekte || []) gruppe.add(einbauTeil(o, HR));
  const schriften = [];
  if (namen && (raeume.length > 1 || raeume[0]?.name)) for (const r of raeume) {
    const xs = r.poly.map(p => p.x), ys = r.poly.map(p => p.y), br = Math.min(M(Math.max(...xs) - Math.min(...xs)) * 0.62, M(Math.max(...ys) - Math.min(...ys)) * 1.7, 2.6); if (br < 0.5) continue;
    const s = bodenSchrift(r.name, `${(r.flaeche / 1e6).toFixed(1).replace('.', ',')} m²`, br); s.position.x = M(r.mitte.x); s.position.z = M(r.mitte.y); gruppe.add(s); schriften.push(s);
  }
  return { gruppe, waende, innen, geo, raeume, schriften };
}
