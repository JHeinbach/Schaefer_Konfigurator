import validator from 'gltf-validator';
/* Validate local GLB containers without executing model content or fetching external resources. */
export function inspectGlb(bytes) {
  const b = Buffer.from(bytes);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw new Error('Keine gültige GLB-Datei (glTF 2.0). Bitte als binäres glTF exportieren.');
  let pos = 12, json = null, binary = false;
  while (pos < b.length) {
    if (pos + 8 > b.length) throw new Error('Unvollständige GLB-Datei.');
    const length = b.readUInt32LE(pos), type = b.readUInt32LE(pos + 4); pos += 8;
    if (length % 4 || pos + length > b.length) throw new Error('Beschädigter GLB-Datenblock.');
    if (type === 0x4e4f534a) {
      if (json || pos !== 20) throw new Error('GLB muss genau einen ersten JSON-Datenblock enthalten.');
      try { json = JSON.parse(b.subarray(pos, pos + length).toString('utf8').trim()); }
      catch { throw new Error('Die Modellbeschreibung ist beschädigt.'); }
    }
    if (type === 0x004e4942) binary = true;
    pos += length;
  }
  if (!json || json.asset?.version !== '2.0' || !Array.isArray(json.nodes) || !json.nodes.length || !Array.isArray(json.scenes) || !json.scenes.length) throw new Error('Die Datei enthält keine darstellbare glTF-2.0-Szene.');
  // Remote files would leak customer context and prevent reliable offline rendering.
  for (const item of [...(json.buffers || []), ...(json.images || [])]) if (item.uri && !/^data:/.test(item.uri)) throw new Error('Das Modell verweist auf externe Dateien. Bitte Geometrie und Bilder vollständig in die GLB-Datei einbetten.');
  if ((json.buffers || []).some(x => !x.uri) && !binary) throw new Error('Der Geometriedatenblock fehlt.');
  const nodes = json.nodes.map((n, i) => ({ index: i, name: n.name || '', children: n.children || [], mesh: n.mesh ?? null }));
  const materials = (json.materials || []).map((m, i) => ({ index: i, name: m.name || '', color: m.pbrMetallicRoughness?.baseColorFactor || null }));
  const animations = (json.animations || []).map((a, i) => ({ index: i, name: a.name || `animation_${i}`, channels: a.channels?.length || 0 }));
  const warnings = [];
  for (const [label, list] of [['Bauteile', nodes], ['Materialien', materials], ['Animationen', animations]]) {
    const names = list.map(x => x.name).filter(Boolean);
    const duplicate = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    if (duplicate.length) warnings.push(`${label} mit mehrfachen Namen: ${duplicate.join(', ')}. Für gezielte Zuordnungen im CAD/3D-Programm eindeutige Namen vergeben.`);
    if (list.some(x => !x.name)) warnings.push(`${label} teilweise ohne Namen. Benennen Sie veränderbare Teile vor dem Export.`);
  }
  const supported = new Set(['KHR_materials_unlit','KHR_texture_transform','KHR_materials_clearcoat','KHR_materials_transmission','KHR_materials_volume','KHR_materials_ior','KHR_materials_specular','KHR_materials_sheen','KHR_materials_iridescence','KHR_materials_anisotropy','KHR_materials_emissive_strength','KHR_lights_punctual','KHR_mesh_quantization','EXT_mesh_gpu_instancing']);
  const unsupported = (json.extensionsRequired || []).filter(x => !supported.has(x));
  if (unsupported.length) throw new Error(`Dieses Modell benötigt noch nicht unterstützte Erweiterungen: ${unsupported.join(', ')}. Bitte zunächst ohne Draco/Meshopt/KTX2 exportieren.`);
  return { nodes, materials, animations, warnings, meshes: json.meshes?.length || 0, embedded: true, bytes: b.length, format: 'glTF 2.0' };
}

/** Full Khronos validation on upload, before the asset is persisted. */
export async function validateGlb(bytes) {
  const inspection = inspectGlb(bytes);
  const report = await validator.validateBytes(new Uint8Array(bytes), { maxIssues: 100, externalResourceFunction: () => Promise.reject(new Error('Externe Ressourcen sind nicht erlaubt.')) });
  if (report.issues.numErrors) {
    const details = report.issues.messages.filter(m => m.severity === 0).slice(0,5).map(m => `${m.pointer || '/'}: ${m.message}`).join(' · ');
    throw new Error('Das 3D-Modell besteht die glTF-Prüfung nicht: ' + details);
  }
  inspection.validation = { errors: 0, warnings: report.issues.numWarnings, validator: report.validatorVersion };
  inspection.warnings.push(...report.issues.messages.filter(m => m.severity === 1).slice(0,10).map(m => m.message));
  return inspection;
}
