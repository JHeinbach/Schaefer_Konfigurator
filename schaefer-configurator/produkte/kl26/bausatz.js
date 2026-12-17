/* =====================================================================
   Kleiderspind KL26 – 3D-Aufbau aus dem CAD-Bausatz
   ---------------------------------------------------------------------
   modelle/bausatz.glb enthält echte CAD-Teile: Abteilstücke von Boden, Deckel und Rückwand, Seiten- und Mittelwände,
   Innenleben, Schloss und die Eigenschaften der vier Türgrößen (tuer-300 …: Breite, Band, Schlosslage; ihre Form liegt in
   tuer-*.glb). aufbauen() setzt daraus jede Ausführung zusammen.
   Verbreitert wird nur an den im Bausatz hinterlegten Ebenen (dort ist das Blech eben) – Löcher und Kanten bleiben maßhaltig.
   Weitere Modelle: unterbau.glb (Sitzbank, Fuß, Sockel), tuer-*.glb (Türlüftungen), inhalt.glb und ablage.glb (Beispielbestückung).
   Jedes Teil lässt sich im Admin-Bereich unter „Bauteile“ einzeln herunterladen und geändert wieder einsetzen. Deshalb gehört
   sichtbare Form in eine GLB und nicht hierher, und Maße kommen nach Möglichkeit aus den Eigenschaften des Teils (extras).

   Festlegungen
   - Türlüftung (Merkmal „tuermuster“): die drei SCHÄFER-Motive S-Lochung, Kiemen und gelocht als eigene Dateien, vorab
     erzeugt mit runden Löchern statt der Vielecke aus dem CAD. Die S-Lochung lädt mit dem Bausatz, musterLaden() holt die übrigen nach.
   - Unterbau schwarz (RAL 9005). Füße und Sockel nach den Fotos von Philipp Meyer (14.12.2026), abgemessen am CAD-Lochraster
     der Blende (15 mm): gerader Vierkantfuß 40 × 40 mm mit Platte 80 × 80 × 5 mm, zusammen 100 mm hoch, nur an den vier
     Ecken; Sockel 50 mm hoch, geschlossen und bündig mit dem Korpus. Bis Zeichnungen vorliegen, auf etwa ±2 mm genau.
   - Tür: Drehachse ist der feststehende Scharnierbolzen aus dem CAD (SCHARNIER). Öffnungswinkel 100° (Hersteller 100–110°);
     hängen zwei gegenläufige Türen an derselben Mittelwand, höchstens 90° – sonst schwenken ihre freien Kanten ineinander.
   - Schloss (Merkmal „schloss“): DV = Drehverschluss aus dem CAD („KL BA26 SPS Drehverschluss“); ZS = Zylinderschloss mit
     steckendem Schlüssel nach dem SCHÄFER-Foto, Kopf passend zum CAD-Türloch, übrige Maße GESCHÄTZT (zylinderschloss()).
   - Produktgruppen (spind-innen.js): KL26-G = zwei Türen übereinander (CAD-Türen „halb“, jede mit eigenem Schloss).
     KL26-SW, -W4FB, -W8FB = Doppel-Abteile aus je zwei Abteilen à 300 mm: die Türen schlagen zueinander und treffen sich
     mit 3 mm Fuge ohne Steg. Dafür sind beide Türen um die halbe Stegbreite verbreitert (je zur Hälfte an einem ebenen Streifen an der
     Band- und an der Schließseite: das Lochfeld bleibt am Stück und mittig, Schloss und Bodenblende-Lochung rücken mit), die Mittelwand des Paares sitzt zurückgesetzt hinter den Türen. Rechte Tür = CAD-Tür mit dem
     Schloss an der Fuge; linke Tür gespiegelt, ohne Schloss und Schlossloch (tuer-…-ohne.glb, lädt nur für Doppel-Abteile),
     mit einer Anschlaglasche hinter der rechten. Zwischen zwei Paaren bleibt der normale Mittelwand-Steg.
     W4FB/W8FB: 4 Fachböden in den CAD-Schlitzen 308/643/978/1369 mm, der oberste fluchtet mit dem Hutboden.
   - Sonderwunsch (spind-innen.js): frei eingeteiltes Innenleben je Abteil (eigene Türen, Fachböden, Kleiderstangen),
     Trennwand transluzent 1210 × 300 mm zum Einhängen an der Kleiderstange, Schrägdach 26° (H 230 mm) in Korpusfarbe.
   - Zubehör zum Dazukaufen (spind-zubehoer.js) erscheint bewusst nicht in 3D.
   - userData.detail markiert Innenleben und Kleinteile; der vereinfachte 3D-Download der Oberfläche lässt sie weg.
   Inhalt
     1. Bausatz laden, Türmuster nachladen  2. Werkstoffe (Pulverbeschichtung nach RAL, verzinkt, Buche)
     3. Teile platzieren und dehnen  4. Beispielbestückung (Jacke auf Bügel, Helm, Arbeitsschuhe, Handschuhe, Ablage)
     5. Aufbau: auswahlAus(werte), Sonderteile (Lasche, Scharnierbolzen, Zylinderschloss) und
        aufbauen(B, auswahl) → THREE.Group mit Türbewegungen (userData.anims), Maßen (userData.dims, .mass) und Ansichten (.views)
   ===================================================================== */
/* Geladen von aufbau.js dieses Pakets (laden, vorbereiten, bereit, vorabLaden, aufbauen). Einheiten in dieser Datei: Meter (wie die GLB),
   Maße in Texten und Konstantennamen mit „mm“ in Millimetern. Werte mit „GESCHÄTZT“ sind Annahmen ohne Zeichnung. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fensterAusschneiden, lochblech, lochspalten } from './sockellueftung.js';
import { powder, woodMaterial, M, defineMaterials } from 'konfigurator/kit';
import { INNEN, innenAusKurz, standardInnen, abteilArt, bandSeite, istDoppel, tuerWinkel } from './spind-innen.js';

/* ---------- 1. Bausatz laden, Türmuster nachladen ---------- */
/** Datei dieses Pakets (Adresse neben diesem Modul) */
const datei = pfad => new URL(pfad, import.meta.url).href;
const URL_BAUSATZ = datei('modelle/bausatz.glb');
const URL_INHALT = datei('modelle/inhalt.glb');   // Beispielbestückung: Poly Haven (CC0) und eigene Modelle
const URL_UNTERBAU = datei('modelle/unterbau.glb');
const URL_ABLAGE = datei('modelle/ablage.glb');   // eigene Modelle für die Ablage auf den Fachböden
/** Türlüftungen: Wert des Merkmals „tuermuster“ → Datei (S-Lochung steckt im Bausatz) */
const TUERMUSTER = { 's-lochung': datei('modelle/tuer-s-lochung.glb'), kiemen: datei('modelle/tuer-kiemen.glb'), lochung: datei('modelle/tuer-lochung.glb') };
/** Türen ohne Schloss und Schlossloch (linke Tür der Doppel-Abteile, nur 300 mm): Muster → Datei */
const TUERMUSTER_OHNE = { 's-lochung': datei('modelle/tuer-s-lochung-ohne.glb'), kiemen: datei('modelle/tuer-kiemen-ohne.glb'), lochung: datei('modelle/tuer-lochung-ohne.glb') };
let laden = null;
// Jeder Knoten auf oberster Ebene einer GLB wird ein Bausatzteil (Name = Knotenname); extras aus Blender stehen in userData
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
    teileAus(unterbau.scene, out.teile);   // Sitzbank, Fuß, Sockel
    teileAus(lochung.scene, out.teile);    // Standardtür mit runden Löchern
    out.loader = loader; out.muster['s-lochung'] = Promise.resolve(true);
    // Bodenblende: feste Lochung herausschneiden, aufbauen() setzt je Abteil eine mittige ein
    for (const n of ['boden-links', 'boden-mitte', 'boden-rechts']) out.teile[n].liste[0] = { ...out.teile[n].liste[0], geo: fensterAusschneiden(out.teile[n].liste[0].geo) };
    // Beispielbestückung erst nach dem Spind laden – sie darf das erste Bild nicht aufhalten
    out.inhaltLaden = () => out.inhaltVersprechen ||= Promise.all([loader.loadAsync(URL_INHALT),
      loader.loadAsync(URL_ABLAGE).catch(e => { console.warn('Ablage der Fachböden nicht geladen', e); return null; })]).then(([inh, ablage]) => {
      const alle = {};
      for (const node of [...inh.scene.children, ...(ablage ? ablage.scene.children : [])]) {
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
    ohne = auch die Türen ohne Schloss (Doppel-Abteile); fehlen sie, bekommt die linke Tür die normale Tür ohne Schloss.
    @param {any} B geladener Bausatz @param {string} muster Wert des Merkmals „tuermuster“ @param {boolean} [ohne]
    @returns {Promise<boolean>} true, wenn bereit */
// Türmuster nachladen (Promise<boolean>); ohne = auch die Türen ohne Schloss für Doppel-Abteile. Fehler → false, beim nächsten Mal neu.
export function musterLaden(B, muster, ohne = false) {
  const nachladen = (url, schluessel) => {
    if (!url) return Promise.resolve(true);
    B.muster[schluessel] ||= B.loader.loadAsync(url).then(g => { teileAus(g.scene, B.teile); return true; })
      .catch(e => { delete B.muster[schluessel]; console.warn('Türmuster nicht geladen', schluessel, e); return false; });
    return B.muster[schluessel];
  };
  const m = muster in TUERMUSTER ? muster : 's-lochung';
  return Promise.all([nachladen(TUERMUSTER[m], m), ohne ? nachladen(TUERMUSTER_OHNE[m], m + '-ohne') : true]).then(r => r.every(Boolean));
}
/** Ist das Muster schon geladen? (Vorschau baut nur mit geladenen Türen) */
export const musterBereit = (B, muster, ohne = false) => {
  const m = muster in TUERMUSTER ? muster : 's-lochung';
  return !!B.teile[`tuer-${m}-300`] && (!ohne || !!B.teile[`tuer-${m}-300-ohne`]);
};

/* ---------- 2. Werkstoffe ---------- */
/* Buchenleisten der Sitzbank: lackierte Buche aus texturen/buche-*.webp (Maserung aus Poly Haven „white_maple_veneer“, CC0),
   Kachel 1 m × 1 m, Faser entlang der Leiste; scheitert das Anlegen, bleibt das gerechnete Holz aus konfigurator/kit */
let bucheMat = null;
// Material „Buche lackiert“ einmal anlegen (Texturbilder), sonst gerechnetes Holz aus dem Kit
const holz = () => {
  if (bucheMat) return bucheMat;
  // Texturen der Buche: Farbe (sRGB), Normalen (Stärke 0,6), Rauheit; Anisotropie 8
  const lade = (f, farbe) => { const t = new THREE.TextureLoader().load(datei(`texturen/${f}.webp`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (farbe) t.colorSpace = THREE.SRGBColorSpace; return t; };
  try {
    bucheMat = new THREE.MeshPhysicalMaterial({ name: 'Buche lackiert', map: lade('buche-farbe', true), normalMap: lade('buche-normal'), normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: lade('buche-rau'), roughness: 0.85, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  } catch { bucheMat = woodMaterial('buche'); }
  return bucheMat;
};
// Werkstoffname aus der GLB (gehaeuse, tuer, unterbau, stange, zink, buche …) → Material mit den gewählten Farben
function material(name, farben) {
  defineMaterials();
  switch (name) {
    case 'gehaeuse': return powder(farben.gehaeuse);
    case 'tuer': return powder(farben.tuer);
    case 'unterbau': return powder('9005');   // Füße, Sockel und Sitzbank immer schwarz
    case 'stange': return powder('9005');   // Kleiderstange immer schwarz
    case 'zink': return verzinkt();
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
    uv[i * 2] = x; uv[i * 2 + 1] = (oben ? z : y) + 0.37;   // Meter: Kachel 1 m, Faser entlang x
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.userData.holzUV = true;
  return geo;
}

/* Fachböden, Hutboden und Kleiderhaken: pulverbeschichtet in Gehäusefarbe, nicht verzinkt; Kleiderstange schwarz */
const FACHBODEN = 'gehaeuse';
/* Bandverzinkter Stahl (Kleinteile): neutral silbergrau, seidenmatt, mit feinen Zinkblumen (Zellen 1–3 cm,
   leicht unterschiedlich hell und glänzend) – wie auf den Fotos der verzinkten Böden (Schäfer Shop Select 137015B) */
let verzinktMat = null;
// Material „Stahl bandverzinkt“ mit Zinkblumen (eigener Shader-Zusatz), einmal angelegt
function verzinkt() {
  if (verzinktMat) return verzinktMat;
  // Zinkblumen: Zellen mit Frequenz 55 je m (≈ 1,8 cm), Helligkeit ±4,5 %, Rauheit ±0,08 (0,2–0,8)
  const m = new THREE.MeshStandardMaterial({ name: 'Stahl bandverzinkt', color: '#C3C5C6', metalness: 0.45, roughness: 0.46, envMapIntensity: 0.75 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vZW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vZW;
      vec3 zh(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float zelle(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 9.0; float id = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 o = vec3(float(x), float(y), float(z)), h = zh(i + o); float e = length(o + h - f); if (e < d) { d = e; id = h.x; } }
        return id; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float zb = zelle(vZW * 55.0); diffuseColor.rgb *= 0.955 + 0.09 * zb;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (zelle(vZW * 55.0 + 3.1) - 0.5) * 0.16, 0.2, 0.8);`);
  };
  m.customProgramCacheKey = () => 'verzinkt-zinkblumen';
  return (verzinktMat = m);
}

/* ---------- 3. Teile platzieren und dehnen ---------- */
// Geometrie an einer Ebene dehnen: Eckpunkte jenseits der Ebene verschieben (Ebene liegt in einem ebenen Bereich)
const gedehnt = new Map();
// Geometrie an einer Ebene (x in m) dehnen: Punkte rechts davon um rechts, links davon um −links; Ergebnis gemerkt
function dehnen(geo, ebene, links, rechts, key) {
  const k = key + '|' + links + '|' + rechts;
  if (gedehnt.has(k)) return gedehnt.get(k);
  const g = geo.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x + (x > ebene ? rechts : -links)); }
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gedehnt.set(k, g); return g;
}
// Mesh aus einem Bausatzeintrag; Buche bekommt Texturkoordinaten in Metern (holzUV)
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

/* ---------- 4. Beispielbestückung ----------
   Teile aus inhalt.glb und ablage.glb (inhaltLaden). Arbeitshandschuhe: echter Scan (Poly Haven, CC0). Arbeitsjacke auf
   Kleiderbügel (Stoffsimulation), Schutzhelm und Arbeitsschuhe: eigene Modelle. Bei zwei Fächern eine Nummer kleiner. */
// Kopie eines Modells der Beispielbestückung mit Schatten
function klon(node) { const c = node.clone(true); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return c; }
/** Arbeitsschuhe als Paar, Spitzen nach vorn, auf dem Boden des Abteils */
function schuhe(B) { const q = B.inhalt && B.inhalt.schuhe; if (!q) return null; const g = klon(q); g.name = 'Arbeitsschuhe'; g.position.set(0, 0, 0); return g; }
/** Handschuhpaar flach abgelegt, Mitte auf (0, 0, 0) */
function handschuhe(B) {
  const q = B.inhalt && B.inhalt.handschuhe; if (!q) return null;
  const s = klon(q), g = new THREE.Group(); g.name = 'Arbeitshandschuhe'; g.add(s);
  const bx = new THREE.Box3().setFromObject(s), c = bx.getCenter(new THREE.Vector3());
  s.position.sub(new THREE.Vector3(c.x, bx.min.y, c.z));
  // Handschuhe auf höchstens 20 cm Breite verkleinern
  const sz = bx.getSize(new THREE.Vector3()), f = Math.min(1, 0.2 / Math.max(sz.x, 0.001));
  g.scale.setScalar(f);
  return g;
}
// Helme abwechselnd weiß und gelb (Hex)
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
/* Bügelhaken um die Kleiderstange. Die CAD-Stange ist ein stehendes Ovalrohr 30 × 15 mm (oben Halbrund, Radius 7,5 mm).
   Der Haken steht quer zur Stange wie ein drehbarer Drahthaken: vorn hoch, im Bogen über die Stange (die Innenseite liegt
   oben auf) und hinten ein Stück herunter. Draht Ø 3,4 mm, Bogen Radius 9,5 mm (Mittellinie). Er bleibt in Originalgröße,
   auch wenn die Jacke kleiner gesetzt wird. Nullpunkt = Nacken des Bügels; Stange: Mitte z = 0, Oberkante HAKEN_HOCH darüber. */
const HAKEN_HOCH = 0.075, STANGE_RUND = 0.0075;
let hakenGeo = null;
// Drahthaken des Kleiderbügels als Rohr entlang einer Kurve (Maße siehe Kommentar oben)
function buegelhaken() {
  if (!hakenGeo) {
    const r = 0.0095, cy = HAKEN_HOCH - STANGE_RUND, p = [[0.002, 0], [0.02, 0.0004], [0.033, 0.0028], [0.042, 0.0072], [cy - 0.012, r], [cy - 0.004, r]];
    for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI; p.push([cy + Math.sin(a) * r, Math.cos(a) * r]); }
    p.push([cy - 0.006, -r], [cy - 0.012, -r + 0.0006], [cy - 0.0155, -r + 0.0022]);
    const kurve = new THREE.CatmullRomCurve3(p.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
    hakenGeo = new THREE.TubeGeometry(kurve, 72, 0.0017, 10, false); hakenGeo.userData.shared = true;
  }
  const m = new THREE.Mesh(hakenGeo, M.steel); m.name = 'Bügelhaken'; m.castShadow = true;
  return m;
}
const buegelMat = new THREE.MeshStandardMaterial({ name: 'Kleiderbügel', color: '#1C1E21', roughness: 0.55 });
/** Arbeitsjacke auf dem Kleiderbügel mit Haken; Nullpunkt = Nacken, die Stange liegt mit ihrer Oberkante HAKEN_HOCH darüber */
function jacke(B, art, w, gespiegelt, groesse = 1) {
  const q = B.inhalt && B.inhalt['jacke-' + art]; if (!q) return null;
  const g = new THREE.Group(); g.name = 'Arbeitsjacke';
  const k = new THREE.Group(); k.scale.set((gespiegelt ? -1 : 1) * groesse, groesse, groesse); g.add(k, buegelhaken());
  for (const n of [q, B.inhalt.buegel]) if (n) { const c = klon(n); c.position.set(0, 0, 0); if (n !== q) c.traverse(o => { if (o.isMesh) o.material = buegelMat; }); k.add(c); }
  return g;
}

/* Ablage auf Fachböden (ablage.glb): Kleidungsstapel, Handtücher, Brotdose mit Thermoskanne; Nullpunkt = Mitte unten */
function ablageTeil(B, name) { const q = B.inhalt && B.inhalt[name]; if (!q) return null; const g = klon(q); g.name = name; g.position.set(0, 0, 0); return g; }
// Beispiele für freie Fachböden: [Teil aus ablage.glb, benötigte Höhe in mm]; der Reihe nach, bis eines ins Fach passt
/** Teile für freie Fächer in wechselnder Reihenfolge: [Name, nötige Höhe über der Ablage in mm] */
const ABLAGE = [['stapel-arbeit', 120], ['handtuecher', 100], ['pause', 245], ['stapel-dunkel', 120]];

/* ---------- 5. Aufbau ---------- */
/** Merkmale des Produkts „kl26“ → Auswahl für aufbauen(); w._innen = frei eingeteiltes Innenleben (Kurzform) */
export const auswahlAus = (w = {}, inhalt = false) => {
  const gruppe = String(w.produktgruppe || (w.fachhoehe === 'halb' ? 'kl26-g' : 'kl26'));
  const fach = w.fachhoehe === 'halb' ? 'halb' : 'durchgehend';
  let innen = w._innen ? innenAusKurz(w._innen) : null;
  // Sonderausführung: die Abteile der Einteilung zählen (auf Anfrage 1–6), sonst das Merkmal (2–4)
  const anzahl = innen ? innen.abteile.length : Math.min(4, Math.max(2, Number(w['anzahl-abteile']) || 3));
  // Fachböden der Produktgruppe (W4FB, W8FB): Standard-Einteilung als frei eingeteiltes Innenleben aufbauen
  if (!innen && Array.from({ length: anzahl }, (_, i) => abteilArt(gruppe, i)).includes('faecher')) innen = standardInnen(anzahl, fach, gruppe);
  return {
    gruppe, schloss: w.schloss === 'zs' ? 'zs' : 'dv',
    breite: w.abteilbreite === '400' ? 400 : 300, anzahl,
    unterbau: ['bodenstehend', 'fuesse', 'sockel', 'sitzbank'].includes(w.unterbau) ? w.unterbau : 'bodenstehend',
    muster: w.tuermuster in TUERMUSTER ? w.tuermuster : 's-lochung',
    fach: w.fachhoehe === 'halb' ? 'halb' : 'durchgehend',
    gehaeuse: w.gehaeusefarbe || '7035', tuer: w.tuerfarbe || '7035', inhalt,
    innen,
  };
};
/** Merkmal „unterbau“ → Teil aus unterbau.glb. Nullpunkt = Korpusunterkante; wie weit es nach unten reicht, hebt den Korpus an */
const UNTERBAU_TEIL = { fuesse: 'fuss', sockel: 'sockel', sitzbank: 'sitzbank' };
const TREFFER = new THREE.MeshBasicMaterial({ name: 'Trefferkörper', visible: false });
const DACH_HOEHE = 0.23;   // Schrägdachaufsatz: H 230 mm, 26° (Schäfer Shop)
/* Trennwand transluzent (C+P): Kunststoffplatte 1210 × 300 mm, Stärke geschätzt 3 mm */
const WAND_MAT = new THREE.MeshPhysicalMaterial({ name: 'Trennwand Kunststoff transluzent', color: '#D5E2E8', roughness: 0.3, transmission: 0, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
// in m relativ zur Mitte des Korpus (Tiefe also 500 mm)
const KORPUS_VORN = 0.2478, KORPUS_HINTEN = -0.2522;   // Vorder- und Rückfläche des Korpus (CAD)
/* Doppel-Abteil: Fuge zwischen den zueinanderschlagenden Türen (Vorbilder 2–4 mm) und Rücksprung der Mittelwand im Paar
   (CAD: Mittelwand-Front 246,2 mm, Türrückseite 228,3 mm). 32 mm zurück → 14 mm Luft hinter den Türen: Platz für die
   Anschlaglasche der linken Tür und den Riegel der rechten, der hinter die Lasche greift (GESCHÄTZT, ohne Zeichnung) */
const MITTELFUGE = 0.003, MITTELWAND_ZURUECK = 0.032;
/** Tür im Doppel-Abteil verbreitern, Lüftungsfeld bleibt mittig: Die Tür wird an zwei ebenen, eckenfreien Streifen gedehnt,
    je um die halbe Verbreiterung – an der Bandseite zwischen Bandkante und Lochfeld (CAD: Feld ab x −42 mm, Rückkante des
    Bandfalzes bei −34 mm) und an der Schließseite zwischen Schließkante und Schlossloch (Schloss bei −220 mm, Loch Ø 22 mm).
    Lochfeld und Schloss rücken so um die halbe, die Schließkante um die ganze Verbreiterung: das Feld hat links und rechts
    wieder gleich viel Rand (CAD-Tür 300: 41,8 / 42,2 mm). Ein Schnitt durch das Lochfeld selbst ginge nicht – er risse die
    Lochspalten auseinander. Die Streifen werden je Türvariante aus den Ecken gesucht (größte Lücke im Suchbereich) */
const TUER_STREIFEN = { band: [-0.041, -0.026], schloss: [-0.241, -0.229] };
// x-Lage eines ebenen Streifens ohne Ecken zwischen von und bis (größte Lücke), dort wird die Tür gedehnt
function streifen(geo, [von, bis]) {
  const p = geo.attributes.position, xs = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x > von && x < bis) xs.push(x); }
  xs.sort((a, b) => a - b);
  let best = [von, von];
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > best[1] - best[0]) best = [xs[i - 1], xs[i]];
  return { x: (best[0] + best[1]) / 2, breit: best[1] - best[0] };
}
// Dehn-Ebenen einer Tür an Band- und Schließseite (x in m); schloss = null, wenn dort kein freier Streifen ist (dann rückt das Feld ganz mit)
function tuerEbenen(geo) {
  if (!geo.userData.ebenen) {
    const band = streifen(geo, TUER_STREIFEN.band), schloss = streifen(geo, TUER_STREIFEN.schloss);
    // ohne freien Streifen an der Schließseite: alles an der Bandseite dehnen (Feld rückt dann ganz mit)
    if (schloss.breit < 0.0005) console.warn('Tür ohne freien Streifen an der Schließseite – Lochfeld nicht mittig', geo.uuid);
    geo.userData.ebenen = { band: band.x, schloss: schloss.breit < 0.0005 ? null : schloss.x };
  }
  return geo.userData.ebenen;
}
/** Wie weit Lochfeld und Schloss beim Verbreitern um „um“ zur Schließkante rücken (halbe Verbreiterung, ohne Streifen die ganze) */
const feldVersatz = (geo, um) => (tuerEbenen(geo).schloss === null ? um : um / 2);
/** Mittelwand im Paar: vordere Hälfte (ab der Mitte) um „um“ stauchen – die Rückkante bleibt bündig mit der Rückwand,
    die Front sitzt hinter den Türen; Schlitze verschieben sich dabei vorn um höchstens „um“ */
const gestaucht = new Map();
// Mittelwand vorn um „um“ m zurücksetzen (nur die vorderen Punkte), Ergebnis gemerkt
function vorneStauchen(geo, um) {
  if (gestaucht.has(geo)) return gestaucht.get(geo);
  const g = geo.clone(), p = g.attributes.position;
  let vorn = -Infinity; for (let i = 0; i < p.count; i++) vorn = Math.max(vorn, p.getZ(i));
  const z0 = 0, k = (vorn - um - z0) / (vorn - z0);
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > z0) p.setZ(i, z0 + (z - z0) * k); }
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gestaucht.set(geo, g); return g;
}
/* Anschlaglasche der linken Tür im Doppel-Abteil: ein Blechstreifen innen an der Schließkante des
   Standflügels, der über die Fuge hinter die rechte Tür (Gangflügel) greift. Solange die rechte Tür zu ist, hält er die linke
   zurück – sie kann erst aufgehen, wenn die rechte offen ist; beim Schließen umgekehrt. Der Riegel der rechten Tür greift
   hinter die Lasche. Von außen unsichtbar (die Fuge bleibt wie auf dem Select-Foto). Maße GESCHÄTZT bis eine Zeichnung
   vorliegt: Blech 1,5 mm in Türfarbe, 20 mm auf der eigenen Tür, 15 mm hinter der rechten, oben und unten 45 mm kürzer
   als das Türblatt; liegt in der Luft zwischen Türrückseite und zurückgesetzter Mittelwand (MITTELWAND_ZURUECK). */
// in m: eigen = Breite auf der eigenen Tür, ueber = hinter der rechten, dicke Blech, kuerzer = oben und unten kürzer, luft = Abstand zur Tür
const LASCHE = { eigen: 0.02, ueber: 0.015, dicke: 0.0015, kuerzer: 0.045, luft: 0.0003 };
// Anschlaglasche hinter der Fuge eines Doppel-Abteils (Maße LASCHE)
function anschlagLasche(kante, hoehe, mat) {
  const breit = LASCHE.eigen + MITTELFUGE + LASCHE.ueber;
  const geo = new RoundedBoxGeometry(breit, hoehe - 2 * LASCHE.kuerzer, LASCHE.dicke, 2, LASCHE.dicke * 0.45);
  const m = new THREE.Mesh(geo, mat); m.name = 'anschlaglasche';
  m.position.set(kante - LASCHE.eigen + breit / 2, 0, -LASCHE.luft - LASCHE.dicke / 2);
  m.castShadow = true; m.receiveShadow = true; m.userData.dispose = true;
  return m;
}
/** Fachboden im Doppel-Abteil vorn kürzen, bis er bündig mit der zurückgesetzten Mittelwand ist (stand
    sonst 4 mm über): nur die Ecken der vorderen Kantung (letzte 30 mm) rücken nach hinten, die Kantung behält ihre Form */
const gekuerzt = new Map();
// Fachboden vorn kürzen (nur die Ecken der vorderen Kantung rücken nach hinten), Ergebnis gemerkt
function vorneKuerzen(geo, um) {
  const k = geo.uuid + '|' + um.toFixed(5);
  if (gekuerzt.has(k)) return gekuerzt.get(k);
  const g = geo.clone(), p = g.attributes.position;
  let vorn = -Infinity; for (let i = 0; i < p.count; i++) vorn = Math.max(vorn, p.getZ(i));
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > vorn - 0.03) p.setZ(i, p.getZ(i) - um);
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gekuerzt.set(k, g); return g;
}
const gedehntTuer = new Map();
// Tür im Doppel-Abteil um „um“ m verbreitern, je zur Hälfte an Band- und Schließseite (Lochfeld bleibt mittig)
function tuerVerbreitern(flaeche, name, um) {
  flaeche.children.forEach((m, k) => {
    if (!m.isMesh) return;
    const key = `${name}#${k}|${um}`;
    if (!gedehntTuer.has(key)) {
      const { band, schloss } = tuerEbenen(m.geometry), feld = feldVersatz(m.geometry, um);
      const g = m.geometry.clone(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < band) p.setX(i, x - (schloss !== null && x < schloss ? um : feld)); }
      p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true; g.userData.ebenen = m.geometry.userData.ebenen;
      gedehntTuer.set(key, g);
    }
    m.geometry = gedehntTuer.get(key);
  });
}
/* Scharnier (CAD): Tür, Deckel und Boden haben je eine Bohrung für einen Bolzen, um den die Tür dreht – Tür Ø 9 mm
   (11 mm von der Bandkante, 11,5 mm vor der Türrückseite), Deckel unten und Boden oben Ø 6,2 mm genau darüber bzw. darunter
   (Teile 21001348, 21001337, 21001675). Der Bolzen steht fest im Korpus, die Tür dreht darum – nicht um ihre Vorderkante,
   sonst schwenkt sie zu weit vor den Korpus. Bolzen Ø 6 mm verzinkt mit Gleitscheibe in der 3-mm-Fuge –
   Bolzenlänge und Scheibe GESCHÄTZT (nicht im CAD). */
// in m: einzug = Abstand der Achse von der Türkante, tiefe = Lage hinter der Front, r = Bolzenradius 3 mm, inTuer/inKorpus = Länge je Seite
const SCHARNIER = { einzug: 0.011, tiefe: 0.0115, r: 0.003, inTuer: 0.012, inKorpus: 0.012 };
let bolzenGeo = null;
/** Feststehender Scharnierbolzen an der Kante einer Tür: y = Türkante, richtung +1 nach oben (in den Deckel), −1 nach unten */
function scharnierbolzen(x, y, z, richtung) {
  bolzenGeo ||= {
    bolzen: new THREE.CylinderGeometry(SCHARNIER.r, SCHARNIER.r, SCHARNIER.inTuer + SCHARNIER.inKorpus, 20),
    scheibe: new THREE.CylinderGeometry(0.0055, 0.0055, 0.001, 24),
  };
  for (const g of Object.values(bolzenGeo)) g.userData.shared = true;
  const g = new THREE.Group(); g.name = 'Scharnierbolzen'; g.position.set(x, y, z);
  const b = new THREE.Mesh(bolzenGeo.bolzen, M.zinc); b.position.y = richtung * (SCHARNIER.inKorpus - SCHARNIER.inTuer) / 2;
  const sch = new THREE.Mesh(bolzenGeo.scheibe, M.plasticBlack); sch.position.y = richtung * 0.0012;
  for (const m of [b, sch]) { m.castShadow = true; m.receiveShadow = true; m.userData.detail = true; g.add(m); }
  return g;
}
/* Zylinderschloss (ZS) – Bauform wie das SCHÄFER-Produktfoto (Hebelschloss mit verchromtem Kopf, steckender Schlüssel); die Maße
   des Kopfes ergeben sich aus dem Türloch im CAD (Ø 22 mm mit zwei Abflachungen auf 19,2 mm), alles andere GESCHÄTZT nach
   üblichen Möbel-Hebelschlössern, bis ein CAD vorliegt:
     außen  Kopf Ø 28 mm, 4,5 mm hoch, gedreht: Fase zur Tür, gerundete Schulter, leicht gewölbte Stirn, Ringfuge zum Kern;
            Kern Ø 14 mm mit Schlüsselkanal (Profil mit Längsrillen, 7,5 mm hoch), dahinter dunkel; Schlüssel aus Neusilber steckt
            senkrecht (Schaft mit Anschlag, Reide 22 × 19 mm mit Loch Ø 4 mm, Kanten gerundet)
     innen  Gewindekörper Ø 22 mm mit Abflachungen, Sechskantmutter SW 27 an der Türfront, Vierkant 6 mm mit Mutter, Riegel
            40 × 18 × 2,5 mm mit runden Enden
   Ursprung = Achse, z = Türinnenseite (Türfront bei z = dicke). seite = Richtung zur Schließkante der Tür (−1 links, +1 rechts,
   in Koordinaten der ungespiegelten CAD-Tür): dorthin greift der Riegel. Die ganze Gruppe dreht beim Öffnen eine Vierteldrehung
   (Schlüssel, Kern und Riegel; der runde Kopf sieht dabei unverändert aus). */
// in m: Kopfradius 14 mm, Kopfhöhe 4,5 mm, Kernradius 7 mm, Höhe des Schlüsselkanals 7,5 mm
const ZS = { kopfR: 0.014, kopfH: 0.0045, kernR: 0.007, kanalH: 0.0075 };
let zsGeo = null;
// Geometrien des Zylinderschlosses (Drehkörper und Schlüssel), einmal angelegt
function zsGeometrien() {
  const dreh = (punkte, seg = 64) => new THREE.LatheGeometry(punkte.map(([r, h]) => new THREE.Vector2(r, h)), seg).rotateX(Math.PI / 2);
  // Kopf: Kontur (Radius, Höhe über der Türfront) von der Bohrung außen herum bis zur Ringfuge am Kern
  const k = ZS.kopfR, H = ZS.kopfH, kopf = [[0.0072, 0.0001], [k - 0.0004, 0], [k, 0.0004], [k, 0.0018]];
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; kopf.push([k - 0.0016 + 0.0016 * Math.cos(a), 0.0018 + 0.0016 * Math.sin(a) * 1.2]); }
  for (let i = 1; i <= 8; i++) { const t = i / 8, r = k - 0.0016 - t * (k - 0.0016 - 0.0080); kopf.push([r, 0.00372 + (H - 0.00372) * Math.sin(t * Math.PI / 2)]); }
  kopf.push([0.0078, H], [0.00745, H - 0.0004], [0.0073, H - 0.0012]);
  // Kern: Stirnfläche mit Schlüsselkanal (Profil wie bei Hebelschlössern: senkrechter Schlitz mit zwei versetzten Rillen)
  const kern = new THREE.Shape(); kern.absarc(0, 0, ZS.kernR, 0, Math.PI * 2, false);
  const w = 0.00105, h = ZS.kanalH / 2, kanalPunkte = [[-w, -h], [w * 0.6, -h], [w, -h + 0.0006], [w, -0.0011], [w * 1.45, -0.0007], [w * 1.45, -0.0002], [w, 0.0002],
    [w, h - 0.0006], [w * 0.6, h], [-w, h], [-w, 0.0016], [-w * 1.45, 0.0012], [-w * 1.45, 0.0006], [-w, 0.0003]];
  const kanal = new THREE.Path(kanalPunkte.map(([x, y]) => new THREE.Vector2(x, y)).reverse()); kern.holes.push(kanal);
  const kernGeo = new THREE.ExtrudeGeometry(kern, { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.00015, bevelSegments: 2, curveSegments: 48 });
  // Schlüssel: Umriss in der Ebene (u = von der Tür weg, v = quer), 2 mm dick, Kanten gerundet
  const sl = new THREE.Shape();
  sl.moveTo(-0.003, -0.0028); sl.lineTo(0.0025, -0.0028); sl.lineTo(0.0030, -0.0045); sl.lineTo(0.0075, -0.0045);
  sl.bezierCurveTo(0.0095, -0.0045, 0.0090, -0.0110, 0.0125, -0.0110);
  sl.lineTo(0.0230, -0.0105); sl.bezierCurveTo(0.0290, -0.0100, 0.0290, 0.0100, 0.0230, 0.0105);
  sl.lineTo(0.0125, 0.0110); sl.bezierCurveTo(0.0090, 0.0110, 0.0095, 0.0045, 0.0075, 0.0045);
  sl.lineTo(0.0030, 0.0045); sl.lineTo(0.0025, 0.0028); sl.lineTo(-0.003, 0.0028); sl.closePath();
  const loch = new THREE.Path(); loch.absarc(0.0215, 0, 0.002, 0, Math.PI * 2, true); sl.holes.push(loch);
  const schluessel = new THREE.ExtrudeGeometry(sl, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 3, curveSegments: 24 });
  schluessel.translate(0, 0, -0.0006).rotateY(-Math.PI / 2);          // u → z (von der Tür weg), Dicke → x
  // Riegel: Flachstahl mit runden Enden, von der Achse 31 mm Richtung Schließkante
  const rg = new THREE.Shape(); rg.absarc(0, 0, 0.009, Math.PI / 2, Math.PI * 1.5, false); rg.absarc(0.031, 0, 0.009, -Math.PI / 2, Math.PI / 2, false); rg.closePath();
  const riegel = new THREE.ExtrudeGeometry(rg, { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.0003, bevelSize: 0.0003, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.00125);
  // Gewindekörper Ø 22 mit Abflachungen auf 19,2 mm (passt ins CAD-Türloch)
  const kp = new THREE.Shape(); const a = Math.acos(0.0096 / 0.011);
  kp.absarc(0, 0, 0.011, a, Math.PI - a, false); kp.absarc(0, 0, 0.011, Math.PI + a, -a, false); kp.closePath();
  const koerper = new THREE.ExtrudeGeometry(kp, { depth: 1, bevelEnabled: false, curveSegments: 24 });
  return {
    kopf: dreh(kopf), kern: kernGeo,
    kanal: new THREE.CylinderGeometry(ZS.kernR - 0.0003, ZS.kernR - 0.0003, 0.004, 24).rotateX(Math.PI / 2),
    fuge: new THREE.RingGeometry(0.0068, 0.0074, 48),
    schluessel, riegel, koerper,
    mutter: new THREE.CylinderGeometry(0.0156, 0.0156, 0.003, 6).rotateX(Math.PI / 2),
    vierkant: new THREE.BoxGeometry(0.006, 0.006, 1),
    mutterKlein: new THREE.CylinderGeometry(0.0046, 0.0046, 0.003, 6).rotateX(Math.PI / 2),
  };
}
let neusilber = null;
// Zylinderschloss als Gruppe; dicke = Türstärke in m, seite = Richtung zur Schließkante (−1/+1), riegelZ = Lage des Riegels
function zylinderschloss(dicke, seite, riegelZ = -0.02) {
  if (!zsGeo) { zsGeo = zsGeometrien(); for (const geo of Object.values(zsGeo)) geo.userData.shared = true; }
  neusilber ||= new THREE.MeshStandardMaterial({ name: 'Neusilber (Schlüssel)', color: '#ECEDEA', metalness: 1, roughness: 0.26 });
  const chrom = M.chrome || M.steel, dunkel = M.plasticBlack;
  const g = new THREE.Group(); g.name = 'Zylinderschloss';
  const teilZ = (geo, mat, x, y, z, innen = false) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (innen) m.userData.detail = true; g.add(m); return m;
  };
  const vorn = dicke;                                                // Türfront
  teilZ(zsGeo.kopf, chrom, 0, 0, vorn);
  teilZ(zsGeo.fuge, dunkel, 0, 0, vorn + ZS.kopfH - 0.0010);         // Ringfuge zwischen Kopf und Kern
  teilZ(zsGeo.kern, chrom, 0, 0, vorn + ZS.kopfH - 0.0016);           // Kernstirn 0,3 mm hinter der Kopfstirn
  teilZ(zsGeo.kanal, dunkel, 0, 0, vorn + ZS.kopfH - 0.0040);         // Dunkel hinter dem Schlüsselkanal
  teilZ(zsGeo.schluessel, neusilber, 0, 0, vorn + ZS.kopfH - 0.0008);
  // innen (nur bei offener Tür zu sehen): Mutter an der Türfront, Gewindekörper, Vierkant, Riegel, kleine Mutter
  teilZ(zsGeo.mutter, M.zinc, 0, 0, vorn - 0.001 - 0.0015, true).rotation.z = Math.PI / 6;
  const lang = vorn - 0.004 - (riegelZ + 0.004);
  if (lang > 0) teilZ(zsGeo.koerper, M.zinc, 0, 0, riegelZ + 0.004, true).scale.z = lang;
  teilZ(zsGeo.vierkant, M.zinc, 0, 0, riegelZ + 0.0005, true).scale.z = 0.008;
  const r = teilZ(zsGeo.riegel, M.zinc, 0, 0, riegelZ, true); if (seite < 0) r.rotation.z = Math.PI;
  teilZ(zsGeo.mutterKlein, M.zinc, 0, 0, riegelZ - 0.003, true);
  return g;
}
/**
 * @param {{ teile: Record<string, any>, extras: any }} B geladener Bausatz
 * @param {{ breite: number, anzahl: number, unterbau: string, fach: string, gehaeuse: string, tuer: string, inhalt?: boolean }} a Auswahl (Breite in mm; inhalt = Beispielbestückung)
 */
export function aufbauen(B, a) {
  const farben = { gehaeuse: a.gehaeuse, tuer: a.tuer };
  // Abteilbreiten: je Abteil eigene (Sonderausführung) oder alle wie gewählt
  const n = a.anzahl, breiten = Array.from({ length: n }, (_, i) => a.innen?.abteile?.[i]?.breite || a.breite);
  const ws = breiten.map(b => b / 1000), W = ws.reduce((s, x) => s + x, 0);
  const links = i => -W / 2 + ws.slice(0, i).reduce((s, x) => s + x, 0);   // linke Kante von Abteil i
  const plusVon = i => ws[i] - B.extras.abteilbreite;
  const bank = B.teile.sitzbank.extras, unterbau = B.teile[UNTERBAU_TEIL[a.unterbau]]?.extras;
  const y0 = unterbau ? -unterbau.min[1] : 0;   // Korpusunterkante über dem Boden
  const root = new THREE.Group(); root.name = 'Kleiderspind KL26';
  const korpus = new THREE.Group(); korpus.name = 'Korpus'; korpus.position.y = y0; root.add(korpus);
  const mitte = i => links(i) + ws[i] / 2;
  // Doppel-Abteil: Türen bis an die Mittelfuge verbreitern (halbe Stegbreite + Luft zum Steg, abzüglich halber Fuge);
  // gespiegelt = linke Tür des Paares (Band links)
  const paarIn = i => istDoppel(a.gruppe) && (i % 2 === 1 || i + 1 < n);
  const umVon = (i, tuerBreite) => (paarIn(i) ? Math.max(0, ws[i] / 2 - tuerBreite / 2 - MITTELFUGE / 2) : 0);
  const gespiegelt = i => { const soll = bandSeite(a.gruppe, i); return !!soll && soll !== B.teile[`tuer-${breiten[i]}`].extras.band; };

  // Boden, Deckel, Rückwand aus Abteilstücken; Seiten- und Mittelwände, Kabeltüllen
  for (let i = 0; i < n; i++) {
    const lage = i === 0 ? 'links' : i === n - 1 ? 'rechts' : 'mitte';
    const w = ws[i];
    for (const t of ['boden', 'deckel', 'rueckwand']) korpus.add(teil(B, `${t}-${lage}`, farben, { x: mitte(i), um: plusVon(i) }));
    // Lochung unter der Tür: im Doppel-Abteil rückt das Lochfeld der Tür um die halbe Verbreiterung zur Fuge (bleibt mittig
    // auf der breiteren Tür, tuerVerbreitern) – die Blende folgt und bleibt unter den Türspalten
    const versatz = umVon(i, B.teile[`tuer-${breiten[i]}`].extras.breite) / 2 * (gespiegelt(i) ? 1 : -1);
    const luft = new THREE.Mesh(lochblech(w, lochspalten(w).map(x => x + versatz)), material('gehaeuse', farben)); luft.name = 'Sockellüftung'; luft.position.x = mitte(i); luft.castShadow = true; luft.receiveShadow = true; korpus.add(luft);
  }
  korpus.add(teil(B, 'seite-links', farben, { x: -W / 2 }), teil(B, 'seite-rechts', farben, { x: W / 2 }));
  // Doppel-Abteil: Mittelwand im Paar (zwischen Abteil 2k und 2k+1) zurückgesetzt hinter die Türen – die Türen treffen sich davor
  const imPaar = i => istDoppel(a.gruppe) && i % 2 === 1;   // Wand links von Abteil i liegt innerhalb eines Paares
  for (let i = 1; i < n; i++) {
    const mw = teil(B, 'mittelwand', farben, { x: links(i) });
    if (imPaar(i)) for (const m of mw.children) if (m.isMesh) m.geometry = vorneStauchen(m.geometry, MITTELWAND_ZURUECK);
    korpus.add(mw, teil(B, 'kabeltuelle', farben, { x: links(i), z: imPaar(i) ? -MITTELWAND_ZURUECK : 0 }));
  }

  // Innenleben je Abteil (frei eingeteilt: je Abteil eigene Türen)
  const frei = a.innen?.abteile || null, halb = a.fach === 'halb';
  const halbIn = i => (frei ? frei[i].tuer === 'zwei' : halb);
  const innenY = h => (INNEN.boden + h) / 1000;
  const fach = B.teile.fachboden.extras, stange = B.teile.kleiderstange.extras;
  const stangeY = (stange.min[1] + stange.max[1]) / 2, STANGE_HALB = (stange.max[1] - stange.min[1]) / 2;   // Ovalrohr 30 mm hoch
  const haken = B.teile.haken.extras.abstaende || [-0.06, 0, 0.06];
  // Kleiderstangen je Abteil: nur bei offener Tür sichtbar (siehe Türen) – die schwarze Stange wäre sonst als dunkler Punkt in den Türfugen zu sehen
  const stangen = Array.from({ length: n }, () => []);
  const kleiderstange = (x, dy, i, mitTrennwand = false) => {
    const plus = plusVon(i), w = ws[i];
    const g = new THREE.Group(); g.name = 'Kleiderstange'; g.position.set(x, dy, 0); g.visible = false; stangen[i].push(g);
    g.add(teil(B, 'kleiderstange', farben, { um: plus, werkstoff: 'stange' }), teil(B, 'stangenhalter-links', farben, { x: -plus / 2 }), teil(B, 'stangenhalter-rechts', farben, { x: plus / 2 }));
    // Haken sind verschiebbar: hängt die Trennwand mittig auf der Stange, rückt der mittlere Haken weg (hier: entfällt)
    for (const hx of haken) if (!(mitTrennwand && Math.abs(hx) < 1e-3)) g.add(teil(B, 'haken', farben, { x: hx * (w / B.extras.abteilbreite), werkstoff: FACHBODEN }));
    return g;
  };
  const stangeZ0 = (stange.min[2] + stange.max[2]) / 2;   // Mitte der Kleiderstange in der Tiefe
  /* Trennwand zum Einhängen (Schäfer Shop „Trennwand für Spinde mit durchgehenden Türen“, 27729): Kunststoffplatte, oben ein
     Loch Ø 35 mm, durch das die Kleiderstange läuft – die Platte hängt auf der Stange, mittig im Abteil, quer zur Front.
     Maße wie im Produkt (C+P transluzent 1210 × 300 mm), Stärke 3 mm; Lochmitte 30 mm unter der Oberkante (geschätzt) */
  let trennGeo = null;
  const trennwand = (x, bis) => {
    const g = new THREE.Group(); g.name = 'trennwand';
    if (!trennGeo) {
      const h = 1.21, w = 0.3, r = 0.0175, unten = 0.03 - h, f = new THREE.Shape();
      f.moveTo(-w / 2 + 0.01, unten); f.lineTo(w / 2 - 0.01, unten); f.quadraticCurveTo(w / 2, unten, w / 2, unten + 0.01); f.lineTo(w / 2, 0.02);
      f.quadraticCurveTo(w / 2, 0.03, w / 2 - 0.01, 0.03); f.lineTo(-w / 2 + 0.01, 0.03); f.quadraticCurveTo(-w / 2, 0.03, -w / 2, 0.02); f.lineTo(-w / 2, unten + 0.01);
      f.quadraticCurveTo(-w / 2, unten, -w / 2 + 0.01, unten);
      const loch = new THREE.Path(); loch.absarc(0, 0, r, 0, Math.PI * 2, true); f.holes.push(loch);
      trennGeo = new THREE.ExtrudeGeometry(f, { depth: 0.003, bevelEnabled: false, curveSegments: 24 });
      trennGeo.translate(0, 0, -0.0015); trennGeo.rotateY(Math.PI / 2); trennGeo.userData.shared = true;   // Platte in der (z, y)-Ebene, Stärke entlang x
    }
    // Ursprung der Form = Lochmitte = Mitte der Kleiderstange (bis); die Platte reicht 1210 mm nach unten
    const m = new THREE.Mesh(trennGeo, WAND_MAT); m.position.set(x, bis, stangeZ0); m.receiveShadow = true; m.renderOrder = 2; g.add(m);
    return g;
  };
  const fachY = (fach.min[1] + fach.max[1]) / 2;
  // Doppel-Abteil: Fachböden (auch Hut- und Zwischenboden) enden bündig mit der zurückgesetzten Mittelwand
  const mwVorn = B.teile.mittelwand.extras.max?.[2] ?? KORPUS_VORN - 0.0016;
  const kuerzen = Math.max(0, fach.max[2] - (mwVorn - MITTELWAND_ZURUECK));
  const imDoppel = i => istDoppel(a.gruppe) && (imPaar(i) || (i + 1 < n && imPaar(i + 1)));
  const boden = (i, opt) => {
    const t = teil(B, 'fachboden', farben, { ...opt, werkstoff: FACHBODEN });
    if (kuerzen && imDoppel(i)) for (const m of t.children) if (m.isMesh) m.geometry = vorneKuerzen(m.geometry, kuerzen);
    return t;
  };
  const FACH_DICKE = fach.max[1] - fach.min[1], STANGE_ABSTAND = fach.min[1] - stangeY, DECKE = B.teile['deckel-mitte'].extras.min[1] + 0.03;
  const ZWISCHEN_Y = 0.883, stangeHalb = [ZWISCHEN_Y - FACH_DICKE / 2, DECKE].map(d => d - STANGE_ABSTAND);   // unten, oben
  for (let i = 0; i < n; i++) {
    const plus = plusVon(i);
    if (frei) {
      const wd = frei[i].wand;
      for (const t of frei[i].teile) {
        if (t.art === 'boden') korpus.add(boden(i, { x: mitte(i), y: innenY(t.h) - fachY, um: plus }));
        else korpus.add(kleiderstange(mitte(i), innenY(t.h) - stangeY, i, !!(wd && Math.abs(t.h - wd.bis) < 2)));
      }
      if (wd) korpus.add(trennwand(mitte(i), innenY(wd.bis)));
    } else if (!halb) {
      korpus.add(boden(i, { x: mitte(i), um: plus }), kleiderstange(mitte(i), 0, i));
    } else {
      // Zwischenboden auf halber Höhe, je Fach eine Kleiderstange
      korpus.add(boden(i, { x: mitte(i), y: ZWISCHEN_Y - fachY, um: plus }));
      // Stange je Fach so dicht unter der Decke wie im CAD unter dem Hutboden
      for (const y of stangeHalb) korpus.add(kleiderstange(mitte(i), y - stangeY, i));
    }
  }

  // Türen: drehen um den Scharnierbolzen an der Bandseite (SCHARNIER), öffnen nach außen
  const anims = {}, hotspots = [];
  /* Beispielbestückung (und Kleiderstangen) je Abteil nur bei offener Tür zeigen: Hinter der geschlossenen Tür ist es dunkel, die Bühne beleuchtet
     den Innenraum aber mit unverdecktem Umgebungslicht – sonst leuchten Jacken durch die 3-mm-Fugen (z. B. orange in der
     Frontansicht von KL26-G). Gefüllt unten bei der Beispielbestückung. */
  const bestueckung = [], offeneTueren = Array.from({ length: n }, () => new Set());
  const voll = B.teile[`tuer-${a.breite}`].extras;
  const unten = voll.unterkante, oben = voll.unterkante + voll.hoehe;
  // Türlüftung: gewähltes Muster, solange es noch lädt die S-Lochung (gleiche Maße, Drehpunkt und Schloss)
  // ohne: Tür ohne Schloss und Schlossloch (linke Tür eines Doppel-Abteils); fehlt sie, die normale Tür
  const musterName = (b, h, ohne = false) => {
    const m = `tuer-${a.muster || 's-lochung'}-${b}${h ? '-halb' : ''}`, std = `tuer-s-lochung-${b}${h ? '-halb' : ''}`;
    if (ohne && B.teile[m + '-ohne']) return m + '-ohne';
    return B.teile[m] ? m : std;
  };
  const tuerVon = (i, ohne = false) => {
    const h = halbIn(i), b = breiten[i], tv = B.teile[`tuer-${b}${h ? '-halb' : ''}`].extras;
    return { variante: musterName(b, h, ohne), tv, halbI: h, lagen: h ? [{ y: unten + tv.hoehe / 2, n: 'unten' }, { y: oben - tv.hoehe / 2, n: 'oben' }] : [{ y: unten + voll.hoehe / 2, n: '' }] };
  };
  const tv = voll, richtung = voll.band === 'rechts' ? 1 : -1;
  // Öffnen in zwei Zügen wie von Hand: erst das Schloss eine Vierteldrehung, dann schwenkt die Tür auf
  const weich = t => t * t * (3 - 2 * t), anteil = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let i = 0; i < n; i++) {
    // Doppel-Abteile: Türen schlagen zueinander – die linke Tür ist die gespiegelte CAD-Tür ohne Schloss, die rechte schließt
    // mit ihrem Schloss an der Mittelfuge (Vorreiber hinter der Mittelwand)
    const spiegel = gespiegelt(i), r = spiegel ? -richtung : richtung;
    const { variante, tv, halbI, lagen } = tuerVon(i, spiegel);
    const winkel = THREE.MathUtils.degToRad(tuerWinkel(a.gruppe, i, n));   // 100°, gegenläufig an derselben Mittelwand 90°
    const paar = paarIn(i), um = umVon(i, tv.breite);
    for (const l of lagen) {
      // Bausatz: Ursprung der Tür = Bandkante, Rückseite (tv.z). Die Achse ist der feststehende Scharnierbolzen aus dem CAD
      // (SCHARNIER): 11 mm von der Bandkante in die Tür hinein, 11,5 mm vor der Türrückseite – das Blatt hängt versetzt daran
      const dicke = tv.max[2];
      const zurTuer = Math.sign(spiegel ? -tv.mitteX : tv.mitteX);   // Richtung von der Bandkante in die Tür
      const bandX = mitte(i) + (spiegel ? tv.mitteX : -tv.mitteX);
      const pivot = new THREE.Group(); pivot.name = `Tür ${i + 1}${l.n ? ' ' + l.n : ''}`;
      pivot.position.set(bandX + zurTuer * SCHARNIER.einzug, l.y, tv.z + SCHARNIER.tiefe);
      const blatt = new THREE.Group(); blatt.name = 'Türblatt'; blatt.position.set(-zurTuer * SCHARNIER.einzug, 0, -SCHARNIER.tiefe); pivot.add(blatt);
      // Bolzen oben in den Deckel, unten in den Boden (bei zwei Türen übereinander nur am Korpus, nicht in der Mitte)
      for (const oben of [true, false]) if (!halbI || (oben ? l.n === 'oben' : l.n === 'unten'))
        korpus.add(scharnierbolzen(pivot.position.x, l.y + (oben ? 1 : -1) * tv.hoehe / 2, pivot.position.z, oben ? 1 : -1));
      const tf = frei?.[i]?.farben?.[lagen.indexOf(l)];   // eigene Farbe dieser Tür
      const flaeche = teil(B, variante, tf ? { ...farben, tuer: tf } : farben);
      if (um) tuerVerbreitern(flaeche, variante, um);
      // verbreitert: Schloss rückt mit seinem Loch um die halbe Verbreiterung (wie das Lochfeld), die Schließkante um die ganze
      const schlossUm = um ? feldVersatz(flaeche.children.find(m => m.isMesh).geometry, um) : 0;
      if (spiegel) { flaeche.scale.x = -1; flaeche.position.x = 0; }
      blatt.add(flaeche);
      const schloss = new THREE.Group(); schloss.name = 'Schloss';
      const sp = tv.schloss || [tv.mitteX * 1.7, 0, 0];
      schloss.position.set(spiegel ? -(sp[0] - schlossUm) : sp[0] - schlossUm, sp[1], sp[2]);
      // Schließkante liegt vom Band aus gesehen hinter dem Schloss: gleiche Richtung wie das Schloss vom Drehpunkt.
      // Gespiegelte Tür (linke Tür im Doppel-Abteil): kein Schloss – die rechte Tür hält sie geschlossen
      // Rechte Tür im Paar: der Riegel greift hinter die Anschlaglasche der linken Tür (statt hinter die Rahmenfront)
      const hinterLasche = -(LASCHE.luft + LASCHE.dicke + 0.0013);
      if (!spiegel) {
        if (a.schloss === 'zs') schloss.add(zylinderschloss(dicke, Math.sign(sp[0]) || -1, paar ? hinterLasche - 0.0015 : -0.02));
        else {
          const dv = teil(B, 'schloss', farben); schloss.add(dv);
          // CAD-Vorreiber: das Teil ganz hinter der Tür (bis 1 mm hinter der Rückseite) – im Paar hinter die Lasche rücken
          if (paar) for (const m of dv.children) if (m.isMesh) {
            m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrix);
            if (bb.max.z + sp[2] < 0.0002) m.position.z += hinterLasche - (bb.max.z + sp[2]);
          }
        }
        blatt.add(schloss);
      }
      // Linke Tür im Paar: Anschlaglasche an der Schließkante (Bandkante bei x = 0, Schließkante bei x = Breite)
      else if (paar) blatt.add(anschlagLasche(tv.breite + um, tv.hoehe, material('tuer', tf ? { ...farben, tuer: tf } : farben)));
      korpus.add(pivot);
      const id = `tuer${i + 1}${l.n}`;
      // Knopf zum Öffnen außen auf der Tür, zum Schließen innen auf der geöffneten Tür; ein Klick auf die Tür wirkt genauso
      const knopfY = halbI ? 0 : 0.2, hoehe = tv.hoehe, breit = tv.breite + um;
      const mx = spiegel ? -(tv.mitteX - um / 2) : tv.mitteX - um / 2;
      const treffer = new THREE.Mesh(new THREE.BoxGeometry(breit, hoehe, dicke), TREFFER); treffer.position.set(mx, 0, dicke / 2);
      treffer.layers.set(1); treffer.name = 'Trefferkörper'; treffer.userData = { keep: true, noFit: true, pick: { anim: id, label: pivot.name }, dispose: true, detail: true, treffer: true }; blatt.add(treffer);
      // Doppel-Abteil: ein Knopf je Paar – nur an der rechten Tür, außen auf der Fuge (die linke folgt in derselben Bewegung)
      if (paar && spiegel) { /* linke Tür: kein eigener Knopf */ } else
      hotspots.push({ anim: id, label: pivot.name, obj: blatt, at: new THREE.Vector3(paar ? -(tv.breite + um) - MITTELFUGE / 2 : mx, knopfY, dicke + 0.004), n: new THREE.Vector3(0, 0, 1) },
        { anim: id, label: pivot.name, obj: blatt, at: new THREE.Vector3(mx, knopfY, -0.004), n: new THREE.Vector3(0, 0, -1), whenOpen: true });
      anims[id] = { label: pivot.name, value: 0, door: true, group: 'tueren', groupLabel: 'Türen', set: v => {
        // gespiegelte Tür: Knauf dreht spiegelbildlich (r statt richtung)
        schloss.rotation.z = -r * weich(anteil(v, 0, 0.22)) * Math.PI / 2;
        pivot.rotation.y = r * weich(anteil(v, 0.16, 1)) * winkel;
        if (v > 0) offeneTueren[i].add(id); else offeneTueren[i].delete(id);
        for (const o of [bestueckung[i], ...stangen[i]]) if (o) o.visible = offeneTueren[i].size > 0;
      } };
    }
  }
  /* Doppel-Abteil: die linke Tür hat kein Schloss und wird von der rechten gehalten – beide gehen nur zusammen auf.
     Eine gemeinsame Bewegung je Türpaar: die rechte (Gangtür) beginnt mit dem Riegel und schwenkt einen Tick früher auf,
     die linke (Standflügel) folgt; beim Schließen umgekehrt. Ein Klick auf eine der beiden Türen bewegt beide. */
  if (istDoppel(a.gruppe)) {
    const neueId = {};
    for (let i = 0; i + 1 < n; i += 2) {
      for (const lage of ['', 'unten', 'oben']) {
        const l = anims[`tuer${i + 1}${lage}`], r = anims[`tuer${i + 2}${lage}`];
        if (!l || !r) continue;
        const id = `tuer${i + 1}-${i + 2}${lage}`, label = `Türen ${i + 1} und ${i + 2}${lage ? ' ' + lage : ''}`;
        delete anims[`tuer${i + 1}${lage}`]; delete anims[`tuer${i + 2}${lage}`];
        neueId[`tuer${i + 1}${lage}`] = neueId[`tuer${i + 2}${lage}`] = { id, label };
        anims[id] = { label, value: 0, door: true, group: 'tueren', groupLabel: 'Türen', set: v => { r.set(anteil(v, 0, 0.88)); l.set(anteil(v, 0.12, 1)); } };
      }
    }
    for (const h of hotspots) if (neueId[h.anim]) { h.label = neueId[h.anim].label; h.anim = neueId[h.anim].id; }
    korpus.traverse(o => { const p = o.userData.pick; if (p && neueId[p.anim]) { p.label = neueId[p.anim].label; p.anim = neueId[p.anim].id; } });
  }

  // Innenleben, Kabeltüllen: im abgespeckten 3D-Export nicht enthalten
  korpus.traverse(o => { if (/^(fachboden|kleiderstange|stangenhalter|haken|kabeltuelle)/.test(o.name)) o.userData.detail = true; });

  // Beispielbestückung (abschaltbar): je Abteil Jacke und Schuhe, dazu Helm oder Handschuhe
  if (a.inhalt !== false) {
    const inhalt = new THREE.Group(); inhalt.name = 'Beispielbestückung'; inhalt.userData.detail = true; inhalt.userData.beispiel = true;
    const boden = (B.teile['boden-mitte'].extras.max || [0, 0.07])[1];
    const ablage = halb ? ZWISCHEN_Y + FACH_DICKE / 2 : fach.max[1];   // Hutboden bzw. Zwischenboden
    let ziel = inhalt;   // Gruppe des Abteils, das gerade bestückt wird
    const setzen = (o, x, y, z, dreh = 0) => { if (o) { o.position.set(x, y, z); o.rotation.y = dreh; ziel.add(o); } };
    const drehHelm = i => (i % 3 === 2 ? -0.28 : 0.24), stangeZ = -0.0116;
    /* Frei eingeteiltes Abteil sinnvoll bestücken (Maße in mm über dem Innenboden):
       Jacke an jede Stange mit genug Platz darunter (Größe nach Platz; Trennwand: je Seite eine schmale Jacke, links Straße, rechts Arbeit),
       Schuhe auf den Boden bzw. die unterste freie Ablage, Helm oben, Handschuhe auf eine weitere Ablage – nichts ragt in Jacken oder Böden. */
    const JACKE = 767, SCHUH = 180, HELM = 200, HAND = 110;   // Fallhöhe der Jacke ab Stangenmitte bzw. nötige Höhe über der Ablage
    // Beispielbestückung eines frei eingeteilten Abteils ab (Index i, Mitte x in m); art = i % 3 wählt die Abwechslung, versatz = Lage des Bügelhakens
    function bestuecken(ab, i, x, art, versatz) {
      // Die Trennwand hängt an der Stange und teilt die Jacken: je Seite eine
      const t = ab.teile, wd = ab.wand, saeume = [], w = ws[i];
      const geteilt = h => wd && Math.abs(h - wd.bis) < 2;
      t.forEach((st, k) => {
        if (st.art !== 'stange') return;
        const unter = t.slice(0, k).reverse().find(y => y.art === 'boden'), platz = st.h - (unter ? unter.h + INNEN.dicke / 2 : 0);
        const gr = platz >= 800 ? 1 : platz >= 700 ? 0.88 : 0; if (!gr) return;
        const y = innenY(st.h) + STANGE_HALB - HAKEN_HOCH;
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
      const sch = nimm(SCHUH, false, 900); if (sch) setzen(schuhe(B), x, y(sch), 0.03, art === 1 ? -0.05 : 0.04);
      const oben = nimm(art === 1 ? HAND : HELM, true);
      if (oben) { if (art === 1) setzen(handschuhe(B), x, y(oben), 0.02, -0.15); else setzen(helm(B, i ? 1 : 0), x, y(oben), 0.03, drehHelm(i)); }
      const noch = nimm(art === 1 ? HELM : HAND, true);
      if (noch) { if (art === 1) setzen(helm(B, i + 1), x, y(noch), 0.03, drehHelm(i + 1)); else setzen(handschuhe(B), x, y(noch), 0.02, -0.15); }
      // Kein Fachboden bleibt leer: übrige Ablagen (nicht der Innenboden) im Wechsel mit Kleidung, Handtüchern oder Pausenbrot
      let k = i * 2 + art;
      for (const l of ablagen) {
        if (l.belegt || l.halb || l.h === 0) continue;
        for (let t = 0; t < ABLAGE.length; t++) {
          const [name, hoch] = ABLAGE[(k + t) % ABLAGE.length];
          // Brotdose allein, wenn die Thermoskanne nicht ins Fach passt
          const nurDose = name === 'pause' && l.frei < hoch && l.frei >= 80;
          if (l.frei < hoch && !nurDose) continue;
          const dreh = ((i * 7 + k) % 5 - 2) * 0.02;
          if (name === 'pause') {
            setzen(ablageTeil(B, 'brotdose'), x - (nurDose ? 0 : 0.035) * w / 0.3, y(l), 0.06, dreh);
            if (!nurDose) setzen(ablageTeil(B, 'thermo'), x + 0.075 * w / 0.3, y(l), -0.07);
          } else setzen(ablageTeil(B, name), x, y(l), 0.012, dreh);
          l.belegt = true; k += t + 1; break;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const x = mitte(i), art = i % 3, versatz = art === 2 ? -0.014 : 0.014, w = ws[i];   // Bügelhaken neben dem mittleren Garderobenhaken
      ziel = bestueckung[i] = new THREE.Group(); ziel.name = `Bestückung Abteil ${i + 1}`; ziel.visible = offeneTueren[i].size > 0; inhalt.add(ziel);
      if (frei) { bestuecken(frei[i], i, x, art, versatz);
      } else if (!halb) {
        // Schwarz-Weiß-Trennung: links Straßenkleidung (dunkle Jacke), rechts Arbeitskleidung (Warnjacke)
        const dunkel = istDoppel(a.gruppe) ? i % 2 === 0 : art === 1;
        setzen(jacke(B, dunkel ? 'dunkel' : 'warn', w, art === 2), x + versatz, stangeY + STANGE_HALB - HAKEN_HOCH, stangeZ);
        // Straßenseite der Schwarz-Weiß-Trennung: nur die eigene Jacke – Helm, Handschuhe und Arbeitsschuhe gehören auf die Arbeitsseite
        if (a.gruppe === 'kl26-sw' && i % 2 === 0) continue;
        setzen(schuhe(B), x, boden, 0.03, art === 1 ? -0.05 : 0.04);
        if (art === 1) setzen(handschuhe(B), x, ablage, 0.02, -0.15); else setzen(helm(B, i ? 1 : 0), x, ablage, 0.03, drehHelm(i));
      } else {
        // zwei Fächer: Jacke eine Nummer kleiner abwechselnd oben und unten, dazu Helm, Handschuhe, Schuhe
        const gr = 0.88, j = jacke(B, art === 1 ? 'dunkel' : 'warn', w, art === 2, gr);
        setzen(j, x + versatz, stangeHalb[art === 1 ? 0 : 1] + STANGE_HALB - HAKEN_HOCH, stangeZ);
        if (art === 1) { setzen(helm(B, 0), x, ablage, 0.03, drehHelm(i)); } else setzen(schuhe(B), x, boden, 0.03, 0.03);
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
    for (let k = 0; k < stuecke; k++) root.add(teil(B, 'sitzbank', farben, { x: -W / 2 + lang * (k + 0.5), y: y0, um, symmetrisch: true }));
  } else if (a.unterbau === 'fuesse') {
    // Nullpunkt des Fußes = Korpusecke vorn links, er reicht nach innen und unten; an den anderen Ecken gespiegelt
    for (const s of [1, -1]) for (const t of [1, -1]) {
      const f = teil(B, 'fuss', farben, { x: -s * W / 2, y: y0, z: t > 0 ? KORPUS_VORN : KORPUS_HINTEN });
      f.scale.set(s, 1, t); root.add(f);
    }
  } else if (a.unterbau === 'sockel') {
    // Geschlossener Kasten, rundum bündig mit dem Korpus; gezeichnet für 3 × 300 mm und in der Mitte auf die Korpusbreite gedehnt
    root.add(teil(B, 'sockel', farben, { y: y0, um: W - (unterbau.max[0] - unterbau.min[0]), symmetrisch: true }));
  }

  // Außenmaße für Zusammenfassung und Bemaßung: aus Seitenwänden, Unterbau und Schrägdach – ohne Türen, Schlossknauf, Kabeltülle und Bestückung
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  // Schrägdach (Sonderausführung): fällt nach vorn ab, damit nichts auf dem Spind abgelegt wird
  if (a.innen?.dach) {
    const vorn = 0.2478, hinten = -0.2522, hoch = DACH_HOEHE, form = new THREE.Shape();
    form.moveTo(vorn, 0); form.lineTo(hinten, 0); form.lineTo(hinten, hoch); form.closePath();
    const geo = new THREE.ExtrudeGeometry(form, { depth: W, bevelEnabled: false }); geo.rotateY(-Math.PI / 2); geo.translate(W / 2, 0, 0);   // Form liegt in (z, y), Breite entlang x
    const d = new THREE.Mesh(geo, material('gehaeuse', farben)); d.name = 'Schrägdach'; d.position.y = y0 + B.extras.korpusHoehe; d.castShadow = true; d.receiveShadow = true; d.userData.dispose = true;
    root.add(d);
  }
  root.traverse(o => { if (/^(seite-|sitzbank|fuss|sockel|Schrägdach)/.test(o.name)) box.expandByObject(o); });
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
    { id: 'schloss', name: 'Schloss', target: [mitte(1) - tv.mitteX + (tv.schloss ? tv.schloss[0] : 0) - (istDoppel(a.gruppe) ? (ws[1] / 2 - tv.breite / 2 - MITTELFUGE / 2) / 2 : 0), y0 + lagen.at(-1).y, 0.25], span: 0.42, dir: [0.55, 0.16, 1] },
    { id: 'ablage', name: 'Innenraum nah', open: true, target: [mitte(1), y0 + (halb ? 1.0 : 1.28), 0.02], span: 0.86, dir: [0.02 * richtung, 0.08, 1] },
  ];
  root.userData.masse = { breite: root.userData.dims.w, hoehe: root.userData.dims.h, tiefe: root.userData.dims.d };
  return root;
}
// Innenraum von 0,0698 m bis 1,75 m über Korpusunterkante (feste Werte aus dem CAD); dazwischen die gesetzten Böden
/** Fächer zwischen den Böden eines frei eingeteilten Abteils: [[Name, von, bis]] in Metern über Korpusunterkante */
function lichteFaecher(teile, innenY, dicke) {
  const grenzen = [0.0698, ...teile.filter(t => t.art === 'boden').flatMap(t => [innenY(t.h) - dicke / 2, innenY(t.h) + dicke / 2]), 1.75];
  const out = [];
  for (let k = 0; k < grenzen.length; k += 2) out.push([`Fach ${out.length + 1}`, grenzen[k], grenzen[k + 1]]);
  return out.length > 1 ? out : [['Innenhöhe', grenzen[0], grenzen[1]]];
}
