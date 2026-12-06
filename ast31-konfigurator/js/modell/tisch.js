/* =====================================================================
   AST31 – Grundtisch: Platte, Gestell manuell (4-Fuß, Rohr-in-Rohr) und elektrisch (T-Fuß, zweistufige Hubsäulen)
   ---------------------------------------------------------------------
   Nachgebaut nach den SCHÄFER-Shopfotos (manuell 403881 A–J, elektrisch 403892 A–P) und den Bildern aus
   Produktinformation und Typenkatalog; Maße in daten.js → MASS (dort steht, woher sie kommen).
   Bewegung: Alles, was an der Platte hängt, liegt in „hub“ (gebaut auf s.hoehe) und wird beim Verstellen um
   (h − s.hoehe) verschoben. Manuell bleiben Innenrohre und Füße stehen, elektrisch T-Fuß und untere Säulenstufe.
   Koordinaten in mm: Y oben, Vorderseite +Z, Mitte des Tisches im Ursprung, Platte 800 tief (z −400 … +400).
   ===================================================================== */
import * as THREE from 'three';
import { PLATTEN, ABLAGEBODEN, MASS } from '../daten.js';
import { lack, platte, plattenKante, W, displayTextur, anzeigeText } from './werkstoff.js';
import { quader, rundQuader, zylinder, lochplatte, gruppe, netz, mutter, profil, schraube, blech, kabeldurchlass } from './teile.js';

// Platte mit eigenen Texturkoordinaten: Maserung 1:1 (Buche 600 mm je Kachel), Kantenlagen über die Dicke
function plattenNetz(B, T, t, typ, y0) {
  const geom = typ === 'MP' ? gerundetePlatte(B, T, t) : new THREE.BoxGeometry(B, t, T);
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
// Multiplex „mit abgerundeten Kanten“: Kanten oben und unten leicht gerundet (Radius 3 mm), sonst wie BoxGeometry
function gerundetePlatte(B, T, t) {
  const geom = new THREE.BoxGeometry(B, t, T, 1, 4, 1);
  const p = geom.attributes.position, r = 3;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
    if (Math.abs(Math.abs(y) - t / 2) < 0.01) {
      // obere/untere Außenkante um den Radius zurückziehen
      if (Math.abs(Math.abs(x) - B / 2) < 0.01) p.setX(i, x - Math.sign(x) * r * 0.6);
      if (Math.abs(Math.abs(z) - T / 2) < 0.01) p.setZ(i, z - Math.sign(z) * r * 0.6);
    }
  }
  geom.computeVertexNormals();
  return geom;
}
export function arbeitsplatte(s) {
  const t = PLATTEN[s.platte].dicke;
  return plattenNetz(s.breite, 800, t, s.platte, s.hoehe - t);
}

/* ---------- Rückseitige Multifunktionsblende (beide Gestelle) ----------
   200 mm hoch, 4 Reihen Quadratlöcher 10 × 10 im Raster 38 (Spalten symmetrisch zur Mitte bei ±19, ±57 …),
   zwei Kabeldurchlässe 142 mm vom Plattenrand; oben und unten nach vorn gekantet (unten als Lippe von vorn sichtbar). */
function rueckblende(xInnen, yU, zHinten, ral, B) {
  const rb = MASS.rueckblende, w = 2 * xInnen, h = rb.h;
  const k = Math.floor((xInnen - 35 - 19) / 38) + 1, nx = 2 * k;
  const reihenMitte = -(rb.reihen[0] + rb.reihen[3]) / 2 + h / 2;          // relativ zur Mitte der Blende
  const g = gruppe('Rückseitige Multifunktionsblende');
  const platteG = lochplatte(w, h, ral, { nx, ny: 4, mitte: [0, reihenMitte], kant: 0, dicke: 1.5, name: 'Multifunktionsblende' });
  platteG.rotation.y = Math.PI;        // Sichtseite nach hinten
  g.add(platteG);
  const m = lack(ral);
  g.add(quader(-w / 2, w / 2, h / 2 - 1.5, h / 2, 0, 22, m, 'Kantung oben'), quader(-w / 2, w / 2, -h / 2, -h / 2 + 1.5, 0, 24, m, 'Kantung unten'),
    quader(-w / 2, w / 2, -h / 2, -h / 2 + 14, 22.5, 24, m, 'Lippe unten'),
    quader(-w / 2, -w / 2 + 1.5, -h / 2, h / 2, 0, 20, m, 'Lasche'), quader(w / 2 - 1.5, w / 2, -h / 2, h / 2, 0, 20, m, 'Lasche'));
  for (const sx of [-1, 1]) {
    const kd = kabeldurchlass(rb.durchlass.d);
    kd.rotation.y = Math.PI;
    kd.position.set(sx * (B / 2 - rb.durchlass.abRand), h / 2 - rb.durchlass.unter, -1.5);
    g.add(kd);
  }
  g.position.set(0, yU - h / 2, zHinten + 1.5);
  return g;
}

/* ---------- Gestell manuell ---------- */
function gestellManuell(s) {
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, yU = H - t, gl = lack(s.gestell), an = lack('7016');
  const fest = gruppe('Gestell fest'), hub = gruppe('Gestell an der Platte');
  const b = MASS.bein, a = b.aussen, z = MASS.zarge, tv = MASS.traverse;
  const lx = B / 2 - a / 2, lz = 400 - a / 2;                  // Beinmitten: bündig mit den Plattenkanten
  const yAu = yU - b.laengeAussen;                             // Unterkante Außenrohr
  const yTr = yU - tv.unterPlatte;                             // Mitte der Längstraverse
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * lx, zc = sz * lz;
    // Außenrohr 50 × 50 in Gestellfarbe (fährt mit der Platte)
    hub.add(rundQuader(x - a / 2, x + a / 2, yAu, yU, zc - a / 2, zc + a / 2, 1.5, gl, 'Außenrohr 50 × 50'));
    // Schrauben außen (Zarge, Blende), Innensechskant
    for (const yy of [yU - 20, yU - 195]) hub.add(zylinder(5.5, 1.6, 'x', x + sx * (a / 2 + 0.8), yy, zc, W.zink(), 'Schraube Seitenzarge', 16), zylinder(2.4, 1.8, 'x', x + sx * (a / 2 + 1), yy, zc, W.kunststoff(), 'Innensechskant', 6));
    // Innenrohr 45 × 45 RAL 7016 mit Lochreihe zur Tischmitte (bleibt stehen)
    const yI0 = b.unten, yI1 = b.unten + b.laengeInnen, i2 = b.innen / 2;
    fest.add(rundQuader(x - i2, x + i2, yI0, yI1, zc - i2, zc + i2, 1.2, an, 'Innenrohr 45 × 45'));
    for (let n = 0; n < b.loch.n; n++) {
      const yy = yI0 + b.loch.ab + n * b.loch.raster;
      fest.add(zylinder(b.loch.d / 2, 1, 'z', x, yy, zc - sz * (i2 + 0.1), W.kunststoff(), 'Rastloch', 12));
    }
    // Fußstopfen, Gewinde M8, Stellteller Ø 50 (Metallkappe auf gerändeltem Gummi)
    fest.add(quader(x - i2 + 1, x + i2 - 1, yI0 - 7, yI0, zc - i2 + 1, zc + i2 - 1, W.kunststoffMatt(), 'Fußstopfen'));
    fest.add(zylinder(4, 10, 'y', x, yI0 - 9, zc, W.zink(), 'Gewindestift M8', 12));
    fest.add(zylinder(23, 3, 'y', x, 9.5, zc, W.chrom(), 'Stellteller Kappe', 32, 20));
    fest.add(zylinder(25, 8, 'y', x, 4, zc, W.gummi(), 'Stellteller Gummi', 40, 24.5));
  }
  // Zargen knapp unter der Platte: seitlich 32 hoch bündig außen, vorn 36 hoch; Plattenträger-Teller an den Ecken
  const yZ1 = yU - z.luft;
  for (const sx of [-1, 1]) {
    const xz = B / 2 - 3;
    hub.add(rundQuader(sx > 0 ? xz - z.b : -xz, sx > 0 ? xz : -xz + z.b, yZ1 - z.h, yZ1, -lz + a / 2, lz - a / 2, 1.5, gl, 'Seitenzarge'));
    for (const zc of [-lz + a / 2 + 18, 0, lz - a / 2 - 18]) hub.add(zylinder(2.2, 1, 'x', sx * (B / 2 - 2.5), yZ1 - z.h / 2, zc, W.kunststoff(), 'Bohrung', 10));
    for (const sz of [-1, 1]) {
      const px = sx * (B / 2 - a - 14), pz = sz * (lz - a / 2 - 4);
      hub.add(zylinder(13, z.luft, 'y', px, yU - z.luft / 2, pz, W.zink(), 'Plattenträger Teller', 24));
    }
  }
  hub.add(rundQuader(-lx + a / 2, lx - a / 2, yZ1 - 36, yZ1, 400 - 3 - z.b, 400 - 3, 1.5, gl, 'Querzarge vorn'));
  // Längstraversen je Seite (zwischen den Beinen, mittig), mit Bohrbild; Schrauben oberhalb und unterhalb an den Beinen
  for (const sx of [-1, 1]) {
    const x = sx * lx;
    hub.add(rundQuader(x - tv.b / 2, x + tv.b / 2, yTr - tv.h / 2, yTr + tv.h / 2, -lz + a / 2, lz - a / 2, 1.5, gl, 'Längstraverse'));
    for (const [dz, r] of [[-70, 4], [0, 2.5], [70, 4], [-260, 2.2], [260, 2.2]]) hub.add(zylinder(r, 1, 'x', x + sx * (tv.b / 2 + 0.1), yTr, dz, W.kunststoff(), 'Bohrung', 12));
    for (const sz of [-1, 1]) for (const dy of [-34, 34]) hub.add(zylinder(4, 2, 'z', x, yTr + dy, sz * (lz - a / 2 - 1), W.zink(), 'Schraube Traverse', 12));
  }
  // Rückseitige Multifunktionsblende zwischen den hinteren Beinen
  hub.add(rueckblende(lx - a / 2, yU, -400 + 3, s.gestell, B));
  // Seitenblenden (Zubehör „PST AST31 SV“): außen zwischen den Beinen, von der Platte bis unter die Längstraverse
  for (const [seite, sx] of [['links', -1], ['rechts', 1]]) {
    if (!(s.seitenblende === 'beide' || s.seitenblende === seite)) continue;
    const sb = MASS.seitenblende, w = 2 * (lz - a / 2) - 2, ral = s.blendeFarbe;
    const p = lochplatte(w, sb.h, ral, { nx: sb.spalten, ny: sb.reihen, kant: 14, name: `Seitenblende ${seite}` });
    p.position.set(sx * (B / 2 - 0.5), yU - 2 - sb.h / 2, 0);
    p.rotation.y = sx * Math.PI / 2;
    hub.add(p);
    for (const zc of [-w / 2 + 20, 0, w / 2 - 20]) for (const yy of [yU - 2 - 22, yU - 2 - sb.h + 22]) hub.add(schraube(sx * (B / 2 + 1), yy, zc, 'x', W.zink()));
  }
  // Ablageboden auf den Längstraversen
  if (s.ablage !== 'kein') {
    const d = PLATTEN[s.ablage].dicke, bw = ABLAGEBODEN.breite[B];
    const ab = plattenNetz(bw, ABLAGEBODEN.tiefe, d, s.ablage, yTr + tv.h / 2);
    ab.name = `Ablageboden ${s.ablage}`;
    hub.add(ab);
  }
  return { fest, hub, mitte: null, saeulen: [-lx, lx] };
}

/* ---------- Gestell elektrisch ---------- */
// Säulenprofil mit Längsnuten (Strangpressprofil): Kasten b × t, je Breitseite 4 flache Nuten, Schmalseiten 2
function hubsaeule(x, y0, y1, b, t, mat, name) {
  const g = gruppe(name);
  g.add(rundQuader(x - b / 2, x + b / 2, y0, y1, -t / 2, t / 2, 2.5, mat, name));
  const nut = W.aluNut();
  for (const sx of [-1, 1]) for (const zz of [-0.36, -0.12, 0.12, 0.36]) g.add(quader(x + sx * (b / 2 + 0.05) - 0.6, x + sx * (b / 2 + 0.05) + 0.6, y0 + 2, y1 - 2, zz * t - 7, zz * t + 7, nut, 'Profilnut'));
  for (const sz of [-1, 1]) for (const xx of [-0.22, 0.22]) g.add(quader(x + xx * b - 4, x + xx * b + 4, y0 + 2, y1 - 2, sz * (t / 2 + 0.05) - 0.6, sz * (t / 2 + 0.05) + 0.6, nut, 'Profilnut'));
  return g;
}
function gestellEL(s) {
  const B = s.breite, H = s.hoehe, t = PLATTEN[s.platte].dicke, yU = H - t, e = MASS.el, gl = lack('9006'), alu = W.aluProfil();
  const fest = gruppe('T-Fuß fest'), hub = gruppe('Gestell an der Platte');
  const cx = B / 2 - e.saeuleRand;
  const [ob, ot] = e.oben, [ub, ut] = e.unten, f = e.fuss;
  for (const sx of [-1, 1]) {
    const x = sx * cx;
    // T-Fuß: gekantetes Deckblech über Vierkantrohr, Enden nach unten gebogen, Stellgleiter mit Gummikegel
    const fl = f.l / 2;
    fest.add(rundQuader(x - f.b / 2, x + f.b / 2, f.y1 - 3, f.y1, -fl + 12, fl - 12, 1.5, gl, 'T-Fuß Deckblech'));
    for (const xx of [-1, 1]) fest.add(quader(x + xx * (f.b / 2 - 1.5) - 1.5, x + xx * (f.b / 2 - 1.5) + 1.5, f.y0 + 8, f.y1, -fl + 12, fl - 12, gl, 'T-Fuß Wange'));
    for (const zz of [-1, 1]) {
      const nase = profil([[0, 0], [12, 0], [12, -26], [9, -30], [0, -30]], f.b, gl, 'T-Fuß Ende');
      nase.rotation.y = zz > 0 ? -Math.PI / 2 : Math.PI / 2;
      nase.position.set(x + (zz > 0 ? f.b / 2 : -f.b / 2), f.y1, zz * (fl - 12));
      fest.add(nase);
      const zg = zz * f.gleiter;
      fest.add(quader(x - 27, x + 27, f.y0 + 4, f.y1 - 3, zg - 70, zg + 70, W.zink(), 'Vierkantrohr 54 × 16'));
      fest.add(mutter(x, f.y0 + 1, zg, 17, 6, W.chrom()));
      fest.add(zylinder(5, 10, 'y', x, f.y0 - 6, zg, W.chrom(), 'Gewinde M10', 12));
      fest.add(zylinder(15, f.y0 - 4, 'y', x, (f.y0 - 4) / 2, zg, W.gummi(), 'Gleiter Gummikegel', 32, 25));
    }
    // untere Säulenstufe (fest auf dem Fuß), obere Stufe außen (fährt mit der Platte)
    fest.add(hubsaeule(x, f.y1, f.y1 + e.untenLaenge, ub, ut, alu, 'Hubsäule unten'));
    hub.add(hubsaeule(x, yU - e.obenLaenge, yU - 2, ob, ot, alu, 'Hubsäule oben'));
    hub.add(quader(x - ob / 2 + 1, x + ob / 2 - 1, yU - e.obenLaenge - 4, yU - e.obenLaenge, -ot / 2 + 1, ot / 2 - 1, W.kunststoffMatt(), 'Gleitbuchse'));
    // Längsschiene unter der Platte mit schwarzer Endkappe vorn, Konsolblech außen (Lochbild 4 Reihen, 40°-Schräge)
    const xs1 = sx * (B / 2 - e.konsole.einzug - 2), xs0 = xs1 - sx * e.schiene.b;
    hub.add(rundQuader(Math.min(xs0, xs1), Math.max(xs0, xs1), yU - e.schiene.h, yU, -374, 392, 2, gl, 'Längsschiene'));
    hub.add(quader(Math.min(xs0, xs1) - 0.5, Math.max(xs0, xs1) + 0.5, yU - e.schiene.h - 0.5, yU, 392, 397, W.kunststoff(), 'Endkappe'));
    hub.add(konsolblech(sx, B, yU, gl));
  }
  // Rückblende hinten (vorn keine Querzarge: die Platte trägt sich auf den Längsschienen, Fotos 403892 B/C/H)
  hub.add(rueckblende(B / 2 - e.konsole.einzug - 2, yU, -398, '9006', B));
  // Kabelwanne hinter den Säulen (Fotos 403892 B/E/I): vorn niedrige Lippe an den Säulen, Boden 95 tief, hinten das
  // Lochblech (6 Reihen), oben 47 mm nach vorn geneigt; Stirnbleche als Trapez – von vorn sieht man durch die Löcher
  const [w0, w1] = e.wanne.unter, wl = 2 * (cx - ob / 2) - 4, zw = -ot / 2 - 2, wh = w1 - w0, wt = e.wanne.tiefe, neig = Math.atan2(wt - 48, wh);
  const wv = lochplatte(wl, wh / Math.cos(neig), '9006', { ny: 6, nx: 2 * Math.floor((wl / 2 - 30) / 38), kant: 0, name: 'Kabelwanne Lochblech' });
  wv.rotation.x = -neig;
  wv.position.set(0, yU - w1 + wh / 2, zw - (wt + 48) / 2);
  hub.add(wv);
  // Boden und Lippe im Schnitt (u = Tiefe nach hinten, v = Höhe), um Y +90° gedreht: u → −z, Extrusion → +x
  const wb = profil([[0, 0], [wt, 0], [wt, 1.5], [1.5, 1.5], [-6.5, 45], [-8, 45]], wl, gl, 'Kabelwanne');
  wb.rotation.y = Math.PI / 2; wb.position.set(-wl / 2, yU - w1, zw);
  hub.add(wb);
  for (const sx of [-1, 1]) {
    const st = profil([[0, 0], [wt, 0], [48, wh], [0, wh]], 1.5, gl, 'Kabelwanne Stirnblech');
    st.rotation.y = Math.PI / 2; st.position.set(sx * wl / 2 - (sx > 0 ? 1.5 : 0), yU - w1, zw);
    hub.add(st);
  }
  // Steuerbox (Synchronsteuerung) unter der Platte vor der Rückblende
  hub.add(rundQuader(-110, 110, yU - 52, yU - 2, -368, -300, 4, W.kunststoff(), 'Steuerbox Synchronsteuerung'));   // unter der Platte hinten
  // Bedienteil vorn links unter der Platte (Foto 403892_H): Trapezgehäuse, geneigte Glasfront
  const bt = bedienteil(B, yU);
  hub.add(bt.g);
  return { fest, hub, mitte: null, saeulen: [-cx, cx], anzeige: bt.anzeige };
}

// Konsolblech: Rechteck von hinten bis vor die Säule, davor 40°-Schräge bis an die Vorderkante; 4 Lochreihen 15/14/13/12
function konsolblech(sx, B, yU, gl) {
  const e = MASS.el, k = e.konsole, ot = e.oben[1], h = k.h;
  const zS = ot / 2, zV = 394;                         // Säule vorn, Vorderkante
  const umriss = [[k.hinten, 0], [zV, 0], [zS, -h], [k.hinten, -h]];
  const loecher = [];
  [51, 89, 127, 165].forEach((dy, r) => {
    for (let i = 0; i < 15 - r; i++) loecher.push({ x: -308 + i * 38, y: -dy, w: 10, h: 10 });
  });
  const m = blech(umriss, loecher, 2, gl, 'Konsolblech');
  // Umriss in (z, y) → Blech in der ZY-Ebene bei x = ±(B/2 − Einzug)
  m.rotation.y = -Math.PI / 2;
  m.position.set(sx * (B / 2 - k.einzug) + (sx < 0 ? 2 : 0), yU, 0);   // Blechdicke nach innen
  const g = gruppe('Konsole', m);
  // Seitenlasche der Rückblende hinter dem Konsolblech (von der Seite als Winkel sichtbar)
  const xa = sx * (B / 2 - k.einzug);
  g.add(quader(Math.min(xa, xa - sx * 2), Math.max(xa, xa - sx * 2), yU - h, yU, -398, k.hinten - 1.5, gl, 'Rückblende Seitenlasche'));
  for (const yy of [yU - 22, yU - h + 22]) g.add(schraube(sx * (B / 2 - k.einzug + 1), yy, -376, 'x', W.zink()));
  for (const zz of [k.hinten + 40, -40, 200]) g.add(schraube(sx * (B / 2 - k.einzug + 1), yU - 14, zz, 'x', W.zink()));
  return g;
}

function bedienteil(B, yU) {
  const bx = -B / 2 + 315, bz = 393, y0 = yU - 3;
  const g = gruppe('Bedienteil');
  // Gehäuse im Schnitt (u = Tiefe nach hinten, v = Höhe): oben 70 tief, Front 28 hoch und nach unten zurückgeneigt
  const geh = profil([[0, 0], [62, 0], [62, -12], [8, -29]], 130, W.kunststoffMatt(), 'Bedienteil Gehäuse');
  geh.rotation.y = Math.PI / 2; geh.position.set(bx - 65, y0, bz);
  g.add(geh, quader(bx - 45, bx + 45, y0, yU, bz - 60, bz - 36, W.kunststoffMatt(), 'Bedienteil Halter'));
  const anzeige = displayTextur();
  const front = gruppe('Bedienteil Front');
  front.add(netz(new THREE.PlaneGeometry(128, 29), new THREE.MeshPhysicalMaterial({ name: 'Bedienteil Glasfront', color: '#050607', emissive: '#FFFFFF', emissiveMap: anzeige.textur, emissiveIntensity: 1.0, roughness: 0.1, clearcoat: 1 }), 'Bedienteil Glasfront'));
  // unsichtbare Klickflächen über ▲ und ▼ (Texturlage x 400/452 von 520 px, y 34 von 120 px)
  const tastMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  for (const [sym, px] of [['hoch', 400], ['runter', 452]]) {
    const k = netz(new THREE.PlaneGeometry(13, 12), tastMat, sym === 'hoch' ? 'Taste hoch' : 'Taste runter');
    k.castShadow = false; k.userData.taste = sym;
    k.position.set((px - 260) / 4, 14.5 - 34 / 4, 0.3);
    front.add(k);
  }
  // Frontfläche: Mitte bei u = 5,5, v = −14,5; Normale nach vorn-unten (Neigung 0,25 rad)
  front.position.set(bx, y0 - 14.5, bz - 4 + 0.5);
  front.rotation.x = 0.27;
  g.add(front);
  return { g, anzeige };
}

export function tischBauen(s) {
  const g = s.antrieb === 'el' ? gestellEL(s) : gestellManuell(s);
  g.hub.add(arbeitsplatte(s));
  return g;
}
export { anzeigeText };
