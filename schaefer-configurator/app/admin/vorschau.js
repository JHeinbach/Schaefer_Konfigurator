/* Admin – 3D-Vorschau ohne Ausführen von Produktcode.
   Inhalt: GLB laden und Knoten isolieren, Kamera und Messwerte, Ressourcen beim Wechsel freigeben. */
/* Aufgerufen von: app/admin/teile.js (Vorschau einzelner Teile und Varianten). Eigenes, einfaches Licht (nicht das der Bühne):
   Bilder hier sehen deshalb nicht genau so aus wie im Konfigurator. Einheiten: Meter, Anzeige der Maße in mm. */
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { glbLesen } from '/gemeinsam/paket.js';

// Geometrien, Materialien und Texturen eines geladenen GLB freigeben (Grafikspeicher)
function freigeben(gltf) {
  const ressourcen = new Set();
  for (const szene of gltf?.scenes || []) szene.traverse(o => {
    if (o.geometry) ressourcen.add(o.geometry);
    for (const mat of [o.material || []].flat()) {
      ressourcen.add(mat);
      for (const t of Object.values(mat)) if (t?.isTexture) ressourcen.add(t);
    }
  });
  for (const r of ressourcen) { r.dispose(); if (r.isTexture) r.image?.close?.(); }
}

// Helle Flächen zum Spiegeln für blanke Metalle und Glas. Bleibt unabhängig vom Hintergrund.
// Spiegelbild 256 × 128 px: Softbox oben (Helligkeit 255), Streifen in der Mitte, dunkler Horizont, Boden 90 (0–255)
function umgebung() {
  const w = 256, h = 128, pixel = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const softbox = y < 32 || (y < 72 && y > 37 && (x % 85 < 22 || x % 85 > 79));
    const hell = softbox ? 255 : y < 68 ? 62 : y < 80 ? 15 : 90;
    pixel.set([hell, hell, hell, 255], (y * w + x) * 4);
  }
  const map = new T.DataTexture(pixel, w, h);
  map.mapping = T.EquirectangularReflectionMapping; map.needsUpdate = true;
  return map;
}

// canvas: Zeichenfläche; messung(werte): Maße, Dreiecke, Materialrollen; auswaehlen(nr): Doppelklick wählt ein Teil
export function vorschau(canvas, messung, auswaehlen) {
  /* Kamera 32° Öffnungswinkel. Licht: Umgebung 0,85, Himmel 0,52 (Boden #abbad0), drei Richtungslichter 2,2 / 1,1 / 1,5.
     Tonwerte ACES mit Belichtung 1,14 (die Bühne nutzt Neutral und 1,0). Pixeldichte höchstens 2. */
  const szene = new T.Scene(), kamera = new T.PerspectiveCamera(32, 1, .001, 100);
  szene.environment = umgebung(); szene.environmentIntensity = .85;
  const himmel = new T.HemisphereLight(0xffffff, 0xabbad0, .52);
  const lampe = (x, y, z, staerke) => {
    const l = new T.DirectionalLight(0xffffff, staerke);
    l.position.set(x, y, z); szene.add(l);
  };
  szene.add(himmel); lampe(4, 6, 4, 2.2); lampe(-4, 2, 1, 1.1); lampe(1, 4, -4, 1.5);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const steuerung = new OrbitControls(kamera, canvas);
  steuerung.enablePan = false; steuerung.zoomSpeed = .85;
  const zeige = () => renderer.render(szene, kamera);
  steuerung.addEventListener('change', zeige);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let quelle, daten, objekt, mesh, original, nr, lauf = 0, richtung = 'iso';
  const box = new T.Box3(), mitte = new T.Vector3(), mass = new T.Vector3();
  const blicke = { iso: [1, .68, 1.65], vorne: [0, 0, 1], seite: [1, 0, 0], oben: [0, 1, .00001] };
  // Kamera auf eine Ansicht (iso, vorne, seite, oben) um das Teil stellen
  function ansicht(name = 'iso') {
    richtung = name;
    if (!objekt) return;
    const r = Math.max(.0001, mass.length() / 2);
    const winkel = Math.atan(Math.tan(kamera.fov * Math.PI / 360) * Math.min(1, kamera.aspect));
    kamera.near = r / 1000; kamera.far = r * 200; kamera.updateProjectionMatrix();
    steuerung.target.copy(mitte);
    // Abstand: Hüllkugel ganz im Bild plus 9 %; Zoom von 4 % bis 80-fach des Radius
    kamera.position.set(...blicke[name]).normalize().multiplyScalar(1.09 * r / Math.sin(winkel)).add(mitte);
    steuerung.minDistance = .04 * r; steuerung.maxDistance = 80 * r;
    steuerung.update(); zeige();
  }
  // Zeichenfläche an die Größe im Fenster anpassen
  function groesse() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); kamera.aspect = w / h;
    ansicht(richtung);
  }
  const beobachter = new ResizeObserver(groesse);
  beobachter.observe(canvas);
  // Rahmen, Dreiecke und Materialrollen ermitteln und melden (messung)
  function messen() {
    box.setFromObject(objekt, true);
    if (box.isEmpty() || !Number.isFinite(box.getSize(mass).length())) throw new Error('Das Teil enthält keine sichtbare Geometrie.');
    box.getCenter(mitte);
    const rollen = new Set();
    let dreiecke = 0;
    objekt.traverse(o => {
      if (!o.isMesh) return;
      dreiecke += Math.floor((o.geometry.index || o.geometry.attributes.position).count / 3);
      if (o.material.name) rollen.add(o.material.name);
    });
    messung({ masse: mass.toArray().map(n => (n * 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })), dreiecke, rollen: [...rollen], aenderbar: !!mesh });
  }
  // Größe in % und Versatz in mm am einzelnen Netz vorführen (wie server/modell.js anpassen)
  function anpassen([k, x, y, z]) {
    if (!mesh) return;
    mesh.position.copy(original.position).add(new T.Vector3(x, y, z).multiplyScalar(.001).multiply(original.scale).applyQuaternion(original.quaternion));
    mesh.scale.copy(original.scale).multiplyScalar(k / 100);
    messen(); zeige();
  }
  // Angezeigtes Teil entfernen
  function leeren() {
    ++lauf;
    if (objekt) szene.remove(objekt);
    objekt = mesh = null; zeige();
  }
  // src: Kennung der Datei, index: Knotennummer oder null (ganzes Modell), hole(): lädt die Bytes. gleicherBlick: Ansicht behalten.
  async function laden(src, index, hole, gleicherBlick = false) {
    leeren();
    const id = lauf;
    if (src !== quelle) {
      const buffer = await hole();
      if (id !== lauf) return;
      glbLesen(new Uint8Array(buffer));
      const kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, new DataView(buffer).getUint32(12, true))));
      if ([...kopf.images || [], ...kopf.buffers || []].some(x => x.uri)) throw new Error('Alle Bild- und Modelldaten müssen in der GLB liegen.');
      const gltf = await loader.parseAsync(buffer, '');
      if (id !== lauf) { freigeben(gltf); return; }
      freigeben(daten); daten = gltf; quelle = src;
    }
    nr = index;
    // Die Originalreihenfolge bleibt auch bei gleichnamigen Knoten eindeutig.
    const element = nr === null ? daten.scene : [...daten.parser.associations].find(([, v]) => v.nodes === nr)?.[0];
    if (!element) throw new Error('Teil im Modell nicht gefunden.');
    objekt = element.clone(true);
    // Ein GLB-Netz mit mehreren Materialien wird von Three.js als Gruppe mehrerer Meshes geladen.
    const knoten = [];
    let geeignet = true, anzahl = 0;
    element.traverse(o => {
      const i = daten.parser.associations.get(o)?.nodes;
      if (i !== undefined && daten.parser.json.nodes[i].mesh !== undefined) knoten.push(anzahl);
      if (o.isMesh && (!(o.geometry.attributes.position.array instanceof Float32Array) || o.isSkinnedMesh || o.morphTargetInfluences)) geeignet = false;
      anzahl++;
    });
    let pos = 0;
    if (geeignet && knoten.length === 1) objekt.traverse(o => { if (pos++ === knoten[0]) mesh = o; });
    if (mesh) original = { position: mesh.position.clone(), scale: mesh.scale.clone(), quaternion: mesh.quaternion.clone() };
    szene.add(objekt); messen(); if (!gleicherBlick) richtung = 'iso'; groesse();
  }
  // Im kompletten Modell führt ein Doppelklick direkt zum getroffenen Einzelteil.
  canvas.ondblclick = e => {
    if (!objekt || nr !== null) return;
    const r = canvas.getBoundingClientRect(), strahl = new T.Raycaster();
    strahl.setFromCamera(new T.Vector2((e.clientX - r.left) * 2 / r.width - 1, 1 - (e.clientY - r.top) * 2 / r.height), kamera);
    const treffer = strahl.intersectObject(objekt)[0];
    if (!treffer) return;
    let o = treffer.object, original = daten.scene;
    const pfad = [];
    while (o.parent && o !== objekt) { pfad.unshift(o.parent.children.indexOf(o)); o = o.parent; }
    for (const i of pfad) original = original.children[i];
    while (original) {
      const n = daten.parser.associations.get(original)?.nodes;
      if (n !== undefined) { auswaehlen(n); break; }
      original = original.parent;
    }
  };
  return { laden, ansicht, anpassen, leeren, ende() {
    leeren(); beobachter.disconnect(); steuerung.dispose(); freigeben(daten); szene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.ondblclick = null;
  } };
}
