/* =====================================================================
   AST31 – Zubehör: Halter, Schubladenblock 411, Rollwagen
   ---------------------------------------------------------------------
   Halter (schwarz) hängen an Säule, Lochwand oder Gestell; Geräte (Telefon, Tablet, Bildschirm, Tastatur, Becher)
   zeigt nur die Beispielbestückung. Schubladenblock: 2 Schübe H100 an kugelgelagerten Vollauszügen (3-teilige
   Schienen, Mittelteil fährt den halben Weg), Zylinderschloss dreht beim Öffnen. Rollwagen: 3 Etagen, 2 Lochplatten,
   Schiebegriff, Lenk- und Bremsrollen.
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, SCHUBLADENBLOCK, MASS } from '../daten.js';
import { anordnung, haltertListe } from '../regeln.js';
import { lack, W } from './werkstoff.js';
import { quader, rundQuader, zylinder, lochplatte, gruppe, netz, profil } from './teile.js';
import { SAEULE_X, Z_VORN_SAEULE } from './aufbau.js';

// Stab zwischen zwei Punkten (Rundprofil)
function stab(a, b, r, mat, name) {
  const p0 = new THREE.Vector3(...a), p1 = new THREE.Vector3(...b), l = p0.distanceTo(p1);
  const m = netz(new THREE.CylinderGeometry(r, r, l, 16), mat, name);
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
  return m;
}
const halteplatte = () => gruppe('Halteplatte', rundQuader(-25, 25, -35, 35, 0, 5, 3, W.kunststoff(), 'Halteplatte'), quader(-6, 6, 10, 22, -8, 0, W.kunststoff(), 'Einhängenase'));

/* ---------- Halter (lokal: Befestigung im Ursprung, Gerät nach +Z) ---------- */
function becher(offen, deko) {
  const g = gruppe(offen ? 'Becherhalter offen' : 'Becherhalter geschlossen', halteplatte(), quader(-10, 10, -30, -18, 5, 28, W.kunststoff(), 'Arm'));
  if (offen) {
    const ring = netz(new THREE.TorusGeometry(44, 4, 12, 40), W.kunststoff(), 'Haltering'); ring.rotation.x = Math.PI / 2; ring.position.set(0, -18, 72); g.add(ring);
    const boden = netz(new THREE.TorusGeometry(26, 3.5, 10, 32), W.kunststoff(), 'Bodenring'); boden.rotation.x = Math.PI / 2; boden.position.set(0, -95, 72); g.add(boden);
    for (const a of [0.6, 2.54, 4.4]) g.add(stab([Math.cos(a) * 42, -18, 72 + Math.sin(a) * 42], [Math.cos(a) * 25, -95, 72 + Math.sin(a) * 25], 3.2, W.kunststoff(), 'Steg'));
  } else {
    const k = netz(new THREE.CylinderGeometry(47, 42, 96, 40, 1, true), W.kunststoff(), 'Köcher'); k.material = W.kunststoff(); k.position.set(0, -60, 74);
    const kd = W.kunststoff().clone(); kd.side = THREE.DoubleSide; k.material = kd; g.add(k);
    g.add(zylinder(42, 3, 'y', 0, -106.5, 74, W.kunststoff(), 'Köcherboden', 40));
  }
  if (deko) {
    const y0 = offen ? -92 : -105;
    const tasse = gruppe('Kaffeebecher', netz(new THREE.CylinderGeometry(40, 36, 100, 40, 1, true), W.keramik(), 'Becher'), zylinder(36, 2, 'y', 0, -49, 0, W.keramik(), 'Becherboden', 40), zylinder(38, 1, 'y', 0, 38, 0, W.kaffee(), 'Kaffee', 40));
    tasse.children[0].material = (() => { const m = W.keramik().clone(); m.side = THREE.DoubleSide; return m; })();
    const henkel = netz(new THREE.TorusGeometry(18, 5, 10, 24, Math.PI * 1.2), W.keramik(), 'Henkel'); henkel.position.set(40, 5, 0); henkel.rotation.z = -Math.PI * 0.6; tasse.add(henkel);
    tasse.position.set(0, y0 + 50, offen ? 72 : 74);
    g.add(tasse);
  }
  return g;
}
function handyhalter(deko) {
  const g = gruppe('Handyhalter', halteplatte(), quader(-8, 8, -8, 8, 5, 45, W.kunststoff(), 'Arm'));
  const schale = gruppe('Halteschale', rundQuader(-42, 42, -80, 80, 0, 6, 4, W.kunststoff(), 'Rückenplatte'), quader(-42, 42, -86, -78, 0, 22, W.kunststoff(), 'Auflage'),
    quader(-46, -40, -40, 40, 0, 18, W.gummi(), 'Klemmbacke'), quader(40, 46, -40, 40, 0, 18, W.gummi(), 'Klemmbacke'));
  if (deko) schale.add(rundQuader(-38, 38, -78, 78, 6, 15, 8, W.kunststoffGlanz(), 'Telefon'), rundQuader(-35, 35, -74, 74, 14.6, 15.2, 6, W.schirm(), 'Telefon Bildschirm'));
  schale.position.set(0, 20, 45); schale.rotation.x = -0.18;
  g.add(schale);
  return g;
}
function tablethalter(deko) {
  const g = gruppe('Tablethalter', halteplatte(), stab([0, 0, 5], [0, 30, 120], 9, W.kunststoff(), 'Schwenkarm'));
  g.add(netz(new THREE.SphereGeometry(16, 20, 14), W.kunststoff(), 'Kugelgelenk')).position.set(0, 30, 128);
  const rahmen = gruppe('Klemmrahmen', rundQuader(-30, 30, -30, 30, 0, 8, 4, W.kunststoff(), 'Platte'),
    quader(-112, -104, -78, 78, 0, 22, W.kunststoff(), 'Klemmbacke'), quader(104, 112, -78, 78, 0, 22, W.kunststoff(), 'Klemmbacke'),
    quader(-104, 104, -6, 6, 0, 8, W.kunststoff(), 'Querstrebe'));
  if (deko) rahmen.add(rundQuader(-104, 104, -70, 70, 8, 16, 10, W.kunststoffGlanz(), 'Tablet 7,8″'), rundQuader(-98, 98, -64, 64, 15.6, 16.2, 6, W.schirm(), 'Tablet Bildschirm'));
  rahmen.position.set(0, 30, 140); rahmen.rotation.x = -0.25;
  g.add(rahmen);
  return g;
}
// Monitorhalter: Klemme an der Säule, zwei Gelenkarme, VESA-Platte 100 × 100 (Bildschirm nur als Bestückung)
function monitorhalter(sx, mitTastatur, deko) {
  const g = gruppe(mitTastatur ? 'Monitorhalter mit Tastaturablage' : 'Monitorhalter');
  g.add(rundQuader(-36, 36, -50, 50, -34, 8, 4, W.kunststoff(), 'Säulenklemme'), zylinder(9, 26, 'x', 36, 0, -12, W.kunststoff(), 'Klemmknopf'));
  const e = [-sx * 120, 30, 150], v = [-sx * 260, 60, 290];
  g.add(stab([0, 10, 8], e, 14, W.alu(), 'Arm 1'), stab(e, v, 12, W.alu(), 'Arm 2'),
    zylinder(20, 40, 'y', ...e, W.kunststoff(), 'Gelenk'), zylinder(20, 30, 'y', 0, 10, 22, W.kunststoff(), 'Gelenk'));
  const kopf = gruppe('VESA-Kopf', netz(new THREE.SphereGeometry(18, 20, 14), W.kunststoff(), 'Kugelkopf'), quader(-55, 55, -55, 55, 18, 24, W.alu(), 'VESA-Platte 100'));
  kopf.position.set(...v);
  if (deko) {
    const bs = gruppe('Bildschirm 24″', rundQuader(-270, 270, -165, 165, 24, 70, 8, W.kunststoff(), 'Bildschirm Rückseite'),
      quader(-270, 270, -165, 165, 70, 76, W.kunststoffGlanz(), 'Bildschirm Rahmen'), quader(-262, 262, -150, 157, 76, 76.6, W.schirm(), 'Bildschirm Fläche'));
    kopf.add(bs);
  }
  g.add(kopf);
  if (mitTastatur) {
    const ta = [-sx * 260, -230, 300];
    g.add(stab([0, -40, 8], [-sx * 140, -200, 170], 11, W.alu(), 'Tastaturarm'), stab([-sx * 140, -200, 170], ta, 10, W.alu(), 'Tastaturarm'));
    const ablage = gruppe('Tastaturablage', rundQuader(-240, 240, -6, 6, -90, 90, 4, W.kunststoff(), 'Tastaturablage'), quader(-240, 240, -6, 14, 86, 92, W.kunststoff(), 'Handballenkante'));
    if (deko) {
      ablage.add(rundQuader(-215, 175, 6, 26, -70, 60, 5, W.kunststoff(), 'Tastatur'));
      for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) ablage.add(quader(-205 + c * 25, -186 + c * 25, 26, 29, -62 + r * 24, -45 + r * 24, W.kunststoffGlanz(), 'Taste'));
      ablage.add(rundQuader(190, 225, 6, 24, -20, 40, 14, W.kunststoff(), 'Maus'));
    }
    ablage.position.set(...ta);
    g.add(ablage);
  }
  return g;
}

/** Alle Halter am Tisch (Gruppe in Plattenhöhe s.hoehe) */
export function halterBauen(s, deko) {
  const liste = haltertListe(s); if (!liste.length) return null;
  const g = gruppe('Halter'), H = s.hoehe, t = PLATTEN[s.platte].dicke, a = anordnung(s), xs = SAEULE_X(s.breite);
  const zaehler = {};
  const basisHoehe = { monitor: 560, monitorTast: 560, tablet: 430, handy: 300, becherOffen: 170, becherZu: 170 };
  const lwHoehe = a.lw.length ? a.lw[0] + 230 : 300;
  for (const h of liste) {
    const n = (zaehler[h.ort] = (zaehler[h.ort] || 0) + 1) - 1;
    const sx = h.ort.endsWith('-l') ? -1 : 1;
    let teil;
    if (h.typ === 'monitor' || h.typ === 'monitorTast') teil = monitorhalter(sx, h.typ === 'monitorTast', deko);
    else if (h.typ === 'tablet') teil = tablethalter(deko);
    else if (h.typ === 'handy') teil = handyhalter(deko);
    else teil = becher(h.typ === 'becherOffen', deko);
    teil.name = `${teil.name} (${h.ort})`;
    if (h.ort.startsWith('saeule')) teil.position.set(sx * xs, H + basisHoehe[h.typ] + n * 190, Z_VORN_SAEULE);
    else if (h.ort === 'lochwand') teil.position.set([-0.28, 0.28, 0, -0.14, 0.14][n % 5] * s.breite, H + lwHoehe - 60, Z_VORN_SAEULE - 4);
    else { teil.position.set(sx * (s.breite / 2 - (s.antrieb === 'el' ? 120 : 20)), H - t - 30, 230 - n * 140); teil.rotation.y = sx * Math.PI / 2; }
    g.add(teil);
  }
  return g;
}

/* ---------- Schubladenblock 411 ---------- */
function block(s, sx, farbe) {
  const { breite: b, tiefe: d, hoehe: h } = SCHUBLADENBLOCK.masse, f = SCHUBLADENBLOCK.farben[farbe];
  const H = s.hoehe, t = PLATTEN[s.platte].dicke, yt = H - t, zf = 345;
  const k = lack(f.korpus), fr = lack(f.front), wand = 1.2;
  const x = sx * (s.breite / 2 - (s.antrieb === 'el' ? 360.5 : 295.5));
  const g = gruppe(`Schubladenblock ${sx < 0 ? 'links' : 'rechts'}`);
  const x0 = x - b / 2, x1 = x + b / 2, zb = zf - d, yb = yt - h;
  g.add(quader(x0, x0 + wand, yb, yt - 3, zb, zf, k, 'Korpus Seite'), quader(x1 - wand, x1, yb, yt - 3, zb, zf, k, 'Korpus Seite'),
    quader(x0, x1, yb, yb + wand, zb, zf, k, 'Korpus Boden'), quader(x0, x1, yt - 3 - wand, yt - 3, zb, zf, k, 'Korpus Deckel'),
    quader(x0, x1, yb, yt - 3, zb, zb + wand, k, 'Korpus Rückwand'), quader(x0, x1, yt - 24, yt - 3, zf - 18, zf, k, 'Blendenrahmen oben'));
  // Tragschienen unter der Platte
  for (const xx of [x0 + 30, x1 - 30]) g.add(quader(xx - 15, xx + 15, yt - 3, yt, zb + 20, zf - 20, W.zink(), 'Tragschiene'));
  // Zylinderschloss (Zentralverschluss) oben rechts im Rahmen
  const schloss = gruppe('Zylinderschloss', zylinder(10, 4, 'z', 0, 0, 2, W.chrom(), 'Schlossrosette', 24), zylinder(7, 2, 'z', 0, 0, 4.5, W.zink(), 'Zylinder', 24),
    quader(-1, 1, -4, 4, 5, 6, W.kunststoff(), 'Schlüsselschlitz'));
  const schluessel = gruppe('Schlüssel', quader(-1.2, 1.2, -4, 4, 6, 22, W.zink(), 'Schlüsselbart'), rundQuader(-3, 3, -11, 11, 22, 46, 3, W.kunststoff(), 'Schlüsselreide'));
  schloss.add(schluessel);
  schloss.position.set(x1 - 34, yt - 13.5, zf);
  g.add(schloss);
  // Schübe
  const fh = (h - 24 - 3 * 3) / 2, schuebe = [];
  for (let i = 0; i < 2; i++) {
    const fy1 = yt - 24 - 3 - i * (fh + 3), fy0 = fy1 - fh;
    const sch = gruppe(`Schublade ${i + 1}`);
    const iw = b - 2 * 14, ix0 = x - iw / 2, ix1 = x + iw / 2, tiefe = d - 40, by0 = fy0 + 8, by1 = by0 + 100 - 15;
    sch.add(quader(x0 + 2, x1 - 2, fy0, fy1, zf, zf + 18, fr, 'Schubladenblende'),
      quader(x0 + 14, x1 - 14, fy1 - 16, fy1 - 2, zf + 18, zf + 20, W.alu(), 'Griffleiste'),
      quader(x0 + 14, x1 - 14, fy1 - 18, fy1 - 16, zf + 4, zf + 20, W.alu(), 'Griffleiste Unterkante'),
      rundQuader(x - 45, x + 45, fy0 + 30, fy0 + 58, zf + 18, zf + 20.5, 2, W.alu(), 'Schildhalter'),
      quader(ix0, ix1, by0, by0 + wand, zf - tiefe, zf, k, 'Schubladenboden'),
      quader(ix0, ix0 + wand, by0, by1, zf - tiefe, zf, k, 'Schubladenzarge'), quader(ix1 - wand, ix1, by0, by1, zf - tiefe, zf, k, 'Schubladenzarge'),
      quader(ix0, ix1, by0, by1, zf - tiefe, zf - tiefe + wand, k, 'Schubladenrückwand'));
    // Einsatz: Sortimentskästen ABS rot H75
    if (s.einsatz > (sx < 0 ? i : (s.block === 'beide' ? 2 : 0) + i)) {
      const kw = (iw - 10) / 4, kt = (tiefe - 10) / 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const kx = ix0 + 5 + c * kw, kz = zf - tiefe + 5 + r * kt;
        sch.add(rundQuader(kx + 1, kx + kw - 1, by0 + wand, by0 + wand + 75, kz + 1, kz + kt - 1, 3, W.rot(), 'Sortimentskasten'));
      }
    }
    // Vollauszug: Schiene fest am Korpus, Mittelteil fährt den halben Weg, Innenteil mit der Schublade
    const mitte = gruppe('Auszug Mittelschiene');
    for (const [xa, xb] of [[x0 + wand, x0 + wand + 12.7], [x1 - wand - 12.7, x1 - wand]]) {
      g.add(quader(xa, xb, by0 + 20, by0 + 55, zb + 30, zf - 25, W.zink(), 'Auszug fest'));
      mitte.add(quader(xa + 1, xb - 1, by0 + 24, by0 + 51, zb + 50, zf - 30, W.chrom(), 'Auszug Mitte'));
      sch.add(quader(xa + 2, xb - 2, by0 + 28, by0 + 47, zf - tiefe, zf - 10, W.zink(), 'Auszug innen'));
    }
    g.add(sch, mitte);
    schuebe.push({ obj: sch, mitte, weg: tiefe - 30 });
  }
  return { g, schuebe, schloss };
}
export function bloeckeBauen(s) {
  if (s.block === 'kein') return null;
  const g = gruppe('Schubladenblöcke'), schuebe = [], schloesser = [];
  for (const [seite, sx] of [['links', -1], ['rechts', 1]]) {
    if (!(s.block === 'beide' || s.block === seite)) continue;
    const b = block(s, sx, s.blockFarbe);
    g.add(b.g); schuebe.push(...b.schuebe); schloesser.push(b.schloss);
  }
  return { g, schuebe, schloesser };
}

/* ---------- Rollwagen ---------- */
export function rollwagenBauen(s, deko) {
  if (s.rollwagen === 'kein') return null;
  const sx = s.rollwagen === 'links' ? -1 : 1;
  const L = 750, T = 500, H = 1000, rahmen = lack('9006'), an = lack('7016');
  const g = gruppe('AST31 Rollwagen');
  const yRad = 125;
  // Pfosten 30 × 30
  for (const px of [-L / 2 + 15, L / 2 - 15]) for (const pz of [-T / 2 + 15, T / 2 - 15]) g.add(quader(px - 15, px + 15, yRad, px > 0 ? H - 40 : H - 160, pz - 15, pz + 15, rahmen, 'Pfosten'));
  // 3 Etagen mit Aufkantung
  for (const ye of [yRad + 20, 520, 860 - 40]) {
    g.add(quader(-L / 2, L / 2, ye, ye + 2, -T / 2, T / 2, an, 'Etage'));
    for (const sz of [-1, 1]) g.add(quader(-L / 2 + 30, L / 2 - 30, ye, ye + 30, sz * (T / 2 - 1), sz * T / 2, an, 'Aufkantung'));
    for (const sxx of [-1, 1]) g.add(quader(sxx * (L / 2 - 1), sxx * L / 2, ye, ye + 30, -T / 2 + 30, T / 2 - 30, an, 'Aufkantung'));
    g.add(quader(-L / 2, L / 2, ye - 25, ye, -T / 2 + 2, -T / 2 + 20, rahmen, 'Etagenträger'), quader(-L / 2, L / 2, ye - 25, ye, T / 2 - 20, T / 2 - 2, rahmen, 'Etagenträger'));
  }
  // 2 Lochplatten an der Rückseite
  for (const [y0, y1] of [[yRad + 60, 500], [560, 800]]) {
    const lp = lochplatte(L - 70, y1 - y0, '7016', { rand: 10, kant: 10, name: 'Lochplatte Rollwagen' });
    lp.position.set(0, (y0 + y1) / 2, -T / 2 + 2); g.add(lp);
  }
  // Schiebegriff am Ende
  g.add(zylinder(14, T - 30, 'z', L / 2 - 15, H - 20, 0, W.kunststoff(), 'Schiebegriff'), quader(L / 2 - 30, L / 2, H - 40, H - 5, -T / 2, -T / 2 + 30, rahmen, 'Griffhalter'), quader(L / 2 - 30, L / 2, H - 40, H - 5, T / 2 - 30, T / 2, rahmen, 'Griffhalter'));
  // Lenkrollen Ø 100, zwei mit Feststeller
  for (const px of [-L / 2 + 50, L / 2 - 50]) for (const pz of [-T / 2 + 50, T / 2 - 50]) {
    g.add(quader(px - 40, px + 40, yRad - 6, yRad, pz - 40, pz + 40, W.zink(), 'Anschraubplatte'), zylinder(10, 12, 'y', px, yRad - 12, pz, W.zink(), 'Drehlager'));
    g.add(quader(px - 22, px - 18, 45, yRad - 18, pz - 34, pz + 18, W.zink(), 'Gabel'), quader(px + 18, px + 22, 45, yRad - 18, pz - 34, pz + 18, W.zink(), 'Gabel'));
    g.add(zylinder(50, 32, 'x', px, 50, pz - 8, W.gummi(), 'Rad', 32), zylinder(26, 34, 'x', px, 50, pz - 8, W.hellgrau(), 'Felge', 24));
    if (px < 0) g.add(quader(px - 16, px + 16, 72, 80, pz + 14, pz + 46, W.rot(), 'Feststeller'));
  }
  if (deko) {
    g.add(rundQuader(-260, 120, 862 - 40 + 2, 862 - 40 + 140, -150, 150, 10, W.rot(), 'Werkzeugkoffer'), quader(-120, -40, 862 - 40 + 140, 862 - 40 + 160, -10, 10, W.kunststoff(), 'Koffergriff'));
    for (let i = 0; i < 4; i++) g.add(rundQuader(-330 + i * 170, -180 + i * 170, 522, 522 + 125, -110, 120, 4, W.blau(), 'Sichtlagerkasten'));
  }
  g.rotation.y = Math.PI / 2;
  g.position.set(sx * (s.breite / 2 + 120 + T / 2), 0, 0);
  return g;
}
