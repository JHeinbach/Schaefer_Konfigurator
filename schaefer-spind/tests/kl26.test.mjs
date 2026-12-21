/* =====================================================================
   Kleiderspind KL26 – Festlegungen, die nicht unbemerkt kippen dürfen
   Inhalt: 1. Türfarben je Tür: nur die aus produkt.json, frühere Sonderfarben in alten Links fallen weg
           2. Fuß und Sockel: Maße nach den Fotos vom 14.12.2026, als einzelne Teile in unterbau.glb
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// „konfigurator/farben“ löst im Browser die Importmap auf
registerHooks({ resolve: (s, c, weiter) => (s === 'konfigurator/farben' ? { url: pathToFileURL(path.join(ROOT, 'gemeinsam', 'farben.js')).href, shortCircuit: true } : weiter(s, c)) });
const KL26 = path.join(ROOT, 'produkt'), innen = await import(pathToFileURL(path.join(KL26, 'spind-innen.js')).href);
const produkt = JSON.parse(fs.readFileSync(path.join(KL26, 'produkt.json'), 'utf8')), farben = produkt.characteristics.find(c => c.id === 'tuerfarbe').values.map(v => v.id);
// Knotennamen einer GLB aus produkt/modelle (JSON-Teil der Datei) → Map
const knoten = datei => { const b = fs.readFileSync(path.join(KL26, 'modelle', datei)); return new Map(JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')).nodes.map(n => [n.name, n])); };

test('Türfarben: Standardfarben bleiben, Sonderfarben aus älteren Links werden zu „wie gewählt“', () => {
  innen.tuerfarbenFestlegen(farben);
  const kurz = 'e-s1302-b1369-f5010_e-s1302-b1369-f2004!d!s9005!k6018!t2004!lz', a = innen.innenAusKurz(kurz);
  assert.deepEqual(a.abteile.map(x => x.farben), [['5010'], ['']]); assert.equal(a.dach, true); assert.equal(a.schloss, 'zylinder');
  assert.equal(innen.innenKurz(a), 'e-s1302-b1369-f5010_e-s1302-b1369!d!lz'); assert.doesNotMatch(innen.innenText(a, 300), /Sonderfarbe|2004|6018|9005/);
});

test('Unterbau: Fuß 100 mm, Sockel 50 mm, beide hängen an der Korpusunterkante', () => {
  const u = knoten('unterbau.glb'), { min: f0, max: f1 } = u.get('fuss').extras, { min: s0, max: s1, dehnung } = u.get('sockel').extras;
  assert.deepEqual([f0[1], f1[1]], [-0.1, 0]); assert.deepEqual([s0[1], s1[1]], [-0.05, 0]); assert.equal(dehnung, 0); assert.equal(s1[0] - s0[0], 0.9);
  // In bausatz.glb steht nichts, was doppelt wäre oder nie zu sehen ist: Sonst tauscht jemand ein Teil, und nichts ändert sich
  const b = knoten('bausatz.glb'); for (const n of u.keys()) assert.ok(!b.has(n), n); for (const [n, k] of b) assert.equal(k.mesh === undefined, n.startsWith('tuer-'), n);
});
