/* Produktdaten gegen Katalog und Datenblatt: Grenzen, Mengen und Hinweise in den Stücklisten. Liest die Definitionen direkt aus werkzeug/pakete */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './hilfen.mjs';
import { evaluate } from '../gemeinsam/engine.js';
import { mass } from '../werkzeug/bau/masse.js';
import { kwsLeistung, kuehler, grenzenPruefen, kaltwassersatz, vorlaufHoechstens } from '../werkzeug/bau/kuehldaten.js';
import { zutritt } from '../werkzeug/bau/auslegung.js';
import { schubladeHe } from '../werkzeug/bau/belegung.js';
import { XFLEX, xflexLaenge } from '../werkzeug/bau/pdu-produkt.js';
import { IS1 } from '../werkzeug/bau/planbar/is1.js';

const PAKETE = path.join(ROOT, 'werkzeug', 'pakete');
const laden = async id => (await import(`../werkzeug/pakete/${id}/def.mjs`)).default;
const DEF = Object.fromEntries(await Promise.all(fs.readdirSync(PAKETE).filter(id => fs.existsSync(path.join(PAKETE, id, 'def.mjs'))).map(async id => [id, await laden(id)])));
const rechne = (id, wahl = {}) => evaluate(DEF[id], { ...DEF[id].start, ...wahl });
const zeilen = (id, wahl) => rechne(id, wahl).bom.lines;
const menge = (id, wahl, sap) => zeilen(id, wahl).filter(z => z.sap === sap).reduce((s, z) => s + z.qty, 0);
const text = (id, wahl, muster) => zeilen(id, wahl).some(z => muster.test(z.text));

test('Alle Pakete: jeder Wert ergibt saubere Zeilen ohne Platzhalter, doppelte Wörter und krumme Mengen', () => {
  for (const [id, d] of Object.entries(DEF)) for (const c of d.characteristics) for (const v of c.values || []) for (const z of zeilen(id, { [c.id]: v.id })) {
    const wo = `${id}, ${c.id} = ${v.id}: ${z.text}`;
    assert.ok(!/[{}]|undefined|NaN/.test(z.text), wo);
    assert.ok(!/(^|\s)(\p{L}{4,})\s+\2(\s|$)/u.test(z.text), wo);
    assert.ok(Number.isInteger(z.qty) && z.qty > 0, `${wo}, Menge ${z.qty}`);
  }
});
test('Keine Marken fremder Hersteller in Merkmalen und Stücklisten', () => {
  for (const [id, d] of Object.entries(DEF)) assert.ok(!/Belimo|Dehn|EMKA|NOVEC|\bABB\b/i.test(JSON.stringify([d.characteristics, d.positions, d.rules])), id);
});

/* ---------- Steckdosenleisten ---------- */
test('xFlex: höchstens 2.400 mm und mit Messung oder Schaltung je Ausgang höchstens 60 Dosen', () => {
  for (const art of ['basic', 'eingang', 'ausgang', 'schalten', 'alles']) for (const eingang of ['cee3', 'cee3gross']) for (const c13 of [24, 42, 48]) for (const c19 of [0, 6, 12]) for (const schuko of [0, 6, 12]) {
    const wahl = { art, eingang, c13, c19, schuko, ueberspannung: 'ja' };
    const v = rechne('xflex-pdu', wahl).values;
    const passt = w => xflexLaenge(w) <= XFLEX.max && +w.c13 + +w.c19 + +w.schuko <= XFLEX.dosen[w.art];
    assert.ok(passt(v), JSON.stringify(v));
    if (passt(wahl)) assert.deepEqual([+v.c13, +v.c19, +v.schuko], [c13, c19, schuko], 'nichts ohne Grund gesperrt');
  }
  assert.ok(text('xflex-pdu', { eingang: 'cee3gross' }, /3 × 32 A.*Tiefe 52,5 mm/));
  assert.ok(text('xflex-pdu', { rcm: 'ja' }, /RCM Typ B/));
});
test('iFlex: Farbe und Schutzmodul stehen als Sonderausführung in der Liste', () => {
  assert.ok(!text('iflex-pdu', {}, /Sonderausführung/));
  assert.ok(text('iflex-pdu', { farbe: 'blau' }, /Sonderausführung auf Anfrage: Gehäuse Blau/));
  assert.ok(text('iflex-pdu', { ueberspannung: 'ja' }, /Sonderausführung auf Anfrage: Überspannungsschutz/));
});

/* ---------- Schränke ---------- */
test('Dokumentenschublade 1 HE nur bis 640 mm Ebenenabstand', () => {
  for (const [id, wahl, sap] of [['is1-rack', { tiefe: '800' }, '7963500'], ['is1-rack', { tiefe: '1000' }, '7540500'], ['filialschrank', { tiefe: '800' }, '7963500'], ['filialschrank', { tiefe: '1200' }, '7540500'], ['micro-dc', {}, '7540500']]) assert.equal(menge(id, { ...wahl, schublade: '1' }, sap), 1, `${id} ${JSON.stringify(wahl)}`);
  assert.deepEqual(['800', '900', '1000', '1200'].map(tiefe => schubladeHe({ tiefe, schublade: '1' })), [1, 2, 2, 2]);
});
test('IS-1: Kabelmanager, Bodenmodul neben dem Schottset, Steuergeräte und Last je Schrankart', () => {
  assert.ok(text('is1-rack', { kabel: 'manager' }, /162 mm/));
  assert.ok(!text('is1-rack', { kabel: 'rinne' }, /162 mm/));
  assert.equal(menge('is1-rack', { breite: '800', tiefe: '1200', schottung: 'ja', boden: 'zu' }, '508808000'), 1, 'Tiefe 1.200 − 400 = 800');
  assert.equal(menge('is1-rack', { breite: '800', tiefe: '1200', boden: 'zu' }, '508801200'), 1);
  assert.ok(rechne('is1-rack', { schloss: 'kabel', steuer: 'mit' }).bom.lines.length > rechne('is1-rack', { schloss: 'griff' }).bom.lines.length + 1);
  const last = w => IS1['is1-rack'].traglast({ breite: '800', hoehe: '2000', sockel: '0', stand: 'fuesse', ...w });
  assert.deepEqual([last({ art: 'server' }), last({ art: 'server', stand: 'rollen' }), last({ art: 'colo2' })], [1800, 300, 25 * 42]);
});
test('Zutritt: Geräte je Griffzahl (Security-Katalog S. 12 bis 17)', () => {
  assert.deepEqual(zutritt('funk', [2]), { access: 0, funk: 1, locking: 0, control: 1, netzteil: 1 });
  assert.deepEqual(zutritt('kabel', [2, 2, 2]), { access: 3, funk: 0, locking: 0, control: 1, netzteil: 2 });
  assert.equal(zutritt('basic', Array(5).fill(2)).locking, 2);
  assert.deepEqual(zutritt('griff', [2]), { access: 0, funk: 0, locking: 0, control: 0, netzteil: 0 });
});
test('Serverraum: Schublade mit 2 HE, Steuergeräte nur mit vernetztem Griff, passender Leckagesensor', () => {
  const v = { n_schub: 1, n_access: 4, n_control: 1, n_netzteil: 2, n_rms: 1, n_leck: 2 };
  assert.equal(menge('serverraum', v, '7963500') + menge('serverraum', { ...v, farbe: '7035' }, '7540500'), 1);
  assert.equal(menge('serverraum', { ...v, schloss: 'kabel', steuer: 'mit' }, '7809100'), 4);
  assert.equal(menge('serverraum', { ...v, schloss: 'griff' }, '7809100'), 0);
  assert.equal(menge('serverraum', { ...v, monitoring: 'ja' }, '7808230'), 2);
  assert.equal(menge('serverraum', { ...v, monitoring: 'nein' }, '506347650'), 2);
});
test('TITANUS mit Löscheinheit: Maße aus dem Security-Katalog S. 24', () => {
  assert.deepEqual(mass('sicher', 'titanus2'), [482.6, 88.1, 670]);
});

/* ---------- Einhausung, Kühlung, Monitoring ---------- */
test('Einhausung: Gangabschluss bis 2.400 mm Ganghöhe, Flügeltür mit Sockel nur mit Hinweis', () => {
  for (const hoehe of ['2000', '2200']) for (const sockel of ['0', '100', '200']) for (const erhoehung of ['0', '100', '200']) {
    const v = rechne('einhausung', { enden: 'eins', hoehe, sockel, erhoehung }).values;
    assert.ok(+v.hoehe + +v.sockel + +v.erhoehung <= 2400, JSON.stringify(v));
  }
  assert.equal(rechne('einhausung', { enden: 'beide', hoehe: '2200', sockel: '200', erhoehung: '200' }).values.erhoehung, '200');
  assert.ok(text('einhausung', { tuer: 'fluegel', sockel: '100' }, /Höhenausgleich.*auf Anfrage/));
  assert.ok(!text('einhausung', { tuer: 'mech', sockel: '100' }, /auf Anfrage/));
});
test('Kaltwassersatz mit freier Kühlung nimmt höchstens 25 °C Rücklauf an', () => {
  assert.equal(vorlaufHoechstens('47'), 19);
  assert.equal(kwsLeistung('47', { aussen: 20, vorlauf: 18 }).zuWarm, false);
  assert.equal(kwsLeistung('47', { aussen: 20, vorlauf: 22 }).zuWarm, true);
  assert.equal(grenzenPruefen(kaltwassersatz('47'), { ruecklauf: 28 }).length, 1);
  assert.equal(grenzenPruefen(kaltwassersatz('47'), { ruecklauf: 24 }).length, 0);
});
test('BackCooler und Slot-InCooler: 5 K zwischen Vorlauf und Zuluft sind als Annahme gekennzeichnet', () => {
  for (const id of ['backcooler', 'slot-incooler']) assert.ok(kuehler(id, {}).annahmen.some(a => /5 K/.test(a)), id);
  assert.ok(!kuehler('sidecooler-enterprise', {}).annahmen.some(a => /Zuluft 5 K/.test(a)));
});
test('RMS: zu wenige Sensoranschlüsse fallen auf', () => {
  const keine = { feuchte: 0, tuer: 0, leck: 0, leckkabel: 0, vibration: 0, rauch: 0, ir: 0, ext: 0 };
  const fehlt = wahl => zeilen('monitoring-rms', { ...keine, ...wahl }).find(z => /Sensoranschlüsse fehlen/.test(z.text))?.qty || 0;
  assert.equal(fehlt({ geraet: '442', temp: 4 }), 0);
  assert.equal(fehlt({ geraet: '442', temp: 5 }), 1);
  assert.equal(fehlt({ geraet: '442', temp: 5, ext: 1 }), 0);
});
