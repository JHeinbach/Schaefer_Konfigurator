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
  assert.equal(raum.schreibenRaum(raum.lesenRaum('0.-12.0.ssK_5.12.2.nLs')), '0.-12.0.ssK_5.12.2.nLs'); assert.deepEqual(raum.lesenRaum('x_1.2.9.ss_1.2.0.__<b>'), []); assert.deepEqual(raum.lesenTypen('s:8sb.10sb~x:1sa~n:~c==8~a=Data Base=6:1sa'), { s: { plan: '8sb.10sb' }, n: { plan: '' }, c: { breite: '800' }, a: { name: 'Data Base', breite: '600', plan: '1sa' } });
  for (const t of ['s:8sb.10sb', 'n:', 'c==8', 'a=Data Base=6:1sa', 'b=Test=:~s==6:1sa']) assert.equal(raum.schreibenTypen(raum.lesenTypen(t)), t); assert.equal(raum.schoenerName('<b>A&B=1:2~3_x</b>'), 'bAB123x/b');
});
test('Raumvorlagen: ohne Überschneidung im Raum, Kaltgänge passen, 3D-Modell und Stückzahlen stimmen überein', () => {
  for (const [id] of raum.RAUMVORLAGEN) for (const breite of ['600', '800']) for (const tiefe of ['1000', '1200']) { const w = raumWerte(id, { breite, ...(id === 'ki' ? {} : { tiefe }) }), l = raum.lesenRaum(w.plan), name = `${id} ${breite} × ${w.tiefe}`; assert.deepEqual(raum.pruefen(l, w), [], name);
    const b = raumBauen(w), z = raum.zaehlen(l, w); assert.equal(zaehle(b, 'Systemträger'), z.traeger, `${name}: Systemträger`); assert.equal(Object.keys(raum.TYPEN).filter(raum.istRack).reduce((n, t) => n + zaehle(b, raum.TYPEN[t].name), 0), z.racks, `${name}: Racks`); assert.equal(zaehle(b, 'SideCooler') > 0, z.kuehler > 0); assert.equal(zaehle(b, 'Kaltgangeinhausung'), w.einhausung === 'kalt' ? z.gaenge : 0, `${name}: Gänge`); }
});
test('Serverraum: Artikel mit Katalognummern in der richtigen Menge', () => {
  const w = raumWerte('kaltgang'), z = raum.zaehlen(raum.lesenRaum(w.plan), w), l = evaluate(rdef, w).bom.lines, m = nr => l.find(x => x.sap === nr)?.qty; assert.equal(z.racks, 12); assert.equal(m('B50820123605'), 12); assert.equal(m('510201250'), 2); assert.equal(m('506790200'), 14); assert.equal(m('506341400'), 6); assert.equal(m('506009050'), 12, 'Schottset für Kabelmanager'); assert.equal(m('507976050'), Math.ceil(z.blenden / 10)); assert.equal(m('526000448'), 4); assert.equal(m('B7802770'), 1); assert.equal(m('B7802730'), 2); assert.equal(m('506341700'), 2); assert.equal(m('506340050'), 2); assert.equal(m('506780450'), z.traeger); assert.equal(m('7860206'), 22, 'USV-Rack ohne PDU'); assert.ok(l.every(x => !x.missing));
  const offen = evaluate(rdef, { ...w, einhausung: 'ohne', schottung: 'nein' }).bom.lines; assert.ok(offen.some(x => x.sap === '506790100')); assert.ok(!offen.some(x => x.text.startsWith('Schottset'))); assert.ok(!offen.some(x => x.group === 'Kaltgang'));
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
test('Zuleitungen: A zur USV, B zum Netz, über den Racks und im Doppelboden', () => {
  for (const id of ['gross', 'klein']) for (const m of [{ stromtrasse: 'ja' }, { stromtrasse: 'nein', bodenbild: 'auf' }, { stromtrasse: 'ja', doppelboden: '0' }]) { const w = raumWerte(id, m), b = raumBauen(w), l = raum.lesenRaum(w.plan), name = `${id} ${JSON.stringify(m)}`; let n = 0, usv = 0; const hb = +w.doppelboden;
    jedesTeil(b, (q, mm) => { if (q.name !== 'Zuleitung') return; n++; assert.ok(q.rohr.punkte.flat().every(Number.isFinite), name); const [x, y] = anwenden(mm, q.rohr.punkte.at(-1)); if (l.some(r => { const { orte } = raum.masseReihe(r, w); return r.plaetze.some((p, i) => p === 'u' && Math.abs(raum.imRaum(r, orte[i], 0)[0] - x) < 2); })) usv++; else if (m.stromtrasse === 'ja' && hb) assert.ok(y < hb + 10, `${name}: endet bei ${y}`); else assert.ok(Math.abs(Math.abs(x) - w.raumbreite / 2) < 5, `${name}: endet bei x ${x.toFixed(0)}`); });
    const racks = l.flatMap(r => r.plaetze).filter(p => raum.istRack(p) && p !== 'u').length, u = l.flatMap(r => r.plaetze).filter(p => p === 'u').length; assert.ok(n >= racks * 2 - 2 && n <= racks * 2 + u, `${name}: ${n}`); assert.ok(usv >= racks - 2 && usv <= racks, `${name}: ${usv} zur USV`); }
});
test('Serverraum-Paket enthält die CAD-Körper jedes Griffs und jedes Einbaus', async () => {
  const { KOERPER } = await import('../produkte/serverraum/bau/koerper/liste.js'), fehlt = new Set(), { proben } = await import('../werkzeug/pakete/serverraum/def.mjs'); for (const p of proben) jedesTeil(raumBauen({ ...raumWerte('kaltgang'), ...p }), t => { if (t.cad && !KOERPER.includes(t.cad.id)) fehlt.add(t.cad.id); }); assert.deepEqual([...fehlt], []); for (const n of ['elock', 'elock1150', 'griff', 'leuchte']) assert.ok(KOERPER.includes(n), n);
});
test('Kabelführung im Raum: Artikel je Rack, bei 600 mm Breite gesperrt', () => {
  const m = (w, nr) => evaluate(rdef, w).bom.lines.find(x => x.sap === nr)?.qty; assert.equal(m(raumWerte('kaltgang'), '506001050'), 24); assert.equal(m(raumWerte('kaltgang', { fuehrung: 'rinne', farbe: '7035', hoehe: '2200' }), '506102200'), 24);
  const w = raumWerte('kaltgang', { breite: '600' }); assert.equal(w.fuehrung, 'ohne'); const leer = raumWerte('kaltgang'), l0 = { ...leer, plan: '' }; assert.equal(evaluate(rdef, { ...l0, ...raum.abgeleitet([], l0) }).values.fuehrung, 'manager', 'leerer Raum behält die Kabelführung'); assert.equal(raum.rackWerte('s', w).kabel, 'ohne'); assert.equal(raum.rackWerte('s', raumWerte('kaltgang')).kabel, 'manager');
});

/* ---------- Auslegung und technische Prüfung ---------- */
const aus = await import('../werkzeug/bau/auslegung.js'), pruef = await import('../werkzeug/bau/raumpruefung.js'), rohre = await import('../werkzeug/bau/rohre.js'), { stuetzenLage, standflaechen, zerlegen } = await import('../werkzeug/bau/boden.js'), art = (l, w, id) => pruef.technik(l, w).find(x => x.id === id);
test('Netzteile und Steckerart in der Liste passen zum gebauten Gerät', async () => {
  const { Bau } = await import('../werkzeug/bau/kern.js'), { geraet } = await import('../werkzeug/bau/technik.js'); for (const [id, t] of Object.entries(TECHNIK)) { const b = new Bau('x'), g = geraet(b, b.wurzel, id, [0, 0, 0]); assert.equal(g.strom.length, t.netzteile || 0, id); if (t.usv === 10 || id === 'ug') assert.ok(g.ein.length && g.aus.length, `${id}: Netz und Ausgang`); }
});
test('PDU nach Last: eine Einspeisung trägt das ganze Rack', () => {
  assert.equal(aus.einspeisung('7860206').kw.toFixed(1), '10.5'); assert.equal(aus.einspeisung('7860208').kw.toFixed(1), '21.0'); const w = raumWerte('ki'); assert.equal(raum.rackWerte('k', w).pduart, '7860208'); assert.equal(raum.rackWerte('n', w).pduart, '7860206');
  for (const [id] of raum.RAUMVORLAGEN) for (const pduart of Object.keys(aus.PDU_REIHEN)) { const w = raumWerte(id, { pduart }), l = raum.lesenRaum(w.plan); assert.equal(art(l, w, 'strom').art, 'ok', `${id} ${pduart}`); }
});
test('Kaltgerätestecker: C20 nur an C19, je Gruppe höchstens 16 A bei Ausfall der anderen PDU, keine Dose fehlt', () => {
  for (const [id] of VORLAGEN) { const w0 = werte({ tiefe: '1200', pdus: '2', pduart: id === 'ki' ? '7860208' : '7860206' }), b = rackBauen(werte({ ...w0, ...vorlage(id, w0), verkabelung: 'ja' })); assert.equal(b.kabelzahl.ohneDose, 0, id); }
});
test('Raumvorlagen bestehen die technische Prüfung ohne Warnung', () => {
  for (const [id] of raum.RAUMVORLAGEN) for (const m of [{}, { breite: '600', tiefe: '1000' }, { hoehe: '2200' }, { kuehlerart: 'dx' }, { doppelboden: '0' }, { trasse: 'schwarz', stromtrasse: 'ja' }]) { const w = raumWerte(id, id === 'ki' && m.tiefe ? { breite: m.breite } : m), l = raum.lesenRaum(w.plan); assert.deepEqual(pruef.technik(l, w).filter(x => x.art === 'warnung').map(x => `${id} ${JSON.stringify(m)} ${x.titel}: ${x.text}`), []); }
});
test('Kühlung: Nennleistung nach Bauhöhe, Ausfall eines Kühlers, Ergänzen auf beiden Seiten des Gangs', () => {
  assert.equal(aus.kuehlerDaten({ kuehlerart: 'enterprise', hoehe: '2000' }).kw, 30); assert.equal(aus.kuehlerDaten({ kuehlerart: 'enterprise', hoehe: '2200' }).kw, 40); const w = raumWerte('kaltgang'), ohne = raum.lesenRaum(w.plan).map(r => ({ ...r, plaetze: r.plaetze.filter(p => p !== 'K') })); assert.equal(art(ohne, w, 'kuehlung').art, 'info', 'ohne Kühler ist die Raumkühlung gefragt'); const einer = ohne.map((r, i) => (i ? r : { ...r, plaetze: ['K', ...r.plaetze] })); assert.equal(art(einer, w, 'kuehlung').art, 'warnung');
  const neu = pruef.kuehlerErgaenzen(ohne, w), x = { ...w, plan: raum.schreibenRaum(neu.plan), raumbreite: neu.raumbreite, raumtiefe: neu.raumtiefe }; assert.equal(art(neu.plan, x, 'kuehlung').art, 'ok'); assert.ok(raum.gaenge(neu.plan, x)[0].teilung && raum.gaenge(neu.plan, x)[0].passt); assert.deepEqual(raum.pruefen(neu.plan, x), []);
});
test('Kaltwassersätze: kleinste Größe, ein Gerät Reserve, genau ein Master im Verbund', () => {
  assert.deepEqual([aus.kaltwassersaetze(72)].map(k => [k.n, k.master, k.slave, k.einzel]), [[3, 1, 2, 47]]); assert.deepEqual([aus.kaltwassersaetze(20, false)].map(k => [k.n, k.master, k.slave, k.einzel]), [[1, 0, 1, 26.9]]); assert.equal(aus.kaltwassersaetze(0).n, 0); for (const q of [4.5, 9, 18, 54, 100]) assert.ok(aus.tempo(q, aus.rohrFuer(q)) <= 1.5);
});
test('Wege: jede Rackseite von der Tür erreichbar, Sperre wird gemeldet', () => {
  const w = raumWerte('kaltgang'), l = raum.lesenRaum(w.plan); assert.deepEqual(pruef.wege(l, w), { tueren: 1, zu: [] }); const eng = { ...w, raumbreite: 6000, objekte: 'T.0.0' }; assert.ok(pruef.wege(l, eng).zu.length > 0, 'ohne Platz am Reihenende ist die hintere Reihe nicht erreichbar'); assert.equal(art(l, { ...w, objekte: '' }, 'wege').art, 'warnung');
  const zwei = raum.lesenRaum('0.-20.0.sss_0.-3.0.sss'); assert.ok(raum.pruefen(zwei, { ...w, raumtiefe: 9000, einhausung: 'ohne', objekte: 'T.0.30' }).some(h => /nur 500 mm bis zu Reihe/.test(h.text)));
});
test('Rohre: keine Stütze im Weg, jeder Kühler hat Vorlauf und Rücklauf, alles bleibt im Raum', () => {
  for (const id of ['klein', 'kaltgang', 'gross', 'ki']) for (const m of [{}, { kuehlerart: 'dx' }, { doppelboden: '0' }, { breite: '600', tiefe: '1000' }]) { const w = raumWerte(id, { ...m, bodenbild: 'auf' }), l = raum.lesenRaum(w.plan), n = rohre.netz(l, w), name = `${id} ${JSON.stringify(m)}`, fl = rohre.rohrFlaechen(n), stand = standflaechen(l, w), B = w.raumbreite / 2 + 4, T = w.raumtiefe / 2 + 4;
    if (+w.doppelboden) for (const [x, z] of stuetzenLage(w, stand, fl)) assert.ok(!fl.some(q => x > q[0] - 50 && x < q[1] + 50 && z > q[2] - 50 && z < q[3] + 50), `${name}: Stütze bei ${x} | ${z}`); let vor = 0, rueck = 0; jedesTeil(raumBauen(w), (t, mm) => { if (/^(Anschlussschlauch Vorlauf|Flüssigkeitsleitung)$/.test(t.name)) vor++; if (/^(Anschlussschlauch Rücklauf|Gasleitung)$/.test(t.name)) rueck++; if (t.rohr && /Vorlauf|Rücklauf|Flüssigkeitsleitung|Gasleitung/.test(t.name) && t.name.length > 9) for (const p of t.rohr.punkte) { const [x, y, z] = anwenden(mm, p); assert.ok(Math.abs(x) <= B && Math.abs(z) <= T && y > 0 && y < +w.doppelboden + +w.raumhoehe, `${name}: ${t.name} bei ${[x, y, z].map(Math.round)}`); } });
    const k = raum.zaehlen(l, w).kuehler; assert.ok(vor >= k && rueck >= k, `${name}: ${vor}/${rueck} für ${k}`); }
});
test('Doppelboden: Platten lassen die Standfläche der Racks frei', () => { const w = raumWerte('gross'), stand = standflaechen(raum.lesenRaum(w.plan), w), B = +w.raumbreite, T = +w.raumtiefe, teile = zerlegen([-B / 2, B / 2, -T / 2, T / 2], stand), F = l => l.reduce((a, q) => a + (q[1] - q[0]) * (q[3] - q[2]), 0); assert.equal(Math.round(F(teile) + F(stand)), B * T); });
test('Eigene Racktypen: Breite und Inhalt gelten für Bild und Stückliste', () => {
  const w = raumWerte('klein', { typen: 'a=Datenbank=6:1sb.3sb', plan: '0.-3.0.asKaK', kuehlerart: 'enterprise' }), z = raum.zaehlen(raum.lesenRaum(w.plan), w), b = raumBauen(w), l = evaluate(rdef, w).bom.lines; assert.deepEqual([z.r6, z.r8], [2, 1]); assert.equal(zaehle(b, 'Datenbank'), 2); assert.equal(l.find(x => x.sap === 'B50620123305')?.qty, 2); assert.equal(l.find(x => x.sap === 'B50820123605')?.qty, 1); assert.equal(l.find(x => x.sap === '506602050')?.qty, 2, 'Schottset 600'); assert.equal(raum.breiteVon('a', w), 600);
});
test('IS-1: Schottset auch mit Kabelmanager, eigene Bestellnummer', () => { for (const [breite, hoehe, nr] of [['800', '2000', '506009000'], ['800', '2200', '506010000'], ['700', '2000', '506009200']]) { const x = evaluate({ id: 'is1', ...def }, { ...def.start, breite, hoehe, schottung: 'ja', kabel: 'manager' }); assert.equal(x.values.kabel, 'manager'); assert.ok(x.bom.lines.some(l => l.sap === nr), nr); assert.ok(!x.bom.lines.some(l => /^50(68|77)02/.test(l.sap))); } });
test('Anschlussleitungen der PDUs bleiben unter 3 m (Power-Katalog S. 22)', () => {
  for (const id of ['kaltgang', 'ki']) for (const m of [{ doppelboden: '600', hoehe: '2200' }, { stromtrasse: 'ja' }, { breite: '600' }, { doppelboden: '0' }]) jedesTeil(raumBauen(raumWerte(id, m)), t => { if (t.name !== 'PDU-Zuleitung') return; const p = t.rohr.punkte, l = p.reduce((a, q, i) => (i ? a + Math.hypot(...q.map((v, k) => v - p[i - 1][k])) : 0), 0); assert.ok(l < 3000, `${id} ${JSON.stringify(m)}: ${l.toFixed(0)} mm`); });
});
test('Reihen angleichen: ein ergänztes Rack bekommt ein Gegenüber, Kühler stehen sich gegenüber, die Einhausung passt wieder', () => {
  const w = raumWerte('kaltgang', { raumbreite: 12000 }), l = raum.lesenRaum(w.plan), kopie = () => l.map(r => ({ ...r, plaetze: [...r.plaetze] })), gut = p => { const g = raum.gaenge(p, w)[0]; assert.ok(g.passt && g.teilung); assert.deepEqual(raum.pruefen(p, w), []); };
  assert.equal(pruef.reihenAngleichen(l, w), null); const mehr = kopie(); mehr[0].plaetze.push('s'); const a = pruef.reihenAngleichen(mehr, w); gut(a); assert.equal(a[1].plaetze.length, 9); assert.equal(a[1].plaetze.filter(p => p === 'K').length, 2); assert.equal(a[1].plaetze.filter(p => p === 'l').length, 1);
  const kuehler = kopie(); kuehler[1].plaetze.splice(1, 0, 'K'); gut(pruef.reihenAngleichen(kuehler, w)); const schief = kopie(); schief[1].z += 1; schief[1].x += 3; gut(pruef.reihenAngleichen(schief, w)); const luecke = kopie(); luecke[0].plaetze[1] = 'L'; assert.ok(raum.pruefen(luecke, w).length); const x = { ...w, typen: 'n==6' }; assert.ok(raum.pruefen(l, x).length > 0); const n = pruef.reihenAngleichen(l, x); assert.ok(n && raum.gaenge(n, x)[0].passt && raum.gaenge(n, x)[0].teilung);
});
