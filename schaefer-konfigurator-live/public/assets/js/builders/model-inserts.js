/* =====================================================================
   Einbauten zur Laufzeit in die Fächer des Grundprodukts setzen
   Inhalt
     1. modelZones: Fächer aus dem fertig gebauten Grundprodukt (nach Dehnung) – Rollen aus model.roles,
        sonst automatisch erkannt
     2. placeInserts: jeden aktiven Einbau (Bedingung, Anzahl) je Fach platzieren; Grundformen als einfache
        Körper, CAD-Teile über den GLB-Lader, auf Fachmaß gedehnt. Gestapelte/hängende Einbauten zuerst,
        verteilte nutzen nur den freien Platz (keine Überschneidung Fachboden/Schublade)
     3. Befunde (passt nicht, überschneidet sich) in root.userData.insertIssues – nichts verschwindet still
   Läuft in buildModel nach dem Laden des Grundmodells und vor der Bodenlinie.
   ===================================================================== */
import { stretchNodes, partBoxes } from './model-stretch-scene.js';
import { recognizeRoles } from '../../../../shared/model-roles.js';
import { zonesFor } from '../../../../shared/model-zones.js';
import { placeInsert, insertCount, zonesOf, FORMS } from '../../../../shared/model-inserts.js';

/** Fächer des gebauten Modells (mm im Rahmen von root) */
export function modelZones(THREE, root, model) {
  const nodes = stretchNodes(THREE, root);
  const roles = recognizeRoles(partBoxes(nodes), model.roles);
  const byRef = new Map(nodes.map(n => [n.ref, n]));
  return { zones: zonesFor(roles.map(r => ({ ...r, ...byRef.get(r.ref) }))), roles, nodes };
}

/**
 * @param {any} THREE @param {any} root fertiges Grundmodell (Rahmen = Produktrahmen)
 * @param {any} def Produktdefinition @param {Record<string, any>} values Auswahl
 * @param {{ loadPart: (insert: any, index: number) => Promise<any>, color: (template: string) => string|null, resolve: (v: any) => any, condsHold: (c: any[], v: any) => boolean }} env
 */
export async function placeInserts(THREE, root, def, values, env) {
  const model = def.model || {}, list = (model.inserts || []).filter(x => x && env.condsHold(x.when || [], values));
  root.userData.insertIssues = [];
  if (!list.length) return;
  const { zones } = modelZones(THREE, root, model);
  root.userData.zones = zones.map(z => ({ id: z.id, name: z.name, min: z.min, max: z.max }));
  if (!zones.length) { root.userData.insertIssues.push({ level: 'warnung', message: 'Im Grundprodukt wurde kein Fach erkannt. Bitte im Schritt „Grundprodukt“ die Bauteilarten (Seitenwand, Boden, Deckel) prüfen.' }); return; }
  const holder = new THREE.Group(); holder.name = 'Einbauten'; root.add(holder);
  // Erst Einbauten mit fester Lage (gestapelt, unten, oben), dann verteilte: diese nutzen nur den freien Platz im Fach
  const anchored = x => ['stapeln', 'unten', 'oben', 'fuellen'].includes(x.height?.mode || FORMS[x.form || '']?.height || 'verteilen');
  const order = [...(model.inserts || []).entries()].filter(([, x]) => list.includes(x)).sort((a, b) => Number(anchored(b[1])) - Number(anchored(a[1])));
  /** @type {Map<string, { bottom: number, top: number }>} belegter Platz je Fach */
  const used = new Map();
  for (const [index, insert] of order) {
    let count;
    try { count = insertCount(insert, env.resolve); } catch (e) { root.userData.insertIssues.push({ level: 'fehler', message: `${insert.label || insert.id}: Anzahl nicht berechenbar (${e instanceof Error ? e.message : e}).` }); continue; }
    const form = FORMS[insert.form || ''];
    // CAD-Teil einmal laden und Eigenmaß bestimmen
    let part = null, natural = null;
    if (!form && (insert.model?.url || insert.model?.assetId)) {
      part = await env.loadPart(insert, index);
      if (part) { const box = new THREE.Box3().setFromObject(part), s = box.getSize(new THREE.Vector3()); natural = [s.x * 1000, s.y * 1000, s.z * 1000]; }
    }
    const targets = zonesOf(insert, zones);
    if (!targets.length) root.userData.insertIssues.push({ level: 'warnung', message: `${insert.label || insert.id}: Fach „${insert.zone}“ gibt es im Grundprodukt nicht.` });
    for (const zone of targets) {
      const free = used.get(zone.id) || { bottom: zone.min[1], top: zone.max[1] }, fixed = anchored(insert);
      const room = fixed ? zone : { ...zone, min: [zone.min[0], free.bottom, zone.min[2]], max: [zone.max[0], free.top, zone.max[2]] };
      const { boxes, issues } = placeInsert(room, insert, { count, natural: natural || undefined, raster: model.raster || null, rasterFloor: zone.min[1] });
      const mode = insert.height?.mode || form?.height;
      if (fixed && boxes.length && mode !== 'fuellen') {
        if (mode === 'oben') free.top = Math.min(free.top, ...boxes.map(b => b.min[1]) ) - 2; else free.bottom = Math.max(free.bottom, ...boxes.map(b => b.max[1])) + 2;
        used.set(zone.id, free);
      }
      root.userData.insertIssues.push(...issues.map(i => ({ ...i, insert: insert.id, zone: zone.id })));
      boxes.forEach((b, k) => { const o = instance(THREE, insert, form, part, natural, b, env); o.userData.insert = { id: insert.id, zone: zone.id, k }; holder.add(o); });
    }
  }
}

function instance(THREE, insert, form, part, natural, b, env) {
  const size = [0, 1, 2].map(k => (b.max[k] - b.min[k]) / 1000), center = [0, 1, 2].map(k => (b.min[k] + b.max[k]) / 2000);
  let obj;
  if (part && natural) {
    obj = new THREE.Group();
    const copy = part.clone(true);
    // Auf Fachmaß dehnen (nur Achsen, die das Fach füllen); Unterkante des Teils liegt bei 0
    copy.scale.set(size[0] * 1000 / natural[0] || 1, size[1] * 1000 / natural[1] || 1, size[2] * 1000 / natural[2] || 1);
    obj.add(copy); obj.position.set(center[0], b.min[1] / 1000, center[2]);
  } else {
    const hex = env.color(String(insert.color || '{farbe.korpus}')) || env.color('7035') || '#c8c9c7';
    const material = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: form?.shape === 'rod' ? 0.8 : 0.15 });
    const geometry = form?.shape === 'rod' ? new THREE.CylinderGeometry(size[1] / 2, size[1] / 2, size[0], 24).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(size[0], size[1], size[2]);
    obj = new THREE.Mesh(geometry, material); obj.castShadow = true; obj.receiveShadow = true;
    obj.position.set(center[0], center[1], center[2]);
  }
  obj.name = insert.label || form?.name || insert.id;
  obj.userData.insert = { id: insert.id };
  return obj;
}
