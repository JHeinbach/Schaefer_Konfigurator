/* =====================================================================
   Testmodelle für Grundprodukt, Dehnung und Einbauten
   Inhalt
     1. definition: Merkmale Breite (mm je Wert), Sockelhöhe, Anzahl Fachböden
     2. cabinetScene: Schrank wie aus einem CAD-Export (Knoten mit Referenzen wie nach bindGlbNodeRefs)
     3. build: Schrank mit Bauteiltransformationen und Ausrichtung wie im GLB-Lader aufbauen
   ===================================================================== */
import * as THREE from '../public/vendor/three/build/three.module.js';
import { transformGlbNodes } from '../public/assets/js/builders/model-transforms.js';
import { orientGlb } from '../public/assets/js/builders/model-orientation.js';

export const definition = { characteristics: [
  { id: 'breite', name: 'Breite', type: 'choice', values: [{ id: 'b800', mm: 800 }, { id: 'b950', mm: 950 }, { id: 'b1200', mm: 1200 }] },
  { id: 'sockel', name: 'Sockelhöhe', type: 'choice', values: [{ id: '60' }, { id: '100' }, { id: '150' }] },
  { id: 'fachboeden', name: 'Fachböden', type: 'quantity', min: 0, max: 6, step: 1 }
] };
/** Schrank in mm wie aus einem CAD-Export: Knoten tragen ihre Referenz wie nach bindGlbNodeRefs */
export function cabinetScene({ zUp = false, shelf = true } = {}) {
  const g = new THREE.Group();
  let n = 0;
  const node = (parent, name, kind) => { const o = kind === 'part' ? new THREE.Group() : new THREE.Group(); o.userData = { sourceNodeRef: `node:${n++}`, sourceNodeName: name, sourceNodeKind: kind }; o.name = name; parent.add(o); return o; };
  const panel = (parent, name, x0, x1, y0, y1, z0, z1) => {
    const o = node(parent, name, 'part');
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)); o.add(m);
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return o;
  };
  const body = node(g, 'Schrank', 'group');
  if (zUp) body.rotation.x = Math.PI / 2; // CAD mit Z nach oben: Inhalt wird mit upAxis 'z' wieder aufgerichtet
  const inner = new THREE.Group(); body.add(inner);
  if (zUp) inner.rotation.x = -Math.PI; // zusätzlich gedrehte Baugruppe im CAD
  const H = 1225, W = 950, D = 400, t = 20, s = 100;
  panel(inner, 'Sockel', 0, W, 0, s, 30, D - 30);
  panel(inner, 'Seitenwand links', 0, t, s, H, 0, D);
  panel(inner, 'Seitenwand rechts', W - t, W, s, H, 0, D);
  panel(inner, 'Boden', t, W - t, s, s + t, 0, D - 25);
  panel(inner, 'Deckel', t, W - t, H - t, H, 0, D);
  panel(inner, 'Rückwand', t, W - t, s + t, H - t, 0, 2);
  if (shelf) panel(inner, 'Fachboden fest', t, W - t, 700, 720, 2, D - 25);
  panel(inner, 'Tür links', t, W / 2 - 1, s + t, H - t, D - 20, D);
  panel(inner, 'Tür rechts', W / 2 + 1, W - t, s + t, H - t, D - 20, D);
  const hinge = node(inner, 'Scharnierpunkt rechts', 'point'); hinge.position.set(W - t, 600, D);
  const screws = node(inner, 'Schrauben rechts', 'group');
  for (let i = 0; i < 4; i++) panel(screws, 'Schraube ' + i, W - 15, W - 5, 200 + i * 200, 210 + i * 200, 100, 110);
  return g;
}
export function build(transforms, values, { zUp = false, shelf = true } = {}) {
  const g = cabinetScene({ zUp, shelf }); g.scale.setScalar(0.001);
  const resolve = v => typeof v === 'string' ? v.replace(/\{breite\.mm\}/g, String(definition.characteristics[0].values.find(x => x.id === values.breite).mm)).replace(/\{sockel\}/g, String(values.sockel)) : v;
  transformGlbNodes(THREE, g, transforms, resolve);
  return orientGlb(THREE, g, { upAxis: zUp ? 'z' : 'y' }).wrap;
}
