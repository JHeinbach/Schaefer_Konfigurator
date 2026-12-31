/* Modul Prüfung: Regeln, Behebung, Kenntnisnahme, Bericht und die Fehler aus der Prüfung vom 30.12.2026 (Punkt 1 bis 30) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';

await import('../planer/kern/regeln.js');
const { BEREICHE, REGELN_VERZEICHNIS, allesBeheben, ampel, projektPruefen, raumPruefen, schluessel } = await import('../planer/kern/pruefung.js');
const { berichtCsv, berichtVon, regelnNach } = await import('../planer/kern/regeln/bericht.js');
const { GRENZEN } = await import('../planer/kern/regeln/grenzen.js');
const { kippwinkel, wegDurchTuer } = await import('../planer/kern/regeln/einbringung.js');
const { jahreBis } = await import('../planer/kern/regeln/reserve.js');
const { stelleVon } = await import('../planer/kern/regeln/lage.js');
const { RAUM_VORLAGEN } = await import('../planer/kern/vorlagen.js');
const { raumKennzahlen } = await import('../planer/kern/kennzahlen.js');
const { auslastung, schrankHinweise } = await import('../planer/kern/schrankwerte.js');
const { schnell } = await import('../planer/kern/luft/index.js');
const { fertig } = await import('../planer/kern/produkte.js');
const { raumWerte, schrankDaten } = await import('../planer/kern/bruecke.js');
const { artVon, wattAus } = await import('../planer/kern/einfuhr.js');
const { kuehler, kuehlleistung } = await import('../werkzeug/bau/kuehldaten.js');
const { SCHRANKARTEN, planbar } = await import('../werkzeug/bau/planbar.js');

/** Projekt mit einem Raum: s.pruefen() liefert die Hinweise, s.hat(id) den ersten, dessen Kennung so beginnt */
function raumAus(vorlage, args = {}) {
  const s = planer();
  s.id = s.tun('raum.neu', vorlage ? { vorlage, ...args } : args);
  s.raum = () => modell.raumVon(s.projekt, s.id);
  s.pruefen = () => raumPruefen(s.projekt, s.raum());
  s.hat = id => s.pruefen().find(x => x.id === id || x.id.startsWith(`${id}-`)) || null;
  s.art = id => s.hat(id)?.art || null;
  s.raumTun = (name, a) => s.tun(name, { raum: s.id, ...a });
  s.beheben = id => { const v = s.hat(id).vorschlag; s.tun(v.befehl, v.args); };
  return s;
}
const schlecht = l => l.filter(x => ['fehler', 'warnung'].includes(x.art)).map(x => `${x.titel}: ${x.text}`);
/** Raum mit einem freien Schrank */
function mitSchrank(schrank, ort = { x: 0, z: 0 }, raum = {}) {
  const s = raumAus(null, raum);
  s.raumTun('objekt.neu', { art: 'tuer', wand: 2, pos: -3000 });
  s.schrank = s.tun('schrank.neu', schrank);
  s.objekt = s.raumTun('objekt.neu', { art: 'schrank', schrank: s.schrank, ...ort });
  return s;
}

/* ---------- Verzeichnis und Vorlagen ---------- */
test('Verzeichnis: jede Regel hat Name, Bereich, Erklärung und Quelle, ohne Gedankenstriche', () => {
  for (const [id, r] of Object.entries(REGELN_VERZEICHNIS)) {
    assert.ok(r.name && r.erklaerung && r.quelle && BEREICHE[r.bereich], id);
    assert.doesNotMatch(`${r.name} ${r.erklaerung} ${r.quelle}`, / [–—] /, id);
  }
  for (const [id, g] of Object.entries(GRENZEN)) assert.ok(g.name && g.quelle && g.klasse && g.wert >= g.min && g.wert <= g.max, id);
});

test('Vorlagen mit allen Regeln: keine Fehler und Warnungen, jeder Hinweis vollständig', () => {
  for (const [vorlage] of RAUM_VORLAGEN) {
    const s = raumAus(vorlage);
    const l = s.pruefen();
    assert.deepEqual(schlecht(l), [], vorlage);
    assert.equal(new Set(l.map(x => x.id)).size, l.length, `${vorlage}: Kennungen sind eindeutig`);
    for (const x of l) {
      assert.ok(REGELN_VERZEICHNIS[x.regel], `${x.id} → ${x.regel}`);
      assert.ok(x.quelle && x.erklaerung && x.titel && BEREICHE[x.bereich], x.id);
      assert.doesNotMatch(`${x.titel} ${x.text} ${x.wert} ${x.rechnung.flat().join(' ')}`, / [–—] |undefined|NaN|null|Infinity/, x.id);
      if (x.vorschlag) assert.doesNotThrow(() => planer(s.projekt).tun(x.vorschlag.befehl, x.vorschlag.args), x.id);
    }
  }
});

test('Vorlagen mit DX und HPC: höchstens der Doppelboden ist zu niedrig, und das lässt sich beheben', () => {
  for (const vorlage of ['klein', 'reihe', 'kaltgang', 'ki']) {
    for (const kuehlerart of ['dx', 'hpc']) {
      const s = raumAus(vorlage);
      s.raumTun('raum.aendern', { w: { kuehlerart } });
      const e = allesBeheben(s.projekt, [s.id]);
      assert.deepEqual(e.offen.map(x => x.id), [], `${vorlage} ${kuehlerart}`);
    }
  }
});

/* ---------- Platz und Wege ---------- */
test('Aufstellung: zu enge Reihen, Überschneidung und Raumgrenze', () => {
  const s = raumAus('reihe');
  const [reihe] = s.raum().reihen;
  s.raumTun('raum.aendern', { tiefe: 2400 });
  assert.ok(s.pruefen().some(x => x.regel === 'aufstellung' && x.art !== 'ok'));
  s.raumTun('raum.aendern', { tiefe: 6000, breite: 4000 });
  const x = s.hat('aufstellung-ragt');
  assert.equal(x.art, 'fehler');
  assert.deepEqual(x.ziel, { art: 'reihe', id: reihe.id });
  assert.ok(x.vorschlag.nurEinzeln, 'den Raum vergrößert niemand nebenbei');
  s.beheben('aufstellung-ragt');
  assert.equal(s.hat('aufstellung-ragt'), null);
});

test('Freie Schränke: Überschneidung, vor der Tür, zu wenig Platz', () => {
  const s = mitSchrank({ vorlage: 'server' });
  assert.equal(s.art('ueberschneidung'), 'ok');
  assert.equal(s.art('freiraum'), 'ok');
  const zwei = s.raumTun('objekt.neu', { art: 'schrank', schrank: s.schrank, x: 400, z: 0 });
  assert.equal(s.art(`ueberschneidung-${s.objekt}`), 'fehler');
  s.tun('objekt.aendern', { objekt: zwei, x: -3000, z: 2300 });
  assert.equal(s.art(`ueberschneidung-tuer-${zwei}`), 'fehler');
  s.tun('objekt.aendern', { objekt: zwei, x: 0, z: 1900 });
  const eng = s.hat(`freiraum-vorn-${s.objekt}`);
  assert.equal(eng.art, 'warnung');
  assert.match(eng.text, /nötig sind 1\.000 mm/);
});

test('Fluchtweg: genau so breit wie verlangt genügt, 10 mm weniger nicht', () => {
  const s = raumAus('reihe');
  const [reihe] = s.raum().reihen;
  const tiefe = 1200;
  s.raumTun('raum.aendern', { tiefe: 6000 });
  s.tun('reihe.aendern', { reihe: reihe.id, x: 0, z: -(3000 - 900 - tiefe / 2) });
  assert.equal(s.art('fluchtweg'), 'ok');
  s.raumTun('pruefung.grenze', { name: 'fluchtweg', wert: 1000 });
  assert.equal(s.art('fluchtweg'), 'warnung', 'hinten sind nur 900 mm frei');
  s.raumTun('pruefung.grenze', { name: 'fluchtweg' });
  assert.equal(s.art('fluchtweg'), 'ok', 'ohne Wert gilt wieder die Vorgabe');
  s.raumTun('pruefung.grenze', { name: 'fluchtlaenge', wert: 5 });
  assert.equal(s.art('fluchtlaenge'), 'warnung');
});

test('Raumtür: fehlt, zu schmal, Vorschlag setzt eine an eine freie Stelle', () => {
  const s = raumAus('reihe');
  const tuer = s.raum().objekte.find(o => o.art === 'tuer');
  s.tun('objekt.aendern', { objekt: tuer.id, breite: 750 });
  assert.equal(s.art('tuerbreite'), 'warnung');
  s.beheben('tuerbreite');
  assert.equal(s.art('tuerbreite'), 'ok');
  s.tun('objekt.loeschen', { objekte: [tuer.id] });
  assert.equal(s.art('raumtuer'), 'warnung');
  s.beheben('raumtuer');
  assert.equal(s.hat('raumtuer'), null);
  assert.deepEqual(schlecht(s.pruefen()), []);
});

test('Kaltwassersatz: im Raum falsch, zu nah am Gebäude eine Warnung, ohne Angabe ein Hinweis', () => {
  const s = raumAus('reihe');
  const k = s.raumTun('objekt.neu', { art: 'produkt', produkt: 'kaltwassersatz', werte: { art: 'inverter', kwi: '15' }, x: 0, z: 0 });
  assert.equal(s.art(`wartung-innen-${k}`), 'warnung');
  s.tun('objekt.aendern', { objekt: k, x: 0, z: 20000 });
  assert.equal(s.hat(`wartung-innen-${k}`), null);
  assert.equal(s.art('wartung'), 'ok');
  assert.match(s.hat('wartung').annahmen[0].text, /Vorgänger/);
  const { tiefe } = s.raum();
  s.tun('objekt.aendern', { objekt: k, x: 0, z: tiefe / 2 + 500 });
  assert.equal(s.art(`wartung-${k}`), 'warnung');
});

/* ---------- Einbringung ---------- */
test('Einbringung: Palette, aufrecht, gekippt, Raum zu niedrig', () => {
  const m = { breite: 800, tiefe: 1200, hoehe: 2200 };
  const an = { tuerbreite: 1010, tuerhoehe: 2400, raumhoehe: 3000, spiel: 50 };
  assert.equal(wegDurchTuer(m, an).art, 'palette');
  assert.equal(wegDurchTuer(m, { ...an, tuerhoehe: 2250 }).art, 'aufrecht');
  const g = wegDurchTuer(m, { ...an, tuerhoehe: 2000 });
  assert.equal(g.art, 'gekippt');
  assert.ok(Math.abs(g.aufrichten - Math.hypot(2200, 1200)) < 1e-9);
  const w = g.winkel * Math.PI / 180;
  assert.ok(Math.abs(2200 * Math.cos(w) + 1200 * Math.sin(w) - 2000) < 1e-6, 'gekippt ist er genau so hoch wie die Tür');
  assert.equal(wegDurchTuer(m, { ...an, tuerhoehe: 2000, raumhoehe: 2400 }).art, 'raum');
  assert.equal(wegDurchTuer(m, { ...an, tuerbreite: 840 }).art, 'schmal');
  assert.equal(kippwinkel(2000, 1200, 2000), 0);
  assert.equal(kippwinkel(2200, 2100, 2000), null);
});

test('Einbringung im Raum: ein Hinweis für alle gleichen Fälle, Türhöhe ist änderbar', () => {
  const s = raumAus('kaltgang');
  assert.equal(s.pruefen().filter(x => x.regel === 'einbringung').length, 1);
  assert.equal(s.hat('einbringung').id, 'einbringung-aufrecht');
  s.raumTun('pruefung.grenze', { name: 'tuerhoehe', wert: 2200 });
  assert.equal(s.art('einbringung'), 'ok');
  s.raumTun('pruefung.grenze', { name: 'tuerhoehe', wert: 1900 });
  assert.equal(s.hat('einbringung').id, 'einbringung-gekippt');
  s.raumTun('raum.aendern', { hoehe: 2300 });
  assert.ok(s.pruefen().some(x => x.regel === 'einbringung' && x.art === 'warnung'));
});

/* ---------- Gewicht ---------- */
test('Doppelboden: Last je Fuß von Hand nachgerechnet, bessere Klasse als Vorschlag', () => {
  const s = raumAus('kaltgang');
  const usv = s.projekt.schraenke.find(x => x.name === 'USV-Rack');
  const { kg } = auslastung(s.projekt, usv).last;
  const F = (kg + 110) * 9.81 / 4 * 1.5 / 1000;
  assert.equal(s.hat('punktlast').wert, `${F.toLocaleString('de-DE', { maximumFractionDigits: 1 })} von 5 kN je Fuß`);
  s.raumTun('pruefung.grenze', { name: 'bodenklasse', wert: 1 });
  assert.equal(s.art('punktlast'), 'warnung');
  s.beheben('punktlast');
  assert.equal(s.art('punktlast'), 'ok');
  assert.equal(s.raum().pruefung.grenzen.bodenklasse, 2, 'die kleinste Klasse, die reicht');
  s.raumTun('raum.aendern', { doppelboden: 0 });
  assert.equal(s.hat('punktlast'), null, 'ohne Doppelboden nicht betroffen');
});

test('Rohdecke: unbekannt ist ein Hinweis, mit Wert vom Statiker wird verglichen', () => {
  const s = raumAus('kaltgang');
  assert.equal(s.art('flaechenlast'), 'info');
  s.raumTun('pruefung.grenze', { name: 'deckenlast', wert: 5 });
  assert.equal(s.art('flaechenlast'), 'ok');
  s.raumTun('pruefung.grenze', { name: 'deckenlast', wert: 3 });
  assert.equal(s.art('flaechenlast'), 'warnung');
});

test('Traglast: auf Lenkrollen 300 kg, Behebung stellt auf Füße', () => {
  const s = mitSchrank({ vorlage: 'server' });
  assert.equal(s.art('traglast'), 'ok');
  s.tun('schrank.aendern', { schrank: s.schrank, werte: { stand: 'rollen' } });
  const x = s.hat('traglast');
  assert.equal(x.art, 'fehler');
  assert.match(x.text, /auf Lenkrollen nur 300 kg/);
  s.beheben('traglast');
  assert.equal(s.art('traglast'), 'ok');
});

test('Kippen und Schwerpunkt: einzelner leichter Schrank mit schwerem Gerät oben', () => {
  const s = mitSchrank({ vorlage: 'leer' });
  const g = s.tun('geraet.neu', { name: 'Speicher schwer', he: 4, kg: 160, watt: 100, tiefe: 800 });
  s.tun('einbau.setzen', { schrank: s.schrank, geraet: g, he: 36 });
  const k = s.hat('kippen');
  assert.equal(k.art, 'warnung');
  assert.match(k.text, /Speicher schwer mit 160 kg/);
  assert.equal(s.art('schwerpunkt'), 'warnung');
  s.beheben('schwerpunkt');
  assert.equal(s.art('schwerpunkt'), 'ok');
  s.raumTun('pruefung.grenze', { name: 'kippen', wert: 1 });
  const { sicherheit } = { sicherheit: Number(k.wert.replace('Sicherheit ', '').replace(',', '.')) };
  assert.equal(s.art('kippen'), sicherheit >= 1 ? 'ok' : 'warnung');
});

/* ---------- Strom, Kühlung, Betrieb ---------- */
test('Betriebsgrenzen: Zuluft, Vorlauf, Taupunkt und Rücklauf am Kaltwassersatz', () => {
  const s = raumAus('kaltgang');
  assert.equal(s.art('betriebsgrenzen'), 'ok');
  s.raumTun('klima.uebernehmen', { zuluft: 18 });
  assert.equal(s.art('betriebsgrenzen-zuluft'), 'warnung');
  assert.match(s.hat('betriebsgrenzen-zuluft').text, /zulässig sind 20 bis 27 °C/);
  s.beheben('betriebsgrenzen-zuluft');
  assert.equal(s.hat('betriebsgrenzen-zuluft'), null);
  s.beheben('betriebsgrenzen-abstand');
  assert.equal(s.art('betriebsgrenzen'), 'ok');
  assert.equal(s.projekt.annahmen.zuluft, 23, 'Vorlauf 18 °C und 5 K Abstand');
  s.raumTun('strom.energie', { vorlauf: 10 });
  assert.equal(s.art('betriebsgrenzen-kondensat'), 'info');
  s.raumTun('strom.energie', { vorlauf: 22 });
  const x = s.hat('betriebsgrenzen-kws');
  assert.equal(x.art, 'warnung');
  assert.match(x.text, /Rücklauf 28 °C.*höchstens 25 °C/);
  assert.equal(x.vorschlag.args.vorlauf, 19);
  s.beheben('betriebsgrenzen-kws');
  assert.equal(s.hat('betriebsgrenzen-kws'), null);
});

test('Zuluft kälter als nötig: Vorschlag bleibt in den Grenzen des Kühlers', () => {
  const s = raumAus('kaltgang');
  s.raumTun('klima.uebernehmen', { zuluft: 16 });
  const e = allesBeheben(s.projekt, [s.id]);
  assert.deepEqual(e.offen, []);
  assert.ok(e.projekt.annahmen.zuluft >= 20);
});

test('Blindblenden, Luftrichtung und Richtung der Reihen', () => {
  const s = raumAus('kaltgang');
  for (const q of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: q.id, werte: { schottung: 'ja' }, auto: { blenden: false } });
  assert.equal(s.art('blenden'), 'warnung');
  s.beheben('blenden');
  assert.equal(s.art('blenden'), 'ok');
  assert.equal(s.art('reihenrichtung'), 'ok');
  const [, b] = s.raum().reihen;
  s.tun('reihe.aendern', { reihe: b.id, r: (b.r + 2) % 4 });
  assert.notEqual(s.art('reihenrichtung'), 'ok');
});

test('Sicherheit: Brandfrüherkennung, Löschung, Potentialausgleich', () => {
  const s = raumAus('kaltgang');
  assert.equal(s.art('brand'), 'ok');
  assert.equal(s.hat('potentialausgleich').wert, '12 Schränke');
  assert.match(s.hat('potentialausgleich').text, /^Mit 16 mm² Kupfer/);
  assert.equal(s.art('loeschung'), 'info');
  s.raumTun('raum.aendern', { w: { brand: 'ohne' } });
  assert.equal(s.art('brand'), 'warnung');
  s.beheben('brand');
  assert.equal(s.art('brand'), 'ok');
});

test('Leckage und Reserven', () => {
  const s = raumAus('kaltgang');
  s.raumTun('raum.aendern', { w: { monitoring: 'nein' } });
  assert.equal(s.art('leckage'), 'warnung');
  s.beheben('leckage');
  assert.equal(s.art('leckage'), 'ok');
  s.raumTun('pruefung.grenze', { name: 'reserve', wert: 60 });
  for (const id of ['reservehe', 'reservekuehlung']) assert.equal(s.art(id), 'info', id);
  s.tun('projekt.annahme', { name: 'wachstum', wert: 20 });
  const k = raumKennzahlen(s.projekt, s.raum());
  const jahre = jahreBis((k.watt - k.eigenWatt) / 1000, k.kuehlung, 20);
  assert.ok(jahre < 5);
  assert.equal(s.art('reservekuehlung'), 'warnung');
  assert.ok(Math.abs(jahreBis(10, 20, 10) - Math.log(2) / Math.log(1.1)) < 1e-9);
});

test('Zutritt: Steuergeräte schon vorhanden ist ein Hinweis mit der nötigen Zahl', () => {
  const s = raumAus('reihe');
  assert.equal(s.hat('zutritt'), null);
  for (const q of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: q.id, werte: { schloss: 'kabel', steuer: 'da' } });
  const x = s.hat('zutritt');
  assert.equal(x.art, 'info');
  assert.ok(x.rechnung.some(([n, v]) => n === 'Access Unit' && Number(v) >= s.raum().reihen[0].plaetze.filter(t => t.typ !== 'K').length));
  for (const q of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: q.id, werte: { steuer: 'mit' } });
  assert.equal(s.art('zutritt'), 'ok');
});

/* ---------- Projekt, Kenntnisnahme, Behebung, Bericht ---------- */
test('Projekt: nicht aufgestellte Schränke, zwei Varianten, Lücken im Angebot', () => {
  const s = raumAus('klein');
  assert.deepEqual(projektPruefen(s.projekt).map(x => x.regel), ['angebotsluecken']);
  s.tun('schrank.neu', { vorlage: 'server', name: 'Übrig' });
  assert.match(projektPruefen(s.projekt).find(x => x.regel === 'aufgestellt').text, /Übrig/);
  const zwei = s.tun('raum.kopieren', { raum: s.id, variante: true });
  s.tun('raum.aendern', { raum: s.id, imAngebot: true });
  s.tun('raum.aendern', { raum: zwei, imAngebot: true });
  const v = projektPruefen(s.projekt).find(x => x.regel === 'varianten');
  assert.equal(v.art, 'warnung');
  s.tun(v.vorschlag.befehl, v.vorschlag.args);
  assert.ok(!projektPruefen(s.projekt).some(x => x.regel === 'varianten'));
});

test('Zur Kenntnis genommen: zählt nicht mehr, bleibt gespeichert und meldet sich, wenn es schlimmer wird', () => {
  const s = raumAus('kaltgang');
  s.raumTun('raum.aendern', { w: { brand: 'ohne' } });
  assert.equal(ampel(s.pruefen()).warnungen, 1);
  assert.throws(() => s.raumTun('pruefung.kenntnis', { hinweis: 'brand', art: 'warnung', grund: '  ' }), /Begründung/);
  s.raumTun('pruefung.kenntnis', { hinweis: 'brand', art: 'warnung', grund: 'Übernimmt die Gebäudetechnik' });
  assert.equal(s.hat('brand').kenntnis.grund, 'Übernimmt die Gebäudetechnik');
  assert.equal(ampel(s.pruefen()).art, 'ok');
  assert.equal(ampel(s.pruefen()).kenntnis, 1);
  s.projekt = modell.laden(JSON.parse(JSON.stringify(s.projekt)));
  assert.equal(s.hat('brand').kenntnis.grund, 'Übernimmt die Gebäudetechnik', 'übersteht Sichern und Öffnen');
  s.raumTun('pruefung.kenntnis', { hinweis: 'brand', art: 'info', grund: 'Nur als Info bekannt' });
  assert.equal(s.hat('brand').kenntnis, null, 'als Info bekannt, jetzt eine Warnung: wieder offen');
  s.raumTun('pruefung.kenntnis.loeschen', { hinweis: 'brand' });
  assert.equal(s.raum().pruefung.kenntnis.length, 0);
});

test('Grenzwerte: Laden verwirft Unsinn und Vorgaben', () => {
  const s = raumAus('klein');
  const roh = JSON.parse(JSON.stringify(s.projekt));
  roh.raeume[0].pruefung = { grenzen: { fluchtweg: 99999, tuerhoehe: 2000, spiel: 'x', gibtesnicht: 5 }, kenntnis: [{ id: 'brand' }, { id: '<b>', art: 'info', grund: 'x' }, { id: 'brand', art: 'info', grund: 'gut', am: '2026-12-30' }] };
  const { pruefung } = modell.laden(roh).raeume[0];
  assert.deepEqual(pruefung.grenzen, { fluchtweg: 3000 });
  assert.deepEqual(pruefung.kenntnis.map(k => k.grund), ['gut']);
});

test('Alles beheben: nur was hilft, als Vorschau, einzelne Schritte lassen sich auslassen', () => {
  const s = raumAus('kaltgang');
  s.raumTun('raum.aendern', { w: { brand: 'ohne', monitoring: 'nein' } });
  s.raumTun('klima.uebernehmen', { schottung: 'nein', zuluft: 18 });
  const vorher = s.projekt;
  const e = allesBeheben(s.projekt, [s.id]);
  assert.equal(s.projekt, vorher);
  assert.ok(e.vorher.warnungen >= 4);
  assert.deepEqual(schlecht(raumPruefen(e.projekt, modell.raumVon(e.projekt, s.id))), []);
  assert.ok(e.schritte.length >= 4 && e.schritte.every(x => x.titel && x.name));
  const brand = e.schritte.find(x => x.hinweis.id === 'brand');
  const ohne = allesBeheben(s.projekt, [s.id], new Set([brand.schluessel]));
  assert.equal(brand.schluessel, schluessel(s.hat('brand').vorschlag));
  assert.deepEqual(ohne.offen.map(x => x.id), ['brand']);
});

test('Alles beheben ändert keine baulichen Vorgaben und nichts Bestätigtes', () => {
  const s = raumAus('kaltgang');
  s.raumTun('pruefung.grenze', { name: 'bodenklasse', wert: 1 });
  s.raumTun('raum.aendern', { w: { brand: 'ohne' } });
  s.raumTun('pruefung.kenntnis', { hinweis: 'brand', art: 'warnung', grund: 'bekannt' });
  const e = allesBeheben(s.projekt, [s.id]);
  assert.equal(modell.raumVon(e.projekt, s.id).pruefung.grenzen.bodenklasse, 1);
  assert.equal(modell.raumVon(e.projekt, s.id).w.brand, 'ohne');
});

test('Bericht: jede Regel genau einmal, Begründung, geänderte Grenzwerte und Annahmen stehen drin', () => {
  const s = raumAus('kaltgang', { name: 'Raum; "Eins"' });
  s.raumTun('raum.aendern', { w: { brand: 'ohne' } });
  s.raumTun('pruefung.kenntnis', { hinweis: 'brand', art: 'warnung', grund: '=HYPERLINK("x")' });
  s.raumTun('pruefung.grenze', { name: 'fluchtweg', wert: 1000 });
  const b = berichtVon(s.projekt, s.projekt.raeume);
  assert.equal(b.teile.flatMap(t => t.bereiche.flatMap(q => q.regeln)).length, Object.keys(REGELN_VERZEICHNIS).length);
  const gezaehlt = b.teile.flatMap(t => t.bereiche.flatMap(q => q.regeln.flatMap(r => r.hinweise))).length;
  assert.equal(gezaehlt, s.pruefen().length + projektPruefen(s.projekt).length, 'kein Hinweis geht verloren');
  assert.equal(b.teile[0].bereiche.flatMap(q => q.regeln).find(r => r.regel === 'brand').ergebnis, 'kenntnis');
  assert.ok(b.teile[0].grenzen.find(g => g.id === 'fluchtweg').geaendert);
  assert.ok(b.teile[0].offen.some(o => o.nr === 2));
  const csv = berichtCsv(b);
  assert.ok(csv.startsWith('﻿Datum;'));
  const spalten = z => z.match(/("([^"]|"")*"|[^;]*)(;|$)/g).filter((x, i, l) => x || i < l.length - 1).length;
  const zeilen = csv.trim().split('\r\n');
  assert.ok(zeilen.every(z => spalten(z) === spalten(zeilen[0])), 'gleich viele Spalten');
  assert.match(csv, /"'=HYPERLINK\(""x""\)/, 'keine Formel in Excel');
  assert.equal(regelnNach([]).every(q => q.regeln.every(r => r.ergebnis === 'ohne')), true);
});

test('Bildausschnitt: zu jedem Ziel gibt es eine Stelle im Raum', () => {
  for (const vorlage of ['kaltgang', 'gross']) {
    const s = raumAus(vorlage);
    for (const x of s.pruefen()) {
      if (!x.ziel || x.ziel.art === 'raum') continue;
      const k = stelleVon(s.projekt, s.raum(), x.ziel);
      assert.ok(k && k.x1 > k.x0 && k.z1 > k.z0, `${x.id}: ${JSON.stringify(x.ziel)}`);
    }
  }
});

/* ---------- Fehler aus der Prüfung vom 30.12.2026 ---------- */
test('1: jede Schrankart hat Werte und Felder für das Menü „Neuer Schrank“', () => {
  for (const a of SCHRANKARTEN) {
    const id = typeof a === 'string' ? a : a.id;
    const v = fertig(id, {});
    assert.doesNotThrow(() => planbar(id).felder(v), id);
    assert.doesNotThrow(() => planbar(id).masse(v), id);
  }
});

test('3: Kaltgang behält die Einhausung bei jeder Raumtiefe und Lage', () => {
  const s = raumAus('kaltgang');
  for (let tiefe = 6800; tiefe <= 7000; tiefe += 10) {
    s.raumTun('raum.aendern', { tiefe });
    assert.equal(s.hat('aufstellung-gang'), null, String(tiefe));
    assert.ok(schnell(s.projekt, s.raum()).raum.max < 27, String(tiefe));
  }
});

test('4: „Kühler ergänzen“ steht nur da, wenn der Befehl etwas tut', () => {
  for (const vorlage of ['klein', 'reihe', 'kaltgang', 'gross', 'ki']) {
    const s = raumAus(vorlage);
    for (const x of s.pruefen()) if (x.vorschlag?.befehl === 'kuehler.ergaenzen') assert.doesNotThrow(() => planer(s.projekt).tun('kuehler.ergaenzen', x.vorschlag.args), `${vorlage}: ${x.id}`);
  }
});

test('5: Vorlagen ohne Einhausung bleiben unter der erlaubten Grenze', () => {
  for (const vorlage of ['klein', 'reihe']) {
    const s = raumAus(vorlage);
    assert.equal(s.raum().klima.luefter, 100);
    assert.ok(schnell(s.projekt, s.raum()).raum.max < 29, vorlage);
  }
});

test('6: Reihen außerhalb des Raums: Klima rechnet nicht, Prüfung meldet einen Fehler', () => {
  const s = raumAus('kaltgang');
  s.raumTun('raum.aendern', { breite: 1500, tiefe: 1500 });
  assert.match(schnell(s.projekt, s.raum()).fehler, /ragen/);
  assert.equal(s.art('klima-eintritt'), 'fehler');
  assert.equal(s.art('aufstellung-ragt'), 'fehler');
});

test('7: Schottung im Raum, im Schrank und nur die Blenden wirken in Klima und Prüfung gleich', () => {
  const s = raumAus('kaltgang');
  const gut = schnell(s.projekt, s.raum()).raum.max;
  s.raumTun('raum.aendern', { w: { schottung: 'nein' } });
  assert.ok(schnell(s.projekt, s.raum()).raum.max > gut + 5);
  assert.equal(s.art('blenden'), 'warnung');
  s.raumTun('raum.aendern', { w: { schottung: 'ja' } });
  assert.equal(s.art('blenden'), 'ok');
  for (const q of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: q.id, werte: { schottung: 'nein' }, auto: { blenden: false } });
  assert.equal(s.art('blenden'), 'warnung');
  assert.ok(schnell(s.projekt, s.raum()).raum.max > gut + 5);
});

test('10: Höchstlast wird genannt, wenn sie bei Ausfall einer PDU nicht mehr passt', () => {
  const x = raumAus('kaltgang').hat('strom');
  assert.equal(x.art, 'info');
  assert.match(x.text, /Bei Höchstlast und Ausfall einer PDU: Phase L3 mit 33 A, erlaubt sind 32 A/);
});

test('11 und 12: Schrank ohne PDU und mit nur einer PDU', () => {
  const s = raumAus(null);
  const id = s.tun('schrank.neu', { vorlage: 'leer' });
  s.tun('einbau.setzen', { schrank: id, geraet: 'sb', anzahl: 12 });
  s.raumTun('reihe.neu', { plaetze: [id] });
  assert.equal(s.art('pdu'), 'warnung');
  assert.equal(s.hat('strom-weg-b'), null, 'nicht zweimal derselbe Mangel');
  assert.equal(s.hat('pdu').bereich, 'strom');
  s.beheben('pdu');
  assert.equal(s.hat('pdu'), null);
  s.tun('schrank.aendern', { schrank: id, werte: { pdus: '1' } });
  assert.equal(s.art('strom-weg-b'), 'warnung');
  const eins = planer();
  const server = eins.tun('schrank.neu', { vorlage: 'server' });
  eins.tun('schrank.aendern', { schrank: server, werte: { pdus: '1' } });
  const [dosen] = auslastung(eins.projekt, eins.projekt.schraenke[0]).dosen;
  assert.equal(dosen.b, 0);
  assert.ok(schrankHinweise(eins.projekt, eins.projekt.schraenke[0]).some(x => x.id.startsWith('dosen-')));
});

test('13: ein überladener freier Schrank ist im Raum ein Fehler', () => {
  const s = mitSchrank({ produkt: 'px-rack' });
  const g = s.tun('geraet.neu', { name: 'Schwer', he: 4, kg: 200, watt: 100 });
  s.tun('einbau.setzen', { schrank: s.schrank, geraet: g, anzahl: 8 });
  const x = s.hat('traglast');
  assert.equal(x.art, 'fehler');
  assert.match(x.text, /1\.600 kg, der Schrank trägt 750 kg/);
  assert.equal(s.art('punktlast'), 'warnung');
});

test('14: freie Kühler, Umluftgeräte und Micro DC zählen überall gleich', () => {
  const s = raumAus('reihe');
  const vorher = raumKennzahlen(s.projekt, s.raum());
  s.raumTun('objekt.neu', { art: 'produkt', produkt: 'sidecooler-enterprise', x: 2000, z: 1200 });
  const k = raumKennzahlen(s.projekt, s.raum());
  assert.ok(Math.abs(k.kuehlung - vorher.kuehlung - k.kuehlerKw) < 0.05, 'frei so viel wie in der Reihe');
  assert.match(s.hat('kuehlung').wert, new RegExp(`^${Math.round(k.kuehlung)} kW`));
  const m = mitSchrank({ produkt: 'micro-dc' });
  m.tun('einbau.setzen', { schrank: m.schrank, geraet: 'sa', anzahl: 4 });
  const q = raumKennzahlen(m.projekt, m.raum());
  assert.ok(q.eigenKw > 0);
  assert.ok(!m.pruefen().some(x => x.bereich === 'kuehlung' && x.art === 'warnung'));
  assert.ok(m.pruefen().length > 5, 'die Liste ist nicht leer');
});

test('18: abgezogene Ecke, eine Fläche für alle', () => {
  const s = raumAus(null, { breite: 8400, tiefe: 6000 });
  s.raumTun('objekt.neu', { art: 'block', x: 4200 - 750, z: -3000 + 1000, breite: 1500, tiefe: 2000, hoehe: 3000 });
  assert.equal(raumKennzahlen(s.projekt, s.raum()).flaeche, 47.4);
});

test('22: An die Reihen anpassen nimmt Tür und freie Schränke mit', () => {
  const s = raumAus('kaltgang', { breite: 20000, tiefe: 16000 });
  const id = s.tun('schrank.neu', { produkt: 'px-rack' });
  s.raumTun('objekt.neu', { art: 'schrank', schrank: id, x: 9000, z: 0 });
  s.raumTun('raum.einpassen');
  assert.ok(!s.pruefen().some(x => /raum|ragt/.test(x.id) && x.art === 'fehler'));
  for (const t of s.raum().objekte.filter(o => o.art === 'tuer')) assert.ok(Math.abs(t.pos) + t.breite / 2 <= (t.wand % 2 ? s.raum().tiefe : s.raum().breite) / 2);
});

test('23: Schrank löschen lässt im Kaltgang ein leeres Rack stehen, die Einhausung bleibt', () => {
  const s = raumAus('kaltgang');
  const core = s.projekt.schraenke.find(x => x.name === 'Core-Rack');
  const breiten = s.raum().reihen.map(q => q.plaetze.length);
  s.tun('schrank.loeschen', { schrank: core.id, mitExemplaren: true });
  assert.deepEqual(s.raum().reihen.map(q => q.plaetze.length), breiten);
  assert.equal(s.hat('aufstellung-gang'), null);
  assert.ok(schnell(s.projekt, s.raum()).raum.max < 27);
  assert.match(s.text, /leere/i);
});

test('24: Varianten bekommen eigene, unterscheidbare Schranktypen', () => {
  const s = raumAus('kaltgang');
  const zwei = s.tun('raum.kopieren', { raum: s.id, variante: true });
  s.tun('raum.aendern', { raum: zwei, w: { hoehe: '2200' } });
  const namen = s.projekt.schraenke.map(x => x.name);
  assert.equal(new Set(namen).size, namen.length, namen.join());
});

test('26: Namen werden beim Eingeben gekürzt, nicht erst beim Laden', () => {
  const s = raumAus('klein');
  s.tun('projekt.aendern', { name: 'y'.repeat(200) });
  s.raumTun('raum.aendern', { name: 'q'.repeat(100) });
  s.tun('schrank.aendern', { schrank: s.projekt.schraenke[0].id, name: 'w'.repeat(99) });
  const d = modell.laden(JSON.parse(JSON.stringify(s.projekt)));
  assert.deepEqual([s.projekt.name.length, s.raum().name.length, s.projekt.schraenke[0].name.length], [d.name.length, d.raeume[0].name.length, d.schraenke[0].name.length]);
});

test('28: IS-1 auf Rollen ist höher, das Maß stimmt mit dem Modell überein', () => {
  const hoehe = stand => planbar('is1-rack').masse(fertig('is1-rack', { stand })).hoehe;
  assert.equal(hoehe('rollen') - hoehe('fuesse'), 78);
});

test('30: ein zu tiefes Gerät nennt die nötige Tiefe des Schranks', () => {
  const s = planer();
  const g = s.tun('geraet.neu', { name: 'Tief', he: 2, tiefe: 900 });
  const id = s.tun('schrank.neu', { vorlage: 'leer', werte: { tiefe: '1000' } });
  assert.throws(() => s.tun('einbau.setzen', { schrank: id, geraet: g }), /1\.?200 mm/);
});

test('8 und 9: Geräteliste liest Leistungen richtig und erkennt Passivteile', () => {
  assert.deepEqual(['1,2 kW', '0,2 kW', '1 200 W', '1.200 W'].map(wattAus), [1200, 200, 1200, 1200]);
  for (const t of ['Fachboden', 'Blindblende', 'Kabelführung', 'Leerfeld']) assert.equal(artVon(t), 'passiv', t);
  assert.notEqual(artVon('Backups'), 'usv');
  assert.notEqual(artVon('Sandbox'), 'speicher');
});

test('15: ein Kühler leistet nie mehr als seine Nennleistung', () => {
  const k = kuehler('sidecooler-enterprise', fertig('sidecooler-enterprise', {}));
  const kw = t => kuehlleistung(k, { luftEin: t }).kw;
  assert.ok(kw(38) < 30);
  for (const t of [45, 60, 120]) assert.ok(kw(t) <= 30 + 1e-9, `${t} °C`);
});

test('16: OCP Racks in der Reihe zählen keine PDUs und melden keine 0 kW', () => {
  const s = raumAus('reihe');
  const vorher = raumKennzahlen(s.projekt, s.raum()).pdus;
  const ocp = s.tun('schrank.neu', { produkt: 'ocp-rack' });
  const platz = s.raum().reihen[0].plaetze.find(t => s.projekt.schraenke.some(x => x.id === t.typ && x.name === 'Serverrack'));
  s.tun('platz.ersetzen', { plaetze: [platz.id], typ: ocp });
  assert.equal(raumKennzahlen(s.projekt, s.raum()).pdus, vorher - 2);
  assert.ok(!s.pruefen().some(x => /^0 von/.test(x.wert)));
});

test('17: die Luftmenge folgt der eigenen Leistung', () => {
  const s = planer();
  const id = s.tun('schrank.neu', { vorlage: 'leer' });
  const einbau = s.tun('einbau.setzen', { schrank: id, geraet: 'sa' });
  const luft = watt => { s.tun('einbau.aendern', { einbau, watt }); return auslastung(s.projekt, s.projekt.schraenke[0]).luft.m3h; };
  assert.deepEqual([0, 350, 3500].map(w => Math.round(luft(w))), [0, 85, 850]);
});

test('20: ein eigenes Gerät höher machen wirft keine fremden Geräte hinaus', () => {
  const s = planer();
  const geraet = s.tun('geraet.neu', { name: 'Eigen', he: 2 });
  const schrank = s.tun('schrank.neu', { vorlage: 'server' });
  const fremd = () => s.projekt.schraenke[0].bestueckung.filter(e => e.geraet !== geraet).length;
  const vorher = fremd();
  s.tun('einbau.setzen', { schrank, geraet });
  s.tun('geraet.aendern', { geraet, he: 20 });
  assert.equal(fremd(), vorher);
});

test('21: eine Liste mit HE 47 legt einen Schrank mit 47 HE an', () => {
  const s = planer();
  s.tun('schrank.einlesen', { schraenke: [{ name: 'A', einbauten: [{ he: 46, hoehe: 1, name: 'x', geraet: 'sa' }, { he: 47, hoehe: 1, name: 'y', geraet: 'sa' }] }] });
  assert.equal(s.projekt.schraenke[0].werte.hoehe, '2200');
  assert.equal(s.projekt.schraenke[0].bestueckung.length, 2);
});

test('27: eine tiefere NT Box bleibt mit der Rückseite an der Wand', () => {
  const s = raumAus(null);
  const schrank = s.tun('schrank.neu', { produkt: 'nt-box' });
  s.raumTun('objekt.neu', { art: 'schrank', schrank, x: 0, z: -s.raum().tiefe / 2 + 250, y: 1200 });
  const rueckseite = () => s.raum().objekte.at(-1).z - planbar('nt-box').masse(schrankDaten(s.projekt, s.projekt.schraenke[0]).v).tiefe / 2;
  const vorher = rueckseite();
  s.tun('schrank.aendern', { schrank, werte: { tiefe: '600' } });
  assert.equal(rueckseite(), vorher);
});

/* ---------- Vorlagen im selben Projekt ---------- */
test('Jeder Raum aus einer Vorlage bekommt die USV zu seiner Last, auch als zweiter Raum', () => {
  for (const [a, b] of [['kaltgang', 'gross'], ['klein', 'kaltgang'], ['kaltgang', 'klein']]) {
    const allein = raumAus(b);
    const s = planer();
    s.tun('raum.neu', { vorlage: a });
    const id = s.tun('raum.neu', { vorlage: b });
    const raum = modell.raumVon(s.projekt, id);
    assert.equal(raumKennzahlen(s.projekt, raum).usvKw, raumKennzahlen(allein.projekt, allein.raum()).usvKw, `${a} und ${b}`);
    assert.deepEqual(schlecht(raumPruefen(s.projekt, raum)), []);
    assert.equal(new Set(s.projekt.schraenke.map(x => x.name)).size, s.projekt.schraenke.length, 'Namen sind eindeutig');
  }
  const s = planer();
  s.tun('raum.neu', { vorlage: 'kaltgang' });
  const zahl = s.projekt.schraenke.length;
  s.tun('raum.neu', { vorlage: 'kaltgang' });
  assert.equal(s.projekt.schraenke.length, zahl, 'gleiche Schränke werden weiterverwendet');
});

test('Zu warmer Eintritt durch offene Schränke: der Vorschlag schließt sie', () => {
  const s = raumAus('kaltgang');
  s.raumTun('raum.aendern', { w: { schottung: 'nein' } });
  assert.equal(s.art('klima-eintritt'), 'fehler');
  assert.equal(s.hat('klima-eintritt').vorschlag.titel, 'Blenden und Schottsets planen');
  s.beheben('klima-eintritt');
  assert.equal(s.art('klima-eintritt'), 'ok');
});

test('14: ein Umluftgerät steht im Raum: Kühlung, 3D und Überschneidungen kennen es', () => {
  const s = raumAus('klein');
  const vorher = raumKennzahlen(s.projekt, s.raum()).kuehlung;
  const id = s.raumTun('klima.geraet.neu', { kw: 20 });
  assert.equal(raumKennzahlen(s.projekt, s.raum()).kuehlung, vorher + 20);
  assert.ok(raumWerte(s.projekt, s.raum()).objekte.some(o => o.id === id && o.hoehe === 1950));
  assert.equal(s.hat('ueberschneidung').art, 'ok');
  s.raumTun('klima.geraet.aendern', { geraet: id, x: s.raum().breite / 2 });
  assert.match(s.hat('ueberschneidung').titel, /ragt aus dem Raum/);
});
