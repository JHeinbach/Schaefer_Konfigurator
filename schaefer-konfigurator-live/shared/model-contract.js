/* =====================================================================
   Modellvertrag für hochgeladene GLB-Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. modelIssues(model, metadata): Zuordnungen prüfen (Bauteile, Materialien,
        Bewegungen, Animationen, Gesamtanimationen) – Zuordnungen sind Daten, niemals ausführbarer Code
     2. motionValue: Bewegungsweg aus Fortschritt 0…1 (mm bzw. Grad)
   ===================================================================== */
import { validNodeRef, modelNodeMatches, modelNodeTarget, validModelNodeTarget } from './model-node-refs.js';
import { nodeRuleNames } from './model-selection.js';
import { assemblyIssues } from './model-assembly.js';
import { expressionRange, transformIssues, integerExpression } from './model-expressions.js';
import { groupIssues } from './model-groups.js';
import { comboIssues } from './model-combos.js';
export function modelIssues(model, metadata, definition, leaf = false) {
  if (!model || model.type !== 'glb') return [];
  const issues = [], add = message => issues.push({ level: 'fehler', area: 'Darstellung', message });
  if (!model.url && !(Array.isArray(model.components) && model.components.length)) add('Bitte ein 3D-Modell hochladen oder aus der Medienbibliothek wählen.');
  if (model.scale !== undefined && (!Number.isFinite(Number(model.scale)) || Number(model.scale) <= 0 || Number(model.scale) > 1000)) add('Der Modellmaßstab muss größer als 0 und höchstens 1.000 sein.');
  if (model.upAxis !== undefined && !['x', 'y', 'z', '-x', '-y', '-z'].includes(model.upAxis)) add('Bitte eine gültige Modellachse für oben auswählen.');
  for (const axis of ['X', 'Y', 'Z']) if (model['rotate' + axis] !== undefined && !Number.isFinite(Number(model['rotate' + axis]))) add(`Die Drehung um ${axis} muss eine gültige Gradzahl sein.`);
  for (const key of ['nodes','materials','movements','animations','repetitions']) {
    if (model[key] !== undefined && (!Array.isArray(model[key]) || model[key].some(x => !x || typeof x !== 'object'))) add('Ungültige Liste für Modellzuordnungen: ' + key);
  }
  if (issues.some(i => i.message.startsWith('Ungültige Liste'))) return issues;
  issues.push(...groupIssues(model, metadata), ...comboIssues(model));
  for (const rule of model.nodes || []) {
    if (rule.refs !== undefined ? !Array.isArray(rule.refs) || !rule.refs.length || rule.refs.some(r=>!validNodeRef(r)) : !nodeRuleNames(rule).length || rule.names !== undefined && (!Array.isArray(rule.names) || rule.names.some(n => typeof n !== 'string' || !n.trim()))) add('Bitte mindestens ein gültiges Bauteil für die Sichtbarkeitsregel wählen.');
  }
  for (const material of model.materials || []) {
    if (material.nodeRef !== undefined && !validNodeRef(material.nodeRef)) add('Bitte ein gültiges Bauteil für die Materialzuordnung wählen.');
    const t = material.texture;
    if (t === undefined) continue;
    if (!t || typeof t !== 'object' || Array.isArray(t)) { add('Die Texturausrichtung ist ungültig.'); continue; }
    if (t.projection !== undefined && !['auto','xy','xz','yz'].includes(t.projection)) add('Bitte eine gültige Texturprojektion wählen.');
    for (const [key,min,max] of [['rotation',-3600,3600],['repeatX',.01,1000],['repeatY',.01,1000],['offsetX',-1000,1000],['offsetY',-1000,1000]]) if (t[key] !== undefined && (typeof t[key] !== 'number' || !Number.isFinite(t[key]) || t[key] < Number(min) || t[key] > Number(max))) add('Bitte gültige Werte für die Texturausrichtung eingeben.');
  }
  // Platzhalter dürfen nur auf vorhandene numerische Merkmale/Wertattribute zeigen.
  const numeric = (value, label, min, max, integer = false, optional = false) => {
    if (optional && (value === undefined || value === null || value === '')) return;
    if (!definition && typeof value === 'string' && value.includes('{')) return;
    try {
      const [lo, hi] = expressionRange(value, definition);
      if (lo < min || hi > max || integer && (!Number.isInteger(lo) || !Number.isInteger(hi))) throw new Error(`Bitte ${integer ? 'ganze Zahlen' : 'Zahlen'} zwischen ${min} und ${max} verwenden.`);
      if (integer && !integerExpression(value, definition)) throw new Error('Die Anzahl muss für jede Auswahl ganzzahlig sein (höchstens 10.000 diskrete Prüfkombinationen).');
    } catch (e) { add(`${label}: ${e instanceof Error ? e.message : String(e)}`); }
  };
  if (model.dimensions !== undefined && (!model.dimensions || typeof model.dimensions !== 'object' || Array.isArray(model.dimensions))) add('Ungültige Außenmaße des GLB-Modells.');
  for (const [key, label] of [['width', 'Breite'], ['height', 'Höhe'], ['depth', 'Tiefe']]) numeric(model.dimensions?.[key], label, .001, 100000, false, true);
  if ((model.repetitions || []).length > 20) add('Bitte höchstens 20 Bauteile vervielfältigen.');
  const repeated = new Set();
  for (const r of model.repetitions || []) {
    if (!validModelNodeTarget(r) || repeated.has(modelNodeTarget(r))) add('Jede Vervielfältigung benötigt ein eigenes Bauteil.');
    repeated.add(modelNodeTarget(r));
    if (!['x', 'y', 'z'].includes(r.axis)) add('Bitte eine gültige Achse für die Vervielfältigung wählen.');
    numeric(r.count ?? 1, 'Anzahl der Bauteile', 0, 100, true);
    numeric(r.step ?? 0, 'Abstand der Bauteile (mm)', -10000, 10000);
  }
  issues.push(...transformIssues(model, definition, metadata));
  const seen = new Set(), moved = new Set();
  for (const m of model.movements || []) {
    if (!m.id || !/^[a-z][a-z0-9_-]{0,50}$/.test(m.id) || seen.has(m.id)) add('Jede Modellfunktion benötigt eine eindeutige Kennung.');
    seen.add(m.id);
    if (m.kind !== undefined && !['door','slide','height','custom'].includes(m.kind)) add('Bitte eine gültige Funktionsart auswählen.');
    const target = m.assembly !== undefined ? 'assembly:' + m.assembly : modelNodeTarget(m);
    if (m.assembly === undefined && !validModelNodeTarget(m) || moved.has(target)) add('Für jede Bewegungsfunktion ein eigenes Bauteil oder eine eigene Baugruppe auswählen.');
    moved.add(target);
    if (!['rotate','translate'].includes(m.type) || !['x','y','z'].includes(m.axis)) add('Bitte Bewegungsart und Achse der Modellfunktion auswählen.');
    if (![m.from ?? 0,m.to].every(v => Number.isFinite(Number(v))) || [m.from ?? 0,m.to].some(v => Math.abs(Number(v)) > (m.type === 'rotate' ? 360 : 10000))) add('Die Bewegung benötigt gültige Grenzen (maximal 360° oder 10.000 mm).');
    if ((m.pivot || []).length !== 3 || !(m.pivot || []).every(v => Number.isFinite(Number(v)))) add('Der Drehpunkt benötigt drei gültige Koordinaten in Millimetern.');
  }
  for (const a of model.animations || []) {
    if (!a.clip || !a.id || seen.has(a.id)) add('Jede Animation benötigt einen vorhandenen Clip und eine eindeutige Kennung.');
    seen.add(a.id);
    if (a.kind !== undefined && !['door', 'slide', 'height', 'custom'].includes(a.kind)) add('Bitte eine gültige Funktionsart der Animation auswählen.');
  }
  if (metadata) {
    const check = (list,name,kind) => { const n = list.filter(x => x.name === name).length; if (n !== 1) add(`${kind} „${name}“ ${n ? 'ist nicht eindeutig' : 'fehlt im Modell'}. Bitte Zuordnung prüfen.`); };
    const checkRef = ref => { if (!metadata.nodes.some(n=>n.ref === ref)) add(`Die Bauteilreferenz „${ref}“ fehlt im Modell. Bitte Bauteil oder Baugruppe erneut auswählen.`); };
    for (const rule of model.nodes || []) { if (Array.isArray(rule.refs)) rule.refs.forEach(checkRef); else for (const name of nodeRuleNames(rule)) check(metadata.nodes,name,'Bauteil'); }
    for (const m of model.materials || []) if (m.nodeRef) checkRef(m.nodeRef);
    for (const n of [...(model.movements || []),...(model.repetitions || [])]) { if (n.assembly !== undefined) continue; if (n.ref !== undefined) checkRef(n.ref); else check(metadata.nodes,n.name,'Bauteil'); }
    for (const rules of [model.movements || [], model.repetitions || []]) {
      const targets = rules.filter(r => r.assembly === undefined).map(r => metadata.nodes.find(n => modelNodeMatches(r, n))).filter(Boolean);
      if (new Set(targets).size !== targets.length) add('Ein Bauteil darf nicht mehrfach über Namen und Referenz derselben Funktion zugeordnet werden.');
    }
    const selected = (model.repetitions || []).map(r => metadata.nodes.find(n => modelNodeMatches(r, n))).filter(Boolean);
    const byIndex = new Map(metadata.nodes.map(n => [n.index, n]));
    for (const root of selected) {
      const seenNodes = new Set(), stack = [root];
      while (stack.length) {
        const node = stack.pop(); if (!node || seenNodes.has(node)) continue; seenNodes.add(node);
        if (node !== root && selected.includes(node)) add('Vervielfältigungen dürfen keine übergeordneten und untergeordneten Bauteile gleichzeitig enthalten.');
        if (node.skin !== undefined && node.skin !== null) add('Bauteile mit Skelettanimation bitte im 3D-Programm vervielfältigen.');
        for (const child of node.children || []) stack.push(byIndex.get(child));
      }
    }
    for (const m of model.materials || []) check(metadata.materials,m.name,'Material');
    for (const a of model.animations || []) check(metadata.animations,a.clip,'Animation');
  }
  if (!leaf) {
    issues.push(...assemblyIssues(model, definition));
    if (Array.isArray(model.components)) for (const p of model.components) if (p?.model?.type === 'glb') issues.push(...modelIssues(p.model, undefined, definition, true).map(i => ({ ...i, message: `${p.label || p.id}: ${i.message}` })));
  }
  return issues;
}
export const motionValue = (movement, progress) => {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return Number(movement.from || 0) + (Number(movement.to) - Number(movement.from || 0)) * p;
};
