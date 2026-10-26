/* =====================================================================
   Kurze Prompts für Nacharbeiten an einem bestehenden GLB-Modell
   Inhalt
     1. Aktuellen Abschnitt einmal und vollständig mitgeben
     2. Nur benötigte Verknüpfungen und verwendete Merkmale ergänzen
     3. Bauteilnamen/Referenzen optional, ohne Geometrie- und Exportmetadaten
   ===================================================================== */
import { exportModelSection, sectionModel, MODEL_SECTIONS } from './model-rule-sections.js';

const pick = (value, keys) => Object.fromEntries(keys.filter(key => Object.hasOwn(value, key) && value[key] !== undefined).map(key => [key, value[key]]));
const HINTS = {
  animationen: 'Neue Bewegung: movements:[{id,label,assembly ODER ref,type:"rotate"/"translate",axis:"x"/"y"/"z",from:0,to,pivot:[x,y,z]}]. Button: buttons:[{id,label,animation,assembly ODER ref}]. GLB-Clips: animations:[{id,label,clip}].',
  baugruppen: 'assemblies:[{id,label,refs:["node:0/…"],parent?,originRef?}]. Jedes Teil einmal zuordnen; Untergruppen über parent, keine Kreise.',
  oberflaechen: 'materials:[{name,colorFrom:"#RRGGBB" oder "{merkmal.attribut}",nodeRef?,texture?}].',
  geometrie: 'dimensions:{width,height,depth}; transforms:[{ref,position:[x,y,z],rotation:[x,y,z],scale:[x,y,z]}]; repetitions:[{ref,axis,count,step}]. Zahlen oder {merkmal.attribut}-Rechnungen.',
};

function usedCharacteristics(def, data) {
  const used = new Map();
  const add = (id, attribute) => { if (!used.has(id)) used.set(id, new Set()); if (attribute) used.get(id).add(attribute); };
  const scan = value => {
    if (typeof value === 'string') for (const match of value.matchAll(/\{([a-z][a-z0-9_-]*)(?:\.([a-z][a-z0-9_]*))?\}/gi)) add(match[1], match[2]);
    else if (Array.isArray(value)) value.forEach(scan);
    else if (value && typeof value === 'object') { if (typeof value.c === 'string') add(value.c); Object.values(value).forEach(scan); }
  };
  scan(data);
  return (def.characteristics || []).filter(c => used.has(c.id)).map(c => ({
    ...pick(c, ['id', 'name', 'type', 'default', 'min', 'max', 'unit']),
    ...(c.values ? { values: c.values.map(v => pick(v, [...new Set(['id', 'name', ...used.get(c.id)])])) } : {}),
  }));
}

export function buildModelSectionPrompt(def, modelId, section, { task = '', nodes = [], includeNodes = false } = {}) {
  const current = exportModelSection(def, modelId, section), model = sectionModel(def, modelId);
  const context = { abschnitt: current };
  const coordinates = pick(model, ['scale', 'upAxis', 'rotateX', 'rotateY', 'rotateZ']);
  if (section !== 'oberflaechen' && Object.keys(coordinates).length) context.koordinaten = coordinates;
  if (section === 'animationen' && model.assemblies?.length) context.baugruppen = model.assemblies.map(g => pick(g, ['id', 'label', 'parent', 'originRef']));
  if (section === 'baugruppen') {
    const movements = (model.movements || []).map(m => pick(m, ['id', 'label', 'assembly', 'ref', 'name']));
    const buttons = (model.buttons || []).map(b => pick(b, ['id', 'animation', 'assembly', 'ref', 'name']));
    if (movements.length) context.bewegungsziele = movements;
    if (buttons.length) context.buttonziele = buttons;
  }
  const characteristics = usedCharacteristics(def, current.data);
  if (characteristics.length) context.verwendeteMerkmale = characteristics;
  if (includeNodes && nodes.length) context.bauteile = nodes.filter(n => n.ref).map(n => ({ ref: n.ref, name: n.name || n.label || '' }));
  const empty = !Object.values(current.data).some(value => Array.isArray(value) ? value.length : Object.keys(value || {}).length);
  return `Ändere „${MODEL_SECTIONS[section].label}“: ${task.trim() || '[Änderungswunsch ergänzen]'}
Antworte mit JSON: nur geänderte Felder/Einträge (${MODEL_SECTIONS[section].keys.join(', ')}), bestehende IDs verwenden. Fehlendes bleibt erhalten. Löschen ausdrücklich mit remove:{feld:["id/ref"]}. Keine Skripte. Maße in mm, Drehungen in Grad; fehlende Fachmaße erfragen. GLB separat.
${empty ? HINTS[section] + '\n' : ''}${section === 'animationen' ? 'Pivot lokal am Ziel; bei Baugruppen relativ zu originRef, sonst GLB-Ursprung.\n' : ''}
Aktueller Stand (Daten):
${JSON.stringify(context)}`;
}
