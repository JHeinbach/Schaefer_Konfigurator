/* =====================================================================
   AST31 – 3D-Bühne
   ---------------------------------------------------------------------
   Renderer, Umgebungslicht (eigener Studioraum über PMREM), weicher Bodenschatten, Kamera mit Ansichten und
   automatischer Rahmung, Bemaßung (Linien + Schilder), Animationen (Höhe fahren, Schubladen), Tasten am
   EL-Bedienteil (anklicken), Bild- und GLB-Export. Zeichnet nur bei Bedarf (spart Akku).
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export const HINTERGRUENDE = [
  { k: 'studio', t: 'Studio', bg: '#F5F5F5', boden: '#F5F5F5' },
  { k: 'weiss', t: 'Weiß', bg: '#FFFFFF', boden: '#FFFFFF' },
  { k: 'werkstatt', t: 'Werkstatt', bg: '#D9DCDE', boden: '#B9BDC0' },
  { k: 'blau', t: 'SCHÄFER-Blau', bg: '#E3F1FA', boden: '#D5E8F4' },
  { k: 'dunkel', t: 'Dunkel', bg: '#2A2E33', boden: '#22262A' },
];
export const QUALITAET = { schnell: 'Schnell', gut: 'Gut', hoch: 'Hoch' };

function studioUmgebung(renderer) {
  const sz = new THREE.Scene();
  const raum = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: '#8E9296', side: THREE.BackSide }));
  raum.position.y = 4.5; sz.add(raum);
  const flaeche = (w, h, x, y, z, i, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i) })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sz.add(m); };
  flaeche(8, 4, 0, 9.4, 0, 6, Math.PI / 2);            // Deckenfeld
  flaeche(3, 5, -9.8, 4, 2, 3.2, 0, Math.PI / 2);      // Seitenfenster links
  flaeche(3, 5, 9.8, 4, -3, 2.2, 0, -Math.PI / 2);     // rechts schwächer
  flaeche(10, 3, 0, 3, 9.8, 1.6, 0, Math.PI);           // vorn
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(sz, 0.04).texture; pm.dispose();
  return tex;
}

export function createBuehne(behaelter, schilder) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  behaelter.appendChild(renderer.domElement);
  const css = new CSS2DRenderer({ element: schilder });

  const szene = new THREE.Scene();
  szene.environment = studioUmgebung(renderer);
  szene.environmentIntensity = 0.85;
  const kamera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
  kamera.position.set(-2.2, 1.9, 3.6);
  const steuerung = new OrbitControls(kamera, renderer.domElement);
  steuerung.enableDamping = true; steuerung.dampingFactor = 0.09;
  steuerung.minDistance = 0.6; steuerung.maxDistance = 12; steuerung.maxPolarAngle = Math.PI * 0.495;
  steuerung.target.set(0, 0.9, 0);

  // Licht: Sonne mit weichem Schatten + Aufhellung
  const sonne = new THREE.DirectionalLight('#FFFFFF', 1.6);
  sonne.position.set(-2.5, 6, 3.5); sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -0.0002; sonne.shadow.normalBias = 0.012; sonne.shadow.radius = 5;
  Object.assign(sonne.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 15 });
  szene.add(sonne, sonne.target, new THREE.HemisphereLight('#FFFFFF', '#B8BCC0', 0.35));

  // Boden: Farbe + Schattenfläche
  const bodenMat = new THREE.MeshStandardMaterial({ color: '#F5F5F5', roughness: 0.95 });
  const boden = new THREE.Mesh(new THREE.CircleGeometry(30, 64), bodenMat);
  boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; boden.name = 'Boden';
  szene.add(boden);
  szene.fog = new THREE.Fog('#F5F5F5', 9, 24);

  // Bemaßung
  const masse = new THREE.Group(); masse.name = 'Bemaßung'; szene.add(masse);
  let masseAn = false;
  const linienMat = new THREE.LineBasicMaterial({ color: '#1A1A1A', transparent: true, opacity: 0.75, depthTest: false });

  let modell = null, aktiv = true, laeuft = null, qualitaet = 'gut', hintergrund = 'studio';
  const tastenHandler = [];

  function groesse() {
    const r = behaelter.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false); css.setSize(w, h);
    kamera.aspect = w / h; kamera.updateProjectionMatrix(); zeichnen();
  }
  new ResizeObserver(groesse).observe(behaelter);

  let geplant = false;
  function zeichnen() {
    if (geplant) return; geplant = true;
    requestAnimationFrame(() => { geplant = false; if (steuerung.update()) zeichnen(); renderer.render(szene, kamera); css.render(szene, kamera); });
  }
  steuerung.addEventListener('change', zeichnen);

  function setQualitaet(q) {
    qualitaet = q;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'schnell' ? 1 : q === 'gut' ? 1.6 : 2.5));
    sonne.shadow.mapSize.set(q === 'hoch' ? 4096 : q === 'gut' ? 2048 : 1024, q === 'hoch' ? 4096 : q === 'gut' ? 2048 : 1024);
    if (sonne.shadow.map) { sonne.shadow.map.dispose(); sonne.shadow.map = null; }
    groesse();
  }
  function setHintergrund(k) {
    hintergrund = k;
    const h = HINTERGRUENDE.find(x => x.k === k) || HINTERGRUENDE[0];
    szene.background = new THREE.Color(h.bg); bodenMat.color.set(h.boden); szene.fog.color.set(h.bg);
    behaelter.parentElement.style.background = h.bg;
    zeichnen();
  }

  /* ---------- Modell und Rahmung ---------- */
  function hauptBox(o = modell?.wurzel) { const b = new THREE.Box3(); if (o) { o.updateWorldMatrix(true, true); b.setFromObject(o); } return b; }
  function setModell(m) {
    if (modell) { szene.remove(modell.wurzel); }
    modell = m; szene.add(m.wurzel);
    // Schattenkamera an das Modell anpassen
    const b = hauptBox(), r = Math.max(1.2, b.getSize(new THREE.Vector3()).length() * 0.62);
    Object.assign(sonne.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sonne.shadow.camera.updateProjectionMatrix();
    sonne.target.position.copy(b.getCenter(new THREE.Vector3()));
    if (m.licht) m.licht.intensity = m.licht.userData.an === false ? 0 : 3;
    masseZeichnen(); zeichnen();
  }
  const ANSICHTEN = {
    perspektive: { az: -32, el: 16, t: 'Perspektive' },
    vorne: { az: 0, el: 4, t: 'Vorne' },
    seite: { az: -90, el: 4, t: 'Seite' },
    oben: { az: -20, el: 62, t: 'Oben' },
  };
  function kameraFuer(id, { aspect = kamera.aspect, box = hauptBox(), rand = 1.1 } = {}) {
    const v = ANSICHTEN[id] || ANSICHTEN.perspektive;
    const c = box.getCenter(new THREE.Vector3()), gr = box.getSize(new THREE.Vector3());
    const az = THREE.MathUtils.degToRad(v.az), el = THREE.MathUtils.degToRad(v.el);
    const richtung = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    // Abstand so, dass alle 8 Ecken der Box ins Bild passen
    const fovV = THREE.MathUtils.degToRad(kamera.fov), fovH = 2 * Math.atan(Math.tan(fovV / 2) * aspect);
    const rechts = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), richtung).normalize(), hoch = new THREE.Vector3().crossVectors(richtung, rechts);
    let abst = 0.5;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).sub(c), tiefe = p.dot(richtung), px = Math.abs(p.dot(rechts)), py = Math.abs(p.dot(hoch));
      abst = Math.max(abst, tiefe + px * rand / Math.tan(fovH / 2), tiefe + py * rand / Math.tan(fovV / 2));
    }
    return { pos: c.clone().add(richtung.multiplyScalar(abst)), ziel: c, groesse: gr };
  }
  let flug = 0;
  function ansicht(id, dauer = 650) {
    const { pos, ziel } = kameraFuer(id);
    const p0 = kamera.position.clone(), t0 = steuerung.target.clone(), start = performance.now(), nr = ++flug;
    if (dauer <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) { kamera.position.copy(pos); steuerung.target.copy(ziel); zeichnen(); return; }
    const schritt = () => {
      if (nr !== flug) return;
      const k = Math.min(1, (performance.now() - start) / dauer), e = 1 - Math.pow(1 - k, 3);
      kamera.position.lerpVectors(p0, pos, e); steuerung.target.lerpVectors(t0, ziel, e); zeichnen();
      if (k < 1) requestAnimationFrame(schritt);
    };
    schritt();
  }

  /* ---------- Bemaßung ---------- */
  function schild(text, p, klasse = '') { const d = document.createElement('div'); d.className = `dim-tag ${klasse}`; d.textContent = text; const o = new CSS2DObject(d); o.position.copy(p); return o; }
  function linie(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, linienMat); l.renderOrder = 10; return l; }
  function masslinie(a, b, text, versatz) {
    const g = new THREE.Group();
    const a2 = a.clone().add(versatz), b2 = b.clone().add(versatz);
    g.add(linie(a, a2), linie(b, b2), linie(a2, b2));
    const n = versatz.clone().normalize().multiplyScalar(0.012), d = b2.clone().sub(a2).normalize(), q = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 0, 1)).length() > 0.5 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const pfeil = p => { const k = new THREE.Vector3().crossVectors(d, q).normalize().multiplyScalar(0.012); g.add(linie(p.clone().add(k).add(d.clone().multiplyScalar(0.0)), p.clone().sub(k))); };
    pfeil(a2); pfeil(b2); void n;
    g.add(schild(text, a2.clone().add(b2).multiplyScalar(0.5)));
    return g;
  }
  function masseZeichnen() {
    masse.clear();
    if (!masseAn || !modell) { zeichnen(); return; }
    const m = modell.masse(), B = m.breite / 1000, H = m.hoehe / 1000, T = 0.4;
    const fmt = v => `${Math.round(v).toLocaleString('de-DE')} mm`;
    masse.add(masslinie(new THREE.Vector3(-B / 2, H, T), new THREE.Vector3(B / 2, H, T), fmt(m.breite), new THREE.Vector3(0, 0, 0.16)));
    masse.add(masslinie(new THREE.Vector3(B / 2, H, -T), new THREE.Vector3(B / 2, H, T), fmt(800), new THREE.Vector3(0.16, 0, 0)));
    masse.add(masslinie(new THREE.Vector3(-B / 2, 0, T), new THREE.Vector3(-B / 2, H, T), `Arbeitshöhe ${fmt(m.hoehe)}`, new THREE.Vector3(-0.16, 0, 0.0)));
    if (m.gesamt > m.hoehe) masse.add(masslinie(new THREE.Vector3(B / 2, 0, -T - 0.03), new THREE.Vector3(B / 2, m.gesamt / 1000, -T - 0.03), `Gesamthöhe ${fmt(m.gesamt)}`, new THREE.Vector3(0.2, 0, 0)));
    zeichnen();
  }
  function setBemassung(an) { masseAn = an; masseZeichnen(); }

  /* ---------- Bewegungen ---------- */
  function hoeheFahren(ziel, { geschwindigkeit = 38, beiSchritt } = {}) {
    // geschwindigkeit in mm/s (EL: typischer Spindelhub, Annahme D); manuell: gleiche Darstellung
    if (!modell) return Promise.resolve();
    const nr = laeuft = Symbol('fahrt');
    const start = modell.hoehe, weg = ziel - start, dauer = Math.abs(weg) / geschwindigkeit * 1000;
    const t0 = performance.now();
    return new Promise(fertig => {
      const schritt = () => {
        if (laeuft !== nr || !modell) return fertig();
        const k = dauer ? Math.min(1, (performance.now() - t0) / dauer) : 1;
        const h = modell.setHoehe(start + weg * k);
        beiSchritt?.(h); masseZeichnen(); zeichnen();
        if (k < 1) requestAnimationFrame(schritt); else fertig();
      };
      schritt();
    });
  }
  function stopp() { laeuft = null; }
  function schubladen(auf, dauer = 700) {
    if (!modell?.hatSchubladen) return;
    const s0 = modell.schub, s1 = auf ? 1 : 0, t0 = performance.now();
    const schritt = () => { const k = Math.min(1, (performance.now() - t0) / dauer), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; modell.setSchubladen(s0 + (s1 - s0) * e); zeichnen(); if (k < 1) requestAnimationFrame(schritt); };
    schritt();
  }
  function lichtAn(an) { if (modell?.licht) { modell.licht.userData.an = an; modell.licht.intensity = an ? 3 : 0; } modell?.wurzel.traverse(o => { if (o.name === 'LED-Diffusor' && o.material.emissive) o.material.emissiveIntensity = an ? 2.2 : 0; }); zeichnen(); }

  // Tasten am Bedienteil: gedrückt halten fährt, loslassen hält an
  const ray = new THREE.Raycaster(), maus = new THREE.Vector2();
  function treffer(e) {
    if (!modell?.tasten.length) return null;
    const r = renderer.domElement.getBoundingClientRect();
    maus.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(maus, kamera);
    return ray.intersectObjects(modell.tasten, false)[0]?.object.userData.taste || null;
  }
  renderer.domElement.addEventListener('pointermove', e => { renderer.domElement.style.cursor = treffer(e) ? 'pointer' : ''; });
  renderer.domElement.addEventListener('pointerdown', e => {
    const t = treffer(e); if (!t) return;
    e.stopImmediatePropagation(); steuerung.enabled = false;
    for (const h of tastenHandler) h(t, true);
    const los = () => { steuerung.enabled = true; for (const h of tastenHandler) h(t, false); window.removeEventListener('pointerup', los); };
    window.addEventListener('pointerup', los);
  }, true);

  /* ---------- Bild und 3D-Modell ---------- */
  function bild(w, h, { ansichtId = null, typ = 'image/png', ohneSchilder = true } = {}) {
    const alt = { pos: kamera.position.clone(), ziel: steuerung.target.clone(), aspect: kamera.aspect, pr: renderer.getPixelRatio(), groesse: renderer.getSize(new THREE.Vector2()) };
    const masseWar = masse.visible; if (ohneSchilder) masse.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    kamera.aspect = w / h; kamera.updateProjectionMatrix();
    if (ansichtId) { const k = kameraFuer(ansichtId, { aspect: w / h }); kamera.position.copy(k.pos); kamera.lookAt(k.ziel); }
    renderer.render(szene, kamera);
    const url = renderer.domElement.toDataURL(typ, 0.92);
    masse.visible = masseWar;
    renderer.setPixelRatio(alt.pr); renderer.setSize(alt.groesse.x, alt.groesse.y, false);
    kamera.position.copy(alt.pos); steuerung.target.copy(alt.ziel); kamera.aspect = alt.aspect; kamera.updateProjectionMatrix(); kamera.lookAt(alt.ziel);
    zeichnen();
    return url;
  }
  async function glb() {
    const ex = new GLTFExporter();
    const kopie = modell.wurzel;
    const daten = await ex.parseAsync(kopie, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
    return new Blob([daten], { type: 'model/gltf-binary' });
  }

  setQualitaet(qualitaet); setHintergrund(hintergrund);
  return {
    renderer, szene, kamera, steuerung, setModell, ansicht, kameraFuer, setHintergrund, setQualitaet, setBemassung, hoeheFahren, stopp, schubladen, lichtAn,
    bild, glb, zeichnen, masseZeichnen, aufTaste: fn => tastenHandler.push(fn),
    get qualitaet() { return qualitaet; }, get hintergrund() { return hintergrund; }, get bemassung() { return masseAn; }, ANSICHTEN,
    set aktiv(v) { aktiv = v; }, get aktiv() { return aktiv; },
  };
}
