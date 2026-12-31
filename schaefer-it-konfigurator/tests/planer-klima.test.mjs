/* Klimasimulation: Vergleichsfälle aus der Literatur, Bilanzen, Schnellrechnung, Befehle und Prüfregeln (Zahlen und Quellen: docs/SIMULATION.md) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';

const { nische, NISCHE, kanal, deckenstrahl, serverraumA, serverraumB } = await import('../planer/kern/luft/vergleich.js');
const { aufgabe, ausfaelle, ergebnisMerken, ergebnisVon, istAktuell, kennung, schnell } = await import('../planer/kern/luft/index.js');
const { stationaer, verlauf } = await import('../planer/kern/luft/lauf.js');
const { auswerten } = await import('../planer/kern/luft/auswertung.js');
const { flaecheBei, linien, raster, wertBei } = await import('../planer/kern/luft/feld.js');
const { raumPruefen } = await import('../planer/kern/pruefung.js');
await import('../planer/kern/regeln.js');

const raumAus = (vorlage, args = {}) => {
  const s = planer();
  const id = s.tun('raum.neu', { vorlage, ...args });
  return { s, id, raum: () => modell.raumVon(s.projekt, id) };
};
const stand = (a, stufen = ['grob']) => {
  let e = null;
  for (const x of stationaer(a, { stufen })) if (x.art === 'stand') e = x;
  return { ...e, w: auswerten(a, e.mess) };
};
const ab = (ist, soll) => Math.abs(ist / soll - 1);

/* ---------- Vergleichsfälle ---------- */
test('Beheizte Nische (de Vahl Davis 1983): Wärmestrom und Geschwindigkeit auf 1,5 %', () => {
  for (const [ra, n, runden] of [[1e3, 20, 300], [1e4, 32, 500], [1e5, 40, 800], [1e6, 48, 1200]]) {
    const e = nische(ra, { n, runden });
    assert.ok(ab(e.nu, NISCHE[ra].nu) < 0.015, `Ra ${ra}: Nu ${e.nu}`);
    assert.ok(ab(e.uMax, NISCHE[ra].uMax) < 0.015, `Ra ${ra}: u ${e.uMax}`);
    assert.ok(ab(e.wMax, NISCHE[ra].wMax) < 0.015, `Ra ${ra}: w ${e.wMax}`);
  }
});
test('Laminarer Kanal: Druckverlust auf 3 %', () => {
  assert.ok(Math.abs(kanal({ laminar: true }).abweichung) < 0.03);
});
test('Turbulenter Kanal: bekannte Grenze, Wandreibung deutlich zu hoch', () => {
  // Das Nullgleichungsmodell ohne Wandfunktion überschätzt die Reibung an glatten Wänden etwa zehnfach. Wird es besser, darf diese Zahl sinken
  const e = kanal({ laminar: false });
  assert.ok(e.abweichung > 0 && e.abweichung < 10, String(e.abweichung));
});
test('Deckenstrahl (IEA Annex 20): im Mittel auf 0,25 der Zuluftgeschwindigkeit', () => {
  const e = deckenstrahl({ h: 0.1 });
  assert.ok(e.abweichung < 0.25, String(e.abweichung));
});
test('Serverraum mit Doppelboden (Fall A): Eintritt im Mittel auf 1,3 °C', () => {
  const e = serverraumA({ h: 0.2 });
  assert.ok(e.alle < 1.3, `alle ${e.alle}`);
  assert.ok(e.aktiv < 1.3, `aktiv ${e.aktiv}`);
  assert.ok(Math.abs(e.rueckluft - e.rueckluftSoll) < 0.5, `Rückluft ${e.rueckluft}`);
});
test('Gemessener Serverraum (Fall B): Austritt im Mittel auf 1,2 °C', () => {
  const e = serverraumB({ h: 0.2 });
  assert.ok(e.abweichungHinten < 1.2, String(e.abweichungHinten));
});

/* ---------- Räume aus dem Planer ---------- */
test('Eingehauster Kaltgang: gleichmäßiger Eintritt, Masse und Energie gehen auf', () => {
  const { s, raum } = raumAus('kaltgang');
  const a = aufgabe(s.projekt, raum());
  assert.equal(a.racks.length, 12);
  assert.equal(a.kuehler.length, 4);
  assert.equal(a.gaenge.length, 1);
  const e = stand(a);
  assert.ok(e.fehler.energie < 0.02, `Energie ${e.fehler.energie}`);
  assert.ok(e.fehler.masse < 0.01, `Masse ${e.fehler.masse}`);
  assert.ok(e.w.raum.max < 26, `max ${e.w.raum.max}`);
  assert.ok(e.w.raum.zuluftguete > 0.99);
  for (const r of e.w.racks) assert.ok(r.aus > r.ein + 5 && r.aus < 45, `${r.name} ${r.aus}`);
  // Felder für die Anzeige
  const r = raster(e.N, e.T, e.fluss);
  assert.ok(!r.T.some(Number.isNaN));
  assert.ok(wertBei(r, r.T, 0, 1, 0) < 27, 'Kaltgang kalt');
  assert.ok(wertBei(r, r.T, 0, 1.5, -2.6) > 30, 'Warmgang warm');
  const l = linien(e.N, e.T, e.fluss, r, { anzahl: 200, punkte: 64 });
  assert.ok(l.anzahl > 100);
  assert.equal(l.ort.length, l.anzahl * 64 * 4);
  assert.ok(!l.ort.some(Number.isNaN) && !l.zeit.some(Number.isNaN));
  const f = flaecheBei(r, 30);
  assert.ok(f.index.length > 300 && f.index.reduce((x, y) => Math.max(x, y), 0) < f.ort.length / 3);
});
test('Ohne Einhausung wird es oben wärmer, mehr Kühlluft hilft', () => {
  const { s, raum } = raumAus('klein');
  const wenig = stand(aufgabe(s.projekt, raum(), { luefter: 0 }));
  const viel = stand(aufgabe(s.projekt, raum(), { luefter: 100 }));
  assert.ok(wenig.w.raum.max > 32, String(wenig.w.raum.max));
  assert.ok(viel.w.raum.max < wenig.w.raum.max - 5, String(viel.w.raum.max));
  const r = wenig.w.racks[0];
  assert.ok(r.oben > r.unten);
});
test('Schrank im Gleichgewicht: Hub entspricht Leistung durch Luftmenge', () => {
  const { s, raum } = raumAus('kaltgang');
  const { w } = stand(aufgabe(s.projekt, raum()));
  for (const r of w.racks) assert.ok(ab(r.v / 3600 * 1.2 * 1006 * (r.aus - r.ein), r.watt) < 0.12, `${r.name}: ${r.aus - r.ein}`);
});
test('Stromausfall der Kühlung: Eintritt steigt, Zeit bis 32 °C wird gefunden', () => {
  const { s, raum } = raumAus('klein', {});
  const a = aufgabe(s.projekt, raum(), { luefter: 100 });
  let e = null;
  for (const x of verlauf(a, { art: 'strom' }, { dauer: 200, zellen: 9000 })) if (x.art === 'ende') e = x;
  assert.ok(e.zeiten[0].racks.every(r => r.max < 30));
  assert.ok(Math.max(...e.zeiten.at(-1).racks.map(r => r.max)) > 35);
  const t = Object.values(e.kritisch).filter(x => x !== null);
  assert.ok(t.length && Math.min(...t) > 1 && Math.min(...t) < 120, JSON.stringify(e.kritisch));
});

/* ---------- Schnellrechnung ---------- */
test('Schnellrechnung: unter 50 ms und nah an der Simulation', () => {
  for (const [vorlage, fall, soll, toleranz] of [['kaltgang', {}, 24.4, 1.5], ['kaltgang', { einhausung: 'ohne' }, 38.5, 4], ['klein', { luefter: 0 }, 38, 4], ['reihe', {}, 26.4, 1.5], ['gross', {}, 26, 1.5]]) {
    const { s, raum } = raumAus(vorlage);
    schnell(s.projekt, raum(), fall);
    const t = performance.now();
    const e = schnell(s.projekt, raum(), { ...fall, wasser: 18.01 });
    assert.ok(performance.now() - t < 50);
    assert.ok(Math.abs(e.raum.max - soll) < toleranz, `${vorlage} ${JSON.stringify(fall)}: ${e.raum.max} statt ${soll}`);
  }
});
test('Raum ohne Kühler: kein Dauerzustand, sondern Anstieg je Minute', () => {
  const { s, id, raum } = raumAus('leer');
  const schrank = s.tun('schrank.neu', { vorlage: 'server' });
  const typ = typeof schrank === 'string' ? schrank : s.projekt.schraenke.at(-1).id;
  s.tun('reihe.neu', { raum: id, plaetze: [typ, typ] });
  const e = schnell(s.projekt, raum());
  assert.equal(e.dauer, false);
  assert.ok(e.anstieg > 0);
  assert.ok(raumPruefen(s.projekt, raum()).some(x => x.id === 'klima-eintritt' && x.art === 'warnung'));
});
test('Ausfälle: jeder Kühler und der Strom', () => {
  const { s, raum } = raumAus('kaltgang');
  const l = ausfaelle(s.projekt, raum());
  assert.equal(l.length, 5);
  assert.ok(l.find(x => x.id === 'strom').sekunden < 60);
});

/* ---------- Befehle, Speicherung, Prüfregeln ---------- */
test('Lastfälle speichern, laden und löschen; Unsinn wird bereinigt', () => {
  const { s, id, raum } = raumAus('kaltgang');
  const f = s.tun('klima.fall.speichern', { raum: id, name: 'Volllast', fall: { last: 140, einhausung: 'quatsch', ausfall: { art: 'strom' } }, werte: { max: 31.234 } });
  assert.equal(raum().klima.faelle[0].fall.last, 140);
  assert.equal(raum().klima.faelle[0].fall.einhausung, null);
  assert.equal(raum().klima.faelle[0].werte.max, 31.23);
  s.tun('klima.fall.speichern', { raum: id, name: 'Volllast', fall: { last: 120 } });
  assert.equal(raum().klima.faelle.length, 1);
  const neu = modell.laden(JSON.parse(JSON.stringify(s.projekt)));
  assert.equal(neu.raeume[0].klima.faelle[0].id, f);
  s.tun('klima.fall.loeschen', { raum: id, fall: f });
  assert.equal(raum().klima.faelle.length, 0);
  assert.throws(() => s.tun('klima.klasse', { raum: id, klasse: 'B7' }));
});
test('Übernehmen ändert Zuluft, Einhausung und Schottung', () => {
  const { s, id, raum } = raumAus('kaltgang');
  s.tun('klima.uebernehmen', { raum: id, zuluft: 25, einhausung: 'ohne', schottung: 'nein' });
  assert.equal(raum().w.einhausung, 'ohne');
  assert.equal(s.projekt.annahmen.zuluft, 25);
  const a = aufgabe(s.projekt, raum());
  assert.equal(a.zuluft, 25);
  assert.equal(a.gaenge.length, 0);
  assert.ok(a.racks.every(r => !r.schott));
});
test('Umluftgerät bläst durch Lochplatten', () => {
  const { s, id, raum } = raumAus('kaltgang');
  s.tun('klima.geraet.neu', { raum: id, kw: 60, m3h: 16000 });
  const a = aufgabe(s.projekt, raum());
  assert.equal(a.umluft.length, 1);
  assert.equal(a.platten.length, 12);
  const e = stand(a);
  assert.ok(e.fehler.energie < 0.03, String(e.fehler.energie));
  assert.ok(e.w.kuehler.at(-1).kw > 5);
});
test('Last verteilen: starke Schränke wandern an die Kühler, Bestand bleibt gleich', () => {
  const { s, id, raum } = raumAus('gross');
  const zaehlen = () => raum().reihen.flatMap(q => q.plaetze.map(t => t.typ)).sort().join();
  const vorher = zaehlen();
  s.tun('klima.last.verteilen', { raum: id });
  assert.equal(zaehlen(), vorher);
  assert.throws(() => s.tun('klima.last.verteilen', { raum: id }), /schon gut/);
});
test('Prüfregeln: Eintritt und Ausfall mit Vorschlag', () => {
  const { s, id, raum } = raumAus('kaltgang');
  assert.equal(raumPruefen(s.projekt, raum()).find(x => x.id === 'klima-eintritt').art, 'ok');
  s.tun('raum.aendern', { raum: id, w: { einhausung: 'ohne' } });
  const x = raumPruefen(s.projekt, raum()).find(q => q.id === 'klima-eintritt');
  assert.equal(x.art, 'fehler', 'über der erlaubten Grenze der Klasse');
  assert.equal(x.vorschlag.befehl, 'raum.aendern');
  s.tun(x.vorschlag.befehl, x.vorschlag.args);
  assert.equal(raumPruefen(s.projekt, raum()).find(q => q.id === 'klima-eintritt').art, 'ok');
});
test('Ergebnis gilt nur für die gleiche Planung', () => {
  const { s, id, raum } = raumAus('kaltgang');
  ergebnisMerken(id, { kennung: kennung(aufgabe(s.projekt, raum())), stufe: 'grob' });
  assert.ok(istAktuell(s.projekt, raum(), ergebnisVon(id)));
  s.tun('raum.aendern', { raum: id, name: 'Anders' });
  assert.ok(istAktuell(s.projekt, raum(), ergebnisVon(id)), 'Name ändert die Rechnung nicht');
  s.tun('raum.aendern', { raum: id, w: { einhausung: 'ohne' } });
  assert.ok(!istAktuell(s.projekt, raum(), ergebnisVon(id)));
});

/* ---------- Anzeige ---------- */
test('Arbeiter: jede Antwort trägt die Nummer des Auftrags, das Ende ist gemeldet', async () => {
  const post = [];
  globalThis.self = { postMessage: x => post.push(x) };
  await import('../planer/kern/luft/arbeiter.js');
  const { s, raum } = raumAus('klein');
  const a = aufgabe(s.projekt, raum(), {});
  self.onmessage({ data: { nr: 7, art: 'rechnen', aufgabe: a, stufen: ['grob'] } });
  assert.ok(post.length > 3 && post.every(x => x.nr === 7), 'fremde Nummer: Fortschritt käme nie an');
  assert.ok(post.some(x => x.art === 'weg' && x.anteil > 0));
  const ende = post.at(-1);
  assert.ok(ende.art === 'stand' && ende.fertig && ende.raster.T.length === ende.raster.nx * ende.raster.ny * ende.raster.nz && ende.linien.anzahl > 100);

  post.length = 0;
  self.onmessage({ data: { nr: 8, art: 'verlauf', aufgabe: a, ausfall: { art: 'strom' }, dauer: 60 } });
  assert.ok(post.every(x => x.nr === 8) && post.at(-1).art === 'ende');
  const bilder = post.filter(x => x.art === 'bild');
  assert.deepEqual(bilder.map(b => b.t), [0, 10, 20, 30, 40, 50, 60]);
  for (const b of bilder) assert.deepEqual(b.racks, post.at(-1).zeiten.find(z => z.t === b.t).racks);

  // Zwischenbilder: genau auf den gerechneten Zeiten, dazwischen gemischt, Bahnen vom letzten Bild mit Bahnen
  const { bildBei } = await import('../planer/seite/klima/zeitbild.js');
  assert.equal(bildBei(bilder, 0).raster, bilder[0].raster);
  assert.equal(bildBei(bilder, 999).raster, bilder.at(-1).raster);
  const mitte = bildBei(bilder, 35);
  assert.equal(mitte.linien, bilder[2].linien);
  assert.ok(Math.abs(mitte.racks[0].max - (bilder[3].racks[0].max + bilder[4].racks[0].max) / 2) < 1e-9);
  assert.ok(Math.abs(mitte.raster.T[500] - (bilder[3].raster.T[500] + bilder[4].raster.T[500]) / 2) < 1e-4);
  delete globalThis.self;
});
test('Farben: 27 °C ist gelb, Grenzen stehen in der Farbleiste, Unterschied ist um null gleich verteilt', async () => {
  const { palette, skala } = await import('../planer/seite/klima/farben.js');
  const s = skala('T', { zuluft: 24, klasse: 'A2' }, { racks: [{ aus: 41 }], raum: { max: 30 } });
  assert.deepEqual(s.farbe(27).map(Math.round), [0xf4, 0xe3, 0x6b]);
  assert.ok(s.von <= 18 && s.bis >= 41);
  assert.deepEqual(s.marken.filter(m => m.grenze).map(m => [m.wert, m.grenze]), [[27, 'empfohlen'], [35, 'erlaubt A2']]);
  const d = skala('d', null, 6.2);
  assert.deepEqual([d.von, d.bis, d.marken.map(m => m.text).join(' ')], [-7, 7, '−7 −3,5 0 +3,5 +7']);
  assert.equal(palette(s, 64).length, 256);
});
