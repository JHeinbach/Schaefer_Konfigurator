/* =====================================================================
   Kleiderspind BA26 – 3D-Aufbau aus dem CAD-Bausatz
   ---------------------------------------------------------------------
   Der Bausatz (/assets/modelle/ba26-bausatz.glb, erzeugt von tools/ba26-bausatz.mjs) enthält echte CAD-Teile:
   Abteilstücke von Boden, Deckel und Rückwand, Seiten- und Mittelwände, vier Türvarianten (300/400 mm,
   durchgehend/halb), Innenleben, Sitzbank und Fuß. aufbauen() setzt daraus jede Ausführung zusammen.
   Verbreitert wird nur an den mitgelieferten Ebenen (dort ist das Blech eben) – Löcher und Kanten bleiben exakt.
   Inhalt
     1. Bausatz laden  2. Materialien (Pulverbeschichtung nach RAL, verzinkt, Buche)  3. Teile platzieren
     Beispielbestückung (Jacke auf Bügel, Helm, Arbeitsschuhe, Handschuhe)  4. aufbauen(auswahl) → THREE.Group mit Türbewegungen (userData.anims),
     Maßen (userData.dims) und Kennzeichnung der Details (userData.detail – fehlen im abgespeckten 3D-Export)
   Frei eingeteiltes Innenleben (Sonderanfrage, betriebseinrichtung/gemeinsam/spind-innen.js): je Abteil eigene Türen, Fachböden und Kleiderstangen auf beliebiger Höhe.
   Türlüftung (Merkmal „tuermuster“): die drei Türmotive von SCHÄFER (Lochfeld = S-Lochung, Kiemen, gelocht) als eigene Dateien
   (tools/ba26-tuermuster.py, runde Löcher statt der Vielecke aus dem CAD); die S-Lochung lädt mit dem Bausatz, musterLaden() holt
   die übrigen nach. Unterbau schwarz (RAL 9005, Werkstoff „unterbau“) wie auf den SCHÄFER-Fotos: Sitzbank aus ba26-unterbau.glb,
   Füße konisch nur an den vier Ecken, Sockel als geschlossener Kasten bündig mit dem Korpus.
   Zubehör (betriebseinrichtung/gemeinsam/spind-zubehoer.js, Maße aus dem Schäfer Shop): Schrägdachaufsatz 26° (H 230 mm),
   Schuhboden 250 mm über dem Boden (RAL 7021), Schuhschale 242 × 330 × 43 mm, Badelatschen- und Handtuchhalter an der
   Türinnenseite, Trennwand transluzent 1210 × 300 mm unter dem Hutboden. Form der Halter geschätzt (keine Maßzeichnung).
   Türanschlag: je Tür zwei Gummipuffer am Korpus (Schließseite) und ein Öffnungsbegrenzer bei 100° – die Tür federt beim
   Aufschwingen am Anschlag sichtbar aus (Jakob, 03.12.2026; Puffergröße geschätzt).
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fensterAusschneiden, lochblech, lochspalten } from './sockellueftung.js';
import { powder, woodMaterial, M, defineMaterials } from '/assets/js/kit.js';
import { INNEN, innenAusKurz } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { zubehoerAusKurz } from '/betriebseinrichtung/gemeinsam/spind-zubehoer.js';

/* ---------- 1. Bausatz laden ---------- */
const URL_BAUSATZ = '/assets/modelle/ba26-bausatz.glb?v=4';
const URL_INHALT = '/assets/modelle/ba26-inhalt.glb?v=5';   // Poly Haven (CC0) und eigene Modelle (tools/ba26-inhalt.mjs)
const URL_UNTERBAU = '/assets/modelle/ba26-unterbau.glb?v=1';
/** Türlüftungen: Wert des Merkmals „tuermuster“ → Datei (S-Lochung steckt im Bausatz) */
export const TUERMUSTER = { 's-lochung': '/assets/modelle/ba26-tuer-s-lochung.glb?v=3', kiemen: '/assets/modelle/ba26-tuer-kiemen.glb?v=3', lochung: '/assets/modelle/ba26-tuer-lochung.glb?v=3' };
let laden = null;
/** Knoten einer Datei als Bausatzteile: Name → { liste: [{ geo, mat }], extras } */
function teileAus(scene, ziel) {
  for (const node of scene.children) {
    const liste = [];
    node.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; liste.push({ geo: o.geometry, mat: o.material.name }); } });
    ziel[node.name] = { liste, extras: node.userData || {} };
  }
}
/** Bausatz einmal laden: Name → { teile: [{ geo, mat }], extras }; inhaltLaden() holt die Beispielbestückung nach */
export function bausatzLaden(onProgress) {
  laden ||= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [gltf, unterbau, lochung] = await Promise.all([loader.loadAsync(URL_BAUSATZ, e => { if (onProgress && e.total) onProgress(e.loaded / e.total); }), loader.loadAsync(URL_UNTERBAU), loader.loadAsync(TUERMUSTER['s-lochung'])])
      .catch(() => { laden = null; throw new Error('Das 3D-Modell konnte nicht geladen werden.'); });
    const out = { teile: {}, extras: gltf.scene.userData || {}, inhalt: null, muster: {} };
    teileAus(gltf.scene, out.teile);
    teileAus(unterbau.scene, out.teile);   // schwarze Sitzbank ersetzt die gleichnamige
    teileAus(lochung.scene, out.teile);    // Standardtür mit runden Löchern
    out.loader = loader; out.muster['s-lochung'] = Promise.resolve(true);
    // Bodenblende: feste Lochung herausschneiden, aufbauen() setzt je Abteil eine mittige ein
    for (const n of ['boden-links', 'boden-mitte', 'boden-rechts']) out.teile[n].liste[0] = { ...out.teile[n].liste[0], geo: fensterAusschneiden(out.teile[n].liste[0].geo) };
    // Beispielbestückung erst nach dem Spind laden – sie darf das erste Bild nicht aufhalten
    out.inhaltLaden = () => out.inhaltVersprechen ||= loader.loadAsync(URL_INHALT).then(inh => {
      const alle = {};
      for (const node of inh.scene.children) {
        node.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
        alle[node.name] = node;
      }
      out.inhalt = alle;
    }).catch(e => { out.inhaltVersprechen = null; console.warn('Beispielbestückung nicht geladen', e); });
    return out;
  })();
  return laden;
}

/** Türen eines Lüftungsmusters nachladen (einmal je Muster); danach baut aufbauen() sie ein. Fehler: es bleibt bei der S-Lochung.
    @param {any} B geladener Bausatz @param {string} muster Wert des Merkmals „tuermuster“ @returns {Promise<boolean>} true, wenn bereit */
export function musterLaden(B, muster) {
  const url = TUERMUSTER[muster];
  if (!url) return Promise.resolve(true);
  B.muster[muster] ||= B.loader.loadAsync(url).then(g => { teileAus(g.scene, B.teile); return true; })
    .catch(e => { delete B.muster[muster]; console.warn('Türmuster nicht geladen', muster, e); return false; });
  return B.muster[muster];
}
/** Ist das Muster schon geladen? (Vorschau baut nur mit geladenen Türen) */
export const musterBereit = (B, muster) => !TUERMUSTER[muster] || !!B.teile[`tuer-${muster}-300`];

/* ---------- 2. Materialien ---------- */
const holz = () => woodMaterial('buche');
function material(name, farben) {
  defineMaterials();
  switch (name) {
    case 'gehaeuse': return powder(farben.gehaeuse);
    case 'tuer': return powder(farben.tuer);
    case 'unterbau': return powder(farben.unterbau || '9005');
    case 'zink': return M.zinc;
    case 'schwarz': return M.plasticBlack;
    case 'gummi': return M.rubber;
    case 'schloss-hell': return M.plastic('#DADCDD');
    case 'schloss': return M.plastic('#5C6368');
    case 'buche': return holz();
    case 'kunststoff': return M.plasticMatte;
    default: return M.steel;
  }
}
// Buche: Texturkoordinaten aus der Lage (Maserung längs der Latte), einmal je Geometrie
function holzUV(geo) {
  if (geo.userData.holzUV) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), oben = Math.abs(n.getY(i)) > 0.5;
    uv[i * 2] = x / 0.9; uv[i * 2 + 1] = (oben ? z : y) / 0.18;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.userData.holzUV = true;
  return geo;
}

/* ---------- 3. Teile platzieren ---------- */
// Geometrie an einer Ebene dehnen: Eckpunkte jenseits der Ebene verschieben (Ebene liegt in einem ebenen Bereich)
const gedehnt = new Map();
function dehnen(geo, ebene, links, rechts, key) {
  const k = key + '|' + links + '|' + rechts;
  if (gedehnt.has(k)) return gedehnt.get(k);
  const g = geo.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x + (x > ebene ? rechts : -links)); }
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gedehnt.set(k, g); return g;
}
function netz(eintrag, farben, geo = eintrag.geo) {
  const mat = material(eintrag.mat, farben);
  const m = new THREE.Mesh(eintrag.mat === 'buche' ? holzUV(geo) : geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Teil als Gruppe; dehnen: { um, mitte } verbreitert um „um“ Meter an der Bausatz-Ebene (mitte: Verschiebung zurück zur Mitte) */
function teil(B, name, farben, { x = 0, y = 0, z = 0, um = 0, symmetrisch = false, werkstoff = null } = {}) {
  const t = B.teile[name];
  if (!t) throw new Error('Bausatzteil fehlt: ' + name);
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z);
  for (const e of t.liste) {
    let geo = e.geo;
    if (um) geo = symmetrisch ? dehnen(geo, t.extras.dehnung, um / 2, um / 2, name + e.mat) : dehnen(geo, t.extras.dehnung, 0, um, name + e.mat);
    const m = netz(werkstoff ? { ...e, mat: werkstoff } : e, farben, geo);
    if (um && !symmetrisch) m.position.x = -um / 2;
    g.add(m);
  }
  return g;
}

/* ---------- Beispielbestückung ----------
   Arbeitshandschuhe: echter Scan (Poly Haven, CC0). Arbeitsjacke auf Kleiderbügel (Stoffsimulation) und Schutzhelm: eigene
   Modelle aus tools/ba26-jacke.py; Arbeitsschuhe: Antigravity (eingesetzt mit tools/ba26-schuhe-tauschen.mjs). Bei zwei Fächern eine Nummer kleiner. */
function klon(node) { const c = node.clone(true); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return c; }
/** Arbeitsschuhe als Paar, Spitzen nach vorn, auf dem Boden des Abteils */
function schuhe(B) { const q = B.inhalt && B.inhalt.schuhe; if (!q) return null; const g = klon(q); g.name = 'Arbeitsschuhe'; g.position.set(0, 0, 0); return g; }
/** Handschuhpaar flach abgelegt, Mitte auf (0, 0, 0) */
function handschuhe(B) {
  const q = B.inhalt && B.inhalt.handschuhe; if (!q) return null;
  const s = klon(q), g = new THREE.Group(); g.name = 'Arbeitshandschuhe'; g.add(s);
  const bx = new THREE.Box3().setFromObject(s), c = bx.getCenter(new THREE.Vector3());
  s.position.sub(new THREE.Vector3(c.x, bx.min.y, c.z));
  const sz = bx.getSize(new THREE.Vector3()), f = Math.min(1, 0.2 / Math.max(sz.x, 0.001));
  g.scale.setScalar(f);
  return g;
}
const HELMFARBEN = ['#F1F0EC', '#F2B600'];
const helmMat = new Map();
/** Schutzhelm in glänzendem ABS; Innenausstattung dunkel */
function helm(B, i) {
  const q = B.inhalt && B.inhalt.helm; if (!q) return null;
  const farbe = HELMFARBEN[i % HELMFARBEN.length];
  if (!helmMat.has(farbe)) helmMat.set(farbe, new THREE.MeshPhysicalMaterial({ name: 'Schutzhelm ABS', color: farbe, roughness: 0.38, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.8, side: THREE.DoubleSide }));
  helmMat.get('band') || helmMat.set('band', new THREE.MeshStandardMaterial({ name: 'Helmband', color: '#1B1D1F', roughness: 0.7 }));
  const g = klon(q); g.name = 'Schutzhelm'; g.position.set(0, 0, 0); g.scale.setScalar(0.9);   // etwa 21 × 28 cm
  g.traverse(o => { if (o.isMesh) o.material = helmMat.get(/band/i.test(o.name + (o.parent ? o.parent.name : '')) ? 'band' : farbe); });
  return g;
}
/** Arbeitsjacke auf dem Kleiderbügel; Nullpunkt = Nacken, der Haken liegt HAKEN_HOCH darüber auf der Stange */
const HAKEN_HOCH = 0.0745;
const buegelMat = new THREE.MeshStandardMaterial({ name: 'Kleiderbügel', color: '#1C1E21', roughness: 0.55 });
function jacke(B, art, w, gespiegelt, groesse = 1) {
  const q = B.inhalt && B.inhalt['jacke-' + art]; if (!q) return null;
  const g = new THREE.Group(); g.name = 'Arbeitsjacke';
  for (const n of [q, B.inhalt.buegel, B.inhalt.haken]) if (n) { const k = klon(n); k.position.set(0, 0, 0); if (n !== q) k.traverse(o => { if (o.isMesh) o.material = /haken/.test(n.name) ? M.steel : buegelMat; }); g.add(k); }
  g.scale.set((gespiegelt ? -1 : 1) * groesse, groesse, groesse);
  return g;
}

/* ---------- 4. Aufbau ---------- */
/** Merkmale des Produkts „kleiderspind-ba26“ → Auswahl für aufbauen(); w._innen = frei eingeteiltes Innenleben (Kurzform) */
export const auswahlAus = (w = {}, inhalt = false) => {
  const innen = w._innen ? innenAusKurz(w._innen) : null;
  // Sonderausführung: die Abteile der Einteilung zählen (auf Anfrage 1–6), sonst das Merkmal (2–4)
  const anzahl = innen ? innen.abteile.length : Math.min(4, Math.max(2, Number(w['anzahl-abteile']) || 3));
  return {
    breite: w.abteilbreite === '400' ? 400 : 300, anzahl,
    unterbau: ['bodenstehend', 'fuesse', 'sockel', 'sitzbank'].includes(w.unterbau) ? w.unterbau : 'bodenstehend',
    muster: w.tuermuster in TUERMUSTER ? w.tuermuster : 's-lochung',
    fach: w.fachhoehe === 'halb' ? 'halb' : 'durchgehend',
    gehaeuse: w.gehaeusefarbe || '7035', tuer: w.tuerfarbe || '7035', inhalt,
    innen, zub: w._zub ? zubehoerAusKurz(w._zub, w.fachhoehe === 'halb' ? 'halb' : 'durchgehend') : null,
  };
};
export const UNTERBAU_HOEHE = { bodenstehend: 0, sockel: 0.1, fuesse: 0.1 };
const TREFFER = new THREE.MeshBasicMaterial({ name: 'Trefferkörper', visible: false });
const SOCKEL = 0.1, TUER_WINKEL = THREE.MathUtils.degToRad(100), DACH_HOEHE = 0.23;   // Schrägdachaufsatz: H 230 mm, 26° (Schäfer Shop)
/* Zubehör: Werkstoffe (Halter Metall silber, Schuhschale schwarzer Kunststoff, Trennwand transluzent) */
const ZUB_MAT = {
  silber: new THREE.MeshStandardMaterial({ name: 'Halter Metall silber', color: '#C9CDD1', metalness: 0.85, roughness: 0.3 }),
  schale: new THREE.MeshPhysicalMaterial({ name: 'Schuhschale Kunststoff', color: '#151618', roughness: 0.55, clearcoat: 0.1 }),
  trennwand: new THREE.MeshPhysicalMaterial({ name: 'Trennwand Kunststoff transluzent', color: '#EEF3F5', roughness: 0.35, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
};
const zubNetz = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; m.userData.dispose = true; return m; };
/** Stab zwischen zwei Punkten (Halter an der Tür) */
function stab(a, b, r, mat) {
  const v = new THREE.Vector3().subVectors(b, a), m = zubNetz(new THREE.CylinderGeometry(r, r, v.length(), 12), mat, 'halter');
  m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  return m;
}
/** Halter an der Türinnenseite (Koordinaten der Tür: x um die Türmitte, y um die Türmitte, z = Innenfläche). Form geschätzt. */
function handtuchhalter(breit) {
  const g = new THREE.Group(); g.name = 'Handtuchhalter';
  const l = Math.min(0.24, breit * 0.72), a = 0.035, V = (x, y, z) => new THREE.Vector3(x, y, z);
  g.add(stab(V(-l / 2, 0, 0), V(-l / 2, 0, -a), 0.004, ZUB_MAT.silber), stab(V(l / 2, 0, 0), V(l / 2, 0, -a), 0.004, ZUB_MAT.silber), stab(V(-l / 2, 0, -a), V(l / 2, 0, -a), 0.005, ZUB_MAT.silber));
  return g;
}
function latschenhalter(breit) {
  const g = new THREE.Group(); g.name = 'Badelatschenhalter';
  const l = Math.min(0.22, breit * 0.66), V = (x, y, z) => new THREE.Vector3(x, y, z);
  // zwei Bügel übereinander, in die die Latschen gesteckt werden
  for (const [y, a] of [[0, 0.05], [-0.16, 0.05]]) {
    g.add(stab(V(-l / 2, y, 0), V(-l / 2, y, -a), 0.003, ZUB_MAT.silber), stab(V(l / 2, y, 0), V(l / 2, y, -a), 0.003, ZUB_MAT.silber), stab(V(-l / 2, y, -a), V(l / 2, y, -a), 0.003, ZUB_MAT.silber));
    g.add(stab(V(0, y, 0), V(0, y, -a), 0.003, ZUB_MAT.silber));
  }
  return g;
}
let schaleGeo = null;
/** Schuhschale B 242 × T 330 × H 43 mm mit Rand, Boden innen 3 mm */
function schuhschale() {
  if (!schaleGeo) {
    const b = 0.242, t = 0.33, h = 0.043, w = 0.003, form = new THREE.Shape();
    form.moveTo(-b / 2, -t / 2); form.lineTo(b / 2, -t / 2); form.lineTo(b / 2, t / 2); form.lineTo(-b / 2, t / 2); form.closePath();
    const loch = new THREE.Path(); loch.moveTo(-b / 2 + w, -t / 2 + w); loch.lineTo(-b / 2 + w, t / 2 - w); loch.lineTo(b / 2 - w, t / 2 - w); loch.lineTo(b / 2 - w, -t / 2 + w); loch.closePath();
    form.holes.push(loch);
    const rand = new THREE.ExtrudeGeometry(form, { depth: h, bevelEnabled: false }); rand.rotateX(-Math.PI / 2);
    const boden = new THREE.BoxGeometry(b - 2 * w, w, t - 2 * w); boden.translate(0, w / 2, 0);
    schaleGeo = [rand, boden]; for (const g of schaleGeo) g.userData.shared = true;
  }
  const g = new THREE.Group(); g.name = 'Schuhschale';
  for (const geo of schaleGeo) { const m = new THREE.Mesh(geo, ZUB_MAT.schale); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}
/* Gummipuffer am Korpus: zylindrisch Ø 11 × 4 mm (geschätzt), Achse nach vorn */
let pufferGeo = null;
function puffer(x, y, z) {
  pufferGeo ||= Object.assign(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 16).rotateX(Math.PI / 2), {}); pufferGeo.userData.shared = true;
  const m = new THREE.Mesh(pufferGeo, M.rubber || M.plasticBlack); m.name = 'tuerpuffer'; m.position.set(x, y, z + 0.002); m.castShadow = true;
  return m;
}
/** Öffnungswinkel mit Anschlag (Anteil 0…1 → Anteil des Winkels). Beim Öffnen läuft die Tür mit Schwung gegen den
    Begrenzer und federt zweimal gedämpft zurück (höchstens 4°, nie über den Anschlag hinaus); beim Schließen sanft. */
const ANSCHLAG = 0.86;
function anschlag(p, auf) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  if (!auf) return p * p * (3 - 2 * p);
  if (p < ANSCHLAG) { const x = p / ANSCHLAG; return x * x * (2 - x); }   // trifft den Anschlag mit Restgeschwindigkeit
  const u = (p - ANSCHLAG) / (1 - ANSCHLAG);
  return 1 - 0.04 * Math.abs(Math.sin(u * Math.PI * 2)) * Math.exp(-u * 2.4);
}
const KORPUS_VORN = 0.2478, KORPUS_HINTEN = -0.2522;   // Vorder- und Rückfläche des Korpus (CAD)
/* Fuß: 100 mm hoch (Schäfer Shop „Pure Kleiderspind … Füße“ H 1850 mm bei 1750 mm Korpus), Form nach dem SCHÄFER-Foto
   „Füße, 3 Abteile“: quadratisch, konisch, oben 55 × 55 mm, unten 33 × 33 mm – bis die Katalogmaße vorliegen */
const FUSS = { hoehe: 0.1, oben: 0.055, unten: 0.033 };
let fussGeo = null;
function fuss(farben, x, z) {
  if (!fussGeo) {
    fussGeo = new THREE.CylinderGeometry(FUSS.oben / Math.SQRT2, FUSS.unten / Math.SQRT2, FUSS.hoehe, 4, 1).toNonIndexed();
    fussGeo.rotateY(Math.PI / 4); fussGeo.translate(0, FUSS.hoehe / 2, 0); fussGeo.computeVertexNormals(); fussGeo.userData.shared = true;
  }
  const m = new THREE.Mesh(fussGeo, material('unterbau', farben)); m.name = 'fuss'; m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
/**
 * @param {{ teile: Record<string, any>, extras: any }} B geladener Bausatz
 * @param {{ breite: number, anzahl: number, unterbau: string, fach: string, gehaeuse: string, tuer: string, inhalt?: boolean }} a Auswahl (Breite in mm; inhalt = Beispielbestückung)
 */
export function aufbauen(B, a) {
  // Sonderausführung: Sonderfarben für Korpus, Türen und Unterbau
  const sx = a.innen || {};
  const farben = { gehaeuse: sx.korpus || a.gehaeuse, tuer: sx.tuerfarbe || a.tuer };
  // Unterbau: Standard Schwarz (RAL 9005), in der Sonderausführung eigene Farbe
  const farbenUnterbau = { ...farben, gehaeuse: sx.sockel || farben.gehaeuse, unterbau: sx.sockel || '9005' };
  // Abteilbreiten: je Abteil eigene (Sonderausführung) oder alle wie gewählt
  const n = a.anzahl, breiten = Array.from({ length: n }, (_, i) => a.innen?.abteile?.[i]?.breite || a.breite);
  const ws = breiten.map(b => b / 1000), W = ws.reduce((s, x) => s + x, 0);
  const links = i => -W / 2 + ws.slice(0, i).reduce((s, x) => s + x, 0);   // linke Kante von Abteil i
  const plusVon = i => ws[i] - B.extras.abteilbreite;
  const bank = B.teile.sitzbank.extras;
  const y0 = a.unterbau === 'sitzbank' ? bank.hoehe : (UNTERBAU_HOEHE[a.unterbau] || 0);
  const root = new THREE.Group(); root.name = 'Kleiderspind BA26';
  const korpus = new THREE.Group(); korpus.name = 'Korpus'; korpus.position.y = y0; root.add(korpus);
  const mitte = i => links(i) + ws[i] / 2;

  // Boden, Deckel, Rückwand aus Abteilstücken; Seiten- und Mittelwände, Kabeltüllen
  for (let i = 0; i < n; i++) {
    const lage = i === 0 ? 'links' : i === n - 1 ? 'rechts' : 'mitte';
    const w = ws[i];
    for (const t of ['boden', 'deckel', 'rueckwand']) korpus.add(teil(B, `${t}-${lage}`, farben, { x: mitte(i), um: plusVon(i) }));
    const luft = new THREE.Mesh(lochblech(w, lochspalten(w)), material('gehaeuse', farben)); luft.name = 'Sockellüftung'; luft.position.x = mitte(i); luft.castShadow = true; luft.receiveShadow = true; korpus.add(luft);
  }
  korpus.add(teil(B, 'seite-links', farben, { x: -W / 2 }), teil(B, 'seite-rechts', farben, { x: W / 2 }));
  for (let i = 1; i < n; i++) korpus.add(teil(B, 'mittelwand', farben, { x: links(i) }), teil(B, 'kabeltuelle', farben, { x: links(i) }));

  // Innenleben je Abteil (frei eingeteilt: je Abteil eigene Türen)
  const frei = a.innen?.abteile || null, halb = a.fach === 'halb';
  const halbIn = i => (frei ? frei[i].tuer === 'zwei' : halb);
  const innenY = h => (INNEN.boden + h) / 1000;
  const fach = B.teile.fachboden.extras, stange = B.teile.kleiderstange.extras;
  const stangeY = (stange.min[1] + stange.max[1]) / 2;
  const haken = B.teile.haken.extras.abstaende || [-0.06, 0, 0.06];
  const kleiderstange = (x, dy, i) => {
    const plus = plusVon(i), w = ws[i];
    const g = new THREE.Group(); g.position.set(x, dy, 0);
    g.add(teil(B, 'kleiderstange', farben, { um: plus }), teil(B, 'stangenhalter-links', farben, { x: -plus / 2 }), teil(B, 'stangenhalter-rechts', farben, { x: plus / 2 }));
    for (const hx of haken) g.add(teil(B, 'haken', farben, { x: hx * (w / B.extras.abteilbreite) }));
    return g;
  };
  // Trennwand: Blech mittig im Abteil über einen Bereich; Stange daneben je Seite kurz, mit einem Haken
  const tiefeV = fach.max[2] - 0.004, tiefeH = fach.min[2], stangeZ0 = (stange.min[2] + stange.max[2]) / 2;
  const trennwand = (x, von, bis) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.008, bis - von, tiefeV - tiefeH, 2, 0.002), material('gehaeuse', farben));
    m.position.set(x, (von + bis) / 2, (tiefeV + tiefeH) / 2); m.name = 'trennwand'; m.castShadow = true; m.receiveShadow = true; m.userData.dispose = true;
    return m;
  };
  const stangeMat = B.teile.kleiderstange.liste[0]?.mat || 'schwarz';
  const geteilteStange = (x, y, w) => {
    const g = new THREE.Group(); g.name = 'kleiderstange-geteilt';
    const lang = w / 2 - 0.019 - 0.006;
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, lang, 20), material(stangeMat, farben));
      r.rotation.z = Math.PI / 2; r.position.set(x + s * (0.006 + lang / 2), y, stangeZ0); r.castShadow = true; r.userData.dispose = true; g.add(r);
      g.add(teil(B, 'haken', farben, { x: x + s * (0.006 + lang / 2), y: y - stangeY }));
    }
    return g;
  };
  const fachY = (fach.min[1] + fach.max[1]) / 2;
  const FACH_DICKE = fach.max[1] - fach.min[1], STANGE_ABSTAND = fach.min[1] - stangeY, DECKE = B.teile['deckel-mitte'].extras.min[1] + 0.03;
  const ZWISCHEN_Y = 0.883, stangeHalb = [ZWISCHEN_Y - FACH_DICKE / 2, DECKE].map(d => d - STANGE_ABSTAND);   // unten, oben
  for (let i = 0; i < n; i++) {
    const plus = plusVon(i);
    if (frei) {
      const wd = frei[i].wand;
      for (const t of frei[i].teile) {
        if (t.art === 'boden') korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), y: innenY(t.h) - fachY, um: plus, werkstoff: t.fest ? 'gehaeuse' : null }));
        else if (wd && t.h > wd.von - 20 && t.h < wd.bis + 60) korpus.add(geteilteStange(mitte(i), innenY(t.h), ws[i]));   // Trennwand im Weg: je Seite eine kurze Stange
        else korpus.add(kleiderstange(mitte(i), innenY(t.h) - stangeY, i));
      }
      if (wd) korpus.add(trennwand(mitte(i), innenY(wd.von), innenY(wd.bis)));
    } else if (!halb) {
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), um: plus }), kleiderstange(mitte(i), 0, i));
    } else {
      // Zwischenboden auf halber Höhe, je Fach eine Kleiderstange
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), y: ZWISCHEN_Y - fachY, um: plus, werkstoff: 'gehaeuse' }));
      // Stange je Fach so dicht unter der Decke wie im CAD unter dem Hutboden
      for (const y of stangeHalb) korpus.add(kleiderstange(mitte(i), y - stangeY, i));
    }
  }

  // Zubehör im Abteil (Schuhboden, Schuhschale, Trennwand transluzent); Höhen in mm über dem Innenboden
  const zb = a.zub?.teile || {};
  const SCHUHBODEN = 250;   // Einbauhöhe laut Schäfer Shop „250 mm über dem Spindboden“ (hier: Mitte des Bodens)
  /** Trennwand: hängt unter dem Hutboden (unterster Boden über 1 m), 1210 mm hoch */
  const trennBereich = i => {
    const teile = frei ? frei[i].teile : [{ art: 'boden', h: INNEN.hutboden }];
    const hut = teile.find(t => t.art === 'boden' && t.h > 1000), bis = (hut ? hut.h - INNEN.dicke / 2 : INNEN.hoehe) - 4;
    return { von: Math.max(0, bis - 1210), bis };
  };
  const bodenOben = (B.teile['boden-mitte'].extras.max || [0, 0.07])[1];
  for (let i = 0; i < n; i++) {
    if (zb.schuhboden) { const sb = teil(B, 'fachboden', { ...farben, gehaeuse: '7021' }, { x: mitte(i), y: innenY(SCHUHBODEN) - fachY, um: plusVon(i), werkstoff: 'gehaeuse' }); sb.name = 'schuhboden'; korpus.add(sb); }
    if (zb.schuhschale) { const sc = schuhschale(); sc.position.set(mitte(i), bodenOben, 0.03); korpus.add(sc); }
    if (zb.trennwand && !halbIn(i)) {
      const { von, bis } = trennBereich(i), h = (bis - von) / 1000;
      const tw = zubNetz(new THREE.BoxGeometry(0.003, h, 0.3), ZUB_MAT.trennwand, 'trennwand-zubehoer');
      tw.position.set(mitte(i), innenY(von) + h / 2, -0.02); tw.castShadow = false; tw.renderOrder = 2; korpus.add(tw);
    }
  }

  // Türen: Drehpunkt an der Bandseite, öffnen nach außen
  const anims = {}, hotspots = [];
  const voll = B.teile[`tuer-${a.breite}`].extras;
  const unten = voll.unterkante, oben = voll.unterkante + voll.hoehe;
  // Türlüftung: gewähltes Muster, solange es noch lädt die S-Lochung (gleiche Maße, Drehpunkt und Schloss)
  const musterName = (b, h) => { const m = `tuer-${a.muster || 's-lochung'}-${b}${h ? '-halb' : ''}`, std = `tuer-s-lochung-${b}${h ? '-halb' : ''}`; return B.teile[m] ? m : B.teile[std] ? std : `tuer-${b}${h ? '-halb' : ''}`; };
  const tuerVon = i => {
    const h = halbIn(i), b = breiten[i], tv = B.teile[`tuer-${b}${h ? '-halb' : ''}`].extras;
    return { variante: musterName(b, h), tv, halbI: h, lagen: h ? [{ y: unten + tv.hoehe / 2, n: 'unten' }, { y: oben - tv.hoehe / 2, n: 'oben' }] : [{ y: unten + voll.hoehe / 2, n: '' }] };
  };
  const tv = voll, richtung = voll.band === 'rechts' ? 1 : -1;
  // Öffnen in zwei Zügen wie von Hand: erst das Schloss eine Vierteldrehung, dann schwenkt die Tür auf
  const weich = t => t * t * (3 - 2 * t), anteil = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let i = 0; i < n; i++) {
    const { variante, tv, halbI, lagen } = tuerVon(i);
    for (const l of lagen) {
      const pivot = new THREE.Group(); pivot.name = `Tür ${i + 1}${l.n ? ' ' + l.n : ''}`;
      pivot.position.set(mitte(i) - tv.mitteX, l.y, tv.z);
      const tf = frei?.[i]?.farben?.[lagen.indexOf(l)];   // Sonderfarbe dieser Tür
      pivot.add(teil(B, variante, tf ? { ...farben, tuer: tf } : farben));
      const schloss = new THREE.Group(); schloss.name = 'Schloss';
      schloss.position.set(...(tv.schloss || [tv.mitteX * 1.7, 0, 0]));
      schloss.add(teil(B, 'schloss', farben));
      pivot.add(schloss);
      korpus.add(pivot);
      // Halter an der Türinnenseite (nur durchgehende Türen)
      const innenZ = (tv.min ? tv.min[2] : 0) - 0.001;
      if (!halbI && zb.handtuch) { const h = handtuchhalter(tv.breite); h.position.set(tv.mitteX, 0.36, innenZ); pivot.add(h); }
      if (!halbI && zb.latschen) { const h = latschenhalter(tv.breite); h.position.set(tv.mitteX, -0.36, innenZ); pivot.add(h); }
      // Türanschlag: zwei Gummipuffer am Korpus auf der Schließseite, oben und unten
      const xs = richtung > 0 ? links(i) + 0.012 : links(i) + ws[i] - 0.012;
      for (const dy of [tv.hoehe / 2 - 0.12, -tv.hoehe / 2 + 0.12]) korpus.add(puffer(xs, l.y + dy, KORPUS_VORN));
      const id = `tuer${i + 1}${l.n}`;
      // Knopf zum Öffnen außen auf der Tür, zum Schließen innen auf der geöffneten Tür; ein Klick auf die Tür wirkt genauso
      const knopfY = halbI ? 0 : 0.2, dicke = tv.max[2], hoehe = tv.hoehe, breit = tv.breite;
      const treffer = new THREE.Mesh(new THREE.BoxGeometry(breit, hoehe, dicke), TREFFER); treffer.position.set(tv.mitteX, 0, dicke / 2);
      treffer.layers.set(1); treffer.name = 'Trefferkörper'; treffer.userData = { keep: true, noFit: true, pick: { anim: id, label: pivot.name }, dispose: true, detail: true, treffer: true }; pivot.add(treffer);
      hotspots.push({ anim: id, label: pivot.name, obj: pivot, at: new THREE.Vector3(tv.mitteX, knopfY, dicke + 0.004), n: new THREE.Vector3(0, 0, 1) },
        { anim: id, label: pivot.name, obj: pivot, at: new THREE.Vector3(tv.mitteX, knopfY, -0.004), n: new THREE.Vector3(0, 0, -1), whenOpen: true });
      let vorher = 0, auf = true;   // Richtung für den Anschlag (Öffnen federt am Begrenzer, Schließen nicht)
      anims[id] = { label: pivot.name, value: 0, door: true, group: 'tueren', groupLabel: 'Türen', set: v => {
        if (v < vorher - 1e-4) auf = false; else if (v > vorher + 1e-4) auf = true;
        vorher = v;
        schloss.rotation.z = -richtung * weich(anteil(v, 0, 0.22)) * Math.PI / 2;
        pivot.rotation.y = richtung * anschlag(anteil(v, 0.16, 1), auf) * TUER_WINKEL;
      } };
    }
  }

  // Innenleben, Kabeltüllen: im abgespeckten 3D-Export nicht enthalten
  korpus.traverse(o => { if (/^(fachboden|kleiderstange|stangenhalter|haken|kabeltuelle|tuerpuffer|Handtuchhalter|Badelatschenhalter)/.test(o.name)) o.userData.detail = true; });

  // Beispielbestückung (abschaltbar): je Abteil Jacke und Schuhe, dazu Helm oder Handschuhe
  if (a.inhalt !== false) {
    const inhalt = new THREE.Group(); inhalt.name = 'Beispielbestückung'; inhalt.userData.detail = true; inhalt.userData.beispiel = true;
    const boden = (B.teile['boden-mitte'].extras.max || [0, 0.07])[1];
    const ablage = halb ? ZWISCHEN_Y + FACH_DICKE / 2 : fach.max[1];   // Hutboden bzw. Zwischenboden
    const setzen = (o, x, y, z, dreh = 0) => { if (o) { o.position.set(x, y, z); o.rotation.y = dreh; inhalt.add(o); } };
    const drehHelm = i => (i % 3 === 2 ? -0.28 : 0.24), stangeZ = -0.0116;
    /* Frei eingeteiltes Abteil sinnvoll bestücken (Maße in mm über dem Innenboden):
       Jacke an jede Stange mit genug Platz darunter (Größe nach Platz; Trennwand: je Seite eine schmale Jacke, links Straße, rechts Arbeit),
       Schuhe auf den Boden bzw. die unterste freie Ablage, Helm oben, Handschuhe auf eine weitere Ablage – nichts ragt in Jacken oder Böden. */
    const JACKE = 767, SCHUH = 180, HELM = 200, HAND = 110;   // Fallhöhe der Jacke ab Stangenmitte bzw. nötige Höhe über der Ablage
    function bestuecken(ab, i, x, art, versatz) {
      // Zubehör: Schuhboden ist eine weitere Ablage (Schuhe kommen darauf), die Trennwand teilt die Jacken wie eine Trennwand aus Blech
      const t = zb.schuhboden ? [...ab.teile, { art: 'boden', h: SCHUHBODEN, zub: true }].sort((p, q) => p.h - q.h) : ab.teile;
      const wd = ab.wand || (zb.trennwand && !halbIn(i) ? trennBereich(i) : null), saeume = [], w = ws[i];
      const geteilt = h => wd && h > wd.von - 20 && h < wd.bis + 60;
      t.forEach((st, k) => {
        if (st.art !== 'stange') return;
        const unter = t.slice(0, k).reverse().find(y => y.art === 'boden'), platz = st.h - (unter ? unter.h + INNEN.dicke / 2 : 0);
        const gr = platz >= 800 ? 1 : platz >= 700 ? 0.88 : 0; if (!gr) return;
        const y = innenY(st.h) - HAKEN_HOCH * gr;
        if (geteilt(st.h)) {
          const f = Math.min(1, (w / 2 - 0.03) / 0.24);
          for (const [s, farbe] of [[-1, 'dunkel'], [1, 'warn']]) { const j = jacke(B, farbe, w, s > 0, gr); if (j) { j.scale.x *= f; setzen(j, x + s * w / 4, y, stangeZ); } }
        } else setzen(jacke(B, (art + saeume.length) % 2 ? 'dunkel' : 'warn', w, art === 2, gr), x + versatz, y, stangeZ);
        saeume.push({ stange: st.h, saum: st.h - JACKE * gr });
      });
      // Ablagen: Innenboden und jeder Fachboden; frei = Höhe bis zum nächsten Teil darüber bzw. bis zum Saum einer Jacke
      const ablagen = [0, ...t.filter(y => y.art === 'boden').map(y => y.h + INNEN.dicke / 2)].map(h => {
        const naechsterBoden = t.find(y => y.art === 'boden' && y.h > h + 1)?.h ?? Infinity;
        const darueber = t.filter(y => y.h > h + 1).map(y => (y.art === 'boden' ? y.h - INNEN.dicke / 2 : y.h - 20));
        // Jacken, deren Stange im selben Fach hängt, begrenzen die Höhe bis zum Saum
        const saum = saeume.filter(j => j.stange > h && j.stange < naechsterBoden).map(j => j.saum);
        return { h, frei: Math.min(INNEN.hoehe, ...darueber, ...saum) - h, halb: !!(wd && wd.von < h + 150 && wd.bis > h), belegt: false };
      });
      const nimm = (min, vonOben, bis = Infinity) => { const l = (vonOben ? [...ablagen].reverse() : ablagen).find(a => !a.belegt && !a.halb && a.frei >= min && a.h < bis); if (l) l.belegt = true; return l; };
      const y = l => (l.h === 0 ? boden : innenY(l.h));
      const aufBoden = zb.schuhboden && ablagen.find(l => !l.belegt && Math.abs(l.h - (SCHUHBODEN + INNEN.dicke / 2)) < 1);
      if (aufBoden) aufBoden.belegt = true;
      const sch = aufBoden || nimm(SCHUH, false, 900); if (sch) setzen(schuhe(B), x, y(sch) + (sch.h === 0 && zb.schuhschale ? 0.004 : 0), 0.03, art === 1 ? -0.05 : 0.04);
      const oben = nimm(art === 1 ? HAND : HELM, true);
      if (oben) { if (art === 1) setzen(handschuhe(B), x, y(oben), 0.02, -0.15); else setzen(helm(B, i ? 1 : 0), x, y(oben), 0.03, drehHelm(i)); }
      const noch = nimm(art === 1 ? HELM : HAND, true);
      if (noch) { if (art === 1) setzen(helm(B, i + 1), x, y(noch), 0.03, drehHelm(i + 1)); else setzen(handschuhe(B), x, y(noch), 0.02, -0.15); }
    }
    for (let i = 0; i < n; i++) {
      const x = mitte(i), art = i % 3, versatz = art === 2 ? -0.014 : 0.014, w = ws[i];   // Bügelhaken neben dem mittleren Garderobenhaken
      if (frei) { bestuecken(frei[i], i, x, art, versatz);
      } else if (!halb) {
        if (zb.trennwand) {
          // Trennwand: links Straßen-, rechts Arbeitskleidung, je eine schmale Jacke
          const f = Math.min(1, (w / 2 - 0.03) / 0.24);
          for (const [sx2, farbe] of [[-1, 'dunkel'], [1, 'warn']]) { const j = jacke(B, farbe, w, sx2 > 0, 0.92); if (j) { j.scale.x *= f; setzen(j, x + sx2 * w / 4, stangeY - HAKEN_HOCH * 0.92, stangeZ); } }
        } else setzen(jacke(B, art === 1 ? 'dunkel' : 'warn', w, art === 2), x + versatz, stangeY - HAKEN_HOCH, stangeZ);
        setzen(schuhe(B), x, zb.schuhboden ? innenY(SCHUHBODEN + INNEN.dicke / 2) : boden + (zb.schuhschale ? 0.004 : 0), 0.03, art === 1 ? -0.05 : 0.04);
        if (art === 1) setzen(handschuhe(B), x, ablage, 0.02, -0.15); else setzen(helm(B, i ? 1 : 0), x, ablage, 0.03, drehHelm(i));
      } else {
        // zwei Fächer: Jacke eine Nummer kleiner abwechselnd oben und unten, dazu Helm, Handschuhe, Schuhe
        const gr = 0.88, j = jacke(B, art === 1 ? 'dunkel' : 'warn', w, art === 2, gr);
        setzen(j, x + versatz, stangeHalb[art === 1 ? 0 : 1] - HAKEN_HOCH * gr, stangeZ);
        if (art === 1) { setzen(helm(B, 0), x, ablage, 0.03, drehHelm(i)); } else setzen(schuhe(B), x, zb.schuhboden ? innenY(SCHUHBODEN + INNEN.dicke / 2) : boden + (zb.schuhschale ? 0.004 : 0), 0.03, 0.03);
      }
    }
    korpus.add(inhalt);
  }

  // Unterbau
  if (a.unterbau === 'sitzbank') {
    // Länger als eine Bank dehnen kann (Sonderausführung, z. B. 4 × 400 mm): mehrere gleich lange Bänke nebeneinander
    const grund = bank.max[0] - bank.min[0], stuecke = Math.max(1, Math.ceil((W - grund) * 1.02 / bank.spiel - 1e-9));
    const lang = W / stuecke, um = lang - grund;
    if (Math.abs(um) * 1.02 > bank.spiel) throw new Error('Diese Breite passt nicht zur Sitzbank.');
    for (let k = 0; k < stuecke; k++) root.add(teil(B, 'sitzbank', farbenUnterbau, { x: -W / 2 + lang * (k + 0.5), y: y0, um, symmetrisch: true }));
  } else if (a.unterbau === 'fuesse') {
    // Wie auf dem SCHÄFER-Foto „Füße, 3 Abteile“: schwarze, konisch zulaufende Vierkantfüße nur an den vier Ecken
    for (const x of [-W / 2 + FUSS.oben / 2, W / 2 - FUSS.oben / 2]) for (const z of [KORPUS_VORN - FUSS.oben / 2, KORPUS_HINTEN + FUSS.oben / 2]) root.add(fuss(farbenUnterbau, x, z));
  } else if (a.unterbau === 'sockel') {
    // Wie auf den SCHÄFER-Fotos „Sockel“: geschlossener schwarzer Kasten, vorn und seitlich bündig mit dem Korpus
    const tief = KORPUS_VORN - KORPUS_HINTEN, geo = new RoundedBoxGeometry(W, SOCKEL, tief, 2, 0.0015);
    const s = new THREE.Mesh(geo, material('unterbau', farbenUnterbau)); s.position.set(0, SOCKEL / 2, (KORPUS_VORN + KORPUS_HINTEN) / 2);
    s.castShadow = true; s.receiveShadow = true; s.userData.dispose = true; s.name = 'Sockel';
    root.add(s);
  }

  // Maße außen (für Zusammenfassung und Bemaßung): ohne geöffnete Türen und Beispielbestückung
  // Korpus-Außenmaße aus Seitenwänden und Unterbau – ohne Schlossknauf, Kabeltülle und Bestückung
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  // Schrägdach (Sonderausführung): fällt nach vorn ab, damit nichts auf dem Spind abgelegt wird
  const dachFarbe = a.zub?.dach || (sx.dach ? farben.gehaeuse : '');
  if (dachFarbe) {
    const vorn = 0.2478, hinten = -0.2522, hoch = DACH_HOEHE, form = new THREE.Shape();
    form.moveTo(vorn, 0); form.lineTo(hinten, 0); form.lineTo(hinten, hoch); form.closePath();
    const geo = new THREE.ExtrudeGeometry(form, { depth: W, bevelEnabled: false }); geo.rotateY(-Math.PI / 2); geo.translate(W / 2, 0, 0);   // Form liegt in (z, y), Breite entlang x
    const d = new THREE.Mesh(geo, material('gehaeuse', { ...farben, gehaeuse: dachFarbe })); d.name = 'Schrägdach'; d.position.y = y0 + B.extras.korpusHoehe; d.castShadow = true; d.receiveShadow = true; d.userData.dispose = true;
    root.add(d);
  }
  root.traverse(o => { if (/^(seite-|sitzbank|fuss|sockel|Sockel|Schrägdach)/.test(o.name)) box.expandByObject(o); });
  root.userData.dims = { w: Math.round(W * 1000), h: Math.round(box.max.y * 1000), d: Math.round((box.max.z - box.min.z) * 1000) };
  const fb = boxVorn => Math.round(boxVorn * 10000) / 10000;
  root.userData.mass = {
    abteil: breiten[0], abteilRechts: breiten[n - 1], korpus: 1750, unterbau: Math.round(y0 * 1000), name: { fuesse: 'Füße', sockel: 'Sockel', sitzbank: 'Sitzbank' }[a.unterbau] || '',
    hinten: fb(box.min.z), vorn: fb(box.max.z), korpusVorn: 0.2478,
    bank: a.unterbau === 'sitzbank' ? { hoehe: Math.round((y0 + bank.max[1]) * 1000), von: 0.2478, tiefe: Math.round((bank.max[2] - 0.2478) * 1000) } : null,
    // lichte Höhen: Bodenblech, Unter-/Oberkante Fachboden, Deckelblech (frei eingeteilt: Fächer zwischen den Böden im ersten Abteil)
    faecher: (frei ? lichteFaecher(frei[0].teile, innenY, FACH_DICKE) : halb ? [['Fach unten', 0.0698, ZWISCHEN_Y - FACH_DICKE / 2], ['Fach oben', ZWISCHEN_Y + FACH_DICKE / 2, 1.75]] : [['Fachhöhe', 0.0698, fach.min[1]], ['Hutfach', fach.max[1], 1.75]]).map(([name, von, bis]) => ({ name, von: y0 + von, bis: y0 + bis })),
    tueren: (() => { const { tv: t, lagen: l } = tuerVon(n - 1); return l.map(x => ({ von: y0 + x.y - t.hoehe / 2, bis: y0 + x.y + t.hoehe / 2 })); })(),
  };
  root.userData.anims = anims; root.userData.hotspots = hotspots;
  const lagen = tuerVon(1).lagen;
  // Innenansicht aus der Richtung der offenen Türen (100°, Band rechts): sie stehen als schmale Kanten und verdecken kein Abteil
  root.userData.views = [{ id: 'innen', name: 'Innenraum', open: true, dir: [0.05 * richtung, 0.1, 1] },
    // Ansichten nur für die Bildermappe
    { id: 'offen', name: 'Perspektive offen', open: true, dir: [-0.42 * richtung, 0.2, 1] },
    { id: 'schloss', name: 'Schloss', target: [mitte(1) - tv.mitteX + (tv.schloss ? tv.schloss[0] : 0), y0 + lagen.at(-1).y, 0.25], span: 0.42, dir: [0.55, 0.16, 1] },
    { id: 'ablage', name: 'Innenraum nah', open: true, target: [mitte(1), y0 + (halb ? 1.0 : 1.28), 0.02], span: 0.86, dir: [0.02 * richtung, 0.08, 1] },
  ];
  root.userData.masse = { breite: root.userData.dims.w, hoehe: root.userData.dims.h, tiefe: root.userData.dims.d };
  return root;
}
/** Fächer zwischen den Böden eines frei eingeteilten Abteils: [[Name, von, bis]] in Metern über Korpusunterkante */
function lichteFaecher(teile, innenY, dicke) {
  const grenzen = [0.0698, ...teile.filter(t => t.art === 'boden').flatMap(t => [innenY(t.h) - dicke / 2, innenY(t.h) + dicke / 2]), 1.75];
  const out = [];
  for (let k = 0; k < grenzen.length; k += 2) out.push([`Fach ${out.length + 1}`, grenzen[k], grenzen[k + 1]]);
  return out.length > 1 ? out : [['Innenhöhe', grenzen[0], grenzen[1]]];
}
