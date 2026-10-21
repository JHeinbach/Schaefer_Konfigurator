/* =====================================================================
   Texturen auf importierten Modellen
   Inhalt
     1. Fehlende oder zusammengefallene UV-Koordinaten durch Flächenprojektion ersetzen
     2. Eigene Texturinstanzen für Drehung, Kachelung und Versatz je Zuordnung
   ===================================================================== */
export function hasUsableUv(geometry) {
  const uv = geometry.getAttribute('uv');
  if (!uv || uv.count !== geometry.getAttribute('position')?.count) return false;
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (!Number.isFinite(u) || !Number.isFinite(v)) return false; minU = Math.min(minU,u); minV = Math.min(minV,v); maxU = Math.max(maxU,u); maxV = Math.max(maxV,v); }
  return maxU - minU > 1e-7 && maxV - minV > 1e-7;
}
export function projectSurfaceUv(THREE, mesh, projection = 'auto') {
  if (projection === 'auto' && hasUsableUv(mesh.geometry)) return;
  const previous = mesh.geometry, g = previous.index ? previous.toNonIndexed() : previous.clone();
  g.computeBoundingBox(); const min = g.boundingBox.min, size = g.boundingBox.getSize(new THREE.Vector3());
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = a.clone(), c = a.clone(), normal = a.clone();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p,i); b.fromBufferAttribute(p,i+1); c.fromBufferAttribute(p,i+2);
    normal.crossVectors(b.sub(a),c.sub(a));
    let plane = projection;
    if (plane === 'auto') { const n = [Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)]; plane = n[0] >= n[1] && n[0] >= n[2] ? 'yz' : n[1] >= n[2] ? 'xz' : 'xy'; }
    const [u,v] = plane.split('');
    for (let j = i; j < i + 3; j++) { a.fromBufferAttribute(p,j); uv[j*2] = (a[u]-min[u]) / (size[u] || 1); uv[j*2+1] = (a[v]-min[v]) / (size[v] || 1); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv,2)); g.userData.shared = false;
  if (mesh.userData.ownGeometry) previous.dispose();
  mesh.geometry = g; mesh.userData.ownGeometry = true;
}
export function applySurfaceMapping(THREE, mesh, material, mapping = {}) {
  projectSurfaceUv(THREE,mesh,mapping.projection || 'auto');
  material.userData.surfaceTextures = [];
  for (const key of ['map','bumpMap','roughnessMap','normalMap']) {
    if (!material[key]) continue;
    const texture = material[key].clone(); texture.channel = 0; texture.center.set(.5,.5);
    // glTF und hochgeladene Bilder verwenden unterschiedliche Bildursprünge.
    texture.flipY = false;
    texture.rotation = THREE.MathUtils.degToRad(Number(mapping.rotation) || 0);
    texture.repeat.multiply(new THREE.Vector2(Number(mapping.repeatX) || 1,Number(mapping.repeatY) || 1));
    texture.offset.set(Number(mapping.offsetX) || 0,Number(mapping.offsetY) || 0); texture.needsUpdate = true;
    material[key] = texture; material.userData.surfaceTextures.push(texture);
  }
  material.needsUpdate = true;
}
