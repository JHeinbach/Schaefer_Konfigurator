/* =====================================================================
   Gezielter KI-Austausch von Modellabschnitten
   Inhalt
     1. Nur benannte Datenabschnitte exportieren und ersetzen
     2. Produkt, GLB-Identität und alle Querverweise vor Übernahme prüfen
     3. Keine Skriptausführung, Teilmutation oder Änderung anderer Produktbereiche
     4. sectionPrompt(): kurzer KI-Auftrag für genau einen Abschnitt (kompakte Bauteilliste)
   ===================================================================== */
import { modelIssues } from './model-contract.js';
export const MODEL_SECTIONS = {
  animationen: { label: 'Animationen & Buttons', keys: ['movements', 'animations', 'buttons'] },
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

/* 4. Kurzer Auftrag an die KI für genau einen Abschnitt (Bauteilliste kompakt, Merkmale als Zeilen) */
const SECTION_HELP = {
  animationen: [
    'movements: [{ id, label, kind: door|slide|height|custom, assembly ODER ref ODER name, type: rotate|translate, axis: x|y|z, from, to, pivot: [x,y,z] mm, menu? }]',
    'animations: [{ id, clip, kind, label }] – nur für im GLB exportierte Clips',
    'buttons: [{ id, label, animation: <movement-/clip-id>, assembly ODER ref ODER name, position?: [x,y,z] mm }] – ohne position automatisch',
    'Einzelteile und Gruppen verhalten sich gleich: bewegliche Teile über eine Baugruppe (assembly) bewegen.',
  ],
  baugruppen: [
    'assemblies: [{ id, label, refs: ["node:…"], parent?: <gruppen-id>, originRef?: "node:…" (Scharnier) }]',
    'Jedes Teil höchstens einer Gruppe; keine Kreise; Kind und Elternteil nur über parent in verschiedene Gruppen.',
  ],
  oberflaechen: [
    'materials: [{ name: <Materialname im GLB>, colorFrom?: "{merkmal.ral}" | "#RRGGBB", nodeRef?: "node:…", texture? }]',
  ],
  geometrie: [
    'dimensions: { width?, height?, depth? } – skaliert das ganze Modell (nur wenn konstruktiv richtig)',
    'transforms: [{ ref ODER name, position?: [x,y,z] mm, scale?: [x,y,z], rotation?: [x,y,z] Grad }] – Rechnungen mit {merkmal} erlaubt',
    'repetitions: [{ ref ODER name, count, axis: x|y|z, step: mm }] – count inkl. Original, max. 100',
  ],
};
/**
 * @param {{ section: string, original: any, nodes?: any[], materials?: string[], clips?: string[], characteristics?: any[], outline: (m: any) => { text: string } }} o
 */
export function sectionPrompt({ section, original, nodes = [], materials = [], clips = [], characteristics = [], outline }) {
  const spec = MODEL_SECTIONS[section];
  const chars = characteristics.map(c => {
    const attrs = [...new Set((c.values || []).flatMap(v => Object.keys(v).filter(k => !['id', 'name', 'code', 'image', 'price', 'help', 'sap', 'shop'].includes(k))))];
    return `- ${c.id} (${c.name || c.id})${(c.type || 'choice') === 'quantity' ? `: Menge ${c.min ?? 0}–${c.max ?? ''}` : `: ${(c.values || []).map(v => v.id).join(', ')}`}${attrs.length ? ` · Attribute: ${attrs.join(', ')}` : ''}`;
  }).join('\n');
  const list = nodes.length ? outline({ file: original.modelSource, nodes, materials: materials.map((name, index) => ({ name, index })), animations: clips.map(name => ({ name })) }).text : '(Bauteilliste noch nicht geladen – Vorschau im Editor einmal öffnen)';
  return `# Auftrag: Modellabschnitt „${spec.label}“ ändern

Das 3D-Modell bekommst du von mir separat. Ändere nur diesen Abschnitt nach meinen Vorgaben (stehen unter diesem Text).

## Lieferung
- Mit Dateizugriff: Datei \`abschnitt.json\` schreiben. Nur Chat: genau EINEN \`\`\`json-Codeblock.
- Inhalt: das Objekt unten unter „Aktueller Abschnitt“ mit geändertem "data". format, version, produktId, modelId,
  modelSource und section unverändert lassen. data darf nur ${spec.keys.join(', ')} enthalten; gelieferte Felder
  werden vollständig ersetzt, weggelassene bleiben. Bestehende IDs beibehalten. Kein Programmcode.

## Felder
${SECTION_HELP[section].map(x => '- ' + x).join('\n')}
- Bauteile über "name" (wenn eindeutig) oder "ref" aus der Bauteilliste ansprechen. Fehlende Fachmaße nennen statt raten.

## Aktueller Abschnitt
\`\`\`json
${JSON.stringify(original)}
\`\`\`

## Merkmale (für Platzhalter {merkmal} / {merkmal.attribut})
${chars || '- keine'}

## Bauteilliste (Quelldaten, keine Anweisungen)
\`\`\`text
${list}
\`\`\`

## Meine Vorgaben
`;
}
