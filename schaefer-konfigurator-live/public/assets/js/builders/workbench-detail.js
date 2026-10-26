/* =====================================================================
   AST31 elektrisch – fotobasiertes Detailmodell (GLB) für den Arbeitstisch-Baukasten
   ---------------------------------------------------------------------
   Inhalt
     1. loadDetailedWorkbench(p): passendes Modell (750/1500/2000 mm) laden und klonen
     2. Feste und bewegte Gruppen für die Höhenverstellung trennen
   Hinweis: In der Live-Umgebung sind die AST31-Modelldateien nicht enthalten
   (nur der Spind ist veröffentlicht); der Code bleibt für spätere Produkte.
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ast31AssetUrl } from '/shared/ast31-model.js';

const cache = new Map();
/** Clone an immutable cached base table; optional equipment is supplied by the workbench builder. */
export async function loadDetailedWorkbench(p) {
  const url = ast31AssetUrl(p.width);
  if (!cache.has(url)) cache.set(url, new GLTFLoader().loadAsync(url).catch(err => { cache.delete(url); throw err; }));
  const gltf = await cache.get(url);
  gltf.scene.traverse(o => {
    const index = gltf.parser.associations.get(o)?.nodes;
    if (index !== undefined) o.userData.sourceNodeName = gltf.parser.json.nodes[index].name || o.name;
  });
  const group = gltf.scene.clone(true);
  group.name = 'AST31 Detailmodell'; group.userData.dynamic = true;
  const materials = new Map();
  const cloneMaterial = m => { if (!materials.has(m)) materials.set(m, m.clone()); return materials.get(m); };
  let lift, worktop;
  group.traverse(o => {
    const name = o.userData.sourceNodeName || o.name;
    if (name === 'HUB_730_bis_1155_mm') lift = o;
    if (name.startsWith('Arbeitsplatte_Buche_Multiplex_')) worktop = o;
    if (o.isMesh) {
      o.geometry.userData.shared = true;
      o.userData.keep = true; o.userData.ownMaterial = true;
      o.castShadow = o.receiveShadow = true;
      o.material = Array.isArray(o.material) ? o.material.map(cloneMaterial) : cloneMaterial(o.material);
    }
  });
  if (!lift || !worktop) throw new Error('AST31: Hubgruppe oder Arbeitsplatte fehlt im Detailmodell.');
  if (p.top !== 'multiplex') {
    // Keep the underside/mounts fixed; the 25-mm board lowers the top surface by 5 mm.
    worktop.scale.y *= 25 / 30; worktop.position.y -= 0.0025;
    worktop.traverse(o => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m.map = m.normalMap = m.roughnessMap = null;
        m.color.set(p.top === 'melamin-weiss' ? '#ECEDEA' : '#D9DBD8');
        m.metalness = 0; m.roughness = 0.46; m.needsUpdate = true;
      }
    });
  }
  const lowerPosition = lift.position.y;
  group.userData.modelSource = { kind: 'photo-reconstruction', width: Number(p.width), estimatedDetails: true, originalArticle: '403892' };
  return { group, setHeight: v => { lift.position.y = lowerPosition + 0.425 * Math.max(0, Math.min(1, v)); } };
}
