/* =====================================================================
   SCHÄFER Studio – Seite, Module und Adressen
   ---------------------------------------------------------------------
   Inhalt
     1. Alle Importe der Studio-Module zeigen auf vorhandene Dateien
     2. Startseite (/) führt lokal und auf Vercel zum Studio, /konfigurator bleibt erreichbar
     3. Produkt-Brücke: Optionen, Aufpreise und Kapitel kommen aus der Regel-Engine
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('Studio-Module importieren nur vorhandene Dateien', () => {
  const html = read('public/studio.html');
  for (const ref of ['/studio/studio.css', '/studio/js/main.js', '/vendor/fonts/Geist-Variable.woff2']) {
    assert.ok(html.includes(ref), `studio.html verweist auf ${ref}`);
    assert.ok(fs.existsSync(path.join(PUB, ref)), `${ref} existiert`);
  }
  for (const f of ['main.js', 'stage.js', 'product.js']) {
    const src = read(`public/studio/js/${f}`);
    for (const [, spec] of src.matchAll(/from '([^']+)'/g)) {
      if (spec === 'three') continue;
      const target = spec.startsWith('three/addons/') ? path.join(PUB, 'vendor/three/examples/jsm', spec.slice(13))
        : spec.startsWith('/shared/') ? path.join(ROOT, spec)
          : spec.startsWith('/') ? path.join(PUB, spec) : path.join(PUB, 'studio/js', spec);
      assert.ok(fs.existsSync(target), `${f}: Import ${spec} fehlt`);
    }
  }
});

test('Startseite führt zum Studio, klassischer Konfigurator bleibt erreichbar', () => {
  const local = read('server/local.js');
  assert.match(local, /pathname === '\/' \|\| pathname === '\/studio'\) return '\/studio\.html'/);
  assert.match(local, /pathname === '\/konfigurator'\) return '\/konfigurator\.html'/);
  const vercel = JSON.parse(read('vercel.json'));
  assert.deepEqual(vercel.rewrites.find(r => r.source === '/'), { source: '/', destination: '/studio' });
});

test('Produkt-Brücke liefert Kapitel, Optionen und Aufpreise aus der Engine', async () => {
  // product.js importiert über absolute Browser-Pfade – für den Test auf Dateipfade abbilden
  const src = read('public/studio/js/product.js')
    .replace("'/shared/engine.js'", JSON.stringify(path.join(ROOT, 'shared/engine.js')))
    .replace(/'\/shared\/builders-meta\.js'/g, JSON.stringify(path.join(ROOT, 'shared/builders-meta.js')))
    .replace("'/shared/model-dimensions.js'", JSON.stringify(path.join(ROOT, 'shared/model-dimensions.js')));
  const tmp = path.join(ROOT, 'data', `test-studio-product-${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, src);
  try {
    const { createProduct, figure, swatch } = await import(tmp);
    const def = JSON.parse(read('data/seed/products/06-spind.json'));
    const p = createProduct(def);
    const values = p.defaults();
    const chapters = p.chapters(values);
    assert.deepEqual(chapters.map(c => c.id), ['masse', 'unterbau', 'verschluss', 'farbe']);
    const abteile = p.charById('abteile');
    const o = p.options(abteile, values);
    assert.equal(o.kind, 'buttons');
    assert.equal(o.list.filter(x => x.selected).length, 1);
    const four = o.list.find(x => x.id === '4');
    const t0 = p.totals(values).netCents, t1 = p.totals(p.ev({ ...values, abteile: '4' }, ['abteile']).values).netCents;
    assert.equal(Math.round(four.delta * 100), t1 - t0, 'Aufpreis = Differenz der Engine-Summen');
    assert.deepEqual(figure({ name: '3 Abteile' }), { big: '3', small: 'Abteile' });
    assert.equal(swatch({ id: '5010', name: 'Enzianblau RAL 5010' }).hex, '#0E4C92');
  } finally { fs.rmSync(tmp, { force: true }); }
});
