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
  animationen: 'movements: id,label,assembly ODER ref/name,kind (door/slide/height/custom),type (rotate/translate),axis (x/y/z),from,to,pivot [x,y,z]; optional menu:false. Drehung in Grad, Verschiebung/Pivot in lokalen mm. buttons: id,label,animation,assembly ODER ref/name; optional position [x,y,z] in lokalen mm, sonst automatisch. animations: id,label,clip für vorhandene GLB-Clips.',
  baugruppen: 'assemblies: id,label,refs; optional parent und originRef (CAD-Scharnierbezug). Keine Kreise oder doppelt belegten Teile. Gruppen-Pivots beziehen sich auf originRef, sonst auf den GLB-Dateiursprung.',
  oberflaechen: 'materials: name (GLB-Material),colorFrom (Farbe oder {merkmal.attribut}); optional nodeRef und texture mit projection (auto/xy/xz/yz),rotation,repeatX,repeatY,offsetX,offsetY.',
  geometrie: 'dimensions: width,height,depth in mm. transforms: ref/name, optional position [x,y,z] in mm und scale [x,y,z]. repetitions: ref/name,axis,count,step in mm. Zahlen oder Ausdrücke mit {merkmal.attribut} sind möglich.',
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
  return `Überarbeite „${MODEL_SECTIONS[section].label}“ des vorhandenen Produkts nach meinem Änderungswunsch. Das GLB kann ich separat beilegen.
Änderung: ${task.trim() || '[Hier die gewünschte Änderung ergänzen.]'}

Antworte nur mit dem JSON aus abschnitt; ändere darin ausschließlich data (${MODEL_SECTIONS[section].keys.join(', ')}). Listen vollständig zurückgeben, IDs und weiterhin benötigte Verknüpfungen erhalten. Andere Felder beibehalten. Keine Skripte; fehlende Maße erfragen.
${HINTS[section]}
${section === 'animationen' && model.assemblies?.length ? 'Bei Baugruppen liegt der Pivot relativ zu originRef, sonst zum GLB-Dateiursprung.\n' : ''}ref = node: mit nullbasierten Geschwisterpositionen im aktiven GLB-Szenenbaum; bei Bedarf die beigefügte Referenzliste nutzen.

Aktueller Stand (Daten):
${JSON.stringify(context)}`;
}
