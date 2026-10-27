/* =====================================================================
   SCHÄFER Konfigurator Live – GLB-Prüfung (3D-Modelle)
   ---------------------------------------------------------------------
   Inhalt
     1. inspectGlb(bytes)   – Aufbau der Datei lesen (ohne Modellinhalt auszuführen)
     2. validateGlb(bytes)  – vollständige Khronos-Prüfung (gltf-validator)

   Sicherheit: Es werden keine externen Dateien nachgeladen (würde Daten an
   fremde Server verraten und die Darstellung unzuverlässig machen); Dateien mit
   Verweisen nach außen werden mit Erklärung abgelehnt.
   ===================================================================== */
import { glbNodeCatalog } from '../../shared/model-node-refs.js';
import validator from 'gltf-validator';
import { HttpError } from './http.js';
const invalid = message => new HttpError(422, message, { code: 'modell_defekt', hinweis: 'Bitte die Datei in Blender oder Ihrem CAD-Programm öffnen, den genannten Befund korrigieren und als GLB mit eingebetteten Bildern neu exportieren.' });

// Erweiterungen, die der Konfigurator (three.js r169) darstellen kann
const SUPPORTED = new Set(['KHR_materials_unlit','KHR_texture_transform','KHR_materials_clearcoat','KHR_materials_transmission','KHR_materials_volume','KHR_materials_ior','KHR_materials_specular','KHR_materials_sheen','KHR_materials_iridescence','KHR_materials_anisotropy','KHR_materials_emissive_strength','KHR_lights_punctual','KHR_mesh_quantization','EXT_mesh_gpu_instancing']);
// zusätzlich erlaubt, wenn der Server sie selbst entpackt bzw. erzeugt hat
const COMPRESSED = ['KHR_draco_mesh_compression','EXT_meshopt_compression','EXT_texture_webp'];

/* 1. Aufbau lesen */
export function inspectGlb(bytes, { allowCompressed = false } = {}) {
  const b = Buffer.from(bytes);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw invalid('Keine gültige GLB-Datei (glTF 2.0). Bitte als binäres glTF exportieren.');
  let pos = 12, json = null, binary = false;
  while (pos < b.length) {
    if (pos + 8 > b.length) throw invalid('Unvollständige GLB-Datei.');
    const length = b.readUInt32LE(pos), type = b.readUInt32LE(pos + 4); pos += 8;
    if (length % 4 || pos + length > b.length) throw invalid('Beschädigter GLB-Datenblock.');
    if (type === 0x4e4f534a) {
      if (json || pos !== 20) throw invalid('GLB muss genau einen ersten JSON-Datenblock enthalten.');
      try { json = JSON.parse(b.subarray(pos, pos + length).toString('utf8').trim()); }
      catch { throw invalid('Die Modellbeschreibung ist beschädigt.'); }
    }
    if (type === 0x004e4942) binary = true;
    pos += length;
  }
  if (!json || json.asset?.version !== '2.0' || !Array.isArray(json.nodes) || !json.nodes.length || !Array.isArray(json.scenes) || !json.scenes.length) throw invalid('Die Datei enthält keine darstellbare glTF-2.0-Szene.');
  // Remote files would leak customer context and prevent reliable offline rendering.
  for (const item of [...(json.buffers || []), ...(json.images || [])]) if (item.uri && !/^data:/.test(item.uri)) throw invalid('Das Modell verweist auf externe Dateien. Bitte Geometrie und Bilder vollständig in die GLB-Datei einbetten.');
  if ((json.buffers || []).some(x => !x.uri) && !binary) throw invalid('Der Geometriedatenblock fehlt.');
  const nodes = glbNodeCatalog(json);
  for (const node of nodes) {
    const source = json.nodes[node.index];
    // Lokale Exportkoordinaten, keine behaupteten CAD-Maße oder automatisch erkannten Gelenke.
    node.transform = source.matrix ? { matrix: source.matrix } : { translation: source.translation || [0, 0, 0], rotation: source.rotation || [0, 0, 0, 1], scale: source.scale || [1, 1, 1] };
    node.primitives = (json.meshes?.[node.mesh]?.primitives || []).map(p => {
      const positions = json.accessors?.[p.attributes?.POSITION];
      return { material: p.material ?? null, bounds: positions?.min && positions?.max ? { min: positions.min, max: positions.max } : null, morphTargets: p.targets?.length || 0 };
    });
  }
  const materials = (json.materials || []).map((m, i) => ({ index: i, name: m.name || '', color: m.pbrMetallicRoughness?.baseColorFactor || null }));
  const animations = (json.animations || []).map((a, i) => ({ index: i, name: a.name || `animation_${i}`, channels: a.channels?.length || 0 }));
  const warnings = [];
  for (const [label, list] of [['Bauteile', nodes], ['Materialien', materials], ['Animationen', animations]]) {
    const names = list.map(x => x.name).filter(Boolean);
    const duplicate = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    if (duplicate.length) warnings.push(`${label} mit mehrfachen Namen: ${duplicate.join(', ')}. ${label === 'Bauteile' ? 'Einzelne Teile und Baugruppen können über die Vorschau oder den Modellbaum eindeutig ausgewählt werden.' : 'Für gezielte Zuordnungen im CAD/3D-Programm eindeutige Namen vergeben.'}`);
    if (list.some(x => !x.name)) warnings.push(`${label} teilweise ohne Namen. Benennen Sie veränderbare Teile vor dem Export.`);
  }
  const unsupported = (json.extensionsRequired || []).filter(x => !SUPPORTED.has(x) && !(allowCompressed && COMPRESSED.includes(x)));
  if (unsupported.length) throw invalid(`Dieses Modell benötigt Erweiterungen, die der Konfigurator nicht darstellen kann: ${unsupported.join(', ')}. Bitte im 3D-Programm ohne diese Option (z. B. ohne KTX2/Basis-Texturen) als GLB exportieren.`);
  return { nodes, materials, animations, warnings, meshes: json.meshes?.length || 0, embedded: true, bytes: b.length, format: 'glTF 2.0' };
}

/* 2. Vollständige Khronos-Prüfung, bevor eine Datei gespeichert wird */
export async function validateGlb(bytes, opts = {}) {
  const inspection = inspectGlb(bytes, opts);
  const report = await validator.validateBytes(new Uint8Array(bytes), { maxIssues: 100, externalResourceFunction: () => Promise.reject(new Error('Externe Ressourcen sind nicht erlaubt.')) });
  if (report.issues.numErrors) {
    const details = report.issues.messages.filter(m => m.severity === 0).slice(0,5).map(m => `${m.pointer || '/'}: ${m.message}`).join(' · ');
    throw invalid('Das 3D-Modell ist fehlerhaft und kann nicht zuverlässig dargestellt werden (Khronos-Prüfung): ' + details + '. Bitte im 3D-Programm neu als GLB exportieren.');
  }
  inspection.validation = { errors: 0, warnings: report.issues.numWarnings, validator: report.validatorVersion };
  inspection.warnings.push(...report.issues.messages.filter(m => m.severity === 1).slice(0,10).map(m => m.message));
  return inspection;
}
