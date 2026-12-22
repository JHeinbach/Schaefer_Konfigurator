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

/* ---------- IS-1 Rack (vollständige Prüfung aller Kombinationen: npm run is1) ---------- */
const IS1 = lesen('is1-rack'), grund = w => evaluate(IS1, { art: 'server', breite: '800', hoehe: '2000', tiefe: '1000', farbe: '7035', vorn: 'loch', hinten: 'loch', seiten: 'ja', ...w });
test('IS-1: jede Katalognummer ist erreichbar', () => { const l = IS1.positions[0].rows.filter(r => !r.sap.includes('{')); assert.equal(l.length, 188); for (const r of l) { const e = evaluate(IS1, r.v); assert.equal(e.bom.lines[0].sap, r.sap); for (const [k, v] of Object.entries(r.v)) assert.equal(e.values[k], v, `${r.sap}: ${k}`); } });
test('IS-1: freie Kombinationen bekommen die Nummer nach der Systematik im Katalog S. 15', () => {
  assert.equal(grund({ hoehe: '2200', tiefe: '1200', seiten: 'nein', farbe: '9005' }).bom.lines[0].sap, 'B50822123305'); // Beispiel aus dem Katalog
  assert.equal(grund({ vorn: 'glas', hinten: 'loch2' }).bom.lines[0].sap, 'B50820101620'); assert.equal(grund({ art: 'netz', breite: '700', tiefe: '1200', vorn: 'zu', hinten: 'wand' }).bom.lines[0].sap, 'B55720122720');
});
test('IS-1: Regeln aus dem Katalog', () => {
  const c = grund({ art: 'colo2', breite: '700', hoehe: '1200' }).values; assert.notEqual(c.breite, '700'); assert.notEqual(c.hoehe, '1200'); assert.equal(grund({ breite: '600', vorn: 'loch2' }).values.vorn.endsWith('2'), false);
  const ip = grund({ art: 'ip54', vorn: 'loch', hinten: 'loch', seiten: 'nein', sockel: '100-luft' }).values; assert.ok(!['loch', 'loch2', 'ohne'].includes(ip.vorn)); assert.equal(ip.seiten, 'ja'); assert.equal(ip.dach, 'zu'); assert.notEqual(ip.sockel, '100-luft');
});
test('IS-1: Schrankart bringt ihre Ausstattung mit, danach ist alles änderbar', async () => {
  const { vorgaben, widerspruch } = await import('../gemeinsam/auswahl.js'), art = IS1.characteristics[0], e = grund({ ...vorgaben(art, 'netz'), art: 'netz' }); assert.deepEqual([e.values.vorn, e.values.hinten, e.values.sockel], ['glas', 'zu', '100-luft']);
  for (const v of art.values) assert.equal(widerspruch(IS1, e, art, v.id), null, v.name); assert.equal(widerspruch(IS1, e, IS1.characteristics.find(c => c.id === 'hinten'), 'loch'), null);
});
test('IS-1: Türen, Lochwinkel und Abteile nach Vermessung und Katalog', async () => {
  const { registerHooks } = await import('node:module'); registerHooks({ resolve: (s2, c, n) => (s2 === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s2, c)) });
  const { rackBauen, HE_JE_FACH } = await import('../werkzeug/bau/rack.js'), { lochFehler, jedesTeil, umfang } = await import('../werkzeug/bau/kern.js'), { schrank } = await import('../werkzeug/bau/is1.js'), { Bau } = await import('../werkzeug/bau/kern.js');
  const b = rackBauen(grund({}).values); assert.deepEqual(lochFehler(b), []); let tuer = null, he = 0; jedesTeil(b, t => { if (t.name === 'Fronttür Blech') tuer = umfang(t.abw.kontur); if (t.name === '19-Zoll-Lochwinkel') he = Math.max(he, ...t.prismen.map(q => q.loecher.length)); });
  assert.ok(tuer.x1 - tuer.x0 > 792.5 && tuer.x1 - tuer.x0 < 836, 'Zuschnitt der Tür 792,5 plus zwei Kanten'); assert.ok(he >= 129, '43 HE mit je drei Löchern');
  for (const [k, x] of Object.entries(HE_JE_FACH)) for (const [B, y] of Object.entries(x)) for (const [H, soll] of Object.entries(y)) { const s = schrank(new Bau('x'), { B: +B, H: +H, T: 1000, farbe: '7035', vorn: 'loch', hinten: 'loch', faecher: +k }); assert.deepEqual(s.ebenen.map(e => e.n), Array(+k).fill(soll), `${k} Abteile, ${B} × ${H}: Platz im Modell ergibt die HE aus dem Katalog`); }
});
