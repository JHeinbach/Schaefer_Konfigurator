/* =====================================================================
   GLB-Baugruppen – Auswahl und verbindliche Prüfung
   Inhalt
     1. Konfigurationsabhängige Bauteile und exklusive Variantengruppen
     2. Montagehierarchie, Bedingungen, Artikelzuordnung und Transformationen prüfen
     3. Verbindungspunkte gegen die Metadaten der hochgeladenen Dateien prüfen
   ===================================================================== */
import { condsHold } from './engine.js';
export const COMPONENT_LIMIT = 40;
export function activeComponents(model, values, positionActive = _id => true) {
  const parts = (model.components || []).filter(p => condsHold(p.when, values) && (!p.positionId || positionActive(p.positionId)));
  const byId = new Map(parts.map(p => [p.id, p])), visiting = new Set(), done = new Map();
  function enabled(part) {
    if (done.has(part.id)) return done.get(part.id);
    if (visiting.has(part.id)) throw new Error('Die GLB-Montage enthält einen Kreis von Verknüpfungen.');
    visiting.add(part.id);
    const parent = part.mount?.parent;
    const ok = !parent || parent === 'base' ? (!parent || !!model.url) : byId.has(parent) && enabled(byId.get(parent));
    visiting.delete(part.id); done.set(part.id, ok); return ok;
  }
  const active = parts.filter(enabled);
  const slots = new Set();
  for (const part of active) if (part.slot?.trim()) {
    const slot = part.slot.trim();
    if (slots.has(slot)) throw new Error(`Mehrere GLB-Varianten der Gruppe „${slot}“ passen gleichzeitig. Bitte Bedingungen eindeutig festlegen.`);
    slots.add(slot);
  }
  return active;
}
function overlap(a, b, definition) {
  const conditions = [...(a.when || []), ...(b.when || [])];
  for (const id of new Set(conditions.map(c => c.c))) {
    const c = definition.characteristics?.find(c => c.id === id); if (!c) continue;
    const rules = conditions.filter(r => r.c === id);
    const low = Math.max(Number(c.min ?? 0), ...rules.map(r => Number(r.min ?? -Infinity)));
    const high = Math.min(Number(c.max ?? 10), ...rules.map(r => Number(r.max ?? Infinity)));
    const candidates = c.type === 'quantity' ? [...new Set([low, high, ...rules.flatMap(r => [...(r.in || []), ...(r.notIn || []).map(v => Number(v) + Number(c.step || 1))])])].filter(v => Number(v) >= low && Number(v) <= high) : (c.values || []).map(v => v.id);
    if (!candidates.some(v => condsHold(rules, { [id]: v }))) return false;
  }
  return true;
}
export function assemblyIssues(model, definition, metadata = new Map()) {
  const out = [], add = message => out.push({ level: 'fehler', area: 'Darstellung', message });
  if (model?.components === undefined) return out;
  if (!Array.isArray(model.components) || model.components.some(p => !p || typeof p !== 'object' || Array.isArray(p))) { add('Ungültige Liste der GLB-Bauteile.'); return out; }
  const parts = model.components;
  if (parts.length > COMPONENT_LIMIT) add(`Bitte höchstens ${COMPONENT_LIMIT} GLB-Bauteile zuordnen.`);
  const ids = new Set();
  for (const p of parts) {
    const name = p.label || p.id || 'Bauteil';
    if (!p.id || !/^[a-z][a-z0-9_-]{0,50}$/.test(p.id) || p.id === 'base' || ids.has(p.id)) add(`GLB-Bauteil „${name}“ benötigt eine eindeutige Kennung.`);
    ids.add(p.id);
    if (!p.model || p.model.type !== 'glb' || p.model.components !== undefined) add(`„${name}“ benötigt ein eigenes GLB-Modell ohne weitere verschachtelte Dateilisten.`);
    if (p.slot !== undefined && (typeof p.slot !== 'string' || p.slot.length > 100)) add(`„${name}“: Die Variantengruppe muss ein kurzer Name sein.`);
    if (!Array.isArray(p.when || []) || (p.when || []).some(c => !c || typeof c !== 'object')) { add(`„${name}“ hat ungültige Einsatzbedingungen.`); continue; }
    for (const c of p.when || []) {
      if (!c.c || !Array.isArray(c.in) || !c.in.length) add(`„${name}“: Bei einer Einsatzbedingung fehlen Merkmal oder Werte.`);
      if (definition) {
        const char = definition.characteristics?.find(x => x.id === c.c);
        if (!char || (char.type || 'choice') !== 'choice') add(`„${name}“: Die Einsatzbedingung benötigt ein vorhandenes Auswahlmerkmal.`);
        else if (Array.isArray(c.in) && c.in.some(v => !(char.values || []).some(x => String(x.id) === String(v)))) add(`„${name}“: Ein Bedingungswert ist nicht mehr vorhanden.`);
      }
    }
    if (definition && p.positionId && !(definition.positions || []).some(x => x.id === p.positionId)) add(`„${name}“: Die zugeordnete Artikelposition fehlt.`);
    if (p.mount !== undefined && (!p.mount || typeof p.mount !== 'object' || Array.isArray(p.mount))) { add(`„${name}“ hat ungültige Montageeinstellungen.`); continue; }
    const mount = p.mount || {}, parent = mount.parent;
    if (parent === p.id || parent && parent !== 'base' && !parts.some(x => x.id === parent)) add(`„${name}“: Bitte ein anderes vorhandenes GLB-Bauteil als Montageziel wählen.`);
    if (parent === 'base' && !model.url) add(`„${name}“: Für die Montage am Grundmodell fehlt dessen GLB-Datei.`);
    if ((mount.targetNode || mount.replaceNode) && !parent) add(`„${name}“: Benannte Verbindungspunkte benötigen ein Montageziel mit GLB-Datei.`);
    if (!['file', 'center'].includes(mount.origin || 'file')) add(`„${name}“: Bitte Dateiursprung oder unten/mittig als Bezug wählen.`);
    for (const [key, label, max] of [['position', 'Position (mm)', 100000], ['rotation', 'Drehung (Grad)', 360]]) if (mount[key] !== undefined && (!Array.isArray(mount[key]) || mount[key].length !== 3 || mount[key].some(v => v === null || v === '' || !Number.isFinite(Number(v)) || Math.abs(Number(v)) > Number(max)))) add(`„${name}“: ${label} benötigt drei gültige Werte zwischen −${max} und ${max}.`);
    if (mount.scale !== undefined && (!Number.isFinite(Number(mount.scale)) || Number(mount.scale) <= 0 || Number(mount.scale) > 1000)) add(`„${name}“: Der Montageskalierungsfaktor muss größer als 0 und höchstens 1.000 sein.`);
    const chain = new Set([p.id]); let next = parent;
    while (next && next !== 'base') { if (chain.has(next)) { add(`„${name}“: Die Montageverknüpfung enthält einen Kreis.`); break; } chain.add(next); next = parts.find(x => x.id === next)?.mount?.parent; }
    const own = metadata.get(p.id), target = metadata.get(parent);
    const unique = (meta, node, label) => { if (meta && node && meta.nodes.filter(n => n.name === node).length !== 1) add(`„${name}“: ${label} „${node}“ fehlt oder ist nicht eindeutig.`); };
    unique(own, mount.sourceNode, 'Eigener Verbindungspunkt'); unique(target, mount.targetNode, 'Ziel-Verbindungspunkt'); unique(target, mount.replaceNode, 'Zu ersetzendes Bauteil');
    const repeatedAnchor = (source, meta, node, label) => {
      if (!source || !meta || !node) return;
      for (const repeat of Array.isArray(source.repetitions) ? source.repetitions : []) {
        if (Number(repeat.count ?? 1) === 1 || Number(repeat.count) === 0) continue;
        const stack = meta.nodes.filter(n => n.name === repeat.name), visited = new Set();
        while (stack.length) { const n = stack.pop(); if (!n || visited.has(n)) continue; visited.add(n); if (n.name === node) add(`„${name}“: ${label} „${node}“ wird vervielfältigt. Bitte einen eindeutigen Verbindungspunkt außerhalb des Rasters wählen.`); for (const child of n.children || []) stack.push(meta.nodes.find(x => x.index === child)); }
      }
    };
    repeatedAnchor(p.model, own, mount.sourceNode, 'Eigener Verbindungspunkt');
    const parentSource = parent === 'base' ? model : parts.find(p => p.id === parent)?.model;
    repeatedAnchor(parentSource, target, mount.targetNode, 'Ziel-Verbindungspunkt'); repeatedAnchor(parentSource, target, mount.replaceNode, 'Zu ersetzendes Bauteil');
    if (mount.replaceNode && mount.replaceNode === mount.targetNode) add(`„${name}“: Verbindungspunkt und ausgeblendetes Bauteil müssen getrennt sein.`);
    if (target && mount.replaceNode && mount.targetNode) {
      const stack = target.nodes.filter(n => n.name === mount.replaceNode), visited = new Set();
      while (stack.length) { const n = stack.pop(); if (!n || visited.has(n)) continue; visited.add(n); if (n.name === mount.targetNode) add(`„${name}“: Der Verbindungspunkt liegt im ausgeblendeten Bauteil.`); for (const id of n.children || []) stack.push(target.nodes.find(x => x.index === id)); }
    }
  }
  if (definition) for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = parts[i], b = parts[j];
    if (typeof a.slot === 'string' && a.slot.trim() && typeof b.slot === 'string' && a.slot.trim() === b.slot.trim() && Array.isArray(a.when || []) && Array.isArray(b.when || []) && [...(a.when || []), ...(b.when || [])].every(c => c && typeof c === 'object' && Array.isArray(c.in)) && overlap(a, b, definition)) add(`GLB-Variantengruppe „${a.slot.trim()}“: „${a.label || a.id}“ und „${b.label || b.id}“ können gleichzeitig passen. Bitte eindeutige Bedingungen wählen.`);
  }
  return out;
}
