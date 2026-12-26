/* Planbare Produkte (werkzeug/bau/planbar.js): jeder Eintrag baut, Maße stimmen mit dem Modell überein, bestückbare Schränke nennen Höheneinheiten */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';
registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { PLANBAR, SCHRANKARTEN, einbetten } = await import('../werkzeug/bau/planbar.js'), { Bau } = await import('../werkzeug/bau/kern.js');
const grund = id => { const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'produkte', id, 'produkt.json'), 'utf8')); return evaluate(d, d.start).values; };

test('Jedes Produkt außer dem Serverraum ist planbar', () => { assert.deepEqual(Object.keys(PLANBAR).sort(), fs.readdirSync(path.join(ROOT, 'produkte')).filter(n => n !== 'serverraum' && fs.existsSync(path.join(ROOT, 'produkte', n, 'produkt.json'))).sort()); });
for (const [id, e] of Object.entries(PLANBAR)) test(`${id}: baut in Nah- und Fernansicht, Maße stimmen`, () => {
  const v = grund(id), m = e.masse(v); for (const k of ['breite', 'hoehe', 'tiefe']) assert.ok(m[k] > 0, `${k}: ${m[k]}`);
  const b = e.bauen(v, { grob: false, tueren: 0 }); for (const k of ['breite', 'hoehe', 'tiefe']) assert.ok(Math.abs(b.masse[k] - m[k]) <= 12, `${k}: Eintrag ${m[k]}, Modell ${b.masse[k]}`);
  const w = new Bau('Raum'); einbetten(w, id, v, { pos: [1000, 0, 0], dreh: 90 }); einbetten(w, id, v, { pos: [-1000, 0, 0] }); assert.equal(w.bausteine.size > 0, true); assert.equal(w.wurzel.kinder.length, 2);
  const l = e.luft(v); for (const k of ['vorn', 'hinten', 'seiten', 'oben', 'unten']) assert.ok(l[k] >= 0 && l[k] <= 1, `luft.${k}`);
});
test('Schränke zum Bestücken nennen ihre Höheneinheiten', () => { for (const e of SCHRANKARTEN) for (const n of e.felder(grund(e.id))) assert.ok(n > 0 && n <= 60, e.id); });
