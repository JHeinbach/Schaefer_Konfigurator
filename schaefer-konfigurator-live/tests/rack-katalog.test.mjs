/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Katalogabgleich
   ---------------------------------------------------------------------
   Inhalt
     1. Jede Komplettschrank-Konfiguration ergibt eine Bestellnummer, die so im Katalog IT-Rack steht
     2. Jede Komplettschrank-Bestellnummer des Katalogs ist im Konfigurator erreichbar
     3. Druckfehler des Katalogs sind mit Seite und Begründung dokumentiert
   Referenz: docs/rack-katalog/schrank-bestellnummern.json (aus dem Katalog IT-Rack 0109/05.24 gezogen)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as ProductEngine from '../shared/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KATALOG = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/rack-katalog/schrank-bestellnummern.json'), 'utf8'));
// Abweichungen: belegte Druckfehler des Katalogs, ersetzt durch die Nummer nach Nomenklatur (S. 15)
const NUMMERN = new Set([...Object.keys(KATALOG.nummern), ...Object.keys(KATALOG.abweichungen || {})]);

// Derselbe Katalogcode wie im Browser und in server/lib/rack-engine.js
const PARTS = ['10-catalog.js', '11-products.js', '12-rules.js', '13-produkte.js', '20-engine.js'];
const code = PARTS.map(f => fs.readFileSync(path.join(ROOT, 'rack/src', f), 'utf8')).join('\n;\n')
  + '\n;globalThis.__rack = { PORTFOLIO, normalize, articleNumber, rackDefinition, installProducts, MODEL_ORDER };';
const ctx = vm.createContext({ ProductEngine, console, window: {}, location: { search: '', protocol: 'https:', hostname: 'test' }, URLSearchParams, Intl, Date, Math, JSON });
vm.runInContext(code, ctx, { filename: 'rack-katalog.js' });
const R = ctx.__rack;
R.installProducts(R.MODEL_ORDER.map((/** @type {string} */ m) => R.rackDefinition(m)));

const PX_DOORS = { network: ['glass', 'steel'], backwall: ['glass', 'backwall'], server: ['perf', 'perf'] };
function varianten() {
  const out = [];
  for (const e of R.PORTFOLIO) {
    for (const color of e.m === 'px' ? ['7035'] : ['7035', '9005'])
      for (const sides of e.open ? ['closed', 'none'] : ['closed'])
        for (const planes of e.m === 'px' ? [1, 2] : [2]) {
          const px = e.m === 'px' ? { doorFront: PX_DOORS[e.k][0], doorRear: PX_DOORS[e.k][1], planes } : {};
          const s = R.normalize({ model: e.m, width: e.w, he: e.he, depth: e.d, color, sides, doorStyle: e.dbl ? 'double' : 'single', compartments: e.comp, cooling: e.fans ? 'roof2' : 'passive', ...px });
          out.push({ e, s, nr: R.articleNumber(s) });
        }
  }
  return out;
}

test('1. Jede Schrankkonfiguration hat eine Bestellnummer aus dem Katalog IT-Rack', () => {
  assert.ok(NUMMERN.size >= 200, 'Referenzliste unvollständig');
  const fremd = varianten().filter(v => !NUMMERN.has(v.nr)).map(v => `${v.e.m}/${v.e.k} ${v.e.w}×${v.e.he} HE×${v.e.d} → ${v.nr}`);
  assert.deepEqual(fremd, [], 'Nummern, die nicht im Katalog stehen');
});

test('2. Jede Komplettschrank-Nummer des Katalogs ist konfigurierbar', () => {
  const erreicht = new Set(varianten().map(v => v.nr));
  const fehlt = [...NUMMERN].filter(n => !erreicht.has(n)).map(n => `${n} (S. ${KATALOG.nummern[n]})`);
  assert.deepEqual(fehlt, [], 'Katalognummern ohne Konfiguration');
});

test('3. Katalog-Druckfehler sind belegt und nach Nomenklatur aufgelöst', () => {
  for (const [nr, a] of Object.entries(KATALOG.abweichungen || {})) {
    assert.ok(a.seite && a.gedruckt && a.grund, `${nr}: Seite, gedruckte Nummer und Grund angeben`);
    assert.ok(!KATALOG.nummern[nr], `${nr} steht bereits korrekt im Katalog – Abweichung entfernen`);
  }
});
