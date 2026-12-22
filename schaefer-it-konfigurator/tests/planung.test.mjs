/* =====================================================================
   Rack-Planung: Belegung je Höheneinheit, Vorlagen, Verkabelung (jedes Kabel bleibt im Schrank und endet an einem Anschluss)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';

registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { belegung, vorlage, VORLAGEN, lesen, schreiben, heFelder, hindernis } = await import('../werkzeug/bau/belegung.js'), { TECHNIK } = await import('../werkzeug/bau/technik.js'), { rackBauen } = await import('../werkzeug/bau/rack.js'), { jedesTeil, anwenden } = await import('../werkzeug/bau/kern.js');
const def = (await import('../werkzeug/pakete/is1-rack/def.mjs')).default, werte = w => evaluate(def, { ...def.start, ...w }).values;

test('Plan lesen und schreiben, Unbekanntes fällt weg', () => {
  assert.equal(schreiben(lesen('12sa.3xr.99zz.kaputt.7sb')), '3xr.7sb.12sa'); assert.deepEqual(lesen(''), []); assert.deepEqual(lesen('<script>'), []);
});
test('Belegung: nichts überlappt, nichts ragt über ein Abteil, zu tiefe Geräte bleiben draußen', () => {
  const p = belegung(werte({ bestueckung: '1sb.2sa.5sa.43sb.42na', rangier: 1 })); assert.deepEqual(p.plaetze.map(x => `${x.he}${x.id}`), ['43xr', '42na', '5sa', '1sb']); assert.deepEqual(p.kein, ['sa', 'sb']);
  assert.ok(hindernis('sg', werte({ tiefe: '1000' })).includes('1.200')); assert.equal(hindernis('sg', werte({ tiefe: '1200' })), ''); assert.deepEqual(belegung(werte({ bestueckung: '1sg', tiefe: '1000' })).kein, ['sg']);
  const c = belegung(werte({ art: 'colo2', bestueckung: '21sb.22sa' })); assert.deepEqual(c.plaetze.map(x => `${x.feld}:${x.unten}${x.id}`), ['1:0sa'], 'Abteilgrenze bei HE 21');
});
test('Jede Vorlage passt in jede Höhe und Tiefe', () => {
  for (const [id] of VORLAGEN) for (const hoehe of ['1200', '1800', '2000', '2200']) for (const tiefe of ['600', '800', '1000', '1200']) { const w = werte({ hoehe, tiefe }), v = vorlage(id, w), x = werte({ hoehe, tiefe, ...v }), p = belegung(x); assert.deepEqual(p.kein.filter(q => TECHNIK[q]), [], `${id} ${hoehe} × ${tiefe}`); assert.ok(p.plaetze.length > 2, `${id} ${hoehe} × ${tiefe}: leer`); }
});
test('Kabel: endlich, im Schrank, jeder Anschluss nur einmal', () => {
  for (const [id] of VORLAGEN) for (const [breite, tiefe, kabel] of [['800', '1200', 'manager'], ['600', '1000', 'ohne'], ['800', '1000', 'rinne'], ['700', '1000', 'ohne']]) for (const trasse of ['ohne', 'gelb']) {
    const w0 = werte({ breite, tiefe, kabel, pdus: '2', trasse }), w = werte({ ...w0, ...vorlage(id, w0), verkabelung: 'ja' }), b = rackBauen(w), B = +breite / 2, T = +tiefe / 2, name = `${id} ${breite} × ${tiefe} ${kabel} ${trasse}`; let n = 0; const enden = new Set();
    jedesTeil(b, (t, m) => { if (!t.rohr?.weich) return; n++; const p = t.rohr.punkte.map(q => anwenden(m, q)); for (const [x, y, z] of p) { assert.ok([x, y, z].every(Number.isFinite), `${name}: ${t.name}`); if (y < +w.hoehe) assert.ok(Math.abs(x) < B - 3 && z < T + 6 && z > -T - 2 && y > 0, `${name}: ${t.name} verlässt den Schrank bei ${[x, y, z].map(Math.round)}`); }
      const a = p[0].map(Math.round).join(); assert.ok(!enden.has(a), `${name}: zwei Kabel am selben Anschluss (${t.name}, ${a})`); enden.add(a); });
    assert.ok(n > 10, `${name}: nur ${n} Kabel`);
  }
});
test('Netzleitungen: jede Dose nur einmal, Netzteil A und B an getrennten PDUs', () => {
  const w0 = werte({ pdus: '2', pduart: '7860206' }), w = werte({ ...w0, ...vorlage('server', w0), verkabelung: 'ja' }), b = rackBauen(w), dosen = new Set(); let links = 0, rechts = 0; jedesTeil(b, (t, m) => { if (t.name !== 'Netzleitung') return; const e = anwenden(m, t.rohr.punkte.at(-1)), k = e.map(Math.round).join(); assert.ok(!dosen.has(k)); dosen.add(k); if (e[0] < 0) links++; else rechts++; });
  assert.ok(links > 10 && Math.abs(links - rechts) <= 6, `${links} links, ${rechts} rechts`); assert.equal(b.kabelzahl.strom, links + rechts);
});
test('Höheneinheiten je Schrankart wie im Katalog', () => { assert.deepEqual(heFelder(werte({ hoehe: '2200' })), [47]); assert.deepEqual(heFelder(werte({ art: 'colo3', hoehe: '2200', breite: '800' })), [15, 15, 15]); });
