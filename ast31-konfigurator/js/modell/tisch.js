/* =====================================================================
   AST31 – Grundtisch: Platte, Gestell manuell (4-Fuß, Rohr-in-Rohr) und elektrisch (T-Fuß, 3-stufige Hubsäulen)
   ---------------------------------------------------------------------
   Bewegung: Alles, was an der Platte hängt, liegt in „hub“ (gebaut auf s.hoehe) und wird beim Verstellen um
   (h − s.hoehe) verschoben; beim EL fährt die mittlere Säulenstufe die halbe Strecke („mitte“).
   Maße: QUELLEN.md §4 (Platte, Arbeitshöhen, Breiten = Klasse A; Profile und Lage = Klasse C/D).
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, ABLAGEBODEN, MASS, ANTRIEBE } from '../daten.js';
import { lack, platte, plattenKante, W, displayTextur, anzeigeText } from './werkstoff.js';
import { quader, rundQuader, zylinder, rohr, lochplatte, gruppe, netz, mutter, profil, schraube } from './teile.js';

// Platte mit eigenen Texturkoordinaten: Maserung 1:1 (Buche 600 mm je Kachel), Kantenlagen über die Dicke
function plattenNetz(B, T, t, typ, y0) {
  const geom = new THREE.BoxGeometry(B, t, T);
  const uv = geom.attributes.uv;
  for (const grp of geom.groups) {
    const kante = grp.materialIndex !== 2 && grp.materialIndex !== 3;
    const laenge = grp.materialIndex <= 1 ? T : B;
    for (let i = grp.start / 6 * 4; i < (grp.start + grp.count) / 6 * 4; i++) {
      if (kante) uv.setX(i, uv.getX(i) * laenge / 64);
      else uv.setXY(i, uv.getX(i) * B / (typ === 'MP' ? 600 : 300), uv.getY(i) * T / (typ === 'MP' ? 600 : 300));
    }
  }
  const k = plattenKante(typ), p = platte(typ);
  const m = netz(geom, [k, k, p, p, k, k], `Arbeitsplatte ${PLATTEN[typ].name} ${PLATTEN[typ].dicke} mm`);
  m.position.set(0, y0 + t / 2, 0);
  return m;
}
export function arbeitsplatte(s) {
  const t = PLATTEN[s.platte].dicke;
  return plattenNetz(s.breite, 800, t, s.platte, s.hoehe - t);
}

/* ---------- Gestell manuell ---------- */
function gestellManuell(s) {
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, gl = lack(s.gestell);
  const fest = gruppe('Gestell fest'), hub = gruppe('Gestell an der Platte');
  const z = MASS.zarge, zx = B / 2 - z.einzug, zz = 400 - z.einzug, yz0 = H - t - z.h, yz1 = H - t;
  // Zargenrahmen 60 × 30 unter der Platte
  hub.add(gruppe('Zarge',
    quader(-zx, zx, yz0, yz1, zz - z.b, zz, gl, 'Zarge vorn'), quader(-zx, zx, yz0, yz1, -zz, -zz + z.b, gl, 'Zarge hinten'),
    quader(-zx, -zx + z.b, yz0, yz1, -zz + z.b, zz - z.b, gl, 'Zarge links'), quader(zx - z.b, zx, yz0, yz1, -zz + z.b, zz - z.b, gl, 'Zarge rechts'),
    ...(B >= 1500 ? (B === 2000 ? [-B / 6, B / 6] : [0]).map(x => quader(x - 15, x + 15, yz0 + 20, yz1, -zz + z.b, zz - z.b, gl, 'Quertraverse')) : [])));
  // Plattenverschraubung (sichtbar unter der Platte): je Zargenecke zwei Senkschrauben
  // Beine: außen 60 × 60 (fest), innen 50 × 50 (an der Zarge), Klemmung mit Sterngriff
  const lx = zx - 30, lz = zz - 30, b = MASS.bein;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * lx, zc = sz * lz;
    hub.add(quader(x - 25, x + 25, yz0 - 445, yz0, zc - 25, zc + 25, gl, 'Innenrohr 50 × 50'));
    hub.add(quader(x - 26, x + 26, yz0 - 3, yz0, zc - 26, zc + 26, gl, 'Kopfplatte'));
    fest.add(rohr('y', b.fuss, b.aussenOben, [x, zc], 60, 60, 2.5, gl, 'Außenrohr 60 × 60'));
    fest.add(rohr('y', b.aussenOben, b.aussenOben + 12, [x, zc], 64, 64, 6, W.kunststoff(), 'Führungsbuchse'));
    // Sterngriff (Klemmschraube) nach außen
    const kx = x + sx * 30;
    fest.add(zylinder(4, 16, 'x', kx + sx * 8, b.aussenOben - 30, zc, W.zink(), 'Gewindebolzen M8'));
    fest.add(zylinder(17, 12, 'x', kx + sx * 22, b.aussenOben - 30, zc, W.kunststoff(), 'Sterngriff', 6));
    fest.add(zylinder(9, 6, 'x', kx + sx * 30, b.aussenOben - 30, zc, W.kunststoff(), 'Sterngriff Kappe', 16));
    // Bodenausgleichfuß: Fußplatte, Gewinde M10, Mutter, Gummiteller
    fest.add(quader(x - 32, x + 32, b.fuss - 5, b.fuss, zc - 32, zc + 32, gl, 'Fußplatte'));
    fest.add(zylinder(5, 22, 'y', x, 16, zc, W.zink(), 'Gewindestange M10'));
    fest.add(mutter(x, 20, zc, 17, 7, W.zink()));
    fest.add(zylinder(25, 9, 'y', x, 4.5, zc, W.gummi(), 'Gleitteller', 32, 24));
    fest.add(zylinder(14, 3, 'y', x, 10.5, zc, W.zink(), 'Teller Kappe', 24));
  }
  // untere Traversen (Ablageboden liegt auf den seitlichen)
  const tv = MASS.traverse;
  for (const sx of [-1, 1]) fest.add(quader(sx * lx - 15, sx * lx + 15, tv.y - tv.h / 2, tv.y + tv.h / 2, -lz + 30, lz - 30, gl, 'Fußtraverse seitlich'));
  fest.add(quader(-lx + 30, lx - 30, tv.y - tv.h / 2, tv.y + tv.h / 2, -lz - 15, -lz + 15, gl, 'Fußtraverse hinten'));
  // rückseitige Multifunktionsblende (serienmäßig), gelocht, in Gestellfarbe
  const rb = lochplatte(2 * (lx - 30) - 4, MASS.rueckblende.h, s.gestell, { name: 'Rückseitige Multifunktionsblende' });
  rb.position.set(0, yz0 - MASS.rueckblende.h / 2, -lz + 30 - 2);
  rb.rotation.y = Math.PI;   // Kantung zur Tischmitte
  hub.add(rb);
  // Seitenblenden
  for (const [seite, sx] of [['links', -1], ['rechts', 1]]) {
    if (!(s.seitenblende === 'beide' || s.seitenblende === seite)) continue;
    const sb = lochplatte(2 * (lz - 30) - 4, MASS.seitenblende.h, s.blendeFarbe, { name: `Seitenblende ${seite}` });
    sb.position.set(sx * (lx + 30 + 1.5), yz0 - MASS.seitenblende.h / 2, 0);
    sb.rotation.y = sx * Math.PI / 2;
    hub.add(sb);
    for (const zc of [-lz + 60, lz - 60]) for (const yy of [yz0 - 40, yz0 - MASS.seitenblende.h + 40]) hub.add(schraube(sx * (lx + 33.5), yy, zc, 'x', W.zink()));
  }
  // Ablageboden unten
  if (s.ablage !== 'kein') {
    const d = PLATTEN[s.ablage].dicke, bw = ABLAGEBODEN.breite[B];
    const ab = plattenNetz(bw, ABLAGEBODEN.tiefe, d, s.ablage, tv.y + tv.h / 2);
    ab.name = `Ablageboden ${s.ablage}`;
    fest.add(ab);
  }
  return { fest, hub, mitte: null, saeulen: [-lx, lx] };
}

/* ---------- Gestell elektrisch ---------- */
function gestellEL(s) {
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, gl = lack('9006'), e = MASS.el;
  const fest = gruppe('T-Fuß fest'), mitte = gruppe('Hubsäulen Mittelstufe'), hub = gruppe('Gestell an der Platte');
  const cx = B / 2 - e.einzug;
  const Ct = H - t - e.konsole.h;                       // Oberkante Säule
  const hmin = ANTRIEBE.el.hoehe[s.platte][0], CtMin = hmin - t - e.konsole.h;
  const [s1, s2, s3] = e.saeule, fl = e.fuss.l / 2;
  for (const sx of [-1, 1]) {
    const x = sx * cx;
    // Fuß: Trapezprofil, Kunststoffgleiter mit Bodenausgleich
    const f = profil([[-fl, 12], [fl, 12], [fl, 36], [fl - 70, 62], [-fl + 70, 62], [-fl, 36]], e.fuss.b, gl, 'T-Fuß');
    f.rotation.y = Math.PI / 2; f.position.set(x - e.fuss.b / 2, 0, 0);
    fest.add(f);
    for (const zc of [-fl + 30, fl - 30]) { fest.add(zylinder(22, 10, 'y', x, 5, zc, W.gummi(), 'Gleiter', 24)); fest.add(zylinder(8, 6, 'y', x, 13, zc, W.kunststoff(), 'Stellschraube')); }
    fest.add(quader(x - s1[1] / 2 - 4, x + s1[1] / 2 + 4, 62, 70, -s1[0] / 2 - 4, s1[0] / 2 + 4, gl, 'Säulenfuß'));
    // Stufe 1 (fest), Stufe 2 (halber Hub), Stufe 3 (an der Platte)
    const top1 = CtMin - 55;
    fest.add(rohr('y', 70, top1, [x, 0], s1[1], s1[0], 2.5, gl, 'Hubsäule Stufe 1'));
    fest.add(rohr('y', top1, top1 + 12, [x, 0], s1[1] + 2, s1[0] + 2, 7, W.kunststoff(), 'Gleitbuchse Stufe 1'));
    mitte.add(rohr('y', top1 - 480, top1 + 20, [x, 0], s2[1], s2[0], 2.5, gl, 'Hubsäule Stufe 2'));
    mitte.add(rohr('y', top1 + 20, top1 + 30, [x, 0], s2[1] + 2, s2[0] + 2, 7, W.kunststoff(), 'Gleitbuchse Stufe 2'));
    hub.add(quader(x - s3[1] / 2, x + s3[1] / 2, Ct - 520, Ct, -s3[0] / 2, s3[0] / 2, gl, 'Hubsäule Stufe 3'));
    // Konsole unter der Platte, Motor hinten an der Säule
    hub.add(quader(x - e.konsole.b / 2, x + e.konsole.b / 2, Ct, H - t, -e.konsole.l / 2, e.konsole.l / 2, gl, 'Konsole'));
    hub.add(rundQuader(x - 28, x + 28, Ct - 125, Ct - 5, -s3[0] / 2 - 62, -s3[0] / 2 - 2, 6, W.kunststoff(), 'Spindelmotor'));
    for (const zc of [-280, 280]) hub.add(schraube(x, H - t - 0.5, zc, 'y', W.zink()));
  }
  // Traverse zwischen den Säulen, Steuerung, Kabel
  // hinten unter der Platte, damit der Knieraum und der Platz für Schubladenblöcke frei bleiben
  hub.add(quader(-cx + e.konsole.b / 2, cx - e.konsole.b / 2, Ct - 50, Ct, -334, -296, gl, 'Traverse'));
  hub.add(rundQuader(-115, 115, Ct - 98, Ct - 50, -334, -228, 5, W.kunststoff(), 'Steuerbox Synchronsteuerung'));
  hub.add(zylinder(3.5, 2 * cx - 120, 'x', 0, Ct - 56, -292, W.kunststoff(), 'Motorkabel'));
  // Kniebereichsblende (rückseitige Multifunktionsblende), gelocht
  const rb = lochplatte(2 * (cx - e.konsole.b / 2) - 6, MASS.rueckblende.h, '9006', { name: 'Rückseitige Multifunktionsblende' });
  rb.position.set(0, Ct - MASS.rueckblende.h / 2, -e.konsole.l / 2 - 2);
  rb.rotation.y = Math.PI;
  hub.add(rb);
  // Bedienteil vorne links unter der Platte (Lage: Foto, Klasse B; Tasten und Anzeige: Annahme D)
  const bx = -B / 2 + 190, by = H - t, bz = 400 - 6;
  const anzeige = displayTextur();
  const bt = gruppe('Bedienteil',
    rundQuader(bx - 78, bx + 78, by - 26, by, bz - 62, bz, 6, W.kunststoffGlanz(), 'Bedienteil Gehäuse'),
    quader(bx - 70, bx + 70, by - 2, by, bz - 58, bz - 4, W.kunststoff(), 'Bedienteil Halteplatte'));
  const disp = netz(new THREE.PlaneGeometry(40, 15), new THREE.MeshStandardMaterial({ name: 'Display', color: '#000000', emissive: '#FFFFFF', emissiveMap: anzeige.textur, emissiveIntensity: 1.1, roughness: 0.2 }), 'Display');
  disp.position.set(bx - 18, by - 13, bz + 0.6);
  bt.add(disp);
  const taste = (name, x, sym) => {
    const k = rundQuader(x - 10, x + 10, by - 21, by - 5, bz - 2, bz + 2.5, 3, W.kunststoff(), name);
    k.userData.taste = sym; bt.add(k);
    const pfeil = netz(new THREE.CircleGeometry(4, 3), W.weiss(), `${name} Symbol`);
    pfeil.position.set(x, by - 13, bz + 2.7); pfeil.rotation.z = sym === 'hoch' ? Math.PI / 2 : -Math.PI / 2;
    pfeil.userData.taste = sym; bt.add(pfeil);
  };
  taste('Taste hoch', bx + 26, 'hoch'); taste('Taste runter', bx + 52, 'runter');
  for (let i = 0; i < 3; i++) { const m = zylinder(3.5, 2, 'z', bx - 66 + i * 0, by - 21 + 0, bz + 1, W.kunststoff(), `Speichertaste ${i + 1}`, 16); m.position.set(bx - 66 + (i % 3) * 0, by - 7 - i * 6, bz + 1); bt.add(m); }
  hub.add(bt);
  return { fest, hub, mitte, saeulen: [-cx, cx], anzeige, ctMin: CtMin };
}

export function tischBauen(s) {
  const g = s.antrieb === 'el' ? gestellEL(s) : gestellManuell(s);
  g.hub.add(arbeitsplatte(s));
  return g;
}
export { anzeigeText };
