/* =====================================================================
   3D-Motor des IT-Planers: ein Zeichner, eine Szene, eine Kamera für alle Module
   ---------------------------------------------------------------------
   Der Motor lebt außerhalb der Komponenten: Beim Wechsel zwischen Raum, Klima und Präsentation bleibt das Modell stehen, nur die Zeichenfläche
   wandert ins neue Fenster (einhaengen). Gezeichnet wird nur bei Bedarf (neuZeichnen) oder solange jemand mitläuft (jedesBild).
   raumZeigen(projekt, raum, ansicht) baut das Modell neu, wenn sich etwas geändert hat; gleiche Bausteine bleiben im Speicher (anzeige.js).
   schrankZeigen(projekt, schrank, { tueren }) zeigt stattdessen einen einzelnen Schrank in voller Genauigkeit.
   Schnittstelle für andere Module: api (siehe docs/PLANER-ARCHITEKTUR.md, Abschnitt 3D).
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { initKit } from 'konfigurator/kit';
import { createBaukasten } from '/app/konfigurator/baukasten.js';
import { anzeigen } from '../../../werkzeug/bau/anzeige.js';
import { raumModell, hoeheVon, schrankModell } from '../../kern/bau.js';
import { freieObjekte, schrankDaten } from '../../kern/bruecke.js';
import { schrankmasse } from '../../kern/schrankplan.js';
import { platzMasse, platzMitte } from '../../kern/geometrie.js';
import { techVon } from '../../kern/technik.js';

let motor = null;
export const holeMotor = () => (motor ||= baueMotor());

/** Fotostudio als Umgebungslicht: helle Flächen in einem grauen Raum, wie auf der Bühne des Konfigurators */
function studio(renderer) {
  const s = new THREE.Scene(), raum = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshBasicMaterial({ color: '#909294', side: THREE.BackSide }));
  raum.position.y = 3.5; s.add(raum);
  for (const [w, h, x, y, z, rx, ry, st] of [[6, 4, 0, 7.9, 0, Math.PI / 2, 0, 4.2], [1.4, 6, -7.9, 3.5, 1, 0, Math.PI / 2, 3], [2.4, 6, 7.9, 3.5, -1, 0, -Math.PI / 2, 2.8], [5, 4, 4.5, 3.2, -7.9, 0, 0, 1.2], [9, 4, 0, 3, 7.9, 0, Math.PI, 2.4], [7, 1, 0, 0.4, -7.9, 0, 0, 0.8]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.set('#ffffff').multiplyScalar(st); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.02);
  pm.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt.texture;
}

function baueMotor() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); initKit(renderer);
  const canvas = renderer.domElement; canvas.className = 'szene-bild'; canvas.tabIndex = 0; canvas.setAttribute('aria-label', '3D-Ansicht des Raums');
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#EEF1F3'); scene.environment = studio(renderer); scene.environmentIntensity = 0.8;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200); camera.position.set(6, 5, 9);
  const lenkung = new OrbitControls(camera, canvas); lenkung.enableDamping = true; lenkung.dampingFactor = 0.12; lenkung.maxPolarAngle = Math.PI * 0.497; lenkung.minDistance = 0.4; lenkung.maxDistance = 90; lenkung.zoomToCursor = true;
  const himmel = new THREE.HemisphereLight('#ffffff', '#b8bcc2', 0.34), sonne = new THREE.DirectionalLight('#ffffff', 1.8), kante = new THREE.DirectionalLight('#eef3ff', 0.5), fuell = new THREE.DirectionalLight('#f2f5fa', 0.4);
  kante.position.set(-4, 3, -4); fuell.position.set(5, 2.2, 1.5); sonne.castShadow = true; sonne.shadow.mapSize.set(4096, 4096); sonne.shadow.bias = -0.0003; sonne.shadow.normalBias = 0.02; sonne.shadow.radius = 4;
  scene.add(himmel, sonne, sonne.target, kante, fuell);

  /* ---------- Zeichnen ---------- */
  let dreckig = true, laeuft = 0, zuletzt = 0, fahrt = null; const mit = new Set();
  const neuZeichnen = (schatten = false) => { dreckig = true; if (schatten) renderer.shadowMap.needsUpdate = true; anwerfen(); };
  const anwerfen = () => { if (!laeuft && canvas.isConnected) laeuft = requestAnimationFrame(bild); };
  function bild(t) {
    laeuft = 0; const dt = Math.min(0.1, (t - zuletzt) / 1000 || 0.016); zuletzt = t;
    if (fahrt) fahren(dt);
    if (lenkung.update()) dreckig = true;
    for (const f of [...mit]) f(dt);
    if (mit.size) dreckig = true;
    if (dreckig) { dreckig = false; renderer.render(scene, camera); anwerfen(); }
  }
  lenkung.addEventListener('change', () => neuZeichnen());
  lenkung.addEventListener('start', () => { fahrt = null; });
  canvas.addEventListener('webglcontextrestored', () => { scene.environment = studio(renderer); neuZeichnen(true); });

  /* ---------- Kamera ---------- */
  function fahren(dt) {
    fahrt.t = Math.min(1, fahrt.t + dt / fahrt.dauer); const k = 1 - (1 - fahrt.t) ** 3;
    camera.position.lerpVectors(fahrt.vonP, fahrt.von, k); lenkung.target.lerpVectors(fahrt.vonZ, fahrt.nach, k); dreckig = true;
    if (fahrt.t >= 1) { const f = fahrt; fahrt = null; f.fertig?.(); }
  }
  /** von = Standort, nach = Blickziel (Meter) */
  const kamera = ({ von, nach, dauer = 0.7 }) => new Promise(fertig => {
    const v = new THREE.Vector3(...von), n = new THREE.Vector3(...nach);
    if (!dauer || matchMedia('(prefers-reduced-motion: reduce)').matches) { fahrt = null; camera.position.copy(v); lenkung.target.copy(n); lenkung.update(); neuZeichnen(); fertig(); return; }
    fahrt = { t: 0, dauer, vonP: camera.position.clone(), vonZ: lenkung.target.clone(), von: v, nach: n, fertig }; neuZeichnen();
  });
  /** Ganzer Raum oder ein Kasten { x0, x1, y0, y1, z0, z1 } in Metern im Bild; richtung = Blick von dort */
  function einpassen(kasten, { richtung = [0.55, 0.62, 1], dauer = 0.7, luft = 1.12 } = {}) {
    const k = kasten || aktuell.kasten; if (!k) return Promise.resolve();
    const m = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, (k.z0 + k.z1) / 2], r = Math.hypot(k.x1 - k.x0, k.y1 - k.y0, k.z1 - k.z0) / 2, h = camera.fov * Math.PI / 360, w = Math.atan(Math.tan(h) * camera.aspect), d = r * luft / Math.sin(Math.min(h, w)), q = new THREE.Vector3(...richtung).normalize().multiplyScalar(d);
    return kamera({ von: [m[0] + q.x, m[1] + q.y, m[2] + q.z], nach: m, dauer });
  }

  /* ---------- Modell ---------- */
  const modell = new THREE.Group(), zusatz = new THREE.Group(); modell.name = 'Raum'; zusatz.name = 'Zusatz'; scene.add(modell, zusatz);
  const aktuell = { projekt: null, raum: null, schrank: null, ansicht: '', w: null, treffer: [], kasten: null, dauer: 0 }, baukasten = createBaukasten({ basis: '/', name: 'Raum' }), beiNeu = new Set();
  const wegwerfen = w => w.traverse(o => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
  function raumZeigen(projekt, raum, ansicht = {}) {
    const a = JSON.stringify(ansicht);
    if (aktuell.raum === raum && aktuell.schraenke === projekt.schraenke && aktuell.geraete === projekt.geraete && aktuell.ansicht === a) return aktuell;
    const t0 = performance.now(), neuerRaum = aktuell.raum?.id !== raum.id, w = anzeigen(baukasten, raumModell(projekt, raum, ansicht));
    einsetzen(w, { projekt, raum, schrank: null, schraenke: projekt.schraenke, geraete: projekt.geraete, ansicht: a, treffer: trefferKaesten(projekt, raum), kasten: { x0: -raum.breite / 2000, x1: raum.breite / 2000, y0: 0, y1: raum.hoehe / 1000, z0: -raum.tiefe / 2000, z1: raum.tiefe / 2000 } }, t0);
    licht(Math.max(raum.breite, raum.tiefe) / 1000 * 0.75 + 2);
    if (neuerRaum) einpassen(null, { dauer: 0 });
    for (const f of beiNeu) f(aktuell);
    neuZeichnen(true); return aktuell;
  }
  function einsetzen(w, daten, t0) {
    if (aktuell.w) { modell.remove(aktuell.w); wegwerfen(aktuell.w); }
    modell.add(w); w.updateMatrixWorld(true); Object.assign(aktuell, daten, { w, dauer: performance.now() - t0 });
  }
  /** Sonne und Schattenfeld für ein Modell mit s Metern Halbmesser */
  function licht(s) { const c = sonne.shadow.camera; sonne.position.set(s * 0.45, s * 1.3, s * 0.65); sonne.target.position.set(0, 0, 0); Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: s * 4 }); c.updateProjectionMatrix(); }
  /** Bewegliche Türen eines einzelnen Schranks (anims aus dem Baukasten) */
  function tuerenStellen(stand) { for (const a of Object.values(aktuell.w?.userData.anims || {})) if (a.door && a.group === 'tueren') a.set(stand === 'auf' ? 1 : 0); neuZeichnen(true); }
  function schrankZeigen(projekt, schrank, { tueren = 'auf' } = {}) {
    if (aktuell.schrank === schrank && aktuell.geraete === projekt.geraete && aktuell.ansicht === tueren) return aktuell;
    const ohne = tueren === 'ohne';
    // Nur die Türen anders: das Modell bleibt stehen
    if (aktuell.schrank === schrank && aktuell.geraete === projekt.geraete && ohne === (aktuell.ansicht === 'ohne')) { aktuell.ansicht = tueren; tuerenStellen(tueren); return aktuell; }
    const t0 = performance.now(), neu = aktuell.schrank?.id !== schrank.id, w = anzeigen(baukasten, schrankModell(projekt, schrank, tueren)), d = schrankDaten(projekt, schrank), m = schrankmasse(d.eintrag, d.v), { breite: B, hoehe: H, tiefe: T } = d.masse;
    const treffer = m.senkrecht ? [] : d.b.plaetze.filter(q => q.einbau).flatMap(q => { const f = m.felder.find(x => q.he >= x.start && q.he < x.start + x.n), t = (techVon(q.id)?.tiefe || 120) / 1000; return f ? [{ art: 'einbau', id: q.einbau.id, x: f.x / 1000, y: (f.y + (q.he - f.start) * f.einheit) / 1000, z: f.vorn / 1000 - t / 2, dreh: 0, b: (f.weite === 21 ? 0.537 : 0.4826), h: q.hoehe * f.einheit / 1000, t }] : []; });
    einsetzen(w, { projekt, raum: null, schrank, schraenke: projekt.schraenke, geraete: projekt.geraete, ansicht: tueren, treffer, kasten: { x0: -B / 2000, x1: B / 2000, y0: 0, y1: H / 1000, z0: -T / 2000, z1: T / 2000 } }, t0);
    licht(2.6); tuerenStellen(tueren); if (neu) einpassen(null, { dauer: 0, richtung: [0.42, 0.22, 1], luft: 0.94 }); neuZeichnen(true); return aktuell;
  }
  /** Kästen zum Anklicken: Plätze der Reihen und freie Objekte, in Metern mit Drehung */
  function trefferKaesten(p, raum) {
    const y = raum.doppelboden, l = [];
    for (const q of raum.reihen) q.plaetze.forEach((t, i) => { const m = platzMasse(p, raum, t.typ), [x, z] = platzMitte(p, raum, q, i); if (t.typ !== 'L') l.push({ art: 'platz', id: t.id, reihe: q.id, x: x / 1000, y: y / 1000, z: z / 1000, dreh: q.r * 90, b: m.breite / 1000, h: m.hoehe / 1000, t: m.tiefe / 1000 }); });
    for (const o of freieObjekte(p, raum)) { const pos = hoeheVon(raum, o); l.push({ art: 'objekt', id: o.objekt.id, x: pos[0] / 1000, y: pos[1] / 1000, z: pos[2] / 1000, dreh: o.objekt.dreh, b: o.masse.breite / 1000, h: o.masse.hoehe / 1000, t: o.masse.tiefe / 1000 }); }
    return l;
  }
  const strahl = new THREE.Raycaster(), maus = new THREE.Vector2(), box = new THREE.Box3(), inv = new THREE.Matrix4(), lage = new THREE.Matrix4(), punkt = new THREE.Vector3();
  const zeiger = e => { const r = canvas.getBoundingClientRect(); maus.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); strahl.setFromCamera(maus, camera); };
  /** Was liegt unter dem Mauszeiger? { art, id, reihe?, punkt: [x, y, z] } oder null */
  function treffer(e) {
    zeiger(e); let best = null, weit = Infinity; const lokalStrahl = new THREE.Ray();
    for (const k of aktuell.treffer) {
      lage.makeRotationY(k.dreh * Math.PI / 180).setPosition(k.x, k.y, k.z); inv.copy(lage).invert(); lokalStrahl.copy(strahl.ray).applyMatrix4(inv); box.min.set(-k.b / 2, 0, -k.t / 2); box.max.set(k.b / 2, k.h, k.t / 2);
      if (!lokalStrahl.intersectBox(box, punkt)) continue; punkt.applyMatrix4(lage); const d = punkt.distanceTo(strahl.ray.origin); if (d < weit) { weit = d; best = { art: k.art, id: k.id, reihe: k.reihe, punkt: punkt.toArray(), kasten: k }; }
    }
    return best;
  }
  /** Punkt auf einer waagerechten Ebene in Höhe y (m) unter dem Mauszeiger */
  function bodenpunkt(e, y = (aktuell.raum?.doppelboden || 0) / 1000) { zeiger(e); return strahl.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), punkt) ? [punkt.x, punkt.z] : null; }

  /* ---------- Schnittstelle ---------- */
  const gruppen = new Map();
  /** Eigene Gruppe eines Moduls in Metern, Nullpunkt Raummitte auf dem Rohboden */
  const gruppe = name => { if (!gruppen.has(name)) { const g = new THREE.Group(); g.name = name; zusatz.add(g); gruppen.set(name, g); } return gruppen.get(name); };
  function gruppeLeeren(name) { const g = gruppen.get(name); if (!g) return; g.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) { if (!o.geometry.userData.shared) o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose?.(); } }); g.clear(); neuZeichnen(); }
  /** Technik durchscheinend zeichnen (0 bis 1), damit Luft und Kabel sichtbar bleiben */
  const blass = new Map();
  function deckkraft(d) {
    // Wechselt „transparent“, muss der Werkstoff neu übersetzt werden, sonst zeichnet three.js ihn weiter deckend
    const setze = (m, werte) => { if (m.transparent !== werte.transparent) m.needsUpdate = true; Object.assign(m, werte); };
    for (const [m, alt] of blass) setze(m, alt); blass.clear();
    if (d < 1 && aktuell.w) aktuell.w.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (!blass.has(m)) { blass.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite }); setze(m, { transparent: true, opacity: m.opacity * d, depthWrite: false }); } });
    neuZeichnen();
  }
  /** Bild in beliebiger Größe → Blob (PNG oder JPEG). hintergrund: Farbe oder null für durchsichtig */
  async function foto({ breite = 1920, hoehe = 1080, hintergrund = '#ffffff', typ = 'image/png', guete = 0.92 } = {}) {
    const alt = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), as = camera.aspect, bg = scene.background;
    scene.background = hintergrund ? new THREE.Color(hintergrund) : null; renderer.setPixelRatio(1); renderer.setSize(breite, hoehe, false); camera.aspect = breite / hoehe; camera.updateProjectionMatrix();
    try { renderer.render(scene, camera); return await new Promise(ja => canvas.toBlob(ja, typ, guete)); } finally { scene.background = bg; renderer.setPixelRatio(pr); renderer.setSize(alt.x, alt.y, false); camera.aspect = as; camera.updateProjectionMatrix(); neuZeichnen(); }
  }
  function groesse(b, h) { if (!b || !h) return; renderer.setSize(b, h, false); camera.aspect = b / h; camera.updateProjectionMatrix(); neuZeichnen(); }
  const jedesBild = f => { mit.add(f); anwerfen(); return () => mit.delete(f); };
  const api = { THREE, scene, camera, canvas, renderer, lenkung, aktuell, gruppe, gruppeLeeren, neuZeichnen, jedesBild, kamera, einpassen, foto, deckkraft, treffer, bodenpunkt, raumZeigen, schrankZeigen, beiNeuemModell: f => { beiNeu.add(f); return () => beiNeu.delete(f); } };
  return {
    api, groesse,
    /** Zeichenfläche in ein Element setzen → aushängen */
    einhaengen(el) { el.prepend(canvas); const o = new ResizeObserver(() => { const r = el.getBoundingClientRect(); groesse(r.width, r.height); }); o.observe(el); const r = el.getBoundingClientRect(); groesse(r.width, r.height); neuZeichnen(true); return () => { o.disconnect(); if (canvas.parentNode === el) canvas.remove(); }; },
  };
}
