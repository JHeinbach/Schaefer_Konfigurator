/* Micro DC, Mini DC, Filialschrank und Sockelgestell: freie Höheneinheiten wie auf den Produktseiten, Bestückung sitzt richtig,
   Kabel stecken in keinem Bauteil, jede Ausführung baut mit den Maßen des Planers */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';

registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { EDGE } = await import('../werkzeug/bau/planbar/edge.js');
const { edgeBauen, edgePlan, filialeBauen, filialPlan, gestell, gestellBauen, GESTELL, STUFEN } = await import('../werkzeug/bau/edge.js');
const { belegung, vorlage, lesen } = await import('../werkzeug/bau/belegung.js');
const { Bau, jedesTeil, umfang, anwenden } = await import('../werkzeug/bau/kern.js');
const { pruefen } = await import('../werkzeug/durchdringung.mjs');
const { PDU_ARTEN } = await import('../werkzeug/bau/pdu-arten.js');
const { einspeisung, zutritt } = await import('../werkzeug/bau/auslegung.js');

const DEF = {};
for (const id of ['micro-dc', 'mini-dc', 'filialschrank', 'is1-sockelgestell']) DEF[id] = (await import(`../werkzeug/pakete/${id}/def.mjs`)).default;
const werte = (id, w = {}) => evaluate(DEF[id], { ...DEF[id].start, ...w }).values;
/** Stückliste als [Menge, Nummer, Text] */
const liste = (id, w = {}) => evaluate(DEF[id], { ...DEF[id].start, ...w }).bom.lines.map(l => [l.qty, l.sap, l.text]);
const stueck = (l, nr) => l.filter(x => x[1] === nr).reduce((a, x) => a + x[0], 0);
const zeile = (l, muster) => l.filter(x => muster.test(x[2]));
const STAND = [...Object.keys(STUFEN.micro).map(l => ['micro-dc', 'micro', l]), ...Object.keys(STUFEN.mini).map(l => ['mini-dc', 'mini', l])];
/** Höheneinheiten, die nach Vorbelegung frei sind */
const frei = (e, v) => { const n = e.felder(v).reduce((a, x) => a + x, 0); return n - e.vorbelegt(v).reduce((a, q) => a + q.hoehe, 0); };
/** Vorlage in die freien Bereiche jedes Racks legen */
function fuellen(e, v, name) {
  const liste = [];
  let start = 1;
  for (const n of e.felder(v)) {
    const belegt = new Set(e.vorbelegt(v).flatMap(q => Array.from({ length: q.hoehe }, (_, i) => q.he + i - start)));
    let von = 0, bis = n;
    while (belegt.has(von)) von++;
    while (belegt.has(bis - 1)) bis--;
    for (const p of lesen(vorlage(name, v, [bis - von]).bestueckung)) liste.push(`${p.he + von + start - 1}${p.id}`);
    start += n;
  }
  return liste.join('.');
}

test('Freie Höheneinheiten wie auf den Produktseiten (2.200 mm hoch, alle Vorgaben)', () => {
  const SOLL = { 'micro-dc': { 2: 45, 6: 34, 10: 30, 50: 38 }, 'mini-dc': { 10: 77, 15: 71, 20: 115, 30: 156 } };
  for (const [id, , leistung] of STAND) {
    const v = werte(id, { leistung, hoehe: '2200' });
    assert.equal(frei(EDGE[id], v), SOLL[id][leistung], `${id} ${leistung} kW`);
    const racks = EDGE[id].felder(v).length;
    assert.equal(frei(EDGE[id], werte(id, { leistung, hoehe: '2000' })), SOLL[id][leistung] - 4 * racks, `${id} ${leistung} kW, 2.000 mm`);
  }
});
test('Außenmaße der Anleitung: 800, 1.100, 1.600 und 3.500 mm breit', () => {
  for (const [id, leistung, breite] of [['micro-dc', '2', 800], ['micro-dc', '6', 800], ['micro-dc', '10', 1100], ['mini-dc', '10', 1600], ['mini-dc', '30', 3500]]) {
    const m = EDGE[id].masse(werte(id, { leistung }));
    assert.equal(m.breite, breite);
    assert.equal(m.tiefe, 1200);
  }
});
test('Vorbelegung: nichts überlappt, nichts ragt über ein Rack hinaus, abgewählte Geräte geben Platz frei', () => {
  for (const [id, art, leistung] of STAND) for (const [usv, monitoring, brand] of [['ja', 'ja', '2'], ['nein', 'nein', 'ohne'], ['ja', 'nein', '1']]) {
    const v = werte(id, { leistung, usv, monitoring, brand }), e = EDGE[id], felder = e.felder(v), voll = new Set();
    for (const q of e.vorbelegt(v)) for (let i = 0; i < q.hoehe; i++) {
      assert.ok(!voll.has(q.he + i), `${id} ${leistung}: HE ${q.he + i} doppelt belegt`);
      voll.add(q.he + i);
    }
    for (const q of edgePlan(v, art).liste) assert.ok(q.unten >= 0 && q.unten + q.hoehe <= felder[q.feld], q.name);
    if (usv === 'nein') assert.ok(!e.vorbelegt(v).some(q => q.name.startsWith('USV')));
  }
});
test('Bestückung: auf festen Höheneinheiten sitzt nichts, dreistellige Höheneinheiten liegen im richtigen Rack', () => {
  const v = werte('mini-dc', { leistung: '30' }), P = edgePlan(v, 'mini'), p = belegung({ ...v, brand: 'ohne', monitoring: 'nein', bestueckung: '1sa.40sa.143sb.150sa' }, P.felder, P.vorbelegt);
  assert.deepEqual(p.kein, ['sa'], 'HE 1 gehört der USV');
  assert.deepEqual(p.plaetze.map(q => `${q.feld}:${q.unten}${q.id}`), ['3:8sa', '3:1sb', '0:39sa']);
  const b = edgeBauen({ ...v, bestueckung: '1sa.40sa.143sb.150sa' }, 'mini');
  assert.deepEqual(b.plan.plaetze.map(q => q.he), [150, 143, 40]);
});
test('Geräte stehen im Modell an ihrer Höheneinheit und im richtigen Rack', () => {
  const v = werte('mini-dc', { leistung: '20', bestueckung: '40sa.60sb.120sa' }), b = edgeBauen(v, 'mini'), orte = [];
  jedesTeil(b, (t, m, g) => { if (/^(1 HE|2 HE)?.*Server/.test(g?.name || '') && !orte.some(o => Math.abs(o[0] - m.o[0]) < 1 && Math.abs(o[1] - m.o[1]) < 1)) orte.push(m.o); });
  // Racks von links: Mitte −950, 150 und 950 mm (SideCooler dazwischen)
  const plan = b.plan.plaetze.map(p => [p.he, p.feld, p.unten]);
  assert.deepEqual(plan, [[120, 2, 25], [60, 1, 12], [40, 0, 39]]);
});
test('Voll bestückt und verkabelt: kein Kabel steckt in einem Bauteil', () => {
  for (const name of ['server', 'netz', 'misch']) for (const [id, art, leistung] of STAND) {
    const v0 = werte(id, { leistung, rangier: 4 }), v = werte(id, { ...v0, bestueckung: fuellen(EDGE[id], v0, name), verkabelung: 'ja' }), b = edgeBauen(v, art), a = pruefen(b), wo = `${name} ${id} ${leistung} kW`;
    assert.deepEqual(b.plan.kein, [], wo);
    assert.ok(a.zahl > 30, `${wo}: nur ${a.zahl} Kabel`);
    assert.deepEqual(a.teile.map(e => `${e.kabel} → ${e.an}`), [], wo);
    assert.deepEqual(a.lose.filter(e => e.p[1] > 6), [], `${wo}: loses Ende`);
  }
});
test('Filialschrank: bestückt in jeder Größe, mit und ohne Schalldämmung', () => {
  for (const breite of ['600', '800']) for (const tiefe of ['800', '1000', '1200']) for (const [hoehe, daemmung] of [['2000', 'nein'], ['2200', 'ja'], ['1200', 'nein']]) {
    const v0 = werte('filialschrank', { breite, tiefe, hoehe, daemmung, pdus: 2, usv: 'ja', monitoring: 'ja', rangier: 2 }), v = werte('filialschrank', { ...v0, bestueckung: fuellen(EDGE.filialschrank, v0, 'netz'), verkabelung: 'ja' }), b = filialeBauen(v), a = pruefen(b), wo = `${breite} × ${hoehe} × ${tiefe} ${daemmung}`;
    assert.deepEqual(b.hinweise, [], wo);
    assert.deepEqual(a.teile.map(e => `${e.kabel} → ${e.an}`), [], wo);
    assert.equal(filialPlan(v).felder[0] - 4, frei(EDGE.filialschrank, v));
  }
});
test('Alle Ausführungen bauen, Modell und Planer nennen dieselben Maße, ohne Türen und in der Fernansicht', () => {
  const alle = [];
  for (const [id, , leistung] of STAND) for (const w of [{}, { hoehe: '2000', sockel: '100', hinten: 'zu2' }, { sockel: 'g300', vorn: 'zu' }, { sockel: 'g600', usv: 'nein', aussen: 'ja' }]) alle.push([id, { leistung, ...w }]);
  for (const palette of ['ja', 'nein']) for (const tuer of ['zu', 'glas']) alle.push(['filialschrank', { palette, tuer }]);
  for (const [id, w] of alle) {
    const v = werte(id, w), e = EDGE[id], soll = e.masse(v), nah = e.bauen(v, { grob: false, tueren: 0 }), fern = e.bauen(v, { grob: true, tueren: 1 }), ohne = e.bauen(v, { grob: true, tueren: null }), wo = `${id} ${JSON.stringify(w)}`;
    assert.deepEqual(nah.masse, soll, wo);
    assert.deepEqual(nah.hinweise, [], wo);
    const zahl = b => { let n = 0; jedesTeil(b, () => n++); return n; }, tueren = b => { let n = 0; const geh = g => { if (g.bewegung?.art === 'tuer') n++; g.kinder.forEach(geh); }; geh(b.wurzel); return n; };
    assert.ok(zahl(fern) <= zahl(nah), `${wo}: Fernansicht hat ${zahl(fern)} statt ${zahl(nah)} Teile`);
    assert.equal(fern.tuerStand, 1);
    assert.ok(tueren(nah) >= 2 && tueren(ohne) === (e.masse(v).breite % 800 && id !== 'filialschrank' ? 2 : 0), `${wo}: ${tueren(ohne)} Türen ohne Türen`);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    jedesTeil(nah, (t, m) => { for (const p of t.prismen || []) { const u = umfang(p.kontur); for (const [a, c] of [[u.x0, u.y0], [u.x1, u.y1]]) { const q = anwenden(m, [0, 1, 2].map(i => p.o[i] + p.u[i] * a + p.v[i] * c)); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); } } });
    assert.ok(Math.abs(x0 + x1) < 40, `${wo}: nicht mittig (${x0} bis ${x1})`);
    if (id === 'filialschrank') assert.ok(z1 - z0 <= soll.tiefe + 110 && z1 > 0 && z0 < 0, wo);
  }
});
test('Planer-Daten: Kühlung, Strom, Luft und Zusatzangaben je Leistungsstufe', () => {
  for (const [id, , leistung] of STAND) {
    const e = EDGE[id], v = werte(id, { leistung }), k = e.kuehlung(v), s = e.strom(v);
    assert.equal(k.kw, +leistung);
    assert.equal(k.wo, leistung === '2' ? 'raum' : 'rack');
    assert.equal(s.phasen, ['2', '6'].includes(leistung) ? 1 : 3);
    assert.ok(s.usvKva >= +leistung);
    assert.equal(e.strom(werte(id, { leistung, usv: 'nein' })).usvKva, 0);
    assert.ok(e.platzTiefe(v) > 900 && e.traglast(v) === 1800 * e.felder(v).length);
    assert.ok(k.beleg && s.beleg);
  }
  assert.equal(EDGE['micro-dc'].platzTiefe(werte('micro-dc', { leistung: '50' })), EDGE['micro-dc'].platzTiefe(werte('micro-dc', { leistung: '10' })) - 50.5, 'InRack DLC rückt die Ebene nach hinten');
});
test('Sockelgestell: Oberkante stimmt für jede Aufbauhöhe, mit und ohne Blenden', () => {
  for (const hoehe of Object.keys(GESTELL)) for (const blenden of [true, false]) for (const B of [300, 600, 800]) {
    const b = new Bau('Test');
    assert.equal(gestell(b, b.wurzel, { B, T: 1200, hoehe: +hoehe, farbe: '7035', blenden }), +hoehe);
    let oben = 0;
    jedesTeil(b, (t, m) => { for (const p of t.prismen || []) { const u = umfang(p.kontur); for (const [a, c, d] of [[u.x0, u.y0, 0], [u.x1, u.y1, p.t]]) oben = Math.max(oben, anwenden(m, [0, 1, 2].map(i => p.o[i] + p.u[i] * a + p.v[i] * c))[1]) + d * 0; } });
    assert.ok(Math.abs(oben - +hoehe) <= 2.5, `${hoehe}: ${oben}`);
  }
  for (const breite of ['300', '800']) assert.deepEqual(gestellBauen(werte('is1-sockelgestell', { breite, anzahl: 2 })).hinweise, []);
});
test('PDUs passen zum Ausgang der USV: bis 10 kVA einphasig, Micro DC 2 mit RCM und 16 A, für 50 kW nur auf Anfrage', () => {
  const pdus = (id, leistung) => evaluate(DEF[id], { leistung }).state.pdu.allowed;
  for (const [id, art, leistung] of STAND) {
    const l = pdus(id, leistung), S = STUFEN[art][leistung];
    assert.ok(l.length, `${id} ${leistung}`);
    if (leistung === '50') { assert.ok(l.every(x => !PDU_ARTEN[x]), 'keine Standard-PDU trägt 50 kW'); continue; }
    for (const nr of l) assert.equal(PDU_ARTEN[nr].phasen3, S.kva > 10, `${id} ${leistung}: ${nr}`);
    const start = werte(id, { leistung }).pdu;
    assert.ok(['7860302', '7860204', '7860206'].includes(start), `${id} ${leistung}: Vorgabe ${start} misst am Eingang`);
  }
  assert.ok(pdus('micro-dc', '2').every(nr => PDU_ARTEN[nr].rcm && PDU_ARTEN[nr].eingang === 'c20' && PDU_ARTEN[nr].art !== 'basic'));
  assert.ok(pdus('micro-dc', '10').some(nr => PDU_ARTEN[nr].rcm), 'RCM wählbar');
  // Zwei PDUs mit 3 × 32 A tragen bei Ausfall einer keine 50 kW
  assert.ok(einspeisung('7860208').kw < 50);
  assert.equal(EDGE['micro-dc'].strom(werte('micro-dc', { leistung: '50' })).pdu, null);
});
test('Stückliste Micro und Mini DC: je Rack PDUs, Montagesets, Griffe, Sockel; Sensoren und Lösung vollständig', () => {
  for (const [id, art, leistung] of STAND) {
    const racks = EDGE[id].felder(werte(id, { leistung })).length, kuehler = STUFEN[art][leistung].teile.includes('s');
    const l = liste(id, { leistung, sockel: 'g300', schloss: 'kabel' }), wo = `${id} ${leistung} kW`;
    assert.equal(stueck(l, '7782740'), 2 * racks, `${wo}: Montagesets`);
    assert.equal(stueck(l, '7809000'), 2 * racks, `${wo}: Griffe`);
    assert.deepEqual(zeile(l, /^Sockelgestell 300 mm/).map(x => x[0]), kuehler ? [racks, 1] : [racks], `${wo}: Sockelgestelle`);
    assert.deepEqual(zeile(liste(id, { leistung, sockel: '100' }), /^Sockel H 100 mm/).map(x => x[0]), kuehler ? [racks, 1] : [racks]);
    assert.equal(zeile(l, /^USV/).length, 1);
    assert.equal(zeile(l, /Lösch- und Meldeeinheit/).length, racks > 2 ? 1 : 0, `${wo}: weitere Löscheinheit wie im Modell`);
    assert.equal(stueck(l, '7808100'), racks - 1, `${wo}: Erweiterungseinheiten nach der Anleitung (8, 16, 24, 32 Anschlüsse)`);
    assert.equal(zeile(l, /^Sensoren zum RMS/).length, leistung === '2' ? 0 : 1);
    assert.equal(stueck(l, '7869999'), leistung === '2' ? 2 : 0);
    assert.ok(!l.some(x => /undefined|\{|e-lock Griff, e-lock|Sockel Sockel/.test(x[2])), wo);
  }
  const usv = (id, leistung) => zeile(liste(id, { leistung }), /^USV/)[0][2];
  assert.equal(usv('micro-dc', '6'), 'USV 6 kVA, 12 min bei 4,2 kW');
  assert.equal(usv('mini-dc', '30'), 'USV 30 kVA, 22 min bei 24 kW');
  assert.equal(EDGE['mini-dc'].strom(werte('mini-dc', { leistung: '30' })).minutenBei, 24);
});
test('e-lock: Steuergeräte zu Funk und Kabel, keine zum Griff mit eigenem Leser, keine doppelt', () => {
  assert.deepEqual(zutritt('kabel', [2, 2, 2, 2]), { access: 4, funk: 0, locking: 0, control: 1, netzteil: 2 });
  assert.deepEqual(zutritt('funk', Array(36).fill(2)), { access: 0, funk: 1, locking: 0, control: 1, netzteil: 1 });
  assert.deepEqual(zutritt('basic', Array(5).fill(2)), { access: 0, funk: 0, locking: 2, control: 1, netzteil: 1 });
  assert.equal(zutritt('kabel', Array(33).fill(2)).control, 2, 'höchstens 32 Access Units je Control Unit');
  assert.ok(Object.values(zutritt('allein', [2])).every(n => n === 0));
  const l = liste('mini-dc', { leistung: '30', schloss: 'kabel' });
  assert.deepEqual(['7809100', '7809130', '7809350'].map(nr => stueck(l, nr)), [4, 1, 2]);
  assert.deepEqual(['7809120', '7809130', '7809350'].map(nr => stueck(liste('filialschrank', { schloss: 'funk' }), nr)), [1, 1, 1]);
  assert.equal(stueck(liste('filialschrank', { schloss: 'funk', steuer: 'da' }), '7809130'), 0);
  assert.equal(stueck(liste('micro-dc', { schloss: 'allein' }), '7809130'), 0);
});
test('Kühldaten der Lösungen kommen aus dem gültigen Katalog', () => {
  const k = (id, w) => EDGE[id].kuehlung(werte(id, w));
  assert.deepEqual([k('micro-dc', { leistung: '6' })].map(x => [x.m3hLuft, x.m3hWasser, x.watt]), [[1500, 1.1, 650]]);
  assert.deepEqual([k('mini-dc', { leistung: '10' })].map(x => [x.m3hLuft, x.m3hWasser, x.watt]), [[3000, 2.2, 1300]]);
  assert.equal(k('mini-dc', { leistung: '30' }).watt, 1020);
  assert.equal(k('micro-dc', { leistung: '50' }).watt, 3020, 'SideCooler und bis 2 kW im InRack DLC');
  assert.equal(EDGE['micro-dc'].strom(werte('micro-dc', { leistung: '50' })).watt, 3020);
  assert.equal(k('filialschrank', { tuer: 'glas' }), null, 'ohne Lüfter ist keine Leistung belegt');
  assert.equal(k('filialschrank', { tuer: 'zu' }).kw, 1.5);
});
test('Gewicht und Schall nur, wo die Anleitung denselben Aufbau nennt; Hinweise auf 50 kW und Sockelgestell', () => {
  const e = EDGE['micro-dc'];
  for (const leistung of ['2', '6', '10', '50']) assert.equal(e.leergewicht(werte('micro-dc', { leistung })), null);
  assert.equal(EDGE['mini-dc'].leergewicht(werte('mini-dc', { leistung: '10' })), null);
  assert.equal(EDGE['mini-dc'].leergewicht(werte('mini-dc', { leistung: '30' })), 1374);
  assert.deepEqual(['2', '6', '10', '50'].map(leistung => e.schall(werte('micro-dc', { leistung }))), [null, 82, 82, null]);
  assert.match(e.hinweis(werte('micro-dc', { leistung: '50' })), /PDUs für 50 kW/);
  assert.match(e.hinweis(werte('micro-dc', { sockel: 'g300' })), /2\.000 kg/);
  assert.equal(e.hinweis(werte('micro-dc', {})), '');
});
test('Texte nennen die freien Höheneinheiten für beide Höhen', () => {
  for (const [id, , leistung] of STAND) {
    const text = DEF[id].characteristics.find(c => c.id === 'leistung').values.find(v => v.id === leistung).zusatz;
    const [hoch, niedrig] = ['2200', '2000'].map(hoehe => frei(EDGE[id], werte(id, { leistung, hoehe })));
    assert.ok(text.includes(`${hoch} HE frei, bei 2.000 mm Höhe ${niedrig}`), `${id} ${leistung}: ${text}`);
  }
});
