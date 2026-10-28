/* =====================================================================
   3D-Darstellung der Studio-Modelle (Konfigurations-Studio)
   ---------------------------------------------------------------------
   Inhalt
     1. buildStudio(def, values, opts): Bauteile aus dem Rechenwerk (shared/studio-model.js) als Szene
        • Formen: Quader (gerundete Kanten), Stange/Rohr entlang der längsten Achse, Bügelgriff
        • Oberflächen: Pulverbeschichtung (RAL aus Merkmal), Holzdekore, verzinkt, Edelstahl, Chrom, Glas, Lochblech …
     2. Bewegungen: Türen (Band links/rechts/oben/unten), Klappen, Schubladen – mit Klickpunkten wie bei den
        Baukästen; Bauteile mit „bewegt sich mit“ (Griffe) hängen an der Bewegung ihres Bauteils
     3. Editor-Modus: jedes Exemplar ein eigenes Netz mit userData.studio = { id, n } zum Anklicken, schnelle
        Geometrie ohne Zwischenspeicher (Ziehen erzeugt keine Speicherlast), Modell nicht zentriert (mm = Studio)

   Einheiten: Studio in mm (Ursprung links unten hinten), Szene in Metern. Im Konfigurator wird das Modell
   mittig auf den Boden gestellt wie alle Baukästen.
   ===================================================================== */
import { THREE, MM, M, powder, perforated, rbox, woodMaterial, clickTarget } from '../kit.js';
import { solveStudio, characteristicText } from '/shared/studio-model.js';
import { TEXTURES } from '/shared/surface-library.js';

/* ---------- Geometrie ---------- */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1); UNIT_BOX.userData.shared = true;
const UNIT_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 28); UNIT_CYL.userData.shared = true;
const longest = s => s.indexOf(Math.max(...s));

/* ---------- Oberflächen ---------- */
const matCache = new Map();
export function studioMaterial(material, def, values) {
  const finish = material?.finish || 'pulver';
  const color = characteristicText(def, values, material?.color ?? '').trim();
  const key = finish + '|' + color;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (finish === 'holz') m = woodMaterial(TEXTURES[color] ? color : 'buche');
  else if (finish === 'verzinkt') m = M.zinc;
  else if (finish === 'edelstahl') m = M.stainless;
  else if (finish === 'chrom') m = M.chrome;
  else if (finish === 'alu') m = M.alu;
  else if (finish === 'glas') m = M.glass;
  else if (finish === 'gummi') m = M.rubber;
  else if (finish === 'kunststoff') m = /^#?[0-9a-f]{6}$/i.test(color) ? M.plastic(color[0] === '#' ? color : '#' + color) : M.plasticBlack;
  else if (finish === 'lochblech') m = perforated(color || '7035', { shape: 'square', hole: 10, pitch: 38, metal: !color });
  else m = powder(color || '7035');
  matCache.set(key, m);
  return m;
}

/* ---------- Ein Exemplar als Netz ---------- */
function partMesh(item, mat, editor) {
  const p = item.part, s = [0, 1, 2].map(k => Math.max(0.05, item.max[k] - item.min[k])), c = [0, 1, 2].map(k => (item.min[k] + item.max[k]) / 2);
  const shape = p.shape || 'box';
  const g = new THREE.Group(); g.position.set(MM(c[0]), MM(c[1]), MM(c[2]));
  if (shape === 'rod') {
    const a = longest(s), d = Math.min(...s.filter((_, k) => k !== a));
    const m = new THREE.Mesh(UNIT_CYL, mat); m.scale.set(MM(d), MM(s[a]), MM(d));
    if (a === 0) m.rotation.z = Math.PI / 2; else if (a === 2) m.rotation.x = Math.PI / 2;
    g.add(m);
  } else if (shape === 'handle') {
    // Bügelgriff: Stange vorne entlang der längeren Achse (x oder y), zwei Stützen nach hinten
    const a = s[0] >= s[1] ? 0 : 1, L = s[a], r = Math.min(s[1 - a], s[2] * 0.6) / 2;
    const bar = new THREE.Mesh(UNIT_CYL, mat); bar.scale.set(MM(2 * r), MM(L), MM(2 * r)); bar.position.z = MM(s[2] / 2 - r);
    if (a === 0) bar.rotation.z = Math.PI / 2;
    g.add(bar);
    for (const f of [-0.38, 0.38]) {
      const post = new THREE.Mesh(UNIT_CYL, mat); post.scale.set(MM(r * 1.5), MM(s[2] - r), MM(r * 1.5)); post.rotation.x = Math.PI / 2;
      post.position.z = MM(-r / 2); if (a === 0) post.position.x = MM(L * f); else post.position.y = MM(L * f);
      g.add(post);
    }
  } else if (mat.userData?.tile) {
    // Lochblech: Lochteilung maßstäblich auf jeder Fläche (eigene Geometrie, wird beim Modellwechsel freigegeben)
    const geo = new THREE.BoxGeometry(MM(s[0]), MM(s[1]), MM(s[2])), uv = geo.attributes.uv, [tw, th] = mat.userData.tile;
    const faces = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * s[faces[f][0]] / tw, uv.getY(i) * s[faces[f][1]] / th); }
    const m = new THREE.Mesh(geo, mat); m.userData.ownGeometry = true; g.add(m);
  } else if (editor) {
    const m = new THREE.Mesh(UNIT_BOX, mat); m.scale.set(MM(s[0]), MM(s[1]), MM(s[2])); g.add(m);
  } else {
    const r = Math.min(1.5, Math.min(...s) / 2 - 0.05);
    g.add(new THREE.Mesh(rbox(s[0], s[1], s[2], r), mat));
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = !mat.transparent; o.receiveShadow = true; o.name = p.name || p.id; } });
  g.name = `${p.name || p.id}${item.n ? ' ' + (item.n + 1) : ''}`;
  return g;
}

/* ---------------------------------------------------------------------
   1. Modell aufbauen
   --------------------------------------------------------------------- */
/**
 * @param {any} def Produktdefinition mit model.type = 'studio'
 * @param {Record<string, any>} values Auswahl (bereits durch die Regel-Engine)
 * @param {{ editor?: boolean, overrides?: Record<string, number>, solved?: any, showHidden?: boolean }} [opts]
 */
export function buildStudio(def, values = {}, { editor = false, overrides = {}, solved = null, showHidden = false } = {}) {
  const s = solved || solveStudio(def.model, { definition: def, values, overrides });
  const root = new THREE.Group(); root.name = def.name || 'Studio-Modell';
  const content = new THREE.Group(); root.add(content);
  if (!editor && s.bounds) {
    // wie die Baukästen: mittig, auf dem Boden
    content.position.set(MM(-(s.bounds.min[0] + s.bounds.max[0]) / 2), MM(-Math.min(0, s.bounds.min[1])), MM(-(s.bounds.min[2] + s.bounds.max[2]) / 2));
  }
  const anims = {}, hotspots = [], movers = new Map();
  const shown = s.items.filter(i => i.visible || (editor && showHidden));
  const multi = new Map(); for (const i of shown) multi.set(i.id, (multi.get(i.id) || 0) + 1);
  /* 2. Bewegungen: Drehpunkt bzw. Schiebegruppe je Exemplar eines bewegten Bauteils */
  for (const item of shown) {
    const m = item.part.motion; if (!m || !['door', 'drawer', 'flap'].includes(m.type)) continue;
    const pv = new THREE.Group(); pv.userData.dynamic = true;
    const hinge = m.type === 'flap' ? (m.hinge === 'top' ? 'top' : 'bottom') : m.hinge || 'left';
    const at = m.type === 'drawer' ? [0, 0, 0] : hinge === 'left' ? [item.min[0], (item.min[1] + item.max[1]) / 2, item.min[2]] : hinge === 'right' ? [item.max[0], (item.min[1] + item.max[1]) / 2, item.min[2]]
      : hinge === 'top' ? [(item.min[0] + item.max[0]) / 2, item.max[1], item.min[2]] : [(item.min[0] + item.max[0]) / 2, item.min[1], item.min[2]];
    pv.position.set(MM(at[0]), MM(at[1]), MM(at[2]));
    const inner = new THREE.Group(); inner.position.set(-MM(at[0]), -MM(at[1]), -MM(at[2])); pv.add(inner);
    content.add(pv);
    movers.set(item.id + '#' + item.n, inner);
    const id = `${item.id}${multi.get(item.id) > 1 ? '_' + (item.n + 1) : ''}`, label = `${item.part.name || item.id}${multi.get(item.id) > 1 ? ' ' + (item.n + 1) : ''}`;
    const angle = THREE.MathUtils.degToRad(Number(m.angle) || 100), dist = MM(Number(m.distance) || 350);
    anims[id] = { label, group: m.type === 'drawer' ? 'schubladen' : 'tueren', door: m.type !== 'drawer', value: 0, studio: { id: item.id, n: item.n },
      set: v => {
        if (m.type === 'drawer') pv.position.z = MM(at[2]) + dist * v;
        else if (hinge === 'left') pv.rotation.y = -angle * v; else if (hinge === 'right') pv.rotation.y = angle * v;
        else if (hinge === 'top') pv.rotation.x = -angle * v; else pv.rotation.x = angle * v;
      } };
    if (!editor) hotspots.push(clickTarget(inner, id, label, item.min[0], item.max[0], item.min[1], item.max[1], item.min[2], item.max[2] + 2, [(item.min[0] + item.max[0]) / 2, (item.min[1] + item.max[1]) / 2, item.max[2] + 2]));
  }
  /* Bauteile einsetzen; mitbewegte Teile (Griffe) in die Gruppe ihres Bauteils */
  const byPart = new Map(); for (const i of shown) { if (!byPart.has(i.id)) byPart.set(i.id, []); byPart.get(i.id).push(i); }
  for (const item of shown) {
    const mesh = partMesh(item, studioMaterial(item.part.material, def, values), editor);
    if (editor) mesh.traverse(o => { if (o.isMesh) o.userData.studio = { id: item.id, n: item.n }; });
    mesh.userData.studio = { id: item.id, n: item.n };
    let host = movers.get(item.id + '#' + item.n);
    if (!host && item.part.follow) {
      const list = byPart.get(item.part.follow) || [], target = list[Math.min(item.n, list.length - 1)];
      host = target ? movers.get(target.id + '#' + target.n) : null;
    }
    (host || content).add(mesh);
  }
  root.userData.anims = anims;
  root.userData.hotspots = hotspots;
  root.userData.dims = { ...s.dims, exact: true };
  root.userData.studio = s;
  return root;
}
