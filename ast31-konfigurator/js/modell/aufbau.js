/* =====================================================================
   AST31 – Tischaufbau (Aufbauportal) und alles, was daran hängt
   ---------------------------------------------------------------------
   Säulen 50 × 30 RAL 7016 hinter der Platte, mit dem Gestell verbunden (fahren beim EL mit), vorne eine Lochreihe
   10 × 10 mm im 38-mm-Raster; oben ein Riegel. Lochwand PL3 380 mm zwischen den Säulen, Verstellboden T 400 × H 120
   (Neigung um die Hinterkante, Vorschub nach vorn), Laufschienen 30 × 30 an zwei Auslegern, LightBar unter dem
   Riegel, Energieleiste vor der Lochwand. Höhen der Anbauteile: anordnung(s) (mm über der Arbeitsplatte).
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, PORTALE, LOCHWAND, VERSTELLBODEN, ENERGIELEISTE, MASS } from '../daten.js';
import { anordnung } from '../regeln.js';
import { lack, W } from './werkstoff.js';
import { quader, rundQuader, zylinder, lochplatte, gruppe, profil, schraube, netz } from './teile.js';

const ZV = -400;                    // Vorderfläche der Säulen = Hinterkante der Platte
const grad = d => d * Math.PI / 180;

function saeule(x, y0, y1) {
  const g = gruppe('Aufbausäule'), an = lack('7016'), { b, t } = MASS.portal.saeule;
  const front = lochplatte(b, y1 - y0, '7016', { rand: 6, kant: 0, name: 'Säule Lochreihe' });
  front.position.set(x, (y0 + y1) / 2, ZV);
  g.add(front,
    quader(x - b / 2, x - b / 2 + 1.5, y0, y1, ZV - t, ZV - 1.5, an, 'Säule Wand'), quader(x + b / 2 - 1.5, x + b / 2, y0, y1, ZV - t, ZV - 1.5, an, 'Säule Wand'),
    quader(x - b / 2 + 1.5, x + b / 2 - 1.5, y0, y1, ZV - t, ZV - t + 1.5, an, 'Säule Rücken'),
    quader(x - b / 2 + 1.5, x + b / 2 - 1.5, y0, y0 + 30, ZV - t + 1.5, ZV - 1.5, W.kunststoff(), 'Säule innen dunkel'));
  const innen = quader(x - b / 2 + 1.5, x + b / 2 - 1.5, y0 + 30, y1, ZV - t + 1.5, ZV - 6, new THREE.MeshStandardMaterial({ color: '#15181A', roughness: 1 }), 'Säule Hohlraum');
  innen.castShadow = false; g.add(innen);
  return g;
}

function lochwand(B, yUnten, ral) {
  const w = B - 2 * MASS.portal.saeule.b - 4, h = LOCHWAND.hoehe;
  const lw = lochplatte(w, h, ral, { rand: 19, kant: 15, name: `Lochwand PL3 ${B}` });
  lw.position.set(0, yUnten + h / 2, ZV - 6);
  for (const sx of [-1, 1]) for (const yy of [yUnten + 18, yUnten + h - 18]) lw.add(schraube(sx * (w / 2 - 9), yy - (yUnten + h / 2), 1.6, 'z', W.zink()));
  return lw;
}

// Verstellboden: Gruppe dreht um die Hinterkante (Neigung) und schiebt nach vorn (Vorschub)
function verstellboden(B, yUnten, { vor = 0, neig = 0 }, ral) {
  const bw = B - 2 * MASS.portal.saeule.b - 8, T = VERSTELLBODEN.tiefe, H = VERSTELLBODEN.hoehe, m = lack(ral), d = 1.5;
  const halter = gruppe(`Verstellboden ${B}`);
  const schale = gruppe('Boden (neig- und schiebbar)',
    quader(-bw / 2, bw / 2, 0, d, 0, T, m, 'Bodenblech'),
    quader(-bw / 2, bw / 2, 0, H, 0, d, m, 'Rückwand'),
    quader(-bw / 2, bw / 2, 0, 38, T - d, T, m, 'Vorderkante'),
    quader(-bw / 2, bw / 2, 38 - d, 38, T - 14, T, m, 'Vorderkante Umkantung'));
  for (const sx of [-1, 1]) {
    const seite = profil([[0, 0], [T, 0], [T, 38], [90, H], [0, H]], d, m, 'Seitenwange');
    seite.rotation.y = -Math.PI / 2; seite.position.set(sx * bw / 2 + (sx > 0 ? 0 : d), 0, 0);
    schale.add(seite);
  }
  schale.position.set(0, 0, vor);
  schale.rotation.x = grad(neig);
  const dreh = gruppe('Drehpunkt', schale);
  dreh.position.set(0, yUnten, ZV + 4);
  halter.add(dreh);
  // Konsolen an den Säulen mit Klemmhebel (fest)
  for (const sx of [-1, 1]) {
    const x = sx * (bw / 2 + 2.5);
    halter.add(quader(x - 1.5, x + 1.5, yUnten - 40, yUnten + 60, ZV, ZV + 170, m, 'Konsole'));
    halter.add(zylinder(4, 18, 'x', x - sx * 9, yUnten + 10, ZV + 140, W.zink(), 'Klemmbolzen'));
    halter.add(zylinder(12, 10, 'x', x - sx * 22, yUnten + 10, ZV + 140, W.kunststoff(), 'Klemmhebel', 6));
  }
  halter.userData = { schale, dreh };
  return halter;
}

function laufschienen(B, yOben, n) {
  const g = gruppe('Laufschienen'), an = lack('7016');
  const yArm = yOben - MASS.portal.riegel, xs = B / 2 - MASS.portal.saeule.b / 2;
  for (const sx of [-1, 1]) g.add(quader(sx * xs - 15, sx * xs + 15, yArm - 50, yArm, ZV, 260, an, 'Ausleger'));
  const zs = n === 1 ? [120] : [-90, 180];
  for (const zr of zs) {
    const y1 = yArm - 50, y0 = y1 - 30, x0 = -B / 2 + 8, x1 = B / 2 - 8;
    // C-Profil 30 × 30 mit Schlitz 10 mm unten
    g.add(gruppe('Laufschiene 30 × 30',
      quader(x0, x1, y1 - 2, y1, zr - 15, zr + 15, an), quader(x0, x1, y0, y1, zr - 15, zr - 13, an), quader(x0, x1, y0, y1, zr + 13, zr + 15, an),
      quader(x0, x1, y0, y0 + 2, zr - 15, zr - 5, an), quader(x0, x1, y0, y0 + 2, zr + 5, zr + 15, an),
      quader(x0 - 4, x0, y0 - 1, y1 + 1, zr - 16, zr + 16, W.kunststoff(), 'Endkappe'), quader(x1, x1 + 4, y0 - 1, y1 + 1, zr - 16, zr + 16, W.kunststoff(), 'Endkappe')));
    // Zubehörset: Laufwagen mit Rollen und Karabinerhaken
    for (const xw of [-B / 4, B / 4]) {
      const wagen = gruppe('Laufwagen',
        quader(xw - 22, xw + 22, y0 - 16, y0 - 2, zr - 12, zr + 12, W.zink(), 'Laufwagen Körper'),
        quader(xw - 3, xw + 3, y0 - 2, y1 - 8, zr - 3, zr + 3, W.zink(), 'Steg'),
        zylinder(6, 18, 'z', xw - 12, y1 - 10, zr, W.kunststoff(), 'Laufrolle'), zylinder(6, 18, 'z', xw + 12, y1 - 10, zr, W.kunststoff(), 'Laufrolle'));
      const ring = netz(new THREE.TorusGeometry(16, 2.6, 10, 28), W.zink(), 'Karabinerhaken');
      ring.scale.set(0.7, 1.25, 1); ring.position.set(xw, y0 - 40, zr);
      wagen.add(ring);
      g.add(wagen);
    }
  }
  return g;
}

function lightbar(B, yOben, an) {
  const g = gruppe('LED LightBar Matrix'), lb = B - 170, yL = yOben - MASS.portal.riegel - 95, zL = ZV + 95;
  const leuchte = gruppe('Leuchte',
    rundQuader(-lb / 2, lb / 2, -14, 14, -36, 36, 5, W.alu(), 'Leuchtengehäuse'),
    quader(-lb / 2 + 8, lb / 2 - 8, -15, -13, -26, 26, an ? W.led() : W.ledAus(), 'LED-Diffusor'),
    quader(-lb / 2 - 6, -lb / 2, -15, 15, -37, 37, W.kunststoff(), 'Endkappe'), quader(lb / 2, lb / 2 + 6, -15, 15, -37, 37, W.kunststoff(), 'Endkappe'));
  leuchte.position.set(0, yL, zL); leuchte.rotation.x = -0.42;
  g.add(leuchte);
  // Befestigung: zwei Abhänger vom Riegel
  for (const sx of [-1, 1]) {
    const x = sx * (lb / 2 - 70);
    g.add(quader(x - 12, x + 12, yL + 10, yOben - MASS.portal.riegel, zL - 10, zL + 2, W.kunststoff(), 'Befestigung LightBar'));
    g.add(quader(x - 12, x + 12, yOben - MASS.portal.riegel - 8, yOben - MASS.portal.riegel, ZV, zL + 2, W.kunststoff(), 'Befestigung LightBar'));
  }
  let licht = null;
  if (an) {
    licht = new THREE.SpotLight('#FFF6E8', 0, 0, grad(62), 0.75, 1.4);
    licht.name = 'LightBar Licht';
    licht.position.set(0, yL - 20, zL + 10);
    licht.target.position.set(0, yL - 900, zL + 420);
    g.add(licht, licht.target);
  }
  return { g, licht };
}

function energieleiste(B, y) {
  const ew = ENERGIELEISTE.breite[B], n = ENERGIELEISTE.steckdosen[B], z1 = ZV - 6 + 60, z0 = ZV - 6;
  const g = gruppe(`Energieleiste ${n} Steckdosen`,
    rundQuader(-ew / 2, ew / 2, y, y + 100, z0, z1, 8, W.hellgrau(), 'Energieleiste Gehäuse'));
  // Schalter links, Steckdosen gleichmäßig
  g.add(rundQuader(-ew / 2 + 22, -ew / 2 + 50, y + 32, y + 68, z1 - 2, z1 + 6, 3, W.schalterRot(), 'Schalter beleuchtet'));
  const frei = ew - 90, schritt = frei / n;
  for (let i = 0; i < n; i++) {
    const x = -ew / 2 + 80 + schritt * (i + 0.5);
    g.add(zylinder(25, 3, 'z', x, y + 50, z1 + 0.5, W.weiss(), 'Steckdose Rahmen', 32));
    g.add(zylinder(19, 6, 'z', x, y + 50, z1 - 1.5, new THREE.MeshStandardMaterial({ color: '#B9BBB7', roughness: 0.6 }), 'Steckdose Mulde', 32));
    for (const dx of [-9.5, 9.5]) g.add(zylinder(2.4, 4, 'z', x + dx, y + 50, z1 + 0.6, W.kunststoff(), 'Steckdose Kontakt', 12));
    for (const dy of [-17, 17]) g.add(quader(x - 4, x + 4, y + 50 + dy - 1.5, y + 50 + dy + 1.5, z1 - 1, z1 + 0.8, W.zink(), 'Schutzkontakt'));
  }
  g.add(zylinder(4, 480, 'y', ew / 2 - 20, y - 240, z0 + 20, W.kunststoff(), 'Anschlusskabel'));
  return g;
}

/**
 * Aufbau zum Tisch s. Liefert { hub, boeden: [{ schale, dreh }], licht } – alles in Plattenhöhe s.hoehe gebaut.
 */
export function aufbauBauen(s, { licht = true } = {}) {
  if (s.aufbau === 'ohne') return null;
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, P = PORTALE[s.aufbau];
  const y0 = H - t - MASS.zarge.h - 140, y1 = H + P.hoehe, an = lack('7016');
  const hub = gruppe(`${P.name} H ${P.hoehe}`);
  const xs = B / 2 - MASS.portal.saeule.b / 2;
  for (const sx of [-1, 1]) {
    hub.add(saeule(sx * xs, y0, y1 - MASS.portal.riegel));
    // Anschluss am Gestell: Winkel unter der Platte
    hub.add(quader(sx * xs - 22, sx * xs + 22, H - t - 6, H - t, ZV, ZV + 110, an, 'Anschlusswinkel'));
    hub.add(quader(sx * xs - 22, sx * xs + 22, H - t - MASS.zarge.h, H - t, ZV, ZV + 4, an, 'Anschlusswinkel'));
    for (const zc of [ZV + 40, ZV + 85]) hub.add(schraube(sx * xs, H - t - 6.5, zc, 'y', W.zink()));
    hub.add(quader(sx * xs - 26, sx * xs + 26, y0 - 4, y0, ZV - 32, ZV + 2, W.kunststoff(), 'Säulenkappe unten'));
  }
  hub.add(quader(-B / 2, B / 2, y1 - MASS.portal.riegel, y1, ZV - MASS.portal.saeule.t, ZV, an, 'Riegel'));
  hub.add(quader(-B / 2 - 1, B / 2 + 1, y1, y1 + 3, ZV - MASS.portal.saeule.t - 1, ZV + 1, W.kunststoff(), 'Riegelkappe'));
  const a = anordnung(s);
  for (const yy of a.lw) hub.add(lochwand(B, H + yy, s.lochwandFarbe));
  const boeden = a.boden.map(b => { const vb = verstellboden(B, H + b.y, b, s.bodenFarbe); hub.add(vb); return vb.userData; });
  if (s.laufschienen) hub.add(laufschienen(B, y1, s.laufschienen));
  let lichtQuelle = null;
  if (s.lightbar) { const l = lightbar(B, y1, licht); hub.add(l.g); lichtQuelle = l.licht; }
  if (s.energie && a.energie != null) hub.add(energieleiste(B, H + a.energie));
  return { hub, boeden, licht: lichtQuelle, oben: y1 };
}
export const SAEULE_X = B => B / 2 - MASS.portal.saeule.b / 2;
export const Z_VORN_SAEULE = ZV;
