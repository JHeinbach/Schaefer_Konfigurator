/* =====================================================================
   IT-Planer, Kern: Datenmodell, Befehle, Brücke zu den 3D-Modellen, Kennzahlen und Prüfung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEFEHLE, ausfuehren, modell, planer } from './planer-hilfen.mjs';
const { raumWerte, schrankDaten, freieObjekte } = await import('../planer/kern/bruecke.js'), { raumModell } = await import('../planer/kern/bau.js'), { raumKennzahlen, projektKennzahlen } = await import('../planer/kern/kennzahlen.js'), { raumPruefen } = await import('../planer/kern/pruefung.js'), { RAUM_VORLAGEN } = await import('../planer/kern/vorlagen.js'), { SCHRANKARTEN, PLANBAR } = await import('../werkzeug/bau/planbar.js'), { eckenReihe } = await import('../planer/kern/geometrie.js');
const zaehle = (b, name) => { let n = 0; const geh = g => { if (g.name === name && g.muster) n++; g.kinder.forEach(geh); }; geh(b.wurzel); return n; };

test('Jede Raumvorlage: baut, besteht die Prüfung, bleibt nach Speichern und Laden gleich', () => {
  for (const [id] of RAUM_VORLAGEN) {
    const s = planer(), r = s.tun('raum.neu', { vorlage: id, name: 'Test' }), raum = modell.raumVon(s.projekt, r), k = raumKennzahlen(s.projekt, raum), b = raumModell(s.projekt, raum);
    assert.ok(b.masse.breite > 0, id); if (id !== 'leer') { assert.ok(k.racks >= (id === 'edge' ? 1 : 4) && k.kw > 4, `${id}: ${k.racks} Racks, ${k.kw} kW`); assert.equal(zaehle(b, 'SideCooler'), k.kuehler, id); }
    const fehler = raumPruefen(s.projekt, raum).filter(x => ['fehler', 'warnung'].includes(x.art)); assert.deepEqual(fehler.map(x => `${x.titel}: ${x.text}`), [], id);
    assert.deepEqual(modell.laden(JSON.stringify(s.projekt)), s.projekt, id);
  }
});
test('Befehle ändern nur, was sie betrifft: der Rest behält seine Identität', () => {
  const s = planer(); s.tun('raum.neu', { vorlage: 'kaltgang' }); s.tun('raum.neu', { vorlage: 'ki' }); const vor = s.projekt;
  s.tun('raum.aendern', { raum: vor.raeume[0].id, name: 'Anders' }); assert.notEqual(s.projekt, vor); assert.equal(s.projekt.schraenke, vor.schraenke); assert.equal(s.projekt.raeume[1], vor.raeume[1]); assert.equal(s.projekt.raeume[0].reihen, vor.raeume[0].reihen);
  const nichts = ausfuehren(s.projekt, 'projekt.aendern', { name: s.projekt.name }); assert.equal(nichts.projekt, s.projekt, 'ohne Änderung derselbe Stand');
});
test('Einfügen und Entfernen: das andere Ende der Reihe bleibt stehen', () => {
  const s = planer(); s.tun('raum.neu', { vorlage: 'reihe' }); const raum = () => s.projekt.raeume[0], q = () => raum().reihen[0], e0 = eckenReihe(s.projekt, raum(), q()), typ = s.projekt.schraenke[0].id;
  s.tun('platz.einfuegen', { reihe: q().id, typ }); let e = eckenReihe(s.projekt, raum(), q()); assert.equal(e.x0, e0.x0); assert.equal(e.x1, e0.x1 + 800);
  s.tun('platz.einfuegen', { reihe: q().id, typ: 'K', stelle: 0 }); e = eckenReihe(s.projekt, raum(), q()); assert.equal(e.x1, e0.x1 + 800); assert.equal(e.x0, e0.x0 - 300);
  s.tun('platz.entfernen', { plaetze: [q().plaetze[0].id] }); e = eckenReihe(s.projekt, raum(), q()); assert.equal(e.x0, e0.x0);
});
test('Rackhöhe des Raums ändern: Schränke gehen mit, gemeinsam benutzte werden kopiert', () => {
  const s = planer(); const a = s.tun('raum.neu', { vorlage: 'kaltgang' }), b = s.tun('raum.neu', { vorlage: 'kaltgang' }), n = s.projekt.schraenke.length; assert.ok(n >= 4 && n <= 7, `Schranktypen werden geteilt: ${n}`);
  s.tun('raum.aendern', { raum: a, w: { hoehe: '2200' } }); const hoehen = id => new Set(modell.raumVon(s.projekt, id).reihen.flatMap(q => q.plaetze).filter(t => t.typ !== 'K').map(t => schrankDaten(s.projekt, modell.schrankVon(s.projekt, t.typ)).v.hoehe)); assert.deepEqual([...hoehen(a)], ['2200']); assert.deepEqual([...hoehen(b)], ['2000']);
  s.tun('raum.aendern', { raum: b, w: { kuehlerart: 'hpc' } }); assert.equal(modell.raumVon(s.projekt, b).w.hoehe, '2200'); assert.ok(raumModell(s.projekt, modell.raumVon(s.projekt, b)));
});
test('Alle Schrankarten lassen sich anlegen, frei aufstellen und bauen', () => {
  const s = planer(), r = s.tun('raum.neu', { vorlage: 'leer', breite: 30000, tiefe: 12000 }); let x = -13000;
  for (const e of Object.values(PLANBAR).filter(q => q.aufstellung !== 'rack')) { if (SCHRANKARTEN.includes(e)) { const id = s.tun('schrank.neu', { produkt: e.id }); s.tun('objekt.neu', { raum: r, art: 'schrank', schrank: id, x, z: 0, dreh: 90 }); } else s.tun('objekt.neu', { raum: r, art: 'produkt', produkt: e.id, x, z: 0 }); x += 1800; }
  const raum = modell.raumVon(s.projekt, r), l = freieObjekte(s.projekt, raum); assert.equal(l.length, raum.objekte.filter(o => ['schrank', 'produkt'].includes(o.art)).length); assert.ok(raumModell(s.projekt, raum)); assert.ok(raumKennzahlen(s.projekt, raum).racks >= 6); assert.ok(raumPruefen(s.projekt, raum));
});
test('Bestücken: freie Stelle, Überlappung, eigenes Gerät, eigene Leistung', () => {
  const s = planer(), k = s.tun('schrank.neu', { vorlage: 'leer', name: 'Test' }), schrank = () => modell.schrankVon(s.projekt, k);
  const a = s.tun('einbau.setzen', { schrank: k, geraet: 'sb', name: 'ESX' }); assert.equal(modell.einbauVon(s.projekt, a).einbau.he, 1); s.tun('einbau.setzen', { schrank: k, geraet: 'sa', anzahl: 3 }); assert.deepEqual(schrank().bestueckung.map(e => e.he), [1, 3, 4, 5]);
  assert.throws(() => s.tun('einbau.setzen', { schrank: k, geraet: 'sa', he: 2 }), /HE 2 ist belegt: ESX/); s.tun('einbau.aendern', { einbau: a, watt: 900 }); const d = schrankDaten(s.projekt, schrank()), d2 = schrankDaten(s.projekt, schrank()); assert.equal(d, d2, 'gemerkt'); assert.equal(d.b.plaetze.find(q => q.einbau?.id === a).einbau.watt, 900);
  s.tun('einbau.aendern', { einbau: a, he: 20 }); assert.equal(modell.einbauVon(s.projekt, a).einbau.he, 20); s.tun('schrank.aendern', { schrank: k, werte: { hoehe: '1200' } }); assert.ok(schrank().bestueckung.every(e => e.he <= 25));
});
test('Sondermaß in der Reihe: anderer Schrank und OCP Rack neben IS-1', () => {
  const s = planer(), r = s.tun('raum.neu', { vorlage: 'reihe' }), klein = s.tun('schrank.neu', { vorlage: 'netz', name: 'Klein', werte: { hoehe: '1200', tiefe: '1000', breite: '600' } }), ocp = s.tun('schrank.neu', { produkt: 'ocp-rack' }), q = modell.raumVon(s.projekt, r).reihen[0].id;
  for (const typ of [klein, ocp]) s.tun('platz.einfuegen', { reihe: q, typ, stelle: 2 }); const raum = modell.raumVon(s.projekt, r), b = raumModell(s.projekt, raum); assert.equal(zaehle(b, 'OCP Rack') > 0, true); assert.equal(zaehle(b, 'Klein'), 1); assert.ok(raumKennzahlen(s.projekt, raum).racks === 8); assert.ok(raumWerte(s.projekt, raum).plan[0].plaetze.includes(ocp));
});
test('Varianten: nur eine steht im Angebot', () => {
  const s = planer(), a = s.tun('raum.neu', { vorlage: 'kaltgang' }), b = s.tun('raum.kopieren', { raum: a, variante: true }); assert.equal(projektKennzahlen(s.projekt).raeume, 1); s.tun('raum.varianteWaehlen', { raum: b }); assert.deepEqual(s.projekt.raeume.map(r => r.imAngebot), [false, true]); s.tun('raum.loeschen', { raum: a }); assert.equal(s.projekt.raeume[0].varianteVon, null);
});
test('Vorschläge der Prüfung wirken', () => {
  const s = planer(), r = s.tun('raum.neu', { vorlage: 'kaltgang' }), raum = () => modell.raumVon(s.projekt, r); s.tun('platz.entfernen', { plaetze: raum().reihen.flatMap(q => q.plaetze).filter(t => t.typ === 'K').map(t => t.id) }); s.tun('platz.einfuegen', { reihe: raum().reihen[0].id, typ: 'K' });
  for (let i = 0; i < 6; i++) { const v = raumPruefen(s.projekt, raum()).find(x => x.vorschlag)?.vorschlag; if (!v) break; s.tun(v.befehl, v.args); } assert.deepEqual(raumPruefen(s.projekt, raum()).filter(x => x.art === 'warnung').map(x => x.text), []);
});
test('Jeder Befehl hat Titel, Beschreibung und Schema; falsche Angaben werden abgewiesen', () => {
  for (const [n, b] of Object.entries(BEFEHLE)) { assert.ok(b.titel && b.beschreibung && b.parameter?.type === 'object' && typeof b.tun === 'function', n); for (const q of b.parameter.required) assert.ok(b.parameter.properties[q], `${n}: ${q}`); }
  const s = planer(); assert.throws(() => s.tun('raum.neu', { vorlage: 'quatsch' }), /gibt es nicht/); assert.throws(() => s.tun('reihe.neu', { raum: 'rx' }), /fehlt/); assert.throws(() => s.tun('weg', {}), /Unbekannter Befehl/);
});
test('Laden weist Fremdes ab und begrenzt Werte', () => {
  assert.throws(() => modell.laden('{"a":1}'), /keine Projektdatei/); const p = modell.laden({ raeume: [{ breite: 1e9, reihen: [{ plaetze: [{ typ: 'weg' }, { typ: 'K' }] }], objekte: [{ art: 'saeule', breite: -5 }, { art: 'boese' }] }], schraenke: [{ produkt: 'gibtsnicht' }], name: 5 });
  assert.equal(p.raeume[0].breite, 60000); assert.deepEqual(p.raeume[0].reihen[0].plaetze.map(t => t.typ), ['K']); assert.equal(p.raeume[0].objekte.length, 1); assert.equal(p.schraenke.length, 0);
});
