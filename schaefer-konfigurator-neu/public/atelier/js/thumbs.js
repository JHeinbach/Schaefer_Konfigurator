/* =====================================================================
   SCHÄFER Atelier – Studiofotos aus dem 3D-Modell
   ---------------------------------------------------------------------
   Ein zweiter, unsichtbarer Renderer erzeugt freigestellte Produktfotos:
   • Bildkarten der Optionen (jede Variante als eigenes Foto)
   • Bildserie der Zusammenfassung und des Datenblatts (Gesamt, Front, Seite, Detail, Innen)
   Gleiches Studiolicht wie die Bühne, Hintergrund transparent, weicher Bodenschatten.
   Aufträge laufen nacheinander im Leerlauf; veraltete Aufträge werden verworfen.
   Inhalt
     1. Renderer, Licht, Schatten
     2. shoot(group, { w, h, view }): ein Foto als Blob-URL
     3. Warteschlange mit Zwischenspeicher
   ===================================================================== */
import * as THREE from 'three';
import { loadEnvironment } from './env.js';

export function createPhotographer({ env = 'studio_small_09', envRot = 4.3 } = {}) {
  /* 1. Renderer, Licht, Schatten */
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const ready = loadEnvironment(renderer, `/atelier/env/${env}.rgbe.png`).then(e => { scene.environment = e.texture; scene.environmentRotation.set(0, envRot, 0); });
  const key = new THREE.DirectionalLight(0xfffaf2, 1.0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 9; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1a1712 }));
  ground.receiveShadow = true; scene.add(ground);
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1712, alphaMap: blobTex, transparent: true, opacity: 0.55, depthWrite: false }));
  blob.position.y = 0.0005; scene.add(blob);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.02, 100);

  function measure(g) {
    const box = new THREE.Box3(); g.updateMatrixWorld(true);
    g.traverse(o => { if (!o.isMesh || !o.visible || o.userData.noFit || o.layers.mask === 2) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); });
    return box;
  }

  /* 2. Ein Foto. view: { dir, target (Modellkoordinaten), span, zoom, open, fill } */
  async function shoot(group, { w = 360, h = 360, view = {}, type = 'image/webp', quality = 0.9 } = {}) {
    await ready;
    if (typeof view === 'function') view = view(group) || {};
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    scene.add(group);
    const b0 = measure(group), c0 = b0.getCenter(new THREE.Vector3());
    group.position.x -= c0.x; group.position.z -= c0.z; group.position.y -= b0.min.y;
    // Bewegungen: für Innenansichten öffnen, sonst geschlossen
    for (const a of Object.values(group.userData.anims || {})) { try { a.set(view.open && (a.openWithView || view.openAll) ? 1 : 0); } catch { /* Baukasten */ } }
    const box = measure(group), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(...(view.dir || [0.62, 0.26, 1])).normalize();
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect, fill = view.fill || (camera.aspect < 0.95 ? 0.74 : 0.8);
    let target = center.clone(), dist;
    if (view.target) { target = new THREE.Vector3().fromArray(view.target); group.localToWorld(target); }
    if (view.span) dist = (view.span / 2) / (tv * 0.9);
    else {
      const az = Math.atan2(dir.x, dir.z), horiz = Math.abs(size.x * Math.cos(az)) + Math.abs(size.z * Math.sin(az)), depth = Math.abs(size.x * Math.sin(az)) + Math.abs(size.z * Math.cos(az));
      const el = Math.asin(Math.min(1, Math.max(-1, dir.y))), vert = size.y * Math.cos(el) + depth * Math.sin(Math.abs(el));
      dist = (Math.max((vert / 2) / (tv * fill), (horiz / 2) / (th * fill)) + depth / 2) * (view.zoom || 1);
      if (view.dyRel) target.y += view.dyRel * size.y;
    }
    camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
    camera.near = Math.max(0.01, dist / 100); camera.far = dist * 20; camera.updateProjectionMatrix();
    const r = Math.max(size.x, size.y, size.z) * 1.2 + 0.4, sc = key.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = r * 8; sc.updateProjectionMatrix();
    key.position.copy(center).add(new THREE.Vector3(-0.45, 1.2, 0.55).normalize().multiplyScalar(r * 3)); key.target.position.copy(center);
    ground.scale.set(r * 8, 1, r * 8); ground.position.set(center.x, 0, center.z);
    blob.scale.set(size.x * 1.25 + 0.15, 1, size.z * 1.4 + 0.15); blob.position.set(center.x, 0.0005, center.z);
    blob.visible = ground.visible = view.ground !== false;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    scene.remove(group);
    const blobOut = await new Promise(res => canvas.toBlob(res, type, quality));
    return URL.createObjectURL(blobOut);
  }

  /* 3. Warteschlange mit Zwischenspeicher: key → Promise<url> */
  const cache = new Map(); let chain = Promise.resolve(); let generation = 0;
  /** build: () => Promise<Group> (wird nach dem Foto freigegeben) */
  function photo(keyStr, build, opts, { dispose } = {}) {
    if (cache.has(keyStr)) return cache.get(keyStr);
    const gen = generation;
    const p = chain.then(async () => {
      if (gen !== generation) throw Object.assign(new Error('verworfen'), { stale: true });
      await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 120 }));
      const g = await build();
      try { return await shoot(g, opts); } finally { dispose?.(g); }
    });
    chain = p.catch(() => {});
    p.catch(() => cache.delete(keyStr));
    cache.set(keyStr, p);
    if (cache.size > 160) { const [k, old] = cache.entries().next().value; cache.delete(k); old.then(u => URL.revokeObjectURL(u)).catch(() => {}); }
    return p;
  }
  return { photo, shoot, cancelPending() { generation++; }, ready };
}
