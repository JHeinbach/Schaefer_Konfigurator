/* =====================================================================
   KI-Nacharbeiten: Reparatur, Datenverlustschutz und Mehrdeutigkeit
   Inhalt
     1. Übliche KI-Antwortformen und Zahlen sicher vereinheitlichen
     2. Teilantworten erhalten bestehende Regeln und fremde Produktbereiche
     3. Falsche Identität, unklare Ziele und ausführbaren Code abweisen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readAiJson } from '../shared/ai-json.js';
import { prepareModelSection } from '../shared/model-section-import.js';
import { exportModelSection } from '../shared/model-rule-sections.js';
const product = () => ({ id: 'schrank', name: 'Schrank', characteristics: [], positions: [{ price: 123 }], model: {
  type: 'glb', assetId: 'asset01', url: '/test.glb',
  assemblies: [{ id: 'tuer', label: 'Tür links', refs: ['node:0/1'], originRef: 'node:0/1' }, { id: 'klinke', label: 'Klinke', parent: 'tuer', refs: ['node:0/2'] }],
  movements: [{ id: 'offen', label: 'Öffnen', assembly: 'tuer', type: 'rotate', axis: 'y', from: 0, to: 110, pivot: [0, 0, 0] }, { id: 'druecken', label: 'Drücken', assembly: 'klinke', type: 'rotate', axis: 'z', to: 30, pivot: [0, 0, 0], menu: false }],
  buttons: [{ id: 'button', label: 'Tür', animation: 'offen', assembly: 'tuer', position: [100, 900, 0] }],
  dimensions: { width: 800, height: 1800, depth: 500 }, transforms: [{ ref: 'node:0/1', position: [10, 20, 30], scale: [1, 1, 1] }],
  materials: [{ name: 'Lack', colorFrom: '#ffffff', texture: { projection: 'xy', repeatX: 2 } }],
} });
const metadata = { nodes: [{ ref: 'node:0/1', name: 'Türblatt' }, { ref: 'node:0/2', name: 'Klinke' }, { ref: 'node:0/3', name: 'Doppelt' }, { ref: 'node:0/4', name: 'Doppelt' }], materials: [{ name: 'Lack' }], animations: [{ name: 'Open' }] };
const prepare = (input, section = 'animationen', def = product()) => prepareModelSection(def, input, { section, modelId: 'base', metadata });

test('JSON-Varianten werden ohne Ausführung repariert; Texte, URLs und Escapes bleiben erhalten', () => {
  const answer = "Hier die Änderung:\n```json\n{ // Kommentar\n movements: [{id:'offen', to:'90°',}], note:'https://host/a/*x*/', text:'Tür \\'links\\' \\u00e4',}\n```\nErledigt.";
  const result = readAiJson(answer);
  assert.equal(result.data.movements[0].to, '90°'); assert.equal(result.data.note, 'https://host/a/*x*/'); assert.equal(result.data.text, "Tür 'links' ä");
  assert.ok(result.repairs.length >= 3);
  assert.deepEqual(readAiJson('{„movements“:[{“id”:“offen”,“to”:90}]}').data, { movements: [{ id: 'offen', to: 90 }] });
});

test('Parser weist doppelte Fassungen, unvollständige Daten, doppelte Schlüssel und Code ab', () => {
  for (const input of ['{"a":1} {"a":2}', '```json\n{"a":1}\n```\n```json\n{"a":2}\n```', '{"a":[1,2}', '{a:1,a:2}', '{"__proto__":{}}', '{a:process.exit()}', '{a:NaN}', '{a:1e999}', '{a:[1,,2]}', '{a:"offen}']) assert.throws(() => readAiJson(input), input);
  assert.throws(() => readAiJson('['.repeat(90) + ']'.repeat(90)), /verschachtelt/);
});

test('Ein geänderter Wert genügt; Animationen, Buttons und Produktdaten bleiben sonst unverändert', () => {
  const def = product(), before = structuredClone(def), result = prepare('{movements:[{id:" OFFEN ",to:"90°",}],}', 'animationen', def);
  const expected = structuredClone(def); expected.model.movements[0].to = 90;
  assert.deepEqual(result.definition, expected); assert.deepEqual(def, before);
  assert.match(result.repairs.join(' '), /Kennung.*erhalten|Kennung/); assert.match(result.repairs.join(' '), /Listeneinträge bleiben/);
  assert.equal(result.patch.produktId, def.id);
  assert.deepEqual(prepare(result.patch).definition, expected);
});

test('Direkte Felder, data, Abschnittshülle und eine eindeutige Liste liefern dieselbe Änderung', () => {
  const data = { movements: [{ id: 'offen', to: 80 }] };
  const envelope = { ...exportModelSection(product(), 'base', 'animationen'), data };
  for (const input of [data, { data }, envelope, { abschnitt: envelope }, data.movements, { movements: data.movements[0] }]) assert.equal(prepare(input).definition.model.movements[0].to, 80);
  assert.throws(() => prepare([{ id: 'offen', label: 'Tür' }]), /Liste benennen/);
});

test('Eindeutige Schreibweisen, Bezeichnungen, Ziele und boolesche Werte werden erkannt', () => {
  const result = prepare({ Bewegungen: [{ Bezeichnung: 'ÖFFNEN', Ziel: 'Tür links', Typ: 'Rotation', Achse: 'Y', Von: '0', Bis: '1,5707963267948966 rad', imMenu: 'nein' }] });
  assert.equal(result.definition.model.movements[0].to, 90); assert.equal(result.definition.model.movements[0].menu, false);
  assert.equal(result.definition.model.movements[0].assembly, 'tuer'); assert.ok(result.repairs.length >= 5);
  const button = prepare({ buttons: [{ id: 'button', animation: 'Öffnen', assembly: 'TÜR', position: { x: '9 cm', z: '0,01 m' } }] }).definition.model.buttons[0];
  assert.deepEqual(button.position, [90, 900, 10]); assert.equal(button.animation, 'offen');
});

test('Geometrie erhält fehlende Maße und Vektorachsen; Materialtexturen werden gezielt ergänzt', () => {
  const def = prepare({ Abmessungen: { Breite: '0,9 m' }, transforms: [{ ref: 'Türblatt', position: { X: '2 cm' } }] }, 'geometrie').definition;
  assert.deepEqual(def.model.dimensions, { width: 900, height: 1800, depth: 500 });
  assert.equal(prepare('{Maße:{Höhe:"1,9 m"}}', 'geometrie').definition.model.dimensions.height, 1900);
  assert.deepEqual(def.model.transforms[0], { ref: 'node:0/1', position: [20, 20, 30], scale: [1, 1, 1] });
  const surface = prepare({ Materialien: [{ name: 'lack', Farbe: '#112233', texture: { rotation: '90°' } }] }, 'oberflaechen').definition.model.materials[0];
  assert.deepEqual(surface.texture, { projection: 'xy', repeatX: 2, rotation: 90 }); assert.equal(surface.colorFrom, '#112233');
});

test('Leere Teillisten löschen nichts; Entfernen oder vollständiger Ersatz muss ausdrücklich sein', () => {
  assert.deepEqual(prepare({ movements: [] }).definition, product());
  const result = prepare({ remove: { movements: ['druecken'] } }); assert.equal(result.definition.model.movements.length, 1); assert.match(result.repairs.join(' '), /ausdrücklich entfernt/);
  assert.throws(() => prepare({ remove: { movements: ['offen'] } }), /verknüpfte Animation fehlt/);
  const both = prepare({ remove: { movements: ['offen'], buttons: ['button'] } }).definition;
  assert.equal(both.model.movements.length, 1); assert.equal(both.model.buttons.length, 0);
  assert.equal(prepare({ mode: 'replace', buttons: [] }).definition.model.buttons.length, 0);
});

test('Neue Einträge erhalten Kennungen; neuer Clip und zugehöriger Button funktionieren gemeinsam', () => {
  const result = prepare({ animations: [{ label: 'Clip öffnen', clip: 'open' }], buttons: [{ id: 'Clip Button', label: 'Clip', animation: 'Clip öffnen', assembly: 'tuer' }] });
  assert.equal(result.definition.model.animations[0].id, 'clip-offnen'); assert.equal(result.definition.model.buttons[1].animation, 'clip-offnen');
  const groups = prepare({ assemblies: [{ id: 'neu', label: 'Neue Gruppe', refs: ['node:0/3'] }, { id: 'kind', label: 'Kind', parent: 'neu', refs: ['node:0/4'] }] }, 'baugruppen').definition.model.assemblies;
  assert.equal(groups.length, 4); assert.equal(groups[3].parent, 'neu');
});

test('Mehrdeutige Namen, unsichere Mechanik und fremde Bereiche bleiben gesperrt', () => {
  for (const input of [
    { movements: [{ id: 'offen', ref: 'Doppelt' }] }, { movements: [{ id: 'offen', target: 'Klinke' }] },
    { movements: [{ id: 'neu', label: 'Neu', ref: 'node:0/3', type: 'rotate', to: 90 }] },
    { movements: [{ id: 'offen', axis: 'q' }] }, { movements: [{ id: 'offen', to: '9 m' }] },
    { movements: [{ id: 'offen', to: 900 }] }, { movements: null }, { movements: [{ id: 'offen', pivot: { x: null } }] },
    { movements: [{ id: 'offen', to: 40 }, { id: 'OFFEN', to: 50 }] }, { movements: [{ id: 'offen', duration: 3 }] },
    { movements: [{ id: 'offen', assembly: 'tuer', ref: 'node:0/1' }] }, { positions: [] }, { remove: { movements: ['fehlt'] } },
  ]) assert.throws(() => prepare(input), JSON.stringify(input));
});

test('Explizite Produkt-/Dateiidentität darf nicht passend gemacht werden; Komponenten bleiben getrennt', () => {
  const current = exportModelSection(product(), 'base', 'animationen');
  for (const key of ['format', 'version', 'produktId', 'modelId', 'modelSource', 'section']) assert.throws(() => prepare({ ...current, [key]: 'falsch' }), new RegExp(key));
  const def = product(); def.model.components = [{ id: 'zusatz', model: { type: 'glb', url: '/zusatz.glb', assetId: 'asset02', movements: [], buttons: [] } }];
  const result = prepareModelSection(def, { buttons: [] }, { section: 'animationen', modelId: 'zusatz', metadata });
  assert.deepEqual(result.definition, def); assert.equal(result.patch.modelSource, 'asset02');
});
