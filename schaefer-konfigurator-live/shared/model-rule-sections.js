/* =====================================================================
   Gezielter KI-Austausch von Modellabschnitten
   Inhalt
     1. Nur benannte Datenabschnitte exportieren und ersetzen
     2. Produkt, GLB-Identität und alle Querverweise vor Übernahme prüfen
     3. Keine Skriptausführung, Teilmutation oder Änderung anderer Produktbereiche
   ===================================================================== */
import { modelIssues } from './model-contract.js';
export const MODEL_SECTIONS = {
  animationen: { label: 'Animationen & Buttons', keys: ['movements', 'animations', 'combos', 'buttons'] },
  baugruppen: { label: 'Bewegliche Baugruppen', keys: ['assemblies'] },
  oberflaechen: { label: 'Farben & Texturen', keys: ['materials'] },
  geometrie: { label: 'Maße & Anordnung', keys: ['dimensions', 'transforms', 'repetitions'] },
};
export function sectionModel(def, modelId) {
  return modelId === 'base' ? def.model : def.model?.components?.find(p => p.id === modelId)?.model;
}
const identity = model => model.assetId || model.url || model.file || '';
export function exportModelSection(def, modelId, section) {
  const spec = Object.hasOwn(MODEL_SECTIONS, section) ? MODEL_SECTIONS[section] : null, model = sectionModel(def, modelId);
  if (!spec || model?.type !== 'glb' || !identity(model)) throw new Error('Bitte einen gültigen Abschnitt und eine zugeordnete GLB-Datei wählen.');
  const data = {};
  for (const key of spec.keys) if (model[key] !== undefined) data[key] = structuredClone(model[key]);
  if (!Object.keys(data).length) data[spec.keys[0]] = section === 'geometrie' ? {} : [];
  return { format: 'konfigurator-modellabschnitt', version: 1, produktId: def.id, modelId, modelSource: identity(model), section, data };
}
export function replaceModelSection(def, patch, metadata) {
  if (!patch || patch.format !== 'konfigurator-modellabschnitt' || patch.version !== 1 || patch.produktId !== def.id) throw new Error('Der Modellabschnitt gehört nicht zu diesem Produkt oder hat ein unbekanntes Format.');
  const spec = Object.hasOwn(MODEL_SECTIONS, patch.section) ? MODEL_SECTIONS[patch.section] : null, model = sectionModel(def, patch.modelId);
  if (!spec || model?.type !== 'glb' || !identity(model) || identity(model) !== patch.modelSource) throw new Error('Abschnitt oder GLB-Zuordnung stimmen nicht mehr. Bitte den Abschnitt erneut exportieren.');
  if (!patch.data || typeof patch.data !== 'object' || Array.isArray(patch.data) || !Object.keys(patch.data).length || Object.keys(patch.data).some(key => !spec.keys.includes(key))) throw new Error('Die Antwort darf nur die Felder des gewählten Modellabschnitts enthalten.');
  const next = structuredClone(def), target = sectionModel(next, patch.modelId);
  for (const [key, value] of Object.entries(patch.data)) target[key] = structuredClone(value);
  const errors = modelIssues(target, metadata, next).filter(i => i.level === 'fehler');
  if (errors.length) throw new Error(errors.map(i => i.message).join('\n'));
  return next;
}
