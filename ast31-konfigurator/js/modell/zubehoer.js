/* =====================================================================
   AST31 – Zubehör: Halter, Schubladenblock 411, Rollwagen
   ---------------------------------------------------------------------
   Halter (schwarz) hängen an Säule, Lochwand oder Gestell; Geräte (Telefon, Tablet, Bildschirm, Tastatur, Becher)
   zeigt nur die Beispielbestückung. Schubladenblock: 2 Schübe H100 an kugelgelagerten Vollauszügen (3-teilige
   Schienen, Mittelteil fährt den halben Weg), Zylinderschloss dreht beim Öffnen. Rollwagen: 3 Etagen, 2 Lochplatten,
   Schiebegriff, Lenk- und Bremsrollen.
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, SCHUBLADENBLOCK, ROLLWAGEN } from '../daten.js';
import { anordnung, haltertListe } from '../regeln.js';
import { lack, W } from './werkstoff.js';
import { quader, rundQuader, zylinder, lochplatte, gruppe, netz, profil, schraube } from './teile.js';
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
  const basisHoehe = { monitor: 560, monitorTast: 400,   // mit Tastaturablage tiefer: Ablage knapp über der Energieleiste (Foto Q3 S. 8)
    tablet: 430, handy: 300, becherOffen: 170, becherZu: 170 };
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

/* ---------- Schubladenblock 411 ----------
   Nach Shopfoto 404796 und Typenkatalog: Korpus mit aufgesetztem Deckel (Zylinderschloss vorn rechts im Deckel),
   sichtbarer Frontrahmen (seitlich 14, unten 26 mm), zwei um 3 mm zurückgesetzte Schubladenfronten, je oben eine
   durchgehende Alu-Griffleiste im D-Profil mit schwarzen Endkappen. Seitenverhältnis der Front 1,19 → H 340 bei B 411. */
function block(s, sx, farbe) {
  const { breite: b, tiefe: d, hoehe: h } = SCHUBLADENBLOCK.masse, f = SCHUBLADENBLOCK.farben[farbe];
  // manuell: unter der vorderen Querzarge, Front bündig mit ihr (Foto Q3 S. 4); EL: unter der Platte hinter dem Bedienteil
  const el = s.antrieb === 'el', H = s.hoehe, t = PLATTEN[s.platte].dicke, yt = H - t - (el ? 0 : 40), zf = el ? 270 : 394;
  const k = lack(f.korpus), fr = lack(f.front), wand = 1.2;
  const x = sx * (s.breite / 2 - (s.antrieb === 'el' ? 360.5 : 295.5));
  const g = gruppe(`Schubladenblock ${sx < 0 ? 'links' : 'rechts'}`);
  const x0 = x - b / 2, x1 = x + b / 2, zb = zf - d, yb = yt - h, deckel = 20, rS = 14, rU = 26, spalt = 4;
  g.add(quader(x0, x0 + wand, yb, yt - deckel, zb, zf, k, 'Korpus Seite'), quader(x1 - wand, x1, yb, yt - deckel, zb, zf, k, 'Korpus Seite'),
    quader(x0, x1, yb, yb + wand, zb, zf, k, 'Korpus Boden'), quader(x0, x1, yb, yt - deckel, zb, zb + wand, k, 'Korpus Rückwand'),
    rundQuader(x0 - 1, x1 + 1, yt - deckel, yt - 2, zb - 1, zf + 1, 1.5, k, 'Deckel'),
    quader(x0, x0 + rS, yb, yt - deckel, zf - 1.5, zf, k, 'Frontrahmen'), quader(x1 - rS, x1, yb, yt - deckel, zf - 1.5, zf, k, 'Frontrahmen'),
    quader(x0, x1, yb, yb + rU, zf - 1.5, zf, k, 'Frontrahmen unten'));
  // Tragschienen unter der Platte
  for (const xx of [x0 + 30, x1 - 30]) g.add(quader(xx - 15, xx + 15, yt - 2, yt, zb + 20, zf - 20, W.zink(), 'Tragschiene'));
  // Zylinderschloss (Zentralverschluss) vorn rechts im Deckel
  const schloss = gruppe('Zylinderschloss', zylinder(8, 3, 'z', 0, 0, 1.5, W.chrom(), 'Schlossrosette', 24), zylinder(6, 2, 'z', 0, 0, 3.5, W.zink(), 'Zylinder', 24),
    quader(-0.8, 0.8, -3.5, 3.5, 4, 5, W.kunststoff(), 'Schlüsselschlitz'));
  const schluessel = gruppe('Schlüssel', quader(-1.2, 1.2, -4, 4, 5, 20, W.zink(), 'Schlüsselbart'), rundQuader(-3, 3, -10, 10, 20, 42, 3, W.chrom(), 'Schlüsselreide'));
  schloss.add(schluessel);
  schloss.position.set(x1 - 30, yt - deckel / 2 - 1, zf + 1);
  g.add(schloss);
  // Schübe
  const fh = (h - deckel - rU - 3 * spalt) / 2, schuebe = [];
  for (let i = 0; i < 2; i++) {
    const fy1 = yt - deckel - spalt - i * (fh + spalt), fy0 = fy1 - fh;
    const sch = gruppe(`Schublade ${i + 1}`);
    const iw = b - 2 * rS - 8, ix0 = x - iw / 2, ix1 = x + iw / 2, tiefe = d - 40, by0 = fy0 + 6, by1 = by0 + 100 - 10;
    const zv = zf - 3;                                     // Front 3 mm zurückgesetzt
    sch.add(quader(x0 + rS + 1, x1 - rS - 1, fy0, fy1, zv - 18, zv, fr, 'Schubladenblende'));
    // Griffleiste: D-Profil (Halbrund) über die ganze Breite oben, schwarze Endkappen
    const griff = netz(new THREE.CylinderGeometry(11, 11, iw + 4, 24, 1, false, -Math.PI / 2, Math.PI), W.alu(), 'Griffleiste');
    griff.rotation.z = Math.PI / 2; griff.position.set(x, fy1 - 13, zv);   // Halbrund nach vorn
    sch.add(griff, quader(x0 + rS + 3, x1 - rS - 3, fy1 - 24, fy1 - 2, zv - 1, zv + 2, W.alu(), 'Griffleiste Steg'));
    for (const xe of [x0 + rS + 1, x1 - rS - 6]) sch.add(rundQuader(xe, xe + 5, fy1 - 25, fy1 - 1, zv - 1, zv + 13, 2, W.kunststoff(), 'Griffkappe'));
    sch.add(quader(ix0, ix1, by0, by0 + wand, zf - tiefe, zv - 18, k, 'Schubladenboden'),
      quader(ix0, ix0 + wand, by0, by1, zf - tiefe, zv - 18, k, 'Schubladenzarge'), quader(ix1 - wand, ix1, by0, by1, zf - tiefe, zv - 18, k, 'Schubladenzarge'),
      quader(ix0, ix1, by0, by1, zf - tiefe, zf - tiefe + wand, k, 'Schubladenrückwand'));
    // Einsatz: Sortimentskästen ABS rot H75
    if (s.einsatz > (sx < 0 ? i : (s.block === 'beide' ? 2 : 0) + i)) {
      const kw = (iw - 10) / 4, kt = (tiefe - 30) / 3;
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

/* ---------- Rollwagen ----------
   Nach Typenkatalog (Rollwagen RAL 9006/7016): zwei geschlossene Stirnwände in Weißaluminium (vorn/hinten gekantet,
   oben und unten je ein Lochfeld, Eckbleche), dazwischen drei Wannen RAL 7016 mit Aufkantung, Schiebegriff an einer
   Stirnseite, vier Lenkrollen Ø 100, zwei davon mit Feststeller. */
export function rollwagenBauen(s, deko) {
  if (s.rollwagen === 'kein') return null;
  const sx = s.rollwagen === 'links' ? -1 : 1;
  const { breite: L, tiefe: T, hoehe: H } = ROLLWAGEN.masse, rahmen = lack('9006'), an = lack('7016');
  const g = gruppe('AST31 Rollwagen');
  const yR = 128, yO = H - 30;                       // Unterkante Stirnwand (über den Rollen), Oberkante
  for (const ex of [-1, 1]) {
    const x = ex * L / 2;
    const wand = gruppe('Stirnwand');
    // Blech in der ZY-Ebene mit Lochfeldern oben und unten (Sichtseite nach außen)
    for (const [y0, y1, ny] of [[yR, yR + 200, 0], [yR + 200, yR + 430, 6], [yR + 430, yO - 300, 0], [yO - 300, yO - 60, 6], [yO - 60, yO, 0]]) {
      const p = lochplatte(T - 4, y1 - y0, '9006', { nx: ny ? 10 : 0, ny, kant: 0, ohneLoch: !ny, name: 'Stirnwand Blech' });
      p.rotation.y = ex * Math.PI / 2; p.position.set(x + ex * 0.75, (y0 + y1) / 2, 0);
      wand.add(p);
    }
    // Kantungen vorn/hinten (wirken wie Pfosten), Eckbleche an den Wannen
    for (const ez of [-1, 1]) {
      wand.add(quader(Math.min(x, x - ex * 32), Math.max(x, x - ex * 32), yR, yO, ez * T / 2 - (ez > 0 ? 1.5 : 0), ez * T / 2 + (ez < 0 ? 1.5 : 0), rahmen, 'Kantung'));
      // Eckbleche in der Vorder-/Rückebene zwischen Kantung und Wannenrand (oben und unten)
      for (const [yy, auf] of [[yO, -1], [yR + 105, 1]]) {
        const xi = x - ex * 32;
        const ecke = profil([[xi, yy], [xi - ex * 75, yy], [xi, yy + auf * 75]], 1.5, rahmen, 'Eckblech');
        ecke.position.z = ez > 0 ? T / 2 - 1.5 : -T / 2;
        wand.add(ecke);
      }
      for (const yy of [yR + 30, yR + 330, yO - 30]) wand.add(schraube(x + ex * 1.5, yy, ez * (T / 2 - 14), 'x', W.zink()));
    }
    g.add(wand);
  }
  // drei Wannen mit Aufkantung vorn/hinten (zwischen den Stirnwänden)
  for (const ye of [yR + 105, yR + 440, yO - 70]) {
    g.add(quader(-L / 2 + 2, L / 2 - 2, ye, ye + 1.5, -T / 2 + 4, T / 2 - 4, an, 'Wannenboden'));
    for (const ez of [-1, 1]) g.add(quader(-L / 2 + 2, L / 2 - 2, ye, ye + 40, ez * (T / 2 - 4) - 0.75, ez * (T / 2 - 4) + 0.75, an, 'Wannenrand'), quader(-L / 2 + 2, L / 2 - 2, ye + 38.5, ye + 40, ez * (T / 2 - 4) - (ez > 0 ? 12 : 0), ez * (T / 2 - 4) + (ez < 0 ? 12 : 0), an, 'Wannenrand Umbug'));
  }
  // Schiebegriff an der Stirnseite +x: Rohr Ø 30 mit schwarzem Überzug auf zwei Haltern
  for (const ez of [-1, 1]) g.add(quader(L / 2, L / 2 + 55, yO - 40, yO - 10, ez * (T / 2 - 40) - 10, ez * (T / 2 - 40) + 10, rahmen, 'Griffhalter'));
  g.add(zylinder(15, T - 40, 'z', L / 2 + 50, yO - 25, 0, W.kunststoff(), 'Schiebegriff', 24));
  // Lenkrollen Ø 100 unter den Stirnwänden, Feststeller an der Griffseite
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    const px = ex * (L / 2 - 40), pz = ez * (T / 2 - 55);
    g.add(quader(px - 40, px + 40, yR - 4, yR, pz - 40, pz + 40, W.zink(), 'Anschraubplatte'), zylinder(12, 10, 'y', px, yR - 9, pz, W.zink(), 'Drehlager'));
    g.add(quader(px - 21, px - 18, 50, yR - 14, pz - 36, pz + 16, W.zink(), 'Gabel'), quader(px + 18, px + 21, 50, yR - 14, pz - 36, pz + 16, W.zink(), 'Gabel'));
    g.add(zylinder(50, 30, 'x', px, 50, pz - 10, W.gummi(), 'Rad', 32), zylinder(25, 32, 'x', px, 50, pz - 10, W.hellgrau(), 'Felge', 24));
    if (ex > 0) g.add(quader(px - 14, px + 14, 78, 84, pz + 10, pz + 44, W.zink(), 'Feststeller'));
  }
  if (deko) {
    g.add(rundQuader(-L / 2 + 60, L / 2 - 260, yO - 68, yO + 70, -150, 150, 10, W.rot(), 'Werkzeugkoffer'), quader(-60, 20, yO + 70, yO + 88, -10, 10, W.kunststoff(), 'Koffergriff'));
    for (let i = 0; i < 4; i++) g.add(rundQuader(-L / 2 + 30 + i * (L - 60) / 4 + 4, -L / 2 + 30 + (i + 1) * (L - 60) / 4 - 4, yR + 442, yR + 442 + 125, -110, 120, 4, W.blau(), 'Sichtlagerkasten'));
  }
  g.rotation.y = Math.PI / 2;
  g.position.set(sx * (s.breite / 2 + 120 + T / 2), 0, 0);
  return g;
}
