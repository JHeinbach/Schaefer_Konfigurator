/* =====================================================================
   SCHÄFER Konfigurator Live – Test: KI-Import (Prompt, Einlesen, Prüfung)
   ---------------------------------------------------------------------
   Inhalt
     1. Prompt enthält Format, alle Baukästen mit Parametern, Farben und das Beispiel
     2. JSON aus KI-Antworten lesen: Codeblock, Fließtext, kaputtes JSON mit Fehlerstelle
     3. Normalisieren: Hülle, ID, Zahlen-IDs, geteilte Regeln, deutsche Preise
     4. Beispielprodukt ist fehlerfrei; typische KI-Fehler werden erkannt und erklärt
     5. Korrektur-Prompt nennt alle Fehler; Kommandozeile liefert passende Exit-Codes
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPrompt, buildPromptParts, modelOutline, extractJson, normalizeImport, analyzeImport, correctionPrompt, ImportError, IMPORT_FORMAT } from '../shared/ai-import.js';
import { packageIssues, packageCaseIssues } from '../shared/product-package.js';
import { BUILDERS } from '../shared/builders-meta.js';

const exampleFile = new URL('../data/ki-import/beispiel-produkt.json', import.meta.url);
const example = JSON.parse(fs.readFileSync(exampleFile, 'utf8'));
const clone = () => JSON.parse(JSON.stringify(example));
const errors = r => r.issues.filter(i => i.level === 'fehler');

test('Modellbezogener Prompt ist kurz, verlangt nur produkt.json und enthält eine kompakte Bauteilliste', () => {
  const context = { dateien: [{ pfad: 'modelle/vorhanden.glb', sha256: 'a'.repeat(64) }], modelle: [{ file: 'modelle/vorhanden.glb', nodes: [{ name: 'Schrank', ref: 'node:0', kind: 'group', parentRef: null }, { name: 'CAD Körper', ref: 'node:0/1', kind: 'part', parentRef: 'node:0' }, ...[2, 3, 4, 5].map(i => ({ name: 'Schraube', ref: `node:0/${i}`, kind: 'part', parentRef: 'node:0' }))] }] };
  const p = buildPrompt({ modelContext: context, beispiel: example });
  assert.ok(p.length < 12000, `Prompt zu lang: ${p.length}`);
  assert.ok(p.includes(JSON.stringify(context.dateien)), 'dateien müssen unverändert im Prompt stehen');
  assert.match(p, /node:0\/1  CAD Körper/);
  assert.match(p, /node:0\/2 … node:0\/5  Schraube ×4/, 'gleichnamige Geschwister zusammenfassen');
  assert.match(p, /Nur Chat: genau EINEN/); assert.match(p, /Mit Dateizugriff/);
  assert.match(p, /Neue, anders geformte Teile/);
  assert.doesNotMatch(p, /"transform"|primitives|Liefere einen herunterladbaren Ordner/);
  assert.ok(!p.includes('beispiel-kleiderspind'));
});

test('Große Modelle: Bauteilliste als eigene Datei statt im Prompt', () => {
  const nodes = [{ name: 'Root', ref: 'node:0', kind: 'group', parentRef: null }, ...Array.from({ length: 600 }, (_, i) => ({ name: `Teil_${i}`, ref: `node:0/${i}`, kind: 'part', parentRef: 'node:0' }))];
  const parts = buildPromptParts({ modelContext: { dateien: [{ pfad: 'modelle/gross.glb', sha256: 'b'.repeat(64) }], modelle: [{ file: 'modelle/gross.glb', nodes }] } });
  assert.ok(parts.prompt.length < 12000, `Prompt zu lang: ${parts.prompt.length}`);
  assert.equal(parts.anlagen.length, 1); assert.equal(parts.anlagen[0].name, 'bauteile-gross.txt');
  assert.match(parts.prompt, /bauteile-gross\.txt/);
  assert.match(parts.anlagen[0].text, /node:0\/599  Teil_599/);
  assert.equal(modelOutline({ nodes }).lines, 601);
});

/* 1. */
test('Prompt beschreibt Format, Baukästen, Farben und enthält das Beispiel', () => {
  const p = buildPrompt({ produktname: 'Werkbank X', hinweise: 'Nur Serie 2', beispiel: example });
  assert.ok(p.length < 25000, `Paket-Prompt zu lang: ${p.length}`);
  assert.match(p, /Werkbank X/); assert.match(p, /Nur Serie 2/);
  assert.ok(p.includes('"format": "konfigurator-produktpaket"'));
  for (const b of BUILDERS) {
    assert.ok(p.includes(b.id), `Baukasten ${b.id} fehlt im Prompt`);
    for (const k of b.params || []) assert.ok(p.includes(k.id), `Parameter ${b.id}.${k.id} fehlt im Prompt`);
  }
  assert.match(p, /RAL 7035/);
  assert.ok(p.includes('beispiel-kleiderspind'), 'Beispiel fehlt');
  assert.match(p, /KEINE erfundenen Artikelnummern/);
  const generated=extractJson(p);
  assert.deepEqual(packageIssues(generated),[]);
  assert.deepEqual(packageCaseIssues(generated,normalizeImport(generated).definition),[]);
});

/* 2. */
test('JSON wird aus Codeblock oder Fließtext gelesen; Fehler nennen die Stelle', () => {
  assert.deepEqual(extractJson('Hier ist es:\n```json\n{"a": 1}\n```\nOffene Fragen: keine'), { a: 1 });
  assert.deepEqual(extractJson('Text davor {"a": {"b": 2}} Text danach'), { a: { b: 2 } });
  assert.deepEqual(extractJson('﻿{"a": 3}'), { a: 3 });
  assert.throws(() => extractJson(''), ImportError);
  try { extractJson('```json\n{"a": 1, "b": [1, 2,, 3]}\n```'); assert.fail('muss scheitern'); }
  catch (e) { assert.ok(e instanceof ImportError); assert.match(e.hint, /Häufige Ursachen/); }
});

/* 3. */
test('Normalisieren: Hülle, ID, Zahlen als Text, geteilte Regeln, deutsche Preise', () => {
  const d = clone();
  d.id = 'Kleiderspind Größe Ü';
  d.characteristics[0].values[0].id = 300; d.characteristics[0].default = 300;
  d.positions[0].rows[0].price = '1.299,50 €';
  d.positions[0].rows[1].sap = 4711;
  d.rules = [{ when: [{ c: d.characteristics[0].id, in: [300] }], then: [{ c: 'x', only: ['a'] }, { c: 'y', not: ['b'] }], message: 'Grund' }];
  const n = normalizeImport({ format: IMPORT_FORMAT, version: 1, offeneFragen: ['Preis Sockel?'], produkt: d });
  assert.equal(n.definition.id, 'kleiderspind-groesse-ue');
  assert.equal(n.definition.characteristics[0].values[0].id, '300');
  assert.equal(n.definition.characteristics[0].default, '300');
  assert.equal(n.definition.positions[0].rows[0].price, 1299.5);
  assert.equal(n.definition.positions[0].rows[1].sap, '4711');
  assert.equal(n.definition.rules.length, 2); assert.deepEqual(n.definition.rules[0].when[0].in, ['300']);
  assert.deepEqual(n.openQuestions, ['Preis Sockel?']);
  assert.ok(n.notes.length >= 2);
  assert.throws(() => normalizeImport([1, 2]), ImportError);
});

/* 4. */
test('Beispielprodukt ist fehlerfrei und jede Kombination hat einen Artikel', () => {
  const r = analyzeImport(normalizeImport(example).definition);
  assert.deepEqual(errors(r).map(i => i.message), []);
  assert.equal(r.ok, true); assert.equal(r.stats.ohneArtikel, 0);
  assert.ok(r.stats.kombinationen > 0 && r.stats.tabellenzeilen > 0);
});

test('Typische KI-Fehler werden erkannt und mit Lösung erklärt', () => {
  const d = clone();
  const ch = d.characteristics.find(c => (c.type || 'choice') === 'choice');
  d.rules.push({ when: [{ c: 'gibt-es-nicht', in: ['1'] }], then: { c: ch.id, only: ['999'] }, message: 'Test' });   // unbekannte Bezüge
  d.positions[0].rows.push({ ...d.positions[0].rows[0] });                                                        // doppelte Kombination
  d.positions[0].rows[1].price = 'teuer';                                                                         // unlesbarer Preis
  d.model = { ...(d.model || {}), builder: 'gibt-es-nicht' };                                                     // unbekannter Baukasten
  const r = analyzeImport(normalizeImport(d).definition);
  const text = errors(r).map(i => i.message).join('\n');
  assert.equal(r.ok, false);
  assert.match(text, /gibt-es-nicht/);
  assert.match(text, /dieselbe Kombination/);
  assert.match(text, /teuer|Preis/);
  for (const i of errors(r)) assert.ok(i.area && i.message, 'jeder Fehler braucht Bereich und Text');
});

test('3D-Parameter: Bezug auf unbekanntes Merkmal wird gemeldet', () => {
  const d = clone();
  if (!d.model || !d.model.params) return;   // Beispiel ohne Parameter: nichts zu prüfen
  const k = Object.keys(d.model.params)[0];
  d.model.params[k] = '{gibt-es-nicht.mm}';
  const r = analyzeImport(normalizeImport(d).definition);
  assert.ok(errors(r).some(i => /gibt-es-nicht/.test(i.message)), JSON.stringify(errors(r)));
});

/* 5. */
test('Korrektur-Prompt nennt alle Fehler und fordert das vollständige JSON an', () => {
  const d = clone(); d.positions = [];
  const r = analyzeImport(normalizeImport(d).definition);
  const p = correctionPrompt(r);
  for (const i of errors(r)) assert.ok(p.includes(i.message), `fehlt im Korrektur-Prompt: ${i.message}`);
  assert.match(p, /vollständig/i);
});

test('Kommandozeile: Beispiel → Exit 0, fehlerhafte Datei → Exit 1, kein JSON → Exit 2', () => {
  const cli = fileURLToPath(new URL('../tools/catalog/ki-import.mjs', import.meta.url));
  const tmp = fs.mkdtempSync(fileURLToPath(new URL('../data/', import.meta.url)) + 'ki-test-');
  try {
    const run = args => { try { execFileSync(process.execPath, [cli, ...args], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    assert.equal(run(['pruefen', fileURLToPath(exampleFile)]), 0);
    const bad = clone(); bad.positions = [];
    fs.writeFileSync(`${tmp}/bad.json`, JSON.stringify(bad));
    assert.equal(run(['pruefen', `${tmp}/bad.json`]), 1);
    fs.writeFileSync(`${tmp}/kaputt.md`, 'Leider kein JSON');
    assert.equal(run(['pruefen', `${tmp}/kaputt.md`]), 2);
    assert.equal(run(['pruefen', fileURLToPath(exampleFile), '--ausgabe', `${tmp}/out.json`]), 0);
    assert.equal(JSON.parse(fs.readFileSync(`${tmp}/out.json`, 'utf8')).id, example.id);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});


test('Fehlerhafte KI-Listen ergeben einen Prüfbericht statt eines Serverfehlers', () => {
  for (const change of [d => d.characteristics = 'keine Liste', d => d.characteristics[0].values = {}, d => d.positions[0].rows = {}, d => d.rules = [{when:[null],then:{}}]]) {
    const d=clone(); change(d);
    assert.equal(analyzeImport(normalizeImport(d).definition).ok,false);
  }
});
