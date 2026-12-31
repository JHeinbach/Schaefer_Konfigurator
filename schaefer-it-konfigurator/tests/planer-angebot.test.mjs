/* IT-Planer, Modul Angebot: Stückliste gegen das Produkt „serverraum“, Kalkulation, Excel, CSV, Preisliste, Anfrage und Zugriffsschutz der Preise */
process.env.DATEN ||= (await import('node:fs')).mkdtempSync(`${(await import('node:os')).tmpdir()}/planer-angebot-`);
import test from 'node:test';
import assert from 'node:assert/strict';
import { adminAnlegen, browser, server } from './hilfen.mjs';
import { modell, planer } from './planer-hilfen.mjs';
import { unzipSync, strFromU8 } from '../app/vendor/three/examples/jsm/libs/fflate.module.js';
import { evaluate } from '../gemeinsam/engine.js';
import { abgeleitet, lesenRaum } from '../werkzeug/bau/raumplan.js';
import { PLANBAR, SCHRANKARTEN } from '../werkzeug/bau/planbar.js';
import { bewertung, produkt } from '../planer/kern/produkte.js';
import { freieObjekte, raumWerte } from '../planer/kern/bruecke.js';
import { schubladeHe } from '../werkzeug/bau/belegung.js';
import { raumKennzahlen } from '../planer/kern/kennzahlen.js';
import { RAUM_VORLAGEN } from '../planer/kern/vorlagen.js';
import { GLIEDERUNGEN, GRUPPEN, gliedern, luecken, seitenwandNummer, stueckliste } from '../planer/kern/stueckliste.js';
import { ohneInternes } from '../planer/kern/moduldaten/angebot.js';

globalThis.navigator ??= { platform: '' };
const { kalkulieren } = await import('../planer/seite/angebot/kalkulation.js');
const { excel, sapCsv } = await import('../planer/seite/angebot/tabellen.js');
const { listeLesen, preisLesen } = await import('../planer/seite/angebot/csv.js');
const { anfrageDaten } = await import('../planer/seite/angebot/anfragedaten.js');
const { listePruefen, preiseAusProdukt } = await import('../planer/server/preise.js');

const mitRaum = vorlage => { const s = planer(); const id = s.tun('raum.neu', { vorlage }); return { s, id, raum: () => modell.raumVon(s.projekt, id) }; };
const jeNummer = l => { const m = new Map(); for (const [sap, n] of l) if (sap) m.set(sap, (m.get(sap) || 0) + n); return Object.fromEntries([...m].sort()); };
const planerNummern = p => jeNummer(stueckliste(p).posten.map(x => [x.sap, x.menge]));
const raumNummern = (p, raum, mehr = {}) => {
  const w = { ...raumWerte(p, raum), ...mehr };
  const einfach = Object.fromEntries(Object.entries(w).filter(([, v]) => typeof v !== 'object'));
  return jeNummer(bewertung('serverraum', { ...einfach, ...abgeleitet(lesenRaum(w.plan), w) }).bom.lines.map(x => [x.sap, x.qty]));
};
/** Preisliste, in der jeder Artikel etwas kostet: Preis aus der Nummer, damit Rundungen vorkommen */
const preiseFuer = p => ({ preise: Object.fromEntries(stueckliste(p).posten.filter(x => x.sap).map(x => [x.sap, { preis: (Number(x.sap.replace(/\D/g, '').slice(-5)) % 90000) / 100 + 0.37, kosten: 1.11 }])) });

test('Stückliste: jede Raumvorlage hat dieselben Artikel und Mengen wie das Produkt Serverraum', () => {
  for (const [vorlage] of RAUM_VORLAGEN) {
    const { s, raum } = mitRaum(vorlage);
    // Reihen: Produkt „Serverraum“. Frei stehende Lösungen (Micro DC) haben ihre eigene Stückliste
    const frei = raum().objekte.filter(o => o.schrank).map(o => modell.schrankVon(s.projekt, o.schrank)).flatMap(x => bewertung(x.produkt, x.werte).bom.lines.map(l => [l.sap, l.qty]));
    assert.deepEqual(planerNummern(s.projekt), jeNummer([...Object.entries(raumNummern(s.projekt, raum())), ...frei]), vorlage);
    const pdus = stueckliste(s.projekt).posten.filter(x => x.gruppe === 'strom' && /Rack PDU/.test(x.text)).reduce((a, x) => a + x.menge, 0);
    assert.equal(pdus, raumKennzahlen(s.projekt, raum()).pdus, `${vorlage}: PDUs`);
  }
});
test('Stückliste: Micro DC und Mini DC zeigen in den Kennzahlen so viele PDUs, wie sie enthalten', () => {
  for (const produktId of ['micro-dc', 'mini-dc']) for (const { id: value } of produkt(produktId).characteristics.find(c => c.id === 'leistung').values) {
    const s = planer(), raum = s.tun('raum.neu', { vorlage: 'leer' }), schrank = s.tun('schrank.neu', { produkt: produktId, werte: { leistung: value } });
    s.tun('objekt.neu', { raum, art: 'schrank', schrank, x: 0, z: 0 });
    assert.equal(s.projekt.schraenke[0].werte.leistung, value);
    const pdus = stueckliste(s.projekt).posten.filter(x => /Rack PDU/.test(x.text)).reduce((a, x) => a + x.menge, 0);
    assert.ok(pdus >= 2, `${produktId} ${value}`); assert.equal(raumKennzahlen(s.projekt, modell.raumVon(s.projekt, raum)).pdus, pdus, `${produktId} ${value}`);
  }
});
test('Stückliste: elektronische Griffe bringen ihre Steuergeräte einmal je Raum mit', () => {
  for (const schloss of ['funk', 'kabel', 'allein', 'basic']) {
    const { s, id, raum } = mitRaum('kaltgang');
    s.tun('raum.aendern', { raum: id, w: { farbe: '7035' } });
    for (const x of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: x.id, werte: { schloss, farbe: '7035' } });
    assert.deepEqual(planerNummern(s.projekt), raumNummern(s.projekt, raum(), { schloss, farbe: '7035' }), schloss);
  }
});
test('Stückliste: jede Schrankart und jedes Produkt ergibt Artikel, keine erfundenen Nummern', () => {
  const bekannt = sap => /^[A-Z0-9][A-Z0-9 .-]+$/i.test(sap) && !/[{}]|NaN|undefined/.test(sap);
  for (const art of SCHRANKARTEN) {
    const s = planer();
    const raum = s.tun('raum.neu', { vorlage: 'leer' });
    const schrank = s.tun('schrank.neu', { produkt: art.id });
    s.tun('objekt.neu', { raum, art: 'schrank', schrank, x: 0, z: 0 });
    const l = stueckliste(s.projekt).posten;
    assert.ok(l.length, art.id);
    for (const x of l) { assert.ok(!x.sap || bekannt(x.sap), `${art.id}: ${x.sap}`); assert.ok(x.menge > 0 && Number.isFinite(x.menge)); assert.doesNotMatch(x.text, /[{}]|undefined|NaN/); assert.ok(x.orte.length); }
  }
  for (const e of Object.values(PLANBAR).filter(x => x.aufstellung !== 'rack' && produkt(x.id) && !SCHRANKARTEN.includes(x))) {
    const s = planer();
    const raum = s.tun('raum.neu', { vorlage: 'leer' });
    s.tun('objekt.neu', { raum, art: 'produkt', produkt: e.id, x: 0, z: 0 });
    assert.ok(stueckliste(s.projekt).posten.length, e.id);
  }
});
test('OCP Rack: je Einschub eine Zuleitung', () => {
  const s = planer();
  const raum = s.tun('raum.neu', { vorlage: 'leer' });
  const schrank = s.tun('schrank.neu', { produkt: 'ocp-rack' });
  s.tun('objekt.neu', { raum, art: 'schrank', schrank, x: 0, z: 0 });
  const { daten } = freieObjekte(s.projekt, modell.raumVon(s.projekt, raum))[0];
  const zuleitungen = stueckliste(s.projekt).bauseits.filter(x => x.gruppe === 'Stromanschlüsse').reduce((a, x) => a + x.menge, 0);
  assert.ok(daten.strom.einspeisungen > 0);
  assert.equal(zuleitungen, daten.strom.einspeisungen);
});
test('Dokumentenschublade: Artikel mit der Höhe, die im Schrank belegt ist', () => {
  for (const farbe of ['7035', '9005']) for (const tiefe of ['1000', '1200']) {
    const s = planer();
    const raum = s.tun('raum.neu', { vorlage: 'leer' });
    const schrank = s.tun('schrank.neu', { produkt: 'is1-rack', werte: { farbe, tiefe } });
    s.tun('einbau.setzen', { schrank, geraet: 'xs' });
    s.tun('objekt.neu', { raum, art: 'schrank', schrank, x: 0, z: 0 });
    const x = stueckliste(s.projekt).posten.find(q => /schublade/i.test(q.text));
    const { daten } = freieObjekte(s.projekt, modell.raumVon(s.projekt, raum))[0];
    assert.match(x.text, new RegExp(`${schubladeHe(daten.v)} HE`), `${farbe}, ${tiefe}`);
    assert.ok(x.sap, `${farbe}, ${tiefe}: Nummer`);
  }
});
test('Seitenwände: Nummern passen zum Produkt Serverraum', () => {
  for (const z of produkt('serverraum').positions.find(x => x.id === 'seitenwand').rows) assert.equal(seitenwandNummer(z.v.hoehe, z.v.tiefe, z.v.farbe), z.sap);
});
test('Gliederung: jede Sicht enthält dieselben Mengen', () => {
  const { s } = mitRaum('ki');
  s.tun('raum.neu', { vorlage: 'klein' });
  const { posten } = stueckliste(s.projekt);
  const soll = jeNummer(posten.map(x => [x.key, x.menge]));
  for (const [nach] of GLIEDERUNGEN) {
    const g = gliedern(s.projekt, posten, nach);
    assert.deepEqual(jeNummer(g.flatMap(x => x.zeilen.map(z => [z.key, z.menge]))), soll, nach);
    assert.equal(new Set(g.map(x => x.id)).size, g.length, `${nach}: Kennungen`);
  }
});
test('Kalkulation: Summe ist unabhängig von der Gliederung, Rabatte und Steuer stimmen auf den Cent', () => {
  const { s } = mitRaum('kaltgang');
  s.tun('angebot.gruppe', { gruppe: 'rack', rabatt: 12.5 });
  s.tun('angebot.artikel', { artikel: '7860208', rabatt: 7 });
  s.tun('angebot.aendern', { rabatt: 3, aufschlag: 4.5 });
  const preise = preiseFuer(s.projekt);
  const alle = GLIEDERUNGEN.map(([nach]) => kalkulieren(s.projekt, preise, { nach }).summen);
  for (const x of alle) assert.deepEqual(x, alle[0]);
  const x = alle[0];
  assert.equal(x.netto, x.zeilen + x.aufschlag - x.rabatt);
  assert.equal(x.brutto, x.netto + x.mwst);
  assert.equal(x.mwst, Math.round(x.netto * 0.19));
  assert.equal(x.marge, x.netto - x.kosten);
  // Von Hand: Liste × (1 − Rabatt), je Stück gerundet, mal Menge
  let hand = 0;
  for (const q of stueckliste(s.projekt).posten.filter(y => y.sap)) {
    const rabatt = q.sap === '7860208' ? 7 : q.gruppe === 'rack' ? 12.5 : 0;
    hand += Math.round(Math.round(preise.preise[q.sap].preis * 100) * (100 - rabatt) / 100 + 1e-7) * q.menge;
  }
  assert.equal(x.zeilen, hand);
});
test('Kalkulation: fehlende Preise sind nie 0 Euro, optionale und bauseitige Artikel zählen nicht', () => {
  const { s } = mitRaum('klein');
  const ohne = kalkulieren(s.projekt, null);
  assert.equal(ohne.summen.mitPreis, false);
  assert.equal(ohne.summen.offen, ohne.summen.artikel);
  assert.ok(ohne.gruppen.flatMap(g => g.zeilen).every(z => z.summe === null && z.einzel === null));
  const preise = preiseFuer(s.projekt);
  const vorher = kalkulieren(s.projekt, preise).summen;
  const teil = kalkulieren(s.projekt, preise).gruppen.flatMap(g => g.zeilen).filter(z => z.sap === '7782740').reduce((a, z) => a + z.summe, 0);
  assert.ok(teil > 0);
  s.tun('angebot.artikel', { artikel: '7782740', status: 'optional' });
  const danach = kalkulieren(s.projekt, preise).summen;
  assert.equal(danach.netto, vorher.netto - teil);
  assert.equal(danach.optional, teil);
  s.tun('angebot.artikel', { artikel: '7782740', status: 'bauseits' });
  assert.equal(kalkulieren(s.projekt, preise).summen.optional, 0);
  s.tun('position.neu', { name: 'Montage', menge: 1, einheit: 'pauschal', gruppe: 'leistung' });
  assert.equal(kalkulieren(s.projekt, preise).summen.offen, vorher.offen + 1);
});
test('Alternativen: eine Variante im Angebot steht daneben und nicht in der Summe', () => {
  const { s, id } = mitRaum('klein');
  const preise = preiseFuer(s.projekt);
  const vorher = kalkulieren(s.projekt, preise).summen.netto;
  const variante = s.tun('raum.kopieren', { raum: id, variante: true });
  s.tun('raum.aendern', { raum: variante, imAngebot: true });
  const k = kalkulieren(s.projekt, preise);
  assert.equal(k.alternativen.length, 1);
  assert.equal(k.alternativen[0].unterschied, 0);
  assert.equal(k.summen.netto, vorher);
});
test('Lücken: Sensoren, Karten und Montage lassen sich ergänzen und verschwinden dann', () => {
  const { s } = mitRaum('kaltgang');
  for (const x of s.projekt.schraenke) s.tun('schrank.aendern', { schrank: x.id, werte: { schloss: 'kabel' } });
  const offen = luecken(s.projekt).filter(x => x.vorschlag);
  assert.deepEqual(['sensoren', 'karten', 'leistung'].filter(id => !offen.some(x => x.id === id)), []);
  for (const x of offen) s.tun('angebot.ergaenzen', { positionen: x.vorschlag.positionen });
  assert.deepEqual(luecken(s.projekt).filter(x => x.vorschlag), []);
});
test('Angebotsdaten: überstehen Speichern und Laden, Unsinn fällt weg, Kosten lassen sich entfernen', () => {
  const { s } = mitRaum('klein');
  s.tun('angebot.artikel', { artikel: '7782740', preis: 12.5, kosten: 8, rabatt: 5, status: 'optional' });
  s.tun('angebot.text', { baustein: 'zahlung', text: 'Sofort' });
  const neu = modell.laden(JSON.parse(JSON.stringify(s.projekt)));
  assert.deepEqual(neu.angebot, s.projekt.angebot);
  const krumm = modell.laden({ ...JSON.parse(JSON.stringify(s.projekt)), angebot: { mwst: 'x', rabatt: 900, gliederung: 'quatsch', artikel: { a: { preis: 'NaN', status: 'weg' } } } });
  assert.equal(krumm.angebot.gliederung, 'raum');
  assert.ok(krumm.angebot.rabatt <= 100 && Number.isFinite(krumm.angebot.mwst));
  assert.doesNotMatch(JSON.stringify(ohneInternes(s.projekt)), /"kosten"/);
});
test('Excel: gültige Datei, Formeln statt fester Summen, keine Kosten; ohne Anmeldung keine Preisspalten', () => {
  const { s } = mitRaum('kaltgang');
  const p = s.projekt;
  const k = kalkulieren(p, preiseFuer(p));
  const lesen = u8 => Object.fromEntries(Object.entries(unzipSync(u8)).map(([n, b]) => [n, strFromU8(b)]));
  const mit = lesen(excel(p, k, true));
  const alles = Object.values(mit).join('\n');
  assert.ok(mit['[Content_Types].xml'] && mit['xl/workbook.xml'] && mit['xl/worksheets/sheet1.xml']);
  assert.match(mit['xl/worksheets/sheet1.xml'], /<f>ROUND\(/);
  assert.match(mit['xl/worksheets/sheet1.xml'], /<f>SUM/);
  assert.doesNotMatch(alles, /Kosten|Marge|undefined|NaN/);
  // Ohne einen einzigen Preis steht nirgends 0 €
  const leer = lesen(excel(p, kalkulieren(p, null), true))['xl/worksheets/sheet1.xml'];
  assert.doesNotMatch(leer.replace(/<c [^>]*><v>0<\/v><\/c>/g, ''), /<\/f><v>0<\/v>/);
  const ohne = Object.values(lesen(excel(p, kalkulieren(p, null), false))).join('\n');
  assert.doesNotMatch(ohne, /Listenpreis|Einzelpreis|Netto/);
});
test('CSV für SAP: je Artikel eine Zeile mit der ganzen Menge', () => {
  const { s } = mitRaum('kaltgang');
  const { text, artikel, ohneNummer } = sapCsv(kalkulieren(s.projekt, null, { nach: 'schrank' }));
  const zeilen = text.replace(/^﻿/, '').trim().split(/\r?\n/).slice(1).map(z => z.split(';'));
  assert.equal(zeilen.length, artikel);
  assert.deepEqual(jeNummer(zeilen.map(z => [z[0].replace(/"/g, ''), Number(z[1].replace(',', '.'))])), planerNummern(s.projekt));
  assert.ok(ohneNummer.length);
});
test('Preisliste lesen: deutsche und englische Zahlen, Kopf, SAP-Nullen, doppelte Nummern', () => {
  assert.deepEqual(['1.234,56 €', '1234.56', '1,234.56', '1.234', '12,5', 'abc', ''].map(preisLesen), [1234.56, 1234.56, 1234.56, 1234, 12.5, null, null]);
  const l = listeLesen('Material;Bezeichnung;Einkaufspreis;Listenpreis\r\n000000506790200;"Satz; groß";10,00;25,50\r\n7782740;x;;4\r\n7782740;x;;5\r\nohne;x;;\r\n');
  assert.deepEqual(l.preise, [{ sap: '506790200', preis: 25.5, kosten: 10 }, { sap: '7782740', preis: 4 }]);
  assert.equal(l.fehler.length, 2);
  assert.throws(() => listeLesen('Name;Farbe\na;b'), /Artikelnummer/);
  assert.deepEqual(listePruefen(l.preise), { 506790200: { preis: 25.5, kosten: 10 }, 7782740: { preis: 4 } });
  assert.throws(() => listePruefen([{ sap: '1234', preis: -1 }]));
  assert.deepEqual(preiseAusProdukt({ positions: [{ rows: [{ sap: 'B50{breite.nr}', price: 5 }, { sap: '123456', price: 7 }, { sap: '123457', price: null }] }] }), { 123456: { preis: 7 } });
});
test('Anfrage: der Server rechnet aus den Positionen dieselben Artikel', () => {
  for (const vorlage of ['klein', 'kaltgang', 'ki']) {
    const { s } = mitRaum(vorlage);
    const a = anfrageDaten(s.projekt, kalkulieren(s.projekt, preiseFuer(s.projekt)));
    assert.deepEqual([a.dazu, a.ohne], [[], []], vorlage);
    assert.deepEqual(jeNummer(a.positionen.flatMap(x => evaluate(produkt(x.produkt), x.werte).bom.lines.map(b => [b.sap, b.qty * x.menge]))), planerNummern(s.projekt));
    assert.doesNotMatch(JSON.stringify(a.positionen.map(({ raum, ...x }) => x)), /preis|kosten/);
  }
});
test('Preise auf dem Server: nur nach Anmeldung, Liste laden und entfernen', async () => {
  const srv = await server();
  try {
    const { ersterZugang } = await import('../server/konten.js');
    const fremd = browser(srv.basis);
    assert.equal((await fremd.get('/api/planer/preise')).status, 401);
    const b = browser(srv.basis);
    await adminAnlegen(b, (await ersterZugang()).split('einladung=')[1]);
    const leer = await b.get('/api/planer/preise');
    assert.equal(leer.status, 200);
    assert.equal(leer.j.liste, null);
    const neu = await b.put('/api/planer/preise', { name: 'Test', stand: '2026-12-01', preise: [{ sap: '7782740', preis: 4.2, kosten: 3 }] });
    assert.equal(neu.status, 200);
    const da = (await b.get('/api/planer/preise')).j;
    assert.deepEqual(da.preise['7782740'], { preis: 4.2, kosten: 3 });
    assert.equal(da.darfAendern, true);
    assert.equal((await fremd.put('/api/planer/preise', { preise: [] })).status, 401);
    assert.equal((await b.del('/api/planer/preise')).status, 200);
    assert.equal((await b.get('/api/planer/preise')).j.liste, null);
  } finally { await srv.ende(); }
});
test('Gruppen: jeder Posten gehört zu einer bekannten Produktgruppe', () => {
  const { s } = mitRaum('gross');
  const ids = new Set(GRUPPEN.map(([id]) => id));
  assert.ok(stueckliste(s.projekt).posten.every(x => ids.has(x.gruppe)));
});
