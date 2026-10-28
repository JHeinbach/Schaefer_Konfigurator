/* =====================================================================
   Modellvertrag für hochgeladene GLB-Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. modelIssues(model, metadata): Zuordnungen prüfen (Bauteile, Materialien,
        Bewegungen, Animationen) – Zuordnungen sind Daten, niemals ausführbarer Code;
        Studio-Modelle prüft shared/studio-model.js
     2. motionValue: Bewegungsweg aus Fortschritt 0…1 (mm bzw. Grad)
   ===================================================================== */
import { validNodeRef, modelNodeMatches, modelNodeTarget, validModelNodeTarget } from './model-node-refs.js';
import { nodeRuleNames } from './model-selection.js';
import { assemblyIssues } from './model-assembly.js';
import { expressionRange, transformIssues, integerExpression } from './model-expressions.js';
import { groupIssues } from './model-groups.js';
import { studioIssues } from './studio-model.js';
export function modelIssues(model, metadata, definition, leaf = false, base = 'model') {
  // Studio-Modelle (Konfigurations-Studio) prüft ihr eigenes Rechenwerk
  if (model?.type === 'studio') return studioIssues(model, definition || null);
  if (!model || model.type !== 'glb') return [];
  // path: genaue Stelle im Produkt (z. B. model.movements.2) – der Assistent springt mit „Zur Stelle“ direkt dorthin
  const issues = [], add = (message, at = '') => issues.push({ level: 'fehler', area: 'Darstellung', message, ...(at ? { path: `${base}.${at}` } : {}) });
  if (!model.url && !(Array.isArray(model.components) && model.components.length)) add('Bitte ein 3D-Modell hochladen oder aus der Medienbibliothek wählen.');
  if (model.scale !== undefined && (!Number.isFinite(Number(model.scale)) || Number(model.scale) <= 0 || Number(model.scale) > 1000)) add('Der Modellmaßstab muss größer als 0 und höchstens 1.000 sein.', 'scale');
  if (model.upAxis !== undefined && !['x', 'y', 'z', '-x', '-y', '-z'].includes(model.upAxis)) add('Bitte eine gültige Modellachse für oben auswählen.', 'upAxis');
  for (const axis of ['X', 'Y', 'Z']) if (model['rotate' + axis] !== undefined && !Number.isFinite(Number(model['rotate' + axis]))) add(`Die Drehung um ${axis} muss eine gültige Gradzahl sein.`, 'rotate' + axis);
  for (const key of ['nodes','materials','movements','animations','repetitions']) {
    if (model[key] !== undefined && (!Array.isArray(model[key]) || model[key].some(x => !x || typeof x !== 'object'))) add('Ungültige Liste für Modellzuordnungen: ' + key, key);
  }
  if (issues.some(i => i.message.startsWith('Ungültige Liste'))) return issues;
  issues.push(...groupIssues(model, metadata).map(i => i.path ? { ...i, path: `${base}.${i.path}` } : i));
  (model.nodes || []).forEach((rule, n) => {
    if (rule.refs !== undefined ? !Array.isArray(rule.refs) || !rule.refs.length || rule.refs.some(r=>!validNodeRef(r)) : !nodeRuleNames(rule).length || rule.names !== undefined && (!Array.isArray(rule.names) || rule.names.some(n => typeof n !== 'string' || !n.trim()))) add(`Sichtbarkeitsregel ${n + 1}: Bitte mindestens ein gültiges Bauteil wählen.`, `nodes.${n}`);
  });
  (model.materials || []).forEach((material, n) => {
    const at = `materials.${n}`, name = material.name ? `„${material.name}“: ` : '';
    if (material.nodeRef !== undefined && !validNodeRef(material.nodeRef)) add(`${name}Bitte ein gültiges Bauteil für die Materialzuordnung wählen.`, at);
    const t = material.texture;
    if (t === undefined) return;
    if (!t || typeof t !== 'object' || Array.isArray(t)) { add(`${name}Die Texturausrichtung ist ungültig.`, at); return; }
    if (t.projection !== undefined && !['auto','xy','xz','yz'].includes(t.projection)) add(`${name}Bitte eine gültige Texturprojektion wählen.`, at);
    for (const [key,min,max] of [['rotation',-3600,3600],['repeatX',.01,1000],['repeatY',.01,1000],['offsetX',-1000,1000],['offsetY',-1000,1000]]) if (t[key] !== undefined && (typeof t[key] !== 'number' || !Number.isFinite(t[key]) || t[key] < Number(min) || t[key] > Number(max))) add(`${name}Bitte gültige Werte für die Texturausrichtung eingeben.`, at);
  });
  // Platzhalter dürfen nur auf vorhandene numerische Merkmale/Wertattribute zeigen.
  const numeric = (value, label, min, max, integer = false, optional = false, at = '') => {
    if (optional && (value === undefined || value === null || value === '')) return;
    if (!definition && typeof value === 'string' && value.includes('{')) return;
    try {
      const [lo, hi] = expressionRange(value, definition);
      if (lo < min || hi > max || integer && (!Number.isInteger(lo) || !Number.isInteger(hi))) throw new Error(`Bitte ${integer ? 'ganze Zahlen' : 'Zahlen'} zwischen ${min} und ${max} verwenden.`);
      if (integer && !integerExpression(value, definition)) throw new Error('Die Anzahl muss für jede Auswahl ganzzahlig sein (höchstens 10.000 diskrete Prüfkombinationen).');
    } catch (e) { add(`${label}: ${e instanceof Error ? e.message : String(e)}`, at); }
  };
  if (model.dimensions !== undefined && (!model.dimensions || typeof model.dimensions !== 'object' || Array.isArray(model.dimensions))) add('Ungültige Außenmaße des GLB-Modells.', 'dimensions');
  for (const [key, label] of [['width', 'Breite'], ['height', 'Höhe'], ['depth', 'Tiefe']]) numeric(model.dimensions?.[key], label, .001, 100000, false, true, 'dimensions');
  if ((model.repetitions || []).length > 20) add('Bitte höchstens 20 Bauteile vervielfältigen.', 'repetitions');
  const repeated = new Set();
  (model.repetitions || []).forEach((r, n) => {
    const at = `repetitions.${n}`;
    if (!validModelNodeTarget(r) || repeated.has(modelNodeTarget(r))) add(`Vervielfältigung ${n + 1}: Bitte ein eigenes Bauteil wählen.`, at);
    repeated.add(modelNodeTarget(r));
    if (!['x', 'y', 'z'].includes(r.axis)) add(`Vervielfältigung ${n + 1}: Bitte eine gültige Achse wählen.`, at);
    numeric(r.count ?? 1, `Vervielfältigung ${n + 1}, Anzahl`, 0, 100, true, false, at);
    numeric(r.step ?? 0, `Vervielfältigung ${n + 1}, Abstand (mm)`, -10000, 10000, false, false, at);
  });
  issues.push(...transformIssues(model, definition, metadata).map(i => ({ ...i, path: `${base}.transforms` })));
  const seen = new Set(), moved = new Set();
  (model.movements || []).forEach((m, n) => {
    const at = `movements.${n}`, who = `Bewegung „${m.label || m.id || n + 1}“: `;
    if (!m.id || !/^[a-z][a-z0-9_-]{0,50}$/.test(m.id) || seen.has(m.id)) add(`${who}Bitte eine eindeutige Kennung vergeben.`, at);
    seen.add(m.id);
    if (m.kind !== undefined && !['door','slide','height','custom'].includes(m.kind)) add(`${who}Bitte eine gültige Funktionsart auswählen.`, at);
    const target = m.assembly !== undefined ? 'assembly:' + m.assembly : modelNodeTarget(m);
    if (m.assembly === undefined && !validModelNodeTarget(m) || moved.has(target)) add(`${who}Bitte ein eigenes Bauteil oder eine eigene Baugruppe auswählen.`, at);
    moved.add(target);
    if (!['rotate','translate'].includes(m.type) || !['x','y','z'].includes(m.axis)) add(`${who}Bitte Bewegungsart und Achse auswählen.`, at);
    if (![m.from ?? 0,m.to].every(v => Number.isFinite(Number(v))) || [m.from ?? 0,m.to].some(v => Math.abs(Number(v)) > (m.type === 'rotate' ? 360 : 10000))) add(`${who}Bitte gültige Grenzen eintragen (maximal 360° oder 10.000 mm).`, at);
    if ((m.pivot || []).length !== 3 || !(m.pivot || []).every(v => Number.isFinite(Number(v)))) add(`${who}Der Drehpunkt benötigt drei gültige Koordinaten in Millimetern.`, at);
  });
  (model.animations || []).forEach((a, n) => {
    const at = `animations.${n}`;
    if (!a.clip || !a.id || seen.has(a.id)) add(`Animation „${a.label || a.id || n + 1}“: Bitte einen vorhandenen Clip und eine eindeutige Kennung wählen.`, at);
    seen.add(a.id);
    if (a.kind !== undefined && !['door', 'slide', 'height', 'custom'].includes(a.kind)) add(`Animation „${a.label || a.id || n + 1}“: Bitte eine gültige Funktionsart wählen.`, at);
  });
  if (metadata) {
    const check = (list,name,kind,at) => { const n = list.filter(x => x.name === name).length; if (n !== 1) add(`${kind} „${name}“ ${n ? 'ist nicht eindeutig' : 'fehlt im Modell'}. Bitte Zuordnung prüfen.`, at); };
    const checkRef = (ref, at) => { if (!metadata.nodes.some(n=>n.ref === ref)) add(`Die Bauteilreferenz „${ref}“ fehlt im Modell. Bitte Bauteil oder Baugruppe erneut auswählen.`, at); };
    (model.nodes || []).forEach((rule, i) => { if (Array.isArray(rule.refs)) rule.refs.forEach(r => checkRef(r, `nodes.${i}`)); else for (const name of nodeRuleNames(rule)) check(metadata.nodes,name,'Bauteil',`nodes.${i}`); });
    (model.materials || []).forEach((m, i) => { if (m.nodeRef) checkRef(m.nodeRef, `materials.${i}`); });
    for (const [list, key] of [[model.movements || [], 'movements'], [model.repetitions || [], 'repetitions']]) list.forEach((n, i) => { if (n.assembly !== undefined) return; if (n.ref !== undefined) checkRef(n.ref, `${key}.${i}`); else check(metadata.nodes,n.name,'Bauteil',`${key}.${i}`); });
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
    (model.materials || []).forEach((m, i) => check(metadata.materials,m.name,'Material',`materials.${i}`));
    (model.animations || []).forEach((a, i) => check(metadata.animations,a.clip,'Animation',`animations.${i}`));
  }
  if (!leaf) {
    issues.push(...assemblyIssues(model, definition).map(i => ({ ...i, path: i.path || `${base}.components` })));
    if (Array.isArray(model.components)) model.components.forEach((p, n) => { if (p?.model?.type === 'glb') issues.push(...modelIssues(p.model, undefined, definition, true, `${base}.components.${n}.model`).map(i => ({ ...i, message: `${p.label || p.id}: ${i.message}` }))); });
  }
  return issues;
}
export const motionValue = (movement, progress) => {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return Number(movement.from || 0) + (Number(movement.to) - Number(movement.from || 0)) * p;
};
