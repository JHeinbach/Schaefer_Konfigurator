/* =====================================================================
   GFX – Qualitätsstufe, Hilfsmaterialien (Bemaßung), prozedurale Texturen.
   Die Produktmaterialien (Pulverbeschichtung nach RAL, Verzinkung, Holz,
   Lochbleche) liefert der 3D-Baukasten der Plattform (assets/js/kit.js).
   ---------------------------------------------------------------------
   Inhalt
     1. Qualitätsstufe (standard | high | ultra) und Anisotropie
     2. Hilfsmaterialien für Bemaßung und Schwenkbereiche
     3. Prozedurale Texturen (Zwischenspeicher)
   ===================================================================== */
const GFX = (() => {
  let renderer = null, maxAniso = 1;
  const quality = { level: 'high' };   // 'standard' | 'high' | 'ultra'
  const cache = new Map();
  const M = {};
  function init(r) { renderer = r; maxAniso = r.capabilities.getMaxAnisotropy(); initKit(r); defineKitMaterials(); }
  function defineMaterials() {
    M.dimLine = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    M.dimMesh = new THREE.MeshBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    M.swing = new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
    M.swingLine = new THREE.LineDashedMaterial({ color: '#009FE3', dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.8 });
  }
  function canvasTex(key, w, h, draw, { srgb = true, repeat = false, flipY = true } = {}) {
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso; t.flipY = flipY;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    cache.set(key, t); return t;
  }
  return { init, quality, M, defineMaterials, canvasTex, maxAniso: () => maxAniso, clearCache: prefix => { for (const k of [...cache.keys()]) if (!prefix || k.startsWith(prefix)) { const v = cache.get(k); if (v && v.dispose) v.dispose(); cache.delete(k); } } };
})();
