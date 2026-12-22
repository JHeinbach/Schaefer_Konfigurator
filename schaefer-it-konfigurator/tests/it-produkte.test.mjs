/* =====================================================================
   IT-Systems-Produkte: jedes Paket fehlerfrei, jede Auswahl gültig, Artikelnummern aus dem Katalog stimmen
   (Aufbau aller 3D-Modelle: npm run modelle)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { paketPruefen } from '../gemeinsam/paket.js';
import { evaluate } from '../gemeinsam/engine.js';
import { REGISTER } from '../werkzeug/bau/masse.js';
import { ordner, ROOT } from './hilfen.mjs';

const P = path.join(ROOT, 'produkte'), ids = fs.readdirSync(P).filter(n => fs.existsSync(path.join(P, n, 'produkt.json'))), lesen = id => JSON.parse(fs.readFileSync(path.join(P, id, 'produkt.json'), 'utf8'));
const nummern = (id, werte) => evaluate(lesen(id), werte).bom.lines.map(l => l.sap);

for (const id of ids) test(`${id}: Paket fehlerfrei, Startauswahl vollständig`, () => {
  assert.deepEqual(paketPruefen(ordner(path.join(P, id))).befunde.filter(b => b.art === 'fehler'), []);
  const d = lesen(id), e = evaluate(d, d.start || {}); assert.equal(e.bom.mainMissing, false); assert.ok(d.startseite.length, 'Startbild fehlt');
  for (const s of d.startseite) for (const [k, v] of Object.entries(s.werte)) { const c = d.characteristics.find(x => x.id === k); assert.ok(c, `Merkmal ${k} fehlt`); assert.equal(String(evaluate(d, s.werte).values[k]), String(v), `${s.text}: ${k} ${v} nicht wählbar`); }
});
test('Reihenfolge der Produktauswahl nennt jedes Produkt genau einmal', () => assert.deepEqual(JSON.parse(fs.readFileSync(path.join(P, 'reihenfolge.json'), 'utf8')).sort(), [...ids].sort()));
test('Artikelnummern aus dem Katalog', () => {
  assert.ok(nummern('e-lock', { teil: '1150' }).includes('7809040')); assert.ok(nummern('monitoring-rms', { geraet: '842', lte: 'ja' }).includes('7808021')); assert.ok(nummern('titanus', { he: '2' }).includes('7809410'));
  assert.ok(nummern('zubehoer-19-zoll', { teil: 'stahl2', farbe: '9005' }).includes('7979130')); assert.ok(nummern('manifold', { laenge: '1500', uqd: '02', lieferung: 'montiert' }).some(n => n.startsWith('5080613')));
});
test('Jedes Maß hat eine Klasse und einen Beleg', () => { for (const [g, x] of Object.entries(REGISTER)) for (const [n, [w, k, b]] of Object.entries(x.m)) assert.ok(w !== undefined && 'KZNFAO'.includes(k) && b?.length > 5, `${g}.${n}`); });
