/* =====================================================================
   SCHÄFER Konfigurator Live – Konfigurations-Studio: Rechenwerk, Bibliothek und Vorlagen
   ---------------------------------------------------------------------
   Inhalt
     1. Rechnungen: sicher (keine Codeausführung), Größen, Bauteilseiten, Merkmale, Funktionen
     2. Beziehungen: Kleiderstange zwischen den Seiten wächst mit der Breite; Kreise werden erkannt
     3. Raster: verteilen, Felder, fester Abstand, „wiederholt mit“; Sichtbarkeit über Merkmale
     4. Prüfung: Kennungen, Bezüge, Merkmale; Konfigurationen durchrechnen (Überschneidungen)
     5. Smarte Helfer: Bauteilart erkennen, Beziehungen vorschlagen, smartes Einsetzen, Ziehen an Größen
     6. Vorlagen und Nachbau der Baukasten-Produkte rechnen fehlerfrei; Produktprüfung kennt „studio“
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseExpr, evalExpr, solveStudio, studioIssues, studioCheck, recognizeRole, suggestRelations, applyRelations, paramForDrag, snapTargets, parseRef, describeSpec, renamePart, dependents, freezeReferences, uniqueId } from '../shared/studio-model.js';
import { templateDefinition, studioFromBuilder, placePart, libraryById, TEMPLATES, LIBRARY } from '../shared/studio-library.js';
import { modelIssues } from '../shared/model-contract.js';
import { switchModel } from '../shared/model-editor.js';
import { evaluate } from '../shared/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/products', f), 'utf8'));
const box = (id, x, y, z, o = {}) => ({ id, name: id, x, y, z, ...o });
const model = (parts, params = []) => ({ type: 'studio', version: 1, params, parts });

/* 1. */
test('Rechnungen: Zahlen, Größen, Bauteilseiten, Merkmale und Funktionen – ohne Codeausführung', () => {
  assert.equal(evalExpr('2 + 3 * (4 - 1)'), 11);
  assert.equal(evalExpr('min(5, 3, 8) + max(1, 2) + abs(-4) + round(2.345, 2) + clamp(15, 0, 10)'), 3 + 2 + 4 + 2.35 + 10);
  assert.equal(evalExpr('breite / 2 - staerke', { resolve: n => ({ breite: 1000, staerke: 19 })[n] }), 481);
  for (const bad of ['process.exit()', 'constructor', '1;2', 'a[0]', '`x`', '"x"', '2 ** 3', 'alert(1)']) {
    assert.throws(() => evalExpr(bad, { resolve: () => { throw new Error('unbekannt'); } }), undefined, bad);
  }
  assert.throws(() => evalExpr('1 / 0'), /Teilung durch 0/);
  assert.throws(() => parseExpr('x'.repeat(500)), /zu lang/);
  assert.deepEqual(parseExpr('{farbe.korpus}'), { t: 'ph', id: 'farbe', attr: 'korpus' });
  assert.deepEqual(parseRef('seite_l.max + 2'), { part: 'seite_l', axis: '', side: 'max', offset: 2 });
  assert.equal(parseRef('breite - 2'), null);
});

/* 2. */
test('Beziehung: Kleiderstange reicht von Seitenwand zu Seitenwand und wird mit der Breite länger', () => {
  const m = model([
    box('seite_l', { min: '0', size: 'staerke' }, { min: '0', size: '1800' }, { min: '0', size: '500' }),
    box('seite_r', { max: 'breite', size: 'staerke' }, { min: '0', size: '1800' }, { min: '0', size: '500' }),
    box('stange', { min: 'seite_l.max', max: 'seite_r.min' }, { center: '1500', size: '25' }, { center: 'seite_l.z.center', size: '25' }, { shape: 'rod' }),
  ], [{ id: 'breite', name: 'Breite', value: 1000 }, { id: 'staerke', name: 'Stärke', value: 19 }]);
  const a = solveStudio(m), b = solveStudio(m, { overrides: { breite: 1400 } });
  assert.deepEqual(a.issues, []);
  assert.equal(a.boxes.get('stange').max[0] - a.boxes.get('stange').min[0], 1000 - 38);
  assert.equal(b.boxes.get('stange').max[0] - b.boxes.get('stange').min[0], 1400 - 38);
  assert.equal(a.boxes.get('stange').min[2], 237.5, 'Tiefe mittig an der Seitenwand (andere Achse über seite_l.z.center)');
  assert.deepEqual(a.dims, { w: 1000, h: 1800, d: 500 });
  // Kreis: a hängt an b, b an a
  const loop = model([box('a', { min: 'b.max', size: '10' }, { min: '0', size: '1' }, { min: '0', size: '1' }), box('b', { min: 'a.max', size: '10' }, { min: '0', size: '1' }, { min: '0', size: '1' })]);
  assert.match(solveStudio(loop).issues.map(i => i.message).join(' '), /Kreis in den Beziehungen/);
  // Verkehrt herum
  const neg = model([box('x', { min: '100', max: '50' }, { min: '0', size: '1' }, { min: '0', size: '1' })]);
  assert.match(solveStudio(neg).issues[0].message, /verkehrt herum/);
});

/* 3. */
test('Raster und Sichtbarkeit: Fachböden verteilen, Türen in Feldern, Griffe wiederholen mit', () => {
  const def = templateDefinition('regal', 'Regal');
  const s = solveStudio(def.model, { definition: def, values: { fachboeden: 3 } });
  const boards = s.items.filter(i => i.id === 'fachboden');
  assert.equal(boards.length, 3);
  const floor = s.boxes.get('boden').max[1], top = s.boxes.get('deckel').min[1];
  boards.forEach((b, k) => assert.ok(Math.abs((b.min[1] + b.max[1]) / 2 - (floor + (top - floor) * (k + 1) / 4)) < 1e-9));
  const sp = templateDefinition('spind', 'Spind');
  for (const n of ['2', '3', '4']) {
    const r = solveStudio(sp.model, { definition: sp, values: { abteile: n, abteilbreite: '300' } });
    assert.equal(r.items.filter(i => i.id === 'tuer').length, Number(n));
    assert.equal(r.items.filter(i => i.id === 'griff').length, Number(n), 'Griff wiederholt mit der Tür');
    assert.equal(r.items.filter(i => i.id === 'trennwand').length, Number(n) - 1);
    assert.equal(r.dims.w, Number(n) * 300 + (Number(n) + 1) * 15);
    // Hutböden füllen jedes Abteil exakt zwischen den Trennwänden
    const hb = r.items.filter(i => i.id === 'hutboden'), tw = r.items.filter(i => i.id === 'trennwand');
    tw.forEach((t, k) => { assert.ok(Math.abs(hb[k].max[0] - t.min[0]) < 1e-6); assert.ok(Math.abs(hb[k + 1].min[0] - t.max[0]) < 1e-6); });
  }
  const ks = templateDefinition('kleiderschrank', 'KS');
  assert.equal(solveStudio(ks.model, { definition: ks, values: { stange: 'nein' } }).items.find(i => i.id === 'kleiderstange').visible, false);
  assert.equal(solveStudio(ks.model, { definition: ks, values: { stange: 'ja' } }).items.find(i => i.id === 'kleiderstange').visible, true);
  const step = model([box('loch', { min: '0', size: '10' }, { min: '0', size: '10' }, { min: '0', size: '2' }, { repeat: { axis: 'x', mode: 'abstand', count: '4', step: '25' } })]);
  assert.deepEqual(solveStudio(step).items.map(i => i.min[0]), [0, 25, 50, 75]);
});

/* 4. */
test('Prüfung: Kennungen, Bezüge, Merkmale und Grenzen; Konfigurationen werden durchgerechnet', () => {
  const ks = templateDefinition('kleiderschrank', 'KS');
  assert.deepEqual(studioIssues(ks.model, ks), []);
  const bad = structuredClone(ks.model);
  bad.parts[0].id = 'Seite Links'; bad.parts[2].x.min = 'gibtsnicht.max'; bad.parts[3].x = { min: '0' };
  bad.parts.push({ ...bad.parts[1] }); bad.parts.at(-1).when = [{ c: 'farbe', in: ['x'] }];
  const msgs = studioIssues(bad, ks).map(i => i.message).join(' | ');
  assert.match(msgs, /eindeutige Kennung/); assert.match(msgs, /Bauteil „gibtsnicht“ gibt es nicht/); assert.match(msgs, /genau zwei Angaben/); assert.match(msgs, /unbekannte Merkmal „farbe“/);
  assert.equal(modelIssues(bad, undefined, ks).length > 0, true, 'Produktprüfung nutzt das Studio-Rechenwerk');
  assert.ok(studioIssues({ type: 'studio', params: [], parts: Array.from({ length: 401 }, (_, i) => box('p' + i, { min: 0, size: 1 }, { min: 0, size: 1 }, { min: 0, size: 1 })) }).some(i => /höchstens 400/.test(i.message)));
  // Überschneidung nur in einer Ausführung: Fachboden ragt bei schmalem Schrank in die rechte Seitenwand
  const m = structuredClone(ks.model);
  m.parts.push({ id: 'brett', name: 'Brett', x: { min: '30', size: '900' }, y: { min: '900', size: '20' }, z: { min: '100', size: '200' } });
  const c = studioCheck(m, ks, { normalize: v => evaluate(ks, v).values });
  assert.equal(c.checked, 12, 'alle 3 × 2 × 2 Kombinationen; Farben ändern keine Maße und werden nicht vervielfacht');
  assert.ok(c.findings.some(f => f.level === 'warnung' && /„Brett“/.test(f.message) && /„Seitenwand rechts“/.test(f.message) && /800 mm/.test(f.exampleText)));
  assert.ok(!c.findings.some(f => /Tür links/.test(f.message) && /Griff links/.test(f.message)), 'Griffe, die sich mitbewegen, zählen nicht als Überschneidung');
});

/* 5. */
test('Smarte Helfer: Bauteilart, Beziehungen, Einsetzen, Einrasten und Ziehen an der Breite', () => {
  const ks = templateDefinition('kleiderschrank', 'KS'), s = solveStudio(ks.model, { definition: ks });
  const role = id => recognizeRole({ name: '' }, s.boxes.get(id), s.bounds).role;
  assert.equal(role('seite_l'), 'seitenwand'); assert.equal(role('boden'), 'boden'); assert.equal(role('deckel'), 'deckel'); assert.equal(role('hutboden'), 'fachboden'); assert.equal(role('rueckwand'), 'rueckwand');
  assert.equal(recognizeRole({ name: 'Kleiderstange 2' }, s.boxes.get('boden'), s.bounds).role, 'kleiderstange', 'Name geht vor Form');
  // Beziehungen vorschlagen: feste Zahlen, die genau an der Nachbarfläche liegen
  const m = model([box('a', { min: 0, size: 20 }, { min: 0, size: 1000 }, { min: 0, size: 500 }), box('b', { min: 20, size: 500 }, { min: 0, size: 20 }, { min: 0, size: 500 })]);
  const sug = suggestRelations(m, solveStudio(m));
  assert.deepEqual(sug.map(x => `${x.part}.${x.axis}.${x.side}=${x.expr}`), ['b.x.min=a.max']);
  assert.equal(applyRelations(m, sug), 1); assert.equal(m.parts[1].x.min, 'a.max');
  // Smartes Einsetzen: Kleiderstange zwischen den Seiten, hängt unter dem Hutboden, mittig in der Tiefe
  const rod = placePart(ks.model, s, libraryById('kleiderstange'), { point: [500, 1300, 300], normal: [0, 0, 1], partId: 'rueckwand' });
  assert.deepEqual(rod.x, { min: 'seite_l.max', max: 'seite_r.min' });
  assert.match(rod.y.max, /^hutboden\.min - /);
  assert.equal(rod.z.center, '(rueckwand.max + seite_l.max) / 2');
  const handle = placePart(ks.model, s, libraryById('griff'), { point: [300, 1000, 521], normal: [0, 0, 1], partId: 'tuer_l' });
  assert.equal(handle.follow, 'tuer_l'); assert.deepEqual(handle.z, { min: 'tuer_l.max', size: '32' });
  const withRod = { ...ks.model, parts: [...ks.model.parts, rod] };
  assert.deepEqual(studioIssues(withRod, ks), []);
  // Ziehen an der rechten Seitenwand verändert die Größe „breite“ (hier als Merkmal → Testauswahl)
  const drag = paramForDrag(ks.model, { definition: ks }, 'seite_r', 'x', 'max', 1200);
  assert.deepEqual(drag, { param: 'breite', value: 1200, merkmal: 'breite' });
  const free = model([box('w', { max: 'breite', size: '20' }, { min: 0, size: 10 }, { min: 0, size: 10 })], [{ id: 'breite', value: 1000 }]);
  assert.deepEqual(paramForDrag(free, {}, 'w', 'x', 'min', 1480), { param: 'breite', value: 1500, merkmal: '' });
  // Einrastziele schließen Bauteile aus, die vom gezogenen Teil abhängen (kein Kreis)
  assert.ok(!snapTargets(ks.model, s, 'seite_l', 'x').some(t => t.part === 'boden'));
  assert.equal(describeSpec(ks.model, 'x', 'min', 'seite_l.max + 2'), 'an Seitenwand links (rechts) + 2 mm');
});

test('Umbenennen, Abhängige und Löschen ohne Verrutschen', () => {
  const ks = templateDefinition('kleiderschrank', 'KS'), m = structuredClone(ks.model);
  assert.deepEqual(dependents(m, 'tuer_l'), ['griff_l']);
  renamePart(m, 'seite_l', 'wange_links');
  assert.equal(m.parts.find(p => p.id === 'boden').x.min, 'wange_links.max');
  assert.deepEqual(studioIssues(m, ks), []);
  const before = solveStudio(m, { definition: ks });
  freezeReferences(m, before, 'hutboden');
  m.parts = m.parts.filter(p => p.id !== 'hutboden');
  const after = solveStudio(m, { definition: ks });
  assert.deepEqual(after.issues, []);
  assert.deepEqual(after.boxes.get('kleiderstange'), before.boxes.get('kleiderstange'), 'Stange bleibt an ihrer Stelle');
  assert.equal(uniqueId(m, 'Tür links'), 'tuer_links');
  assert.equal(uniqueId(m, 'boden'), 'boden_2');
});

/* 6. */
test('Vorlagen und Nachbau bestehender Baukasten-Produkte rechnen fehlerfrei', () => {
  for (const t of TEMPLATES) {
    const def = templateDefinition(t.id, t.name);
    const issues = studioIssues(def.model, def);
    if (t.id === 'leer') assert.match(issues.map(i => i.message).join(), /noch keine Bauteile/); else assert.deepEqual(issues, [], t.id);
    assert.equal(evaluate(def, {}).bom.mainMissing, false, `${t.id}: Grundartikel vorhanden`);
  }
  for (const f of ['02-fs-serie.json', '03-fs-material.json', '04-ms-betrieb.json', '05-umwelt.json', '06-spind.json', '07-ms-buero.json']) {
    const def = seed(f), m = studioFromBuilder(def.model);
    assert.ok(m, f);
    const full = { ...def, model: m };
    assert.deepEqual(studioIssues(m, full), [], f);
    const c = studioCheck(m, full, { limit: 60, normalize: v => evaluate(full, v).values });
    assert.ok(c.ok, `${f}: ${c.findings.filter(x => x.level === 'fehler').map(x => x.message).join(' | ')}`);
  }
  assert.equal(studioFromBuilder(seed('08-registratur.json').model), null, 'andere Baukästen bleiben unverändert');
  assert.ok(LIBRARY.every(e => e.size.length === 3 && e.fit.length === 3));
  // Darstellungsart wechseln erhält das Studio-Modell
  const def = templateDefinition('regal', 'R');
  switchModel(def, 'glb');
  assert.equal(def.modelAlternatives.studio.type, 'studio');
  switchModel(def, 'studio');
  assert.equal(def.model.parts.length > 0, true);
});
