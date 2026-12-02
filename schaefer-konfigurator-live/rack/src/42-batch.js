/* =====================================================================
   STATISCHES BATCHING – weniger Draw Calls, gleiche Optik
   Alle unbeweglichen Einzelteile eines Containers (Schrank, Türflügel,
   Seitenwand-Gruppe, Gerät, Kühlgerät …) werden je Material zu einem Mesh
   zusammengefasst. Die benannte Originalstruktur bleibt erhalten und wird für
   CAD-/glTF-Exporte kurzzeitig wiederhergestellt (suspend).
   ---------------------------------------------------------------------
   Inhalt (alles im Modul Batch)
     1. collect(): unbewegliche Meshes je Container finden
     2. batchContainer(): je Material zu einem Mesh zusammenfassen
     3. addProxies(): unsichtbare Trefferkörper für Auswahl und Hover
     4. instanceClones(): gleiche Teile als Instanzen
     5. apply(root) / suspend(root): Batching einschalten bzw. für Exporte aufheben
   ===================================================================== */
const Batch = (() => {
  const needsUv = m => !!(m.map || m.alphaMap || m.normalMap || m.roughnessMap || m.metalnessMap || m.bumpMap || m.aoMap || m.emissiveMap);
  // Geräte sind keine eigenen Container: ihre Teile werden mit dem Schrank zusammengefasst, Auswahl und Hover laufen über einen unsichtbaren Trefferkörper
  const isDevice = o => o.userData && o.userData.pick && o.userData.pick.kind === 'device';
  const isPickable = o => o.userData && o.userData.pick && ['device', 'door', 'aisleDoor', 'cooler'].includes(o.userData.pick.kind);
  const isContainer = o => !!(o.userData && !isDevice(o) && (o.userData.rackId || o.userData.cooler || o.userData.pick || o.userData.isSides || (o.userData.aisle && typeof o.userData.aisle === 'object') || o.userData.batchRoot));
  const attrKey = (g, m) => Object.keys(g.attributes).filter(k => k === 'position' || k === 'normal' || (k === 'color' && m.vertexColors) || (k === 'uv' && needsUv(m))).sort().join('+');

  // Meshes, deren nächster Container `c` ist (keine LODs, keine Animation, keine Transparenz)
  function collect(c, node, out) {
    for (const ch of node.children) {
      if (ch.isLOD || ch.userData.spin || ch.userData.noBatch || ch.userData.batch || ch.isCSS2DObject) continue;
      if (isContainer(ch)) continue;
      if (ch.isMesh && !ch.isInstancedMesh && !Array.isArray(ch.material) && ch.visible && ch.material.visible !== false && !ch.material.transparent && ch.renderOrder === 0 && ch.geometry && ch.geometry.attributes.position && !ch.material.userData.noBatch) out.push(ch);
      if (ch.children.length) collect(c, ch, out);
    }
  }
  // Gespiegelte Teile (negative Skalierung): beim Einbacken der Matrix dreht sich der Umlaufsinn der Dreiecke um.
  // Three.js gleicht das nur für eigenständige Meshes aus – im zusammengefassten Mesh würden sonst die Außenflächen
  // weggeschnitten (z. B. dunkle Nut an den gespiegelten Eckpfosten, falsche Schatten). Daher Umlaufsinn zurückdrehen.
  function flipWinding(g) {
    for (const a of Object.values(g.attributes)) {
      if (a.isInterleavedBufferAttribute) continue;
      const arr = a.array, n = a.itemSize;
      for (let i = 0; i + 2 < a.count; i += 3) {
        const o1 = (i + 1) * n, o2 = (i + 2) * n;
        for (let k = 0; k < n; k++) { const t = arr[o1 + k]; arr[o1 + k] = arr[o2 + k]; arr[o2 + k] = t; }
      }
      a.needsUpdate = true;
    }
  }
  function batchContainer(c) {
    if (c.userData._batch || c.userData._batched) return;
    c.userData._batched = true;
    const list = []; collect(c, c, list);
    if (list.length < 2) return;
    c.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(c.matrixWorld).invert();
    const groups = new Map();
    for (const m of list) {
      const k = `${m.material.uuid}|${attrKey(m.geometry, m.material)}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}`;
      let g = groups.get(k); if (!g) { g = []; groups.set(k, g); } g.push(m);
    }
    const removed = [], merged = [], rel = new THREE.Matrix4();
    for (const ms of groups.values()) {
      if (ms.length < 2) continue;
      const keep = attrKey(ms[0].geometry, ms[0].material).split('+');
      const geos = ms.map(m => {
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a);
        g.morphAttributes = {};
        rel.multiplyMatrices(inv, m.matrixWorld); g.applyMatrix4(rel);
        if (rel.determinant() < 0) flipWinding(g);
        return g;
      });
      const mg = mergeGeometries(geos, false);
      geos.forEach(g => g.dispose());
      if (!mg) continue;
      mg.computeBoundingSphere(); mg.computeBoundingBox();
      const mesh = new THREE.Mesh(mg, ms[0].material);
      mesh.name = `Zusammengefasst: ${ms[0].material.name || 'Material'} (${ms.length})`;
      mesh.castShadow = ms[0].castShadow; mesh.receiveShadow = ms[0].receiveShadow;
      mesh.userData.batch = true; mesh.userData.noExport = true;
      c.add(mesh); merged.push(mesh);
      for (const m of ms) { removed.push([m, m.parent]); m.parent.remove(m); }
    }
    if (merged.length) c.userData._batch = { removed, merged };
  }
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false }); proxyMat.userData.noBatch = true;
  function addProxies(root) {
    root.traverse(o => {
      if (!isPickable(o) || o.userData.proxy) return;
      o.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), b = new THREE.Box3();
      o.traverse(m => { if (m.isMesh && m.geometry && !(m.userData.pick && m !== o) ) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); } });
      if (b.isEmpty()) return;
      const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const px = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), proxyMat); px.position.copy(c); px.name = 'Trefferkörper'; px.userData.noExport = true; px.userData.proxy = true; px.layers.set(1);   // nur für die Auswahl (Raycaster), nicht für Bild-, Schatten- und AO-Durchläufe
      o.add(px); o.userData.proxy = px;
    });
  }
  // Gleiche Schrankkörper (geklonte Vorlagen) über Hardware-Instanzierung zeichnen: ein Draw Call je Material für die ganze Reihe
  function instanceClones(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const groups = new Map();
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.userData.batch || !o.parent || !o.parent.userData.rackId) return;
      const k = `${o.geometry.uuid}|${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      let g = groups.get(k); if (!g) { g = []; groups.set(k, g); } g.push(o);
    });
    const m = new THREE.Matrix4();
    for (const ms of groups.values()) {
      if (ms.length < 2) continue;
      const im = new THREE.InstancedMesh(ms[0].geometry, ms[0].material, ms.length);
      im.name = `Instanziert: ${ms[0].material.name || 'Material'} × ${ms.length}`;
      ms.forEach((o, i) => { m.multiplyMatrices(inv, o.matrixWorld); im.setMatrixAt(i, m); });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox();
      im.castShadow = ms[0].castShadow; im.receiveShadow = ms[0].receiveShadow;
      im.userData.noExport = true; im.userData.instanced = true;
      root.add(im);
      ms.forEach(o => o.parent.remove(o));
    }
  }
  function apply(root) {
    addProxies(root);
    const containers = [root];
    root.traverse(o => { if (o !== root && isContainer(o)) containers.push(o); });
    for (const c of containers) batchContainer(c);
    if (root.name === 'Konfiguration') instanceClones(root);
    let calls = 0; root.traverse(o => { if (o.isMesh && o.visible) calls++; });
    return calls;
  }
  // Originalstruktur wiederherstellen (z. B. für Exporte); Rückgabe stellt das Batching wieder her
  function suspend(root) {
    const entries = []; root.traverse(o => { if (o.userData && o.userData._batch) entries.push(o); });
    for (const c of entries) { const b = c.userData._batch; b.merged.forEach(m => c.remove(m)); for (const [m, p] of b.removed) p.add(m); }
    return () => { for (const c of entries) { const b = c.userData._batch; for (const [m, p] of b.removed) p.remove(m); b.merged.forEach(m => c.add(m)); } };
  }
  return { apply, suspend };
})();
