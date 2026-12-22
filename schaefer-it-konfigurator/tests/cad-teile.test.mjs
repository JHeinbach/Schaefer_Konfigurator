/* =====================================================================
   Zukaufteile als CAD-Körper: Maße der Herstellerzeichnungen, jede STEP-Datei vorhanden, jedes Produkt bringt seine Körper mit
   und wird vom Server angenommen (Körper neu bauen: npm run cad)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { server, ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';

registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
const BAU = path.join(ROOT, 'werkzeug', 'bau'), holen = ausOrdner(BAU), P = path.join(ROOT, 'produkte'), { koerper, koerperLaden, stepLaden, stepKoerper } = await import('../werkzeug/bau/koerper.js'), { KOERPER } = await import('../werkzeug/bau/koerper/liste.js');
await koerperLaden(holen);
const nah = (ist, soll, t, text) => assert.ok(Math.abs(ist - soll) <= t, `${text}: ${ist.toFixed(2)} statt ${soll}`);

test('Jeder CAD-Körper hat Netz, STEP-Körper und STEP-Datei', async () => {
  await stepLaden(KOERPER, holen);
  for (const n of KOERPER) { assert.ok(koerper(n).every(t => t.idx.length && t.pos.every(Number.isFinite)), `${n}: Netz`); assert.ok(stepKoerper(n).length === koerper(n).length, `${n}: STEP-Körper`); assert.match(fs.readFileSync(path.join(ROOT, 'werkzeug', 'cad', 'step', `${n}.stp`), 'latin1').slice(0, 20), /^ISO-10303-21;/, n); }
});
test('Griffe haben die Maße der Zeichnungen von EMKA', () => {
  // Nur Teile, die vor der Tür sitzen: [Breite, Höhe, Höhe über dem Türblech] in mm
  const vorn = id => { const l = koerper(id).map(t => t.huelle).filter(h => h[5] > 1); return [Math.max(...l.map(h => h[3])) - Math.min(...l.map(h => h[0])), Math.max(...l.map(h => h[4])) - Math.min(...l.map(h => h[1])), Math.max(...l.map(h => h[5]))]; };
  const [eb, eh, et] = vorn('elock'); nah(eb, 40, 0.3, 'e-lock Breite'); nah(eh, 240, 0.3, 'e-lock Höhe'); nah(et, 26, 0.6, 'e-lock Tiefe');
  const [gb, gh, gt] = vorn('griff'); nah(gb, 35, 0.3, 'Griff Breite'); nah(gh, 179, 0.3, 'Griff Höhe'); nah(gt, 28, 0.6, 'Griff Tiefe mit Zylinderabdeckung');
});
test('Schließpunkte liegen auf Schließblechen und weit genug von der Türkante', async () => {
  const { schrank } = await import('../werkzeug/bau/is1.js'), { Bau, jedesTeil, anwenden } = await import('../werkzeug/bau/kern.js');
  for (const H of [1200, 1800, 2000, 2200]) { const b = new Bau('x'); schrank(b, { B: 800, H, T: 1000, farbe: '7035', vorn: 'loch', hinten: 'loch' }); const bleche = [], fuehrungen = [];
    jedesTeil(b, (t, m) => { if (t.cad && t.name === 'Schließblech') bleche.push(anwenden(m, t.cad.o)); if (t.cad && t.name === 'Stangenführung') fuehrungen.push(anwenden(m, t.cad.o)); });
    assert.ok(bleche.length >= 4 && bleche.length === fuehrungen.length, `H ${H}: ${bleche.length} Schließbleche, ${fuehrungen.length} Führungen`);
    const unten = Math.min(...bleche.map(p => p[1])), oben = Math.max(...bleche.map(p => p[1])); assert.ok(oben - unten <= H - 200, `H ${H}: Schließpunkte ${unten.toFixed(0)} bis ${oben.toFixed(0)}`);
    for (const p of bleche) assert.ok(fuehrungen.some(f => Math.abs(Math.abs(f[1] - p[1]) - 37.5) < 1), `H ${H}: Führung 37,5 neben dem Schließpunkt bei ${p[1].toFixed(0)}`); }
});
test('Jedes Produkt bringt genau die Körper mit, die in seiner Liste stehen', async () => {
  for (const id of fs.readdirSync(P)) { const o = path.join(P, id, 'bau', 'koerper'); if (!fs.existsSync(o)) continue; const { KOERPER: l } = await import(path.join(o, 'liste.js')), da = fs.readdirSync(o).filter(f => f.endsWith('.json'));
    assert.deepEqual(da.sort(), l.flatMap(n => [`${n}.json`, `${n}-step.json`]).sort(), id); for (const f of da) assert.ok(fs.readFileSync(path.join(o, f)).equals(fs.readFileSync(path.join(BAU, 'koerper', f))), `${id}/${f} ist veraltet (npm run produkte)`); }
});
test('Der Server nimmt jedes mitgelieferte Produkt an', async () => {
  const s = await server(), { erstbefuellen, katalog } = await import('../server/produkte.js'), fehler = [], alt = [console.error, console.log]; console.error = (...a) => fehler.push(a.map(x => x?.message || x).join(' ')); console.log = () => {};
  try { await erstbefuellen(P); } finally { [console.error, console.log] = alt; }
  const l = (await katalog()).map(p => p.id), soll = fs.readdirSync(P).filter(n => fs.existsSync(path.join(P, n, 'produkt.json'))); await s.ende(); assert.deepEqual(fehler, []); for (const n of soll) assert.ok(l.includes(n), `${n} fehlt im Konfigurator`);
});
