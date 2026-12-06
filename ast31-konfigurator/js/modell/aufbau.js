/* =====================================================================
   AST31 – Tischaufbau (Aufbauportal) und alles, was daran hängt
   ---------------------------------------------------------------------
   Nach den Shopfotos 403895 (Portal niedrig), 403907/403908 (Portal hoch, auch Seitenansicht), 403810/403816
   (Lochwand), 402975/402977 (Verstellboden), 402962 (Energieleiste), 402965 (Laufschiene) und den
   Beispielkonfigurationen:
   - Säulen 60 × 35 RAL 7016 direkt hinter der Platte (4 mm Luft), unten bis zur Rückblende hinab und dort zweimal
     mit den hinteren Beinen verschraubt. Vorn zwei Reihen Quadratlöcher im 38er-Raster, dazwischen Langlöcher
     (je 5 Raster). Portal niedrig: gerade Säulen mit Kappe. Portal hoch: 170 mm unter dem Ende 30° nach vorn
     gebogen, dann 300 mm waagerechter Ausleger. Kein Querriegel.
   - Lochwand PL3 380 mm zwischen den Säulen, umlaufend gekantet, Trennlinien (Perforation) bei den Enden und
     in Dritteln, Kabeldurchlass unten in der Mitte.
   - Verstellboden: Blechboden mit Abkantung vorn, Aufkantung hinten; Rundkonsole mit Bogenschlitz und Sterngriff.
   - Laufschienen 30 × 30 und LED-Leuchte unter den Auslegern, Energieleiste auf der Platte vor den Säulen.
   Höhen der Anbauteile: anordnung(s) (mm über der Arbeitsplatte).
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, PORTALE, LOCHWAND, VERSTELLBODEN, ENERGIELEISTE, MASS } from '../daten.js';
import { anordnung } from '../regeln.js';
import { lack, W, saeulenTextur } from './werkstoff.js';
import { quader, rundQuader, zylinder, lochplatte, gruppe, profil, schraube, netz, kabeldurchlass } from './teile.js';

const P = MASS.portal, SB = P.saeule.b, ST = P.saeule.t;
const ZV = -404;                    // Vorderfläche der Säulen (4 mm hinter der Plattenhinterkante)
const ZH = ZV - ST;                 // Rückseite der Säulen
const grad = d => d * Math.PI / 180;

/* ---------- Säule ---------- */
// Seitenumriss (z, y) einer Säule; hoch: mit Knick und Ausleger. Liefert auch Lage der Auslegerspitze.
function saeulenUmriss(y0, yTop, hoch) {
  if (!hoch) return { punkte: [[ZH, y0], [ZH, yTop], [ZV, yTop], [ZV, y0]], spitze: null, yLochEnde: yTop - 30 };
  const tan = Math.tan(grad(P.schraege)), cos = Math.cos(grad(P.schraege)), sin = Math.sin(grad(P.schraege));
  const yK = yTop - P.knick, zB = ZH + P.knick / tan, zT = zB + P.ausleger;
  // Innenkante: um die Profiltiefe versetzt
  const nz = sin, ny = -cos, pz = ZH + ST * nz, py = yK + ST * ny;     // Punkt auf der inneren Schräge
  const sV = (ZV - pz) / cos, yInnenV = py + sV * sin;                  // Schnitt mit der senkrechten Vorderfläche
  const sH = ((yTop - ST) - py) / sin, zInnenH = pz + sH * cos;          // Schnitt mit der Auslegerunterseite
  return { punkte: [[ZH, y0], [ZH, yK], [zB, yTop], [zT, yTop], [zT, yTop - ST], [zInnenH, yTop - ST], [ZV, yInnenV], [ZV, y0]],
    spitze: { z: zT, y: yTop - ST, zStart: zInnenH }, yLochEnde: yInnenV - 20 };
}
function saeule(x, y0, yTop, hoch, yPlatte, yU) {
  const g = gruppe(hoch ? 'Aufbausäule hoch' : 'Aufbausäule niedrig'), an = lack('7016');
  const u = saeulenUmriss(y0, yTop, hoch);
  // Umriss in der ZY-Ebene, Extrusion 60 mm in X: Profil(x = z, y) um Y +90° → lokales x → −z; daher z gespiegelt
  const k = profil(u.punkte.map(([z, y]) => [-z, y]), SB, an, 'Säule');
  k.rotation.y = Math.PI / 2; k.position.set(x - SB / 2, 0, 0);
  g.add(k);
  // Lochbild vorn: Quadratlöcher und Langlöcher als dunkle Öffnungen, Raster ab Plattenoberkante + 19
  const yL0 = yPlatte + 19 - 19 - 38 * 1, yL1 = u.yLochEnde;
  const n = Math.floor((yL1 - yL0) / 190);
  if (n > 0) {
    const hL = n * 190;
    const tex = saeulenTextur();
    const geo = new THREE.PlaneGeometry(SB, hL);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * n);
    const m = netz(geo, saeulenMaterial(tex), 'Säule Lochbild');
    m.position.set(x, yL0 + hL / 2, ZV + 0.15); m.castShadow = false;
    g.add(m);
  }
  // Schlüssellöcher unten vorn, zwei Schrauben hinten in die Beine (unter der Platte)
  for (const yy of [y0 + 85, y0 + 285]) {
    g.add(zylinder(5, 0.3, 'z', x, yy, ZV + 0.2, W.kunststoff(), 'Schlüsselloch', 16));
    g.add(quader(x - 2.5, x + 2.5, yy - 14, yy, ZV, ZV + 0.3, W.kunststoff(), 'Schlüsselloch'));
  }
  for (const yy of [yU - 18, y0 + 30]) {
    g.add(zylinder(9, 2, 'z', x, yy, ZH - 1, W.zink(), 'Unterlegscheibe', 20));
    g.add(zylinder(6.5, 4, 'z', x, yy, ZH - 3.5, W.kunststoff(), 'Schraube Innensechskant', 20));
  }
  // Kappen
  if (!hoch) g.add(quader(x - SB / 2 - 0.3, x + SB / 2 + 0.3, yTop, yTop + 2, ZH - 0.3, ZV + 0.3, W.kunststoffMatt(), 'Säulenkappe'));
  else g.add(quader(x - SB / 2 - 0.3, x + SB / 2 + 0.3, yTop - ST - 0.3, yTop + 0.3, u.spitze.z, u.spitze.z + 2, W.kunststoffMatt(), 'Auslegerkappe'));
  return { g, spitze: u.spitze };
}
const saeulenMaterial = tex => new THREE.MeshStandardMaterial({ name: 'Säule Lochbild', map: tex, roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 });

/* ---------- Lochwand PL3 ---------- */
function lochwand(B, yUnten, ral) {
  const w = B - 2 * SB - 2, h = LOCHWAND.hoehe, kant = 18;
  const nx = Math.floor((w - 24) / 38);
  const lw = lochplatte(w, h, ral, { nx, ny: 10, kant, name: `Lochwand PL3 ${B}` });
  lw.position.set(0, yUnten + h / 2, ZV);
  // Trennlinien (Perforation zum Kürzen): nahe den Enden und in Dritteln (ab 1500)
  const xs = [-(nx / 2) * 38 + 2, (nx / 2) * 38 - 2];
  if (B >= 1500) { const d = Math.round(nx / 3) * 38; xs.push(-nx * 19 + d, nx * 19 - d); }
  const dunkel = W.kunststoff();
  for (const lx of xs) for (let yy = -h / 2 + 14; yy < h / 2 - 14; yy += 19) lw.add(quader(lx - 0.8, lx + 0.8, yy, yy + 10, 0.05, 0.25, dunkel, 'Trennlinie'));
  const kd = kabeldurchlass(72);
  kd.position.set(0, -h / 2 + 54, 0);
  lw.add(kd);
  return lw;
}

/* ---------- Verstellboden ---------- */
// Gruppe dreht um die Achse der Rundkonsole (Neigung) und schiebt nach vorn (Vorschub); Boden lokal: z 0 … T, y 0 = Oberseite
function verstellboden(B, yUnten, { vor = 0, neig = 0 }, ral) {
  const bw = B - 2 * SB - 36, T = VERSTELLBODEN.tiefe, m = lack(ral), d = 1.5;
  const halter = gruppe(`Verstellboden ${B}`);
  const schale = gruppe('Boden (neig- und schiebbar)',
    quader(-bw / 2, bw / 2, -d, 0, 0, T, m, 'Bodenblech'),
    quader(-bw / 2, bw / 2, -d, 16, 0, d, m, 'Aufkantung hinten'),
    quader(-bw / 2, bw / 2, -26, 0, T - d, T, m, 'Vorderkante'),
    quader(-bw / 2, bw / 2, -26, -24.5, T - 10, T, m, 'Abkantung Umbug'));
  // Seitenarme unter dem Boden (mit Langloch für den Vorschub)
  for (const sx of [-1, 1]) {
    const x = sx * (bw / 2 - 6);
    schale.add(quader(x - 1.5, x + 1.5, -32, -d, -40, T - 30, m, 'Tragarm'));
    schale.add(quader(x - 1.6, x + 1.6, -20, -12, 10, T - 90, W.kunststoff(), 'Langloch'));
  }
  // kleine Markierungen in der Abkantung (Fotos: Bohrungen im Abstand)
  for (let i = 1; i < 4; i++) schale.add(quader(-bw / 2 + i * bw / 4 - 2, -bw / 2 + i * bw / 4 + 2, -14, -10, T + 0.05, T + 0.3, W.kunststoff(), 'Bohrung'));
  schale.position.set(0, 0, vor);
  const dreh = gruppe('Drehpunkt', schale);
  dreh.rotation.x = grad(neig);
  dreh.position.set(0, yUnten, ZV + 36);
  halter.add(dreh);
  // Rundkonsolen an den Säuleninnenseiten: Halteplatte, Scheibe Ø 110 mit Bogenschlitz, Sterngriff
  for (const sx of [-1, 1]) {
    const x = sx * (B / 2 - SB - 1.5);
    const kon = gruppe('Rundkonsole');
    kon.add(quader(x - 1.5, x + 1.5, yUnten - 80, yUnten + 50, ZH + 4, ZV - 2, m, 'Halteplatte'));
    const scheibe = zylinder(55, 3, 'x', x, yUnten - 18, ZV + 36, m, 'Rundkonsole Scheibe', 40);
    kon.add(scheibe);
    for (let a = -50; a <= 40; a += 6) kon.add(quader(x - 1.6, x + 1.6, yUnten - 18 + Math.sin(grad(a)) * 40 - 2.5, yUnten - 18 + Math.sin(grad(a)) * 40 + 2.5, ZV + 36 + Math.cos(grad(a)) * 40 - 2.5, ZV + 36 + Math.cos(grad(a)) * 40 + 2.5, W.kunststoff(), 'Bogenschlitz'));
    for (const yy of [yUnten - 60, yUnten + 30]) kon.add(schraube(x - sx * 2, yy, ZV - 18, 'x', W.zink()));
    const xi = x - sx * 3;
    kon.add(zylinder(4, 14, 'x', xi - sx * 7, yUnten - 18, ZV + 36, W.zink(), 'Klemmbolzen'));
    kon.add(zylinder(15, 12, 'x', xi - sx * 16, yUnten - 18, ZV + 36, W.kunststoff(), 'Sterngriff', 8));
    kon.add(zylinder(7, 6, 'x', xi - sx * 25, yUnten - 18, ZV + 36, W.kunststoff(), 'Sterngriff Kappe', 16));
    halter.add(kon);
  }
  halter.userData = { schale, dreh };
  return halter;
}

/* ---------- Laufschienen, Leuchte (unter den Auslegern) ---------- */
function laufschienen(B, spitze, n) {
  const g = gruppe('Laufschienen'), an = lack('7016'), y1 = spitze.y, y0 = y1 - 30;
  const zs = n === 1 ? [spitze.z - 30] : [spitze.z - 30, spitze.zStart + 40];
  for (const zr of zs) {
    const x0 = -B / 2, x1 = B / 2;
    // C-Profil 30 × 30, Schlitz unten
    g.add(gruppe('Laufschiene 30 × 30',
      quader(x0, x1, y1 - 2, y1, zr - 15, zr + 15, an), quader(x0, x1, y0, y1, zr - 15, zr - 13, an), quader(x0, x1, y0, y1, zr + 13, zr + 15, an),
      quader(x0, x1, y0, y0 + 2, zr - 15, zr - 6, an), quader(x0, x1, y0, y0 + 2, zr + 6, zr + 15, an),
      quader(x0 - 2, x0, y0 - 0.5, y1, zr - 15.5, zr + 15.5, W.kunststoff(), 'Endkappe'), quader(x1, x1 + 2, y0 - 0.5, y1, zr - 15.5, zr + 15.5, W.kunststoff(), 'Endkappe')));
    // Zubehörset: Laufwagen mit Rollen und Karabinerhaken
    for (const xw of [-B / 5, B / 5]) {
      const wagen = gruppe('Laufwagen',
        quader(xw - 20, xw + 20, y0 - 14, y0 - 2, zr - 11, zr + 11, W.zink(), 'Laufwagen Körper'),
        quader(xw - 3, xw + 3, y0 - 2, y1 - 8, zr - 3, zr + 3, W.zink(), 'Steg'),
        zylinder(6, 16, 'z', xw - 11, y1 - 10, zr, W.kunststoff(), 'Laufrolle'), zylinder(6, 16, 'z', xw + 11, y1 - 10, zr, W.kunststoff(), 'Laufrolle'));
      const ring = netz(new THREE.TorusGeometry(14, 2.4, 10, 28), W.zink(), 'Karabinerhaken');
      ring.scale.set(0.7, 1.25, 1); ring.position.set(xw, y0 - 34, zr);
      wagen.add(ring);
      g.add(wagen);
    }
  }
  return g;
}

function lightbar(B, spitze, an) {
  const g = gruppe('LED LightBar Matrix'), lb = B - 2 * SB - 60, yL = spitze.y - 48, zL = (spitze.z + spitze.zStart) / 2 + 10;
  const leuchte = gruppe('Leuchte',
    rundQuader(-lb / 2, lb / 2, -11, 11, -30, 30, 4, lack('7016'), 'Leuchtengehäuse'),
    quader(-lb / 2 + 10, lb / 2 - 10, -12, -10.5, -22, 22, an ? W.led() : W.ledAus(), 'LED-Diffusor'),
    quader(-lb / 2 - 5, -lb / 2, -12, 12, -31, 31, W.kunststoff(), 'Endkappe'), quader(lb / 2, lb / 2 + 5, -12, 12, -31, 31, W.kunststoff(), 'Endkappe'));
  leuchte.position.set(0, yL, zL); leuchte.rotation.x = -0.18;
  g.add(leuchte);
  for (const sx of [-1, 1]) {
    const x = sx * (lb / 2 - 80);
    g.add(quader(x - 10, x + 10, yL + 8, spitze.y, zL - 6, zL + 6, W.kunststoff(), 'Abhänger LightBar'));
  }
  g.add(zylinder(3, B / 2, 'x', -B / 4, spitze.y - 4, zL - 14, W.kunststoff(), 'Leuchtenkabel'));
  let licht = null;
  if (an) {
    licht = new THREE.SpotLight('#FFF6E8', 0, 0, grad(62), 0.75, 1.4);
    licht.name = 'LightBar Licht';
    licht.position.set(0, yL - 20, zL + 10);
    licht.target.position.set(0, yL - 900, zL + 300);
    g.add(licht, licht.target);
  }
  return { g, licht };
}

/* ---------- Energieleiste (weiß, auf der Platte vor den Säulen) ---------- */
function energieleiste(B, y) {
  const ew = ENERGIELEISTE.breite[B], n = ENERGIELEISTE.steckdosen[B], z0 = -399, z1 = z0 + 60, ws = W.energie();
  const g = gruppe(`Energieleiste ${n} Steckdosen`,
    quader(-ew / 2, ew / 2, y, y + 100, z0, z1 - 2, ws, 'Energieleiste Unterteil'),
    quader(-ew / 2 + 3, ew / 2 - 3, y + 6, y + 94, z1 - 2, z1, ws, 'Energieleiste Deckel'),
    quader(-ew / 2, ew / 2, y + 84, y + 85, z1 - 0.1, z1 + 0.2, W.fuge(), 'Deckelfuge'),
    quader(-ew / 2, ew / 2, y + 16, y + 17, z1 - 0.1, z1 + 0.2, W.fuge(), 'Deckelfuge'),
    quader(-ew / 2 - 3, -ew / 2, y, y + 100, z0, z1 + 1, ws, 'Endkappe'), quader(ew / 2, ew / 2 + 3, y, y + 100, z0, z1 + 1, ws, 'Endkappe'));
  // Schalter in der Mitte, Steckdosen als Doppelrahmen links und rechts
  g.add(quader(-24, 24, y + 26, y + 74, z1, z1 + 4, ws, 'Schalter Rahmen'), quader(-18, 18, y + 32, y + 68, z1 + 4, z1 + 7, W.weiss(), 'Schalterwippe'));
  const rahmen = (xm, k) => {
    const rw = 75 * k + 10;
    g.add(quader(xm - rw / 2, xm + rw / 2, y + 12, y + 88, z1, z1 + 4, ws, 'Steckdosenrahmen'));
    for (let i = 0; i < k; i++) {
      const x = xm - (k - 1) * 37.5 + i * 75;
      g.add(zylinder(22, 3, 'z', x, y + 50, z1 + 3.5, W.weiss(), 'Steckdose', 32), zylinder(17, 6, 'z', x, y + 50, z1 + 2, W.mulde(), 'Steckdose Mulde', 32));
      for (const dx of [-9.5, 9.5]) g.add(zylinder(2.4, 4, 'z', x + dx, y + 50, z1 + 3.4, W.kunststoff(), 'Steckdose Kontakt', 12));
    }
  };
  if (n === 2) rahmen(-ew / 4, 2);
  else { rahmen(-ew / 2 + 200, 2); rahmen(ew / 2 - 200, 2); }
  return g;
}

/**
 * Aufbau zum Tisch s. Liefert { hub, boeden: [{ schale, dreh }], licht } – alles in Plattenhöhe s.hoehe gebaut.
 */
export function aufbauBauen(s, { licht = true } = {}) {
  if (s.aufbau === 'ohne') return null;
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, Pt = PORTALE[s.aufbau], yU = H - t;
  const y0 = yU - P.unterPlatte, yTop = y0 + Pt.hoehe, hoch = s.aufbau === 'hoch';
  const hub = gruppe(`${Pt.name} H ${Pt.hoehe}`);
  let spitze = null;
  for (const sx of [-1, 1]) { const sl = saeule(sx * (B / 2 - SB / 2), y0, yTop, hoch, H, yU); hub.add(sl.g); spitze = sl.spitze; }
  const a = anordnung(s);
  for (const yy of a.lw) hub.add(lochwand(B, H + yy, s.lochwandFarbe));
  const boeden = a.boden.map(b => { const vb = verstellboden(B, H + b.y, b, s.bodenFarbe); hub.add(vb); return vb.userData; });
  if (s.laufschienen && spitze) hub.add(laufschienen(B, spitze, s.laufschienen));
  let lichtQuelle = null;
  if (s.lightbar && spitze) { const l = lightbar(B, spitze, licht); hub.add(l.g); lichtQuelle = l.licht; }
  if (s.energie && a.energie != null) hub.add(energieleiste(B, H + a.energie));
  return { hub, boeden, licht: lichtQuelle, oben: yTop };
}
export const SAEULE_X = B => B / 2 - SB / 2;
export const Z_VORN_SAEULE = ZV;
