/* =====================================================================
   Raumplaner – Spindmodelle für viele Spinde auf einmal
   ---------------------------------------------------------------------
   Jede Spindart wird EINMAL mit dem echten 3D-Baukasten des Konfigurators gebaut (builders/locker.js),
   danach zu wenigen Teilkörpern je Material zusammengefasst („gebacken“). Alle Spinde dieser Art
   zeichnet die Bühne als Instanzen – 100 Spinde kosten so kaum mehr als einer.
   Inhalt
     1. Baukasten-Parameter aus den Werten der Spindart (wie das Produkt „spind“)
     2. backen(group): sichtbare Teile in Weltlage je Material zusammenfassen (auch Mehrfachmaterial)
     3. spindVorlage(werte): gebackene Vorlage aus dem Zwischenspeicher (Promise)
   ===================================================================== */
import * as THREE from 'three';
import { sichtbareModellBox } from '../model-bounds.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD, buildModel } from '../builders/index.js';
import { requestJson } from '../request.js';
import { waitForSurfaceTextures } from '../kit.js';
import { loadSurfaceLibrary } from '../surface-library.js';
import { STANDARD_WERTE } from '/shared/raumplan.js';

/* 1. Parameter wie in data/seed/products/06-spind.json (model.params) */
export function lockerParams(werte = {}) {
  const w = { ...STANDARD_WERTE, ...werte };
  return { compartments: Number(w.abteile), compWidth: Number(w.abteilbreite), tiers: '1', height: 1700, depth: 500, base: w.unterbau,
    doorStyle: 'schlitze', lock: w.verschluss, bodyColor: w.korpus, doorColor: w.tuer, baseColor: '9005', nameplate: true };
}

/* 2. Backen */
const sichtbar = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
function teilGeometrie(geo, matrix, gruppe) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (gruppe) {
    const out = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = g.attributes[k]; if (!a) continue;
      out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gruppe.start * a.itemSize, (gruppe.start + gruppe.count) * a.itemSize), a.itemSize));
    }
    g.dispose(); g = out;
  }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.applyMatrix4(matrix);
  if (matrix.determinant() < 0) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 3) for (const a of [pos, g.attributes.normal, g.attributes.uv]) for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t); }
  }
  g.groups = [];
  return g;
}
/** @returns {{ teile: { geometrie: THREE.BufferGeometry, material: THREE.Material }[], box: THREE.Box3 }} */
export function backen(root) {
  root.updateMatrixWorld(true);
  const jeMat = new Map();
  const dazu = (mat, g) => { if (!jeMat.has(mat)) jeMat.set(mat, []); jeMat.get(mat).push(g); };
  root.traverse(o => {
    if (!o.isMesh || !sichtbar(o) || o.userData.pick || o.name === 'Trefferkörper') return;
    if (o.isInstancedMesh) {
      const instance = new THREE.Matrix4();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, instance); instance.premultiply(o.matrixWorld); if(Array.isArray(o.material)&&o.geometry.groups.length){for(const gr of o.geometry.groups){const m=o.material[gr.materialIndex];if(m&&m.visible!==false)dazu(m,teilGeometrie(o.geometry,instance,gr));}}else{const m=[].concat(o.material)[0];if(m&&m.visible!==false)dazu(m,teilGeometrie(o.geometry,instance,null));} }
      return;
    }
    const mats = [].concat(o.material);
    if (mats.every(m => !m || m.visible === false)) return;
    if (Array.isArray(o.material) && o.geometry.groups.length) {
      for (const gr of o.geometry.groups) { const m = o.material[gr.materialIndex]; if (m && m.visible !== false) dazu(m, teilGeometrie(o.geometry, o.matrixWorld, gr)); }
    } else dazu(mats[0], teilGeometrie(o.geometry, o.matrixWorld, null));
  });
  const teile = [];
  for (const [material, geos] of jeMat) {
    const g = mergeGeometries(geos, false); geos.forEach(x => x.dispose());
    if (g) { g.computeBoundingSphere(); teile.push({ geometrie: g, material }); }
  }
  const box = sichtbareModellBox(root);
  return { teile, box };
}

/* 3. Zwischenspeicher je Spindart (Schlüssel = Werte) */
const vorlagen = new Map();
export const vorlagenSchluessel = typ => JSON.stringify([typ.produktId || 'spind', typ.produktVersion || null, typ.werte]);
export function spindVorlage(typ) {
  const k = vorlagenSchluessel(typ);
  if (!vorlagen.has(k)) {
    vorlagen.set(k, (async () => {
      // Holz der Sitzbank kommt aus der Oberflächenbibliothek; ohne Server gelten die eingebauten Standardtexturen
      try { await loadSurfaceLibrary(); } catch { /* Standardtexturen */ }
      let g;
      if (typ.produktId === 'kleiderspind-ba26') {
        // Kleiderspind KL26: dieselben CAD-Teile wie auf der Startseite, ohne Innenleben (viele Spinde auf einmal)
        const { bausatzLaden, aufbauen, auswahlAus } = await import('/betriebseinrichtung/js/bausatz.js');
        g = aufbauen(await bausatzLaden(), auswahlAus(typ.werte, false));
        const weg = []; g.traverse(o => { if (o.userData.detail) weg.push(o); }); weg.forEach(o => o.removeFromParent());
      } else if (typ.produktId) {
        const { definition } = await requestJson('/api/produkt/' + encodeURIComponent(typ.produktId) + '?bereich=' + (typ.bereich || 'betrieb') + (typ.produktVersion ? '&version=' + typ.produktVersion : ''));
        g = await buildModel(definition, typ.werte, { example: false });
      } else g = BUILD.locker(lockerParams(typ.werte));
      if (!g) throw new Error('Das Produktmodell konnte nicht geladen werden.');
      g.updateMatrixWorld(true);
      const box = sichtbareModellBox(g), center = box.getCenter(new THREE.Vector3());
      const wrap = new THREE.Group(); wrap.add(g); g.position.x -= center.x; g.position.y -= box.min.y; g.position.z -= box.min.z;
      try { await waitForSurfaceTextures(); } catch { /* Standardtexturen */ }
      return backen(wrap);
    })().catch(e => { vorlagen.delete(k); throw e; }));
  }
  return vorlagen.get(k);
}
