/* Modul Strom: Versorgung, Phasen, Leitungen, Energie, Verkabelung, Schaltbild, Befehle und Regeln */
import assert from 'node:assert/strict';
import test from 'node:test';
import { modell, planer } from './planer-hilfen.mjs';
import { raumModell } from '../planer/kern/bau.js';
import { raumKennzahlen } from '../planer/kern/kennzahlen.js';
import { raumPruefen } from '../planer/kern/pruefung.js';
import { ausfallTabelle, betrieb, folge, versorgung } from '../planer/kern/strom/aufbau.js';
import { energie, gesetz, monatsklima, varianten, wachstum } from '../planer/kern/strom/energie.js';
import { leitung, nennstromFuer } from '../planer/kern/strom/leitung.js';
import { kreiseCsv } from '../planer/kern/strom/liste.js';
import { phasenAusgleichen, schieflast } from '../planer/kern/strom/phasen.js';
import { verbraucherVon } from '../planer/kern/strom/verbraucher.js';
import { wegenetz } from '../planer/kern/strom/wege.js';
import { kabelCsv, kabelplan } from '../planer/kern/verkabelung.js';
import { verbinden } from '../werkzeug/bau/kabelwege.js';
import { schaltbildSvg } from '../planer/seite/strom/schaltbild.js';
import '../planer/kern/regeln.js';

const VORLAGEN = ['klein', 'reihe', 'kaltgang', 'gross', 'ki'];
const nah = (a, b, tol, text) => assert.ok(Math.abs(a - b) <= tol, `${text}: ${a} statt ${b}`);
function lage(vorlage) {
  const s = planer();
  const id = s.tun('raum.neu', { vorlage });
  return { s, id, get p() { return s.projekt; }, get raum() { return modell.raumVon(s.projekt, id); }, tun: (name, args = {}) => s.tun(name, { raum: id, ...args }) };
}

test('Versorgung: Ströme summieren sich, Leistung geht nicht verloren', () => {
  for (const vorlage of VORLAGEN) {
    const { p, raum } = lage(vorlage);
    const v = versorgung(p, raum);
    const watt = verbraucherVon(p, raum).reduce((a, q) => a + q.watt, 0) / 1000;
    const { it, luefter, kaelte, neben, verlust, gesamt } = v.leistung;
    nah(it + luefter + kaelte + neben, watt, 0.01, `${vorlage} Verbraucher`);
    nah(gesamt, watt + verlust, watt * 0.03, `${vorlage} Einspeisung`);
    for (const uv of Object.values(v.uv)) {
      const einzeln = [0, 1, 2].map(i => uv.abgaenge.reduce((a, q) => a + v.normal.je.get(q.id).strom[i], 0));
      einzeln.forEach((x, i) => nah(v.normal.strom[uv.id][i], x, 0.01, `${vorlage} ${uv.id} L${i + 1}`));
      assert.ok(uv.ib <= uv.nenn, `${vorlage} ${uv.id}: Sicherung zu klein`);
    }
  }
});

test('Versorgung: Weg A fällt aus, B trägt alles, was zwei Netzteile hat', () => {
  const { p, raum } = lage('kaltgang');
  const v = versorgung(p, raum);
  const b = betrieb(v, new Set(['uvA']));
  assert.equal(b.dunkel.filter(q => q.art === 'rack').length, 0);
  assert.ok(b.kw.uvB > v.normal.kw.uvB);
  assert.equal(b.ueber.length, 0);
  const alles = betrieb(v, new Set(['uvA', 'uvB']));
  assert.equal(folge(v, alles).satz, 'Alle Schränke sind ohne Strom.');
  const netz = betrieb(v, new Set(['netz']));
  assert.ok(netz.batterie.A && netz.minuten.A > 0 && netz.kaelteAus);
  assert.ok(ausfallTabelle(v).length >= 5);
});

test('Versorgung: Ein Weg ohne USV fällt mit dem Netz aus, 2N nicht mit einer USV', () => {
  const l = lage('kaltgang');
  l.tun('strom.aufbau', { art: 'netz1' });
  let v = versorgung(l.p, l.raum);
  assert.equal(v.usvWege.length, 0);
  assert.equal(folge(v, betrieb(v, new Set(['netz']))).art, 'fehler');
  l.tun('strom.aufbau', { art: 'usv2', module: 4, reserve: 1 });
  v = versorgung(l.p, l.raum);
  assert.equal(v.klasse.nr, 4);
  assert.equal(betrieb(v, new Set(['usvA'])).dunkel.filter(q => q.art === 'rack').length, 0);
});

test('OCP Rack: eine Zuleitung je Powershelf, bei Ausfall eines Wegs zählt der Rest', () => {
  const l = lage('leer');
  const schrank = l.s.tun('schrank.neu', { produkt: 'ocp-rack', werte: { powershelf: 3, kuehlung: 'ohne' } });
  l.s.tun('einbau.setzen', { schrank, geraet: 'o4', anzahl: 2 });
  l.tun('objekt.neu', { art: 'schrank', schrank, x: 2000, z: 2000 });
  const [q] = verbraucherVon(l.p, l.raum).filter(x => x.art === 'rack');
  assert.deepEqual([q.wege, q.zahl, q.grenzeKw, q.kwEinWeg], [2, [2, 1], [30, 15], 15]);
  const v = versorgung(l.p, l.raum);
  assert.equal(v.anschluesse[0].nennText, '2 × 32 A');
  const b = betrieb(v, new Set(['uvA']));
  assert.ok(q.watt < 15000 || b.ueber.includes(v.anschluesse[1].id), 'ein Powershelf trägt nicht alles');
  assert.equal(raumPruefen(l.p, l.raum).some(x => x.id === 'strom-ein-weg'), q.watt > 15000);
  assert.equal(kabelplan(l.p, l.raum).kabel.filter(k => k.art === 'zuleitung' && k.nach.ort === q.id).length, 3);
});

test('Batterie: doppelte Zahl hält doppelt so lange', () => {
  const l = lage('kaltgang');
  l.tun('strom.aufbau', { batterien: 6 });
  const kurz = versorgung(l.p, l.raum).usv.A.minuten;
  l.tun('strom.aufbau', { batterien: 12 });
  nah(versorgung(l.p, l.raum).usv.A.minuten, 2 * kurz, 0.01, 'Minuten');
});

test('Phasen: Ausgleich senkt die Schieflast und ist zurücknehmbar', () => {
  assert.equal(Math.round(schieflast([10, 10, 10])), 0);
  const l = lage('kaltgang');
  const vorher = versorgung(l.p, l.raum).schieflast.alles;
  const e = phasenAusgleichen(verbraucherVon(l.p, l.raum), {});
  assert.ok(e.nachher < e.vorher);
  l.tun('strom.phasen.ausgleichen');
  assert.ok(versorgung(l.p, l.raum).schieflast.alles < vorher / 2);
  assert.throws(() => l.tun('strom.phasen.ausgleichen'), /schon so gut/);
  l.tun('strom.phasen.zuruecksetzen');
  assert.deepEqual(l.raum.strom.phasen, {});
});

test('Leitung: Ib ≤ In ≤ Iz, und der Querschnitt wächst mit Länge und Wärme', () => {
  assert.equal(nennstromFuer(17), 20);
  const o = { ib: 28, in: 32, laenge: 20, phasen: 3, temperatur: 30, kabel: 1, fallMax: 3 };
  const a = leitung(o);
  assert.ok(a.passt && a.ib <= a.in && a.in <= a.iz && a.fall <= 3);
  assert.ok(leitung({ ...o, laenge: 200 }).mm2 > a.mm2);
  assert.ok(leitung({ ...o, temperatur: 50, kabel: 6 }).mm2 > a.mm2);
});

test('Energie: Monate ergeben das Jahr, Teile die Summe', () => {
  for (const vorlage of VORLAGEN) {
    const { p, raum } = lage(vorlage);
    const e = energie(p, raum);
    nah(e.it + e.luefter + e.kaelte + e.verlust + e.verteilung + e.neben, e.gesamt, 1, `${vorlage} Teile`);
    nah(e.monate.reduce((a, m) => a + m.gesamt, 0), e.gesamt, e.gesamt * 0.002, `${vorlage} Monate`);
    assert.ok(e.pue > 1 && e.pue < 1.6, `${vorlage} PUE ${e.pue}`);
    assert.ok(e.monate[6].pue >= e.monate[0].pue, `${vorlage}: Sommer ist nicht sparsamer als Winter`);
  }
  const m = monatsklima('deutschland');
  nah(m.stunden.reduce((a, x) => a + x, 0), 8760, 8, 'Stunden');
});

test('Energie: wärmeres Wasser spart, Wachstum kostet, Preis wirkt linear', () => {
  const l = lage('kaltgang');
  const e = energie(l.p, l.raum);
  assert.ok(energie(l.p, l.raum, { vorlauf: e.vorlauf + 4 }).gesamt < e.gesamt);
  for (const q of varianten(l.p, l.raum)) nah(q.euro, e.kosten - q.e.kosten, 0.01, q.id);
  const wasser = varianten(l.p, l.raum).find(q => /^wasser/.test(q.id));
  assert.ok(wasser.e.vorlauf <= 19, 'Kaltwassersätze mit freier Kühlung: Vorlauf höchstens 19 °C');
  l.tun('strom.mehrkosten', { variante: wasser.id, euro: 5000 });
  const w = varianten(l.p, l.raum).find(q => q.id === wasser.id);
  nah(w.jahre, 5000 / w.euro, 1e-6, 'Amortisation');
  l.tun('strom.energie', { vorlauf: 22 });
  assert.equal(energie(l.p, l.raum).zuWarm, true);
  l.tun('strom.energie', { vorlauf: e.vorlauf });
  l.s.tun('projekt.annahme', { name: 'strompreis', wert: 0.4 });
  nah(energie(l.p, l.raum).kosten, 2 * e.kosten, 1, 'Kosten');
  l.s.tun('projekt.annahme', { name: 'wachstum', wert: 10 });
  const jahre = wachstum(l.p, l.raum);
  assert.equal(jahre.length, 10);
  nah(jahre[9].it / jahre[0].it, 1.1 ** 9, 1e-6, 'Wachstum');
});

test('Gesetz: Schwelle entscheidet, Abwärme zählt', () => {
  const klein = lage('kaltgang');
  assert.equal(gesetz(klein.p, klein.raum).betroffen, false);
  const l = lage('gross');
  const g = gesetz(l.p, l.raum);
  assert.equal(g.betroffen, true);
  assert.equal(g.punkte.find(q => q.id === 'pue').soll, 1.2);
  assert.equal(g.punkte.find(q => q.id === 'abwaerme').art, 'warnung');
  l.tun('strom.energie', { waermeanteil: 60 });
  assert.equal(gesetz(l.p, l.raum).punkte.find(q => q.id === 'abwaerme').art, 'ok');
});

/** Längen der Stammkabel, wie sie im 3D-Raum gezeichnet sind */
function gezeichnet(p, raum) {
  const laengen = [];
  const lauf = k => {
    for (const t of k.teile || []) if (t.rohr && t.name === 'Stammkabel') laengen.push(t.rohr.punkte.slice(1).reduce((a, q, i) => a + Math.hypot(...q.map((x, j) => x - t.rohr.punkte[i][j])), 0));
    for (const q of k.kinder || []) lauf(q);
  };
  lauf(raumModell(p, raum, { bodenbild: 'auf', verkabelung: 'ja', ansicht: 'ohne', waende: 'nein' }).wurzel);
  return laengen;
}
test('Kabel: Längen passen zum 3D-Raum, jedes Kabel ist lang genug', () => {
  const { p, raum } = lage('kaltgang');
  const plan = kabelplan(p, raum);
  assert.ok(plan.kabel.length > 100);
  assert.equal(new Set(plan.kabel.map(k => k.nr)).size, plan.kabel.length);
  for (const k of plan.kabel) assert.ok(k.bestell >= k.meter - 1e-6 && k.punkte.length > 1, `${k.nr}: ${k.bestell} m für ${k.meter} m`);
  const drei = gezeichnet(p, raum);
  const rechnung = plan.kabel.filter(k => k.art === 'stammglas');
  assert.equal(rechnung.length, drei.length);
  const laenge = l => l.reduce((a, x) => a + x, 0) / 1000;
  // Das 3D-Bild zeichnet nur den Weg zwischen den Schränken, die Kabelliste zählt die Strecke im Schrank dazu
  const n = wegenetz(p, raum);
  const id = r => r && raum.reihen[r.i].plaetze[r.j].id;
  const wege = verbinden(n.w.plan, n.w).liste.map(q => n.daten(id(q.von), id(q.nach), 'glas').laenge);
  nah(laenge(wege), laenge(drei), laenge(drei) * 0.06, 'Länge der Stammkabel');
  assert.ok(rechnung.reduce((a, k) => a + k.meter, 0) > laenge(drei));
});

test('Kabel: kein Port doppelt belegt, Bestellliste und CSV vollständig', () => {
  for (const art of ['tor', 'zentral']) {
    const l = lage('kaltgang');
    l.tun('strom.kabel', { art });
    const plan = kabelplan(l.p, l.raum);
    assert.equal(plan.art, art);
    for (const q of plan.ports) assert.ok(q.belegt <= q.gesamt, `${q.rack} ${q.name}: ${q.belegt} von ${q.gesamt}`);
    assert.equal(plan.bestellung.reduce((a, q) => a + q.zahl, 0), plan.kabel.length);
    const csv = kabelCsv(plan);
    assert.ok(csv.startsWith('\ufeffNummer;Art;Typ'));
    assert.equal(csv.trim().split('\r\n').length, plan.kabel.length + 1);
  }
});

test('Schaltbild und Stromkreise laufen ohne Browser', () => {
  for (const vorlage of VORLAGEN) {
    const { p, raum } = lage(vorlage);
    const svg = schaltbildSvg(p, raum, { titel: 'A & <B>', aus: ['uvA'] });
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && svg.includes('A &amp; &lt;B&gt;'));
    assert.ok(!/NaN|undefined|var\(--/.test(svg), `${vorlage}: ungültige Werte`);
    assert.ok(!/NaN|undefined/.test(schaltbildSvg(p, raum, { schirm: true })));
    const v = versorgung(p, raum);
    assert.equal(kreiseCsv(v).trim().split('\r\n').length, v.anschluesse.length + 1);
  }
});

test('Speichern und Laden behält alle Einstellungen, Unsinn fällt weg', () => {
  const l = lage('kaltgang');
  l.tun('strom.aufbau', { art: 'usv2', minuten: 12, module: 6 });
  l.tun('strom.nennstrom', { verteilung: 'uvA', ampere: 250 });
  l.tun('strom.energie', { vorlauf: 20, betrieb: 2028 });
  l.tun('strom.kabel', { art: 'zentral', zugabe: 1 });
  const neu = modell.laden(JSON.stringify(l.p));
  assert.deepEqual(modell.raumVon(neu, l.id).strom, l.raum.strom);
  const roh = JSON.parse(JSON.stringify(l.p));
  roh.raeume[0].strom = { aufbau: { art: 'x', module: -3 }, phasen: { a: 9 }, energie: { vorlauf: 'heiß' }, kabel: null };
  const s = modell.laden(JSON.stringify(roh)).raeume[0].strom;
  assert.equal(s.aufbau.art, null);
  assert.deepEqual(s.phasen, {});
  assert.equal(s.energie.vorlauf, 18);
  l.tun('strom.aufbau', { module: null });
  assert.equal(l.raum.strom.aufbau.module, null);
});

test('Prüfregeln: Hinweis bei Überlast, Autonomie, einem Weg und voller Rinne', () => {
  const ids = l => raumPruefen(l.p, l.raum).map(q => q.id);
  const l = lage('kaltgang');
  assert.ok(!ids(l).some(id => /^(strom-verteilung|strom-autonomie|kabel-trasse)/.test(id)));
  l.tun('strom.nennstrom', { verteilung: 'uvA', ampere: 63 });
  l.tun('strom.aufbau', { minuten: 60 });
  const neu = ids(l);
  assert.ok(neu.some(id => id.startsWith('strom-verteilung')), neu.join());
  assert.ok(neu.some(id => id.startsWith('strom-autonomie')), neu.join());
  const g = lage('gross');
  assert.ok(!ids(g).includes('kabel-trasse'), 'Vorlage führt den Strom über den Schränken');
  g.tun('raum.aendern', { raum: g.raum.id, w: { stromtrasse: 'nein' } });
  assert.ok(ids(g).includes('kabel-trasse'), 'im Boden wird die Rinne zu voll');
});

test('IT-Last: Fußzeile, Angebot und Strom nennen dieselbe Zahl, Verluste der USV zählen nur zur Wärme', () => {
  for (const vorlage of ['klein', 'reihe', 'kaltgang', 'gross', 'ki']) {
    const s = planer();
    const id = s.tun('raum.neu', { vorlage });
    const raum = modell.raumVon(s.projekt, id);
    const k = raumKennzahlen(s.projekt, raum);
    assert.ok(Math.abs(versorgung(s.projekt, raum).leistung.it - k.kw) < 0.01, vorlage);
    assert.ok(k.usvWatt > 0 && Math.abs(k.watt / 1000 - k.usvWatt / 1000 - k.kw) < 1e-9, vorlage);
  }
});
