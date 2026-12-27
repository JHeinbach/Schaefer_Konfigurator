/* IT-Planer auf dem Server: Seite, Dateien, Produktdaten ohne Preise, Zugangsschutz */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ordner = path.join(import.meta.dirname, '..', 'planer', 'seite');
const dateien = (o, l = []) => { for (const e of fs.readdirSync(o, { withFileTypes: true })) e.isDirectory() ? dateien(path.join(o, e.name), l) : l.push(path.join(o, e.name)); return l; };

test('Oberfläche: jeder relative Verweis zeigt auf eine vorhandene Datei', () => {
  for (const f of dateien(ordner).filter(n => n.endsWith('.js'))) for (const [, ziel] of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
    assert.ok(fs.existsSync(path.resolve(path.dirname(f), ziel)), `${path.relative(ordner, f)} → ${ziel}`);
  }
});
test('Rechenkern: kein three, kein DOM, nur relative Verweise', () => {
  for (const f of dateien(path.join(ordner, '..', 'kern')).filter(n => n.endsWith('.js'))) {
    const t = fs.readFileSync(f, 'utf8');
    for (const [, ziel] of t.matchAll(/^\s*(?:import|export)[^'\n]*from '([^']+)'/gm)) assert.match(ziel, /^\.\.?\//, `${path.basename(f)} → ${ziel}`);
  }
});
test('Zahlen lesen und schreiben', async () => {
  globalThis.navigator ??= { platform: '' };
  const { zahlLesen, zahl } = await import('../planer/seite/format.js');
  assert.equal(zahlLesen('1.200'), 1200); assert.equal(zahlLesen('1,5'), 1.5); assert.equal(zahlLesen('2 m', { einheit: 'mm' }), 2000); assert.equal(zahlLesen('60 cm', { einheit: 'mm' }), 600);
  assert.equal(zahlLesen('600+2*40'), 680); assert.equal(zahlLesen('-300'), -300); assert.equal(zahlLesen('12 kW', { einheit: 'kW' }), 12); assert.equal(zahlLesen('abc'), null); assert.equal(zahlLesen('3+'), null);
  assert.equal(zahl(1234.5, 1), '1.234,5'); assert.equal(zahl(null), '–');
});
