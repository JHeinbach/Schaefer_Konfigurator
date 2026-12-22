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

/* ---------- Serverraum ---------- */
const raum = await import('../werkzeug/bau/raumplan.js'), { raumBauen, trassenLage } = await import('../werkzeug/bau/raum.js'), rdef = { id: 'serverraum', ...(await import('../werkzeug/pakete/serverraum/def.mjs')).default }, raumWerte = (id, w = {}) => { const g = evaluate(rdef, { ...rdef.start, ...w }).values, v = raum.raumVorlage(id, g), x = { ...g, ...v, ...w }; return evaluate(rdef, { ...x, ...raum.abgeleitet(raum.lesenRaum(x.plan), x) }).values; };
// Exemplare eines Bausteins oder Gruppen dieses Namens
const zaehle = (b, name) => { let n = 0; const geh = g => { if (g.name === name && (g.muster || name === 'Kaltgangeinhausung')) n++; g.kinder.forEach(geh); }; geh(b.wurzel); return n; };
test('Raumplan: lesen und schreiben, Unsinn fällt weg', () => {
  assert.equal(raum.schreibenRaum(raum.lesenRaum('0.-12.0.ssK_5.12.2.nLs')), '0.-12.0.ssK_5.12.2.nLs'); assert.deepEqual(raum.lesenRaum('x_1.2.9.ss_1.2.0.__<b>'), []); assert.deepEqual(raum.lesenTypen('s:8sb.10sb~x:1sa~n:'), { s: '8sb.10sb', n: '' });
});
test('Raumvorlagen: ohne Überschneidung im Raum, Kaltgänge passen, 3D-Modell und Stückzahlen stimmen überein', () => {
  for (const [id] of raum.RAUMVORLAGEN) for (const breite of ['600', '800']) for (const tiefe of ['1000', '1200']) { const w = raumWerte(id, { breite, ...(id === 'ki' ? {} : { tiefe }) }), l = raum.lesenRaum(w.plan), name = `${id} ${breite} × ${w.tiefe}`; assert.deepEqual(raum.pruefen(l, w), [], name);
    const b = raumBauen(w), z = raum.zaehlen(l, w); assert.equal(zaehle(b, 'Systemträger'), z.traeger, `${name}: Systemträger`); assert.equal(Object.keys(raum.TYPEN).filter(raum.istRack).reduce((n, t) => n + zaehle(b, raum.TYPEN[t].name), 0), z.racks, `${name}: Racks`); assert.equal(zaehle(b, 'SideCooler') > 0, z.kuehler > 0); assert.equal(zaehle(b, 'Kaltgangeinhausung'), w.einhausung === 'kalt' ? z.gaenge : 0, `${name}: Gänge`); }
});
test('Serverraum: Artikel mit Katalognummern in der richtigen Menge', () => {
  const w = raumWerte('kaltgang'), z = raum.zaehlen(raum.lesenRaum(w.plan), w), l = evaluate(rdef, w).bom.lines, m = nr => l.find(x => x.sap === nr)?.qty; assert.equal(z.racks, 12); assert.equal(m('B50820123605'), 12); assert.equal(m('510201250'), 2); assert.equal(m('506790200'), 14); assert.equal(m('506341400'), 6); assert.equal(m('506341700'), 2); assert.equal(m('506340050'), 2); assert.equal(m('506780450'), z.traeger); assert.equal(m('7860206'), 24); assert.ok(l.every(x => !x.missing));
  const offen = evaluate(rdef, { ...w, einhausung: 'ohne' }).bom.lines; assert.ok(offen.some(x => x.sap === '506790100')); assert.ok(!offen.some(x => x.group === 'Kaltgang'));
});
test('Stammkabel im Raum liegen in der Trasse', () => {
  const w = raumWerte('gross'), b = raumBauen(w), t = trassenLage(w), l = raum.lesenRaum(w.plan), quer = l.map(r => raum.imRaum(r, 0, t.mitte)[1]); let n = 0; jedesTeil(b, (q, m) => { if (q.name !== 'Stammkabel') return; n++; for (const p of [q.rohr.punkte[0], q.rohr.punkte.at(-1)]) { const [, y, z] = anwenden(m, p); assert.ok(quer.some(c => Math.abs(z - c) < t.breite / 2), `z ${z.toFixed(0)}`); assert.ok(y > +w.doppelboden + t.y && y < +w.doppelboden + t.y + 100, `y ${y.toFixed(0)}`); } }); assert.ok(n > 60, `${n} Stammkabel`);
});
test('Gangbreite ändern rückt die Reihen, der Gang bleibt eingehaust', () => { const w = raumWerte('gross'), l = raum.angleichen(raum.lesenRaum(w.plan), w, w, 1800), g = raum.gaenge(l, w); assert.deepEqual(g.map(x => [x.gang, x.passt]), [[1800, true], [1800, true]]); });

test('Säulen und Türen: im Raum gehalten, Hinweis bei verstelltem Platz', () => {
  assert.equal(raum.schreibenObjekte(raum.lesenObjekte('S.12.-20_T.1.15_T.7.0_X.1.1')), 'S.12.-20_T.1.15'); const w = raumWerte('kaltgang'); assert.deepEqual(raum.imRahmen({ art: 'S', a: 900, b: 0 }, w), { art: 'S', a: +w.raumbreite / 200 - 2, b: 0 });
  const l = raum.lesenRaum(w.plan), h = raum.pruefen(l, { ...w, objekte: 'S.0.-12' }); assert.ok(h.some(x => x.text === 'Reihe A steht in einer Säule.')); const k = raumWerte('klein'); assert.deepEqual(raum.pruefen(raum.lesenRaum(k.plan), k), []); assert.ok(raum.pruefen(raum.lesenRaum(k.plan), { ...k, objekte: 'T.0.0' }).some(x => x.text.includes('versperrt die Raumtür')));
});
test('Brandfrüherkennung je fünf Racks, Überwachung je Reihe, im Modell wie in der Stückliste', () => {
  const w = raumWerte('gross', { brand: '1', monitoring: 'ja' }), l = evaluate(rdef, w).bom.lines, m = nr => l.find(x => x.sap === nr)?.qty; assert.equal(m('7809400'), 8); assert.equal(m('7808020'), 4); const b = raumBauen(w); let t = 0; const geh = g => { if (g.muster?.startsWith('rack|') && g.muster.includes('"brand":"1"')) t++; g.kinder.forEach(geh); }; geh(b.wurzel); assert.equal(t, 8);
});
test('Stromtrasse: Zuleitungen enden an USV-Racks oder am Reihenende im Boden', () => {
  for (const id of ['gross', 'klein']) { const w = raumWerte(id, { stromtrasse: 'ja' }), b = raumBauen(w); let n = 0; jedesTeil(b, (q, m) => { if (q.name !== 'Zuleitung') return; n++; const e = anwenden(m, q.rohr.punkte.at(-1)); assert.ok(q.rohr.punkte.flat().every(Number.isFinite)); if (id === 'klein') assert.ok(e[1] < +w.doppelboden + 10); }); assert.ok(n >= 6, `${id}: ${n}`); assert.equal(evaluate(rdef, w).bom.lines.some(x => x.text.startsWith('Stromtrasse')), true); }
});
test('Serverraum-Paket enthält die CAD-Körper jedes Griffs und jedes Einbaus', async () => {
  const { KOERPER } = await import('../produkte/serverraum/bau/koerper/liste.js'), fehlt = new Set(), { proben } = await import('../werkzeug/pakete/serverraum/def.mjs'); for (const p of proben) jedesTeil(raumBauen({ ...raumWerte('kaltgang'), ...p }), t => { if (t.cad && !KOERPER.includes(t.cad.id)) fehlt.add(t.cad.id); }); assert.deepEqual([...fehlt], []); for (const n of ['elock', 'elock1150', 'griff', 'leuchte']) assert.ok(KOERPER.includes(n), n);
});
test('Kabelführung im Raum: Artikel je Rack, bei 600 mm Breite gesperrt', () => {
  const m = (w, nr) => evaluate(rdef, w).bom.lines.find(x => x.sap === nr)?.qty; assert.equal(m(raumWerte('kaltgang'), '506001050'), 24); assert.equal(m(raumWerte('kaltgang', { fuehrung: 'rinne', farbe: '7035', hoehe: '2200' }), '506102200'), 24);
  const w = raumWerte('kaltgang', { breite: '600' }); assert.equal(w.fuehrung, 'ohne'); assert.equal(raum.rackWerte('s', w).kabel, 'ohne'); assert.equal(raum.rackWerte('s', raumWerte('kaltgang')).kabel, 'manager');
});
