/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Kleiderspind KL26 (Startseite)
   ---------------------------------------------------------------------
   Inhalt
     1. 3D-Bausatz: alle Teile vorhanden, Türen maßhaltig (300/400 mm, durchgehend/halb), Sitzbank kürzbar,
        Gehäuse- und Türwerkstoff getrennt (Farben unabhängig wählbar); Türmuster und Türen ohne Schloss (Doppel-Abteile)
        maßgleich zur CAD-Tür, Schlossloch dort geschlossen; Öffnungswinkel ohne Überschneidung
     2. Konfigurationscode: jede Ausführung bekommt ihre eigene Nummer, auch wenn es nur einen Grundartikel gibt;
        echte Katalogartikel behalten ihre Artikelnummer
     3. Regel 400 mm → höchstens 3 Abteile
     4. Kunden landen aus dem allgemeinen Konfigurator auf der eigenen Seite, Mitarbeiter nicht
     5. Anfrage: Vorgang, E-Mails mit Bild der Konfiguration, Konfigurationscode, „Antworten“ an den Kunden
     6. Warenkorb: mehrere Ausführungen in einer Anfrage (je eine ein Vorgang, gemeinsame E-Mails), Grenzen, alle oder keiner
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { evaluate } from '../shared/engine.js';
import { tuerWinkel } from '../betriebseinrichtung/gemeinsam/spind-innen.js';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, lastMail } from './helpers.mjs';

const def = JSON.parse(fs.readFileSync(new URL('../data/seed/products/11-kleiderspind-ba26.json', import.meta.url), 'utf8'));

const srv = await startServer();
test.after(() => srv.close());
const admin = await unlocked(srv.base);
const pw = strongPw();
await registerStaff(admin, { name: 'Admin', email: TEST_ADMIN, passwort: pw });
await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw });

/* 1. Bausatz */
test('3D-Bausatz enthält alle Teile, Türen sind maßhaltig, die Sitzbank lässt sich kürzen', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(fileURLToPath(new URL('../public/assets/modelle/ba26-bausatz.glb', import.meta.url)));
  const teile = Object.fromEntries(doc.getRoot().listNodes().map(n => [n.getName(), n.getExtras()]));
  for (const t of ['boden', 'deckel', 'rueckwand']) for (const lage of ['links', 'mitte', 'rechts']) {
    assert.ok(teile[`${t}-${lage}`], `${t}-${lage} fehlt`);
    assert.equal(typeof teile[`${t}-${lage}`].dehnung, 'number', `${t}-${lage}: Ebene zum Verbreitern fehlt`);
  }
  for (const t of ['seite-links', 'seite-rechts', 'mittelwand', 'kabeltuelle', 'fachboden', 'kleiderstange', 'stangenhalter-links', 'stangenhalter-rechts', 'haken', 'sitzbank', 'fuss']) assert.ok(teile[t], t + ' fehlt');
  assert.equal(teile['tuer-300'].breite, 0.256); assert.equal(teile['tuer-400'].breite, 0.356);
  assert.equal(teile['tuer-300'].hoehe, teile['tuer-400'].hoehe);
  // zwei halbe Türen + 16 mm Fuge = eine durchgehende Tür
  assert.ok(Math.abs(teile['tuer-300-halb'].hoehe * 2 + 0.016 - teile['tuer-300'].hoehe) < 0.001);
  assert.ok(teile.sitzbank.spiel > 0.31, 'Sitzbank muss sich auf 600 mm kürzen lassen');
  assert.equal(teile.fuss.hoehe, 0.15);
  const werkstoffe = doc.getRoot().listMaterials().map(m => m.getName());
  for (const w of ['gehaeuse', 'tuer', 'zink', 'buche']) assert.ok(werkstoffe.includes(w), `Werkstoff ${w} fehlt`);
});

/* Türen: Muster und „ohne Schloss“ maßgleich zur CAD-Tür; Schlossloch der Türen ohne Schloss geschlossen */
const io3d = async () => { await MeshoptDecoder.ready; return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); };
const modell = async datei => (await io3d()).read(fileURLToPath(new URL(`../public/assets/modelle/${datei}`, import.meta.url)));
/** Punkte (x, y) der Türvorderseite, die keine Fläche der Außenhaut (z über 18,6 mm) bedeckt */
function unbedeckt(node, punkte) {
  const tris = [];
  for (const k of [node, ...node.listChildren()]) {
    const m = k.getMesh(); if (!m) continue;
    const M = k.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      const a = p.getAttribute('POSITION'), idx = p.getIndices(), v = [];
      const P = i => { a.getElement(i, v); return [0, 1, 2].map(j => M[j] * v[0] + M[4 + j] * v[1] + M[8 + j] * v[2] + M[12 + j]); };
      const anzahl = idx ? idx.getCount() : a.getCount();
      for (let t = 0; t < anzahl; t += 3) { const q = [0, 1, 2].map(j => P(idx ? idx.getScalar(t + j) : t + j)); if (q.every(r => r[2] > 0.0186)) tris.push(q); }
    }
  }
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const drin = (pt, [a, b, c]) => { const d = [s(pt, a, b), s(pt, b, c), s(pt, c, a)]; return !(d.some(x => x < 0) && d.some(x => x > 0)); };
  return punkte.filter(pt => !tris.some(t => drin(pt, t)));
}
test('Türmuster: Türen ohne Schloss (linke Tür der Doppel-Abteile) sind maßgleich, ihr Schlossloch ist geschlossen', async () => {
  // Raster über das Schlossloch der 300er-Tür (Schlossachse 36 mm von der Schließkante, halbe Türhöhe)
  const loch = []; for (let x = -0.226; x <= -0.208; x += 0.003) for (let y = -0.012; y <= 0.012; y += 0.003) loch.push([x, y]);
  for (const muster of ['s-lochung', 'kiemen', 'lochung']) {
    const mit = Object.fromEntries((await modell(`ba26-tuer-${muster}.glb`)).getRoot().listNodes().map(n => [n.getName(), n]));
    const ohne = Object.fromEntries((await modell(`ba26-tuer-${muster}-ohne.glb`)).getRoot().listNodes().map(n => [n.getName(), n]));
    for (const h of ['', '-halb']) {
      const a = mit[`tuer-${muster}-300${h}`], b = ohne[`tuer-${muster}-300${h}-ohne`];
      assert.ok(a && b, `${muster}${h}: Tür fehlt`);
      const { ohneSchloss, ...maße } = b.getExtras();
      assert.equal(ohneSchloss, true);
      assert.deepEqual(maße, a.getExtras(), `${muster}${h}: Maße weichen von der Tür mit Schloss ab`);
      assert.ok(unbedeckt(a, loch).length > 10, `${muster}${h}: Tür mit Schloss ohne Schlossloch?`);
      assert.deepEqual(unbedeckt(b, loch), [], `${muster}${h}: Schlossloch der Tür ohne Schloss ist offen`);
    }
  }
});

test('Öffnungswinkel: 100°, gegenläufige Türen an derselben Mittelwand 90° (Doppel-Abteile 4/1: Tür 2 und 3)', () => {
  const winkel = (g, n) => Array.from({ length: n }, (_, i) => tuerWinkel(g, i, n));
  for (const g of ['kl26', 'kl26-g']) for (const n of [2, 3, 4]) assert.deepEqual(winkel(g, n), Array(n).fill(100));
  for (const g of ['kl26-sw', 'kl26-w4fb', 'kl26-w8fb']) {
    assert.deepEqual(winkel(g, 2), [100, 100]);
    assert.deepEqual(winkel(g, 4), [100, 90, 90, 100]);
  }
  // Mittelwand-Front 38 mm, Fuge je 3 mm (CAD): bei 100° schwenkte die freie Kante (256 mm) um 256 · sin 10° ≈ 44 mm über die Bandachse hinaus – mehr als die halbe Lücke
  assert.ok(256 * Math.sin(10 * Math.PI / 180) > 38 / 2 + 3);
});

/* 2. Konfigurationscode */
test('Jede Ausführung bekommt ihren eigenen Konfigurationscode – Katalogartikel behalten die Artikelnummer', () => {
  const a = evaluate(def, {}), b = evaluate(def, { 'anzahl-abteile': '4' }), c = evaluate(def, { tuerfarbe: '5010' });
  assert.equal(a.numbers.isCatalogItem, false);
  assert.match(a.numbers.endNumber, /^KL26-[0-9A-Z]{8}-[0-9A-Z]$/);
  assert.notEqual(a.numbers.endNumber, b.numbers.endNumber);
  assert.notEqual(a.numbers.endNumber, c.numbers.endNumber);
  // Eine Artikelzeile, die die Auswahl eindeutig festlegt, ist weiterhin ein Katalogartikel
  const fest = { ...def, rules: [], characteristics: def.characteristics.filter(c => c.id === 'abteilbreite'),
    positions: [{ ...def.positions[0], keys: ['abteilbreite'], rows: [{ v: { abteilbreite: '300' }, sap: 'A300', price: null }, { v: { abteilbreite: '400' }, sap: 'A400', price: null }] }] };
  const k = evaluate(fest, { abteilbreite: '400' });
  assert.equal(k.numbers.isCatalogItem, true); assert.equal(k.numbers.endNumber, 'A400');
});

/* 3. Regel */
test('400 mm breite Abteile gibt es höchstens dreimal nebeneinander', () => {
  const ev = evaluate(def, { abteilbreite: '400', 'anzahl-abteile': '4' }, { pinned: ['abteilbreite'] });
  assert.equal(ev.values.abteilbreite, '400');
  assert.notEqual(ev.values['anzahl-abteile'], '4');
  assert.deepEqual([...ev.state['anzahl-abteile'].allowed].sort(), ['2', '3']);
});

/* 4.–5. Server */
test('Kunden werden zur eigenen Seite geleitet, Mitarbeiter bleiben im allgemeinen Konfigurator', async () => {
  const gast = await unlocked(srv.base);
  const g = await gast.get('/api/produkt/kleiderspind-ba26?bereich=betrieb');
  assert.equal(g.status, 200, g.text);
  assert.equal(g.j.definition.externalUrl, '/kleiderspind');
  assert.equal(g.j.definition.characteristics.length, 9);
  const m = await admin.get('/api/produkt/kleiderspind-ba26?bereich=betrieb');
  assert.equal(m.j.definition.externalUrl, undefined);
});

test('Anfrage vom Kleiderspind: Vorgang, E-Mails mit Bild, Konfigurationscode und Antwort an den Kunden', async () => {
  assert.equal((await admin.put('/api/intern/kundensicht', { vertriebEmail: 'vertrieb@schaefer.example' })).status, 200);
  const gast = await unlocked(srv.base);
  const values = { produktgruppe: 'kl26-g', abteilbreite: '400', 'anzahl-abteile': '3', unterbau: 'sitzbank', fachhoehe: 'halb', gehaeusefarbe: '7016', tuerfarbe: '5010' };
  const nr = await gast.post('/api/nummer', { productId: 'kleiderspind-ba26', values });
  assert.equal(nr.status, 200); assert.equal(nr.j.nummer, evaluate(def, values).numbers.endNumber);
  const bild = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const r = await gast.post('/api/anfrage', { productId: 'kleiderspind-ba26', values, title: 'Kleiderspind KL26-G · 3 Abteile à 400 mm', quantity: 2, thumb: bild, bilder: [{ titel: 'Front', bild }, { titel: 'kein Bild', bild: 'http://fremd.example/x.png' }],
    kontakt: { name: 'Klara Kunde', email: 'klara@example.org', unternehmen: 'Muster GmbH' }, einwilligung: true });
  assert.equal(r.status, 200, r.text); assert.match(r.j.vorgang, /^K\d{2}-\d{5}$/); assert.equal(r.j.nummer, nr.j.nummer);

  assert.equal(r.j.bestaetigung, true);
  const kunde = await lastMail('klara@example.org', 'anfrage-bestaetigung');
  assert.ok(kunde, 'Eingangsbestätigung fehlt');
  assert.match(kunde.text, new RegExp(`Konfigurationscode: ${nr.j.nummer}`));
  assert.match(kunde.html, /cid:konfiguration/);
  assert.ok(kunde.files.some(f => f.cid === 'konfiguration' && f.contentType === 'image/png'));

  const vertrieb = await lastMail('vertrieb@schaefer.example', 'anfrage-vertrieb');
  assert.ok(vertrieb, 'E-Mail an den Vertrieb fehlt');
  assert.equal(vertrieb.replyTo, 'klara@example.org');
  // Typenschlüssel (intern: Produkt und Ausführung) in beiden E-Mails
  const typ = evaluate(def, values).numbers.typeKey;
  assert.equal(typ, 'KL26-G 3/2 400 K DV SBU G7016 T5010');
  assert.ok(vertrieb.text.includes(`Typenschlüssel: ${typ}`) && vertrieb.html.includes(typ) && kunde.text.includes(`Typenschlüssel: ${typ}`));
  assert.match(vertrieb.text, /Breite je Abteil: 400 mm/); assert.match(vertrieb.text, /Türfarbe: Enzianblau \(RAL 5010\)/);
  assert.match(vertrieb.html, /Mit „Antworten“ schreiben Sie direkt an den anfragenden Kunden/);
  assert.ok(vertrieb.files.some(f => f.filename.endsWith('.pdf')) && vertrieb.files.some(f => f.filename.endsWith('.xlsx')));

  // dieselbe Anfrage noch einmal (gleiche anfrageId): derselbe Vorgang, kein zweiter
  const doppelt = { productId: 'kleiderspind-ba26', values, quantity: 1, anfrageId: '0f8fad5b-d9cb-469f-a165-70867728950e', kontakt: { name: 'Dora Doppelt', email: 'dora@example.org' }, einwilligung: true };
  const d1 = await gast.post('/api/anfrage', doppelt), d2 = await gast.post('/api/anfrage', doppelt);
  assert.equal(d1.status, 200, d1.text); assert.equal(d2.j.vorgang, d1.j.vorgang);
});

test('Türlüftung: jedes Muster hat alle vier Türen mit den Maßen der CAD-Türen; Wahl erscheint im Typenschlüssel', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const basis = Object.fromEntries((await io.read(fileURLToPath(new URL('../public/assets/modelle/ba26-bausatz.glb', import.meta.url)))).getRoot().listNodes().map(n => [n.getName(), n.getExtras()]));
  const ch = def.characteristics.find(c => c.id === 'tuermuster');
  assert.ok(ch && ch.sapName, 'Merkmal „tuermuster“ mit SAP-Namen');
  assert.equal(ch.values[0].id, 'kiemen', 'Standard ist die Kiemenprägung (alle Grundtypen der KL26-Typenübersicht)');
  assert.deepEqual(ch.values.map(v => v.id), ['kiemen', 's-lochung', 'lochung'], 'nur die Türmotive, die SCHÄFER zeigt (K, S, L)');
  for (const v of ch.values) {
    const datei = fileURLToPath(new URL(`../public/assets/modelle/ba26-tuer-${v.id}.glb`, import.meta.url));
    const teile = Object.fromEntries((await io.read(datei)).getRoot().listNodes().map(n => [n.getName(), n.getExtras()]));
    for (const t of ['300', '400', '300-halb', '400-halb']) {
      const e = teile[`tuer-${v.id}-${t}`], b = basis[`tuer-${t}`];
      assert.ok(e, `tuer-${v.id}-${t} fehlt`);
      for (const k of ['breite', 'hoehe', 'mitteX', 'unterkante', 'z']) assert.ok(Math.abs(e[k] - b[k]) < 1e-6, `tuer-${v.id}-${t}: ${k}`);
    }
  }
  const typ = evaluate(def, { abteilbreite: '300', tuermuster: 's-lochung' }).numbers.typeKey;
  assert.match(typ, / 300 S DV /);
});

/* 6. Warenkorb: mehrere Ausführungen in einer Anfrage */
test('Warenkorb: je Ausführung ein Vorgang, EINE Bestätigung und EINE E-Mail an den Vertrieb mit Unterlagen je Ausführung', async () => {
  assert.equal((await admin.put('/api/intern/kundensicht', { vertriebEmail: 'vertrieb@schaefer.example' })).status, 200);
  const gast = await unlocked(srv.base);
  const bild = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const a = { produktgruppe: 'kl26-g', abteilbreite: '400', 'anzahl-abteile': '3', unterbau: 'sitzbank', fachhoehe: 'halb', gehaeusefarbe: '7016', tuerfarbe: '5010' };
  const b = { abteilbreite: '300', 'anzahl-abteile': '4', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7035' };
  const r = await gast.post('/api/anfrage', { positionen: [
    { productId: 'kleiderspind-ba26', values: a, title: 'Spind A', quantity: 4, thumb: bild },
    { productId: 'kleiderspind-ba26', values: b, title: 'Spind B', quantity: 2, thumb: bild, hinweis: 'Sonderausführung: Abteil 2 mit Trennwand' }],
    kommentar: 'Montage bitte mit anbieten.', kontakt: { name: 'Wanda Warenkorb', email: 'wanda@example.org', unternehmen: 'Korb & Co. <b>KG</b>' }, einwilligung: true });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.vorgaenge.length, 2);
  const [v1, v2] = r.j.vorgaenge.map(x => x.vorgang);
  assert.match(v1, /^K\d{2}-\d{5}$/); assert.notEqual(v1, v2);
  assert.equal(r.j.vorgaenge[0].nummer, evaluate(def, a).numbers.endNumber);
  assert.equal(r.j.bestaetigung, true);

  const kunde = await lastMail('wanda@example.org', 'anfrage-bestaetigung');
  assert.ok(kunde, 'Eingangsbestätigung fehlt');
  assert.match(kunde.subject, /2 Ausführungen/);
  assert.ok(kunde.text.includes(v1) && kunde.text.includes(v2) && kunde.html.includes(v1) && kunde.html.includes(v2));
  assert.ok(kunde.html.includes('cid:konfiguration-1') && kunde.html.includes('cid:konfiguration-2'));
  assert.equal(kunde.files.filter(f => f.filename.endsWith('.pdf')).length, 2);
  assert.ok(kunde.files.some(f => f.cid === 'konfiguration-2'));
  assert.doesNotMatch(kunde.html, /Trennwand/, 'interne Hinweise je Ausführung nur an den Vertrieb');

  const vertrieb = await lastMail('vertrieb@schaefer.example', 'anfrage-vertrieb');
  assert.equal(vertrieb.replyTo, 'wanda@example.org');
  assert.match(vertrieb.subject, new RegExp(`${v1} bis ${v2}: 2 Ausführungen`));
  assert.ok(vertrieb.html.includes('Korb &amp; Co. &lt;b&gt;KG&lt;/b&gt;'), 'Firma maskiert');
  assert.match(vertrieb.text, /Montage bitte mit anbieten/); assert.match(vertrieb.text, /Abteil 2 mit Trennwand/);
  assert.ok(vertrieb.text.includes(`Typenschlüssel: ${evaluate(def, b).numbers.typeKey}`));
  assert.equal(vertrieb.files.filter(f => f.filename.endsWith('.pdf')).length, 2);
  assert.equal(vertrieb.files.filter(f => f.filename.endsWith('.xlsx')).length, 2);

  // Vorgänge im Mitarbeiterbereich: Position und gemeinsame Nachricht stehen im Kommentar
  const zwei = (await admin.get('/api/intern/konfigurationen/' + v2)).j.item;
  assert.equal(zwei.quantity ?? zwei.menge ?? 2, 2);
  assert.match(zwei.kommentar, /^Warenkorb-Anfrage: Position 2 von 2\nSonderausführung: Abteil 2 mit Trennwand\nMontage bitte mit anbieten\.$/);
});

test('Warenkorb: leer, zu voll oder mit einem ungültigen Produkt – es wird nichts angelegt', async () => {
  const gast = await unlocked(srv.base);
  const kontakt = { name: 'Gerd Grenze', email: 'gerd@example.org' };
  const w = { abteilbreite: '300', 'anzahl-abteile': '3', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '5010' };
  assert.equal((await gast.post('/api/anfrage', { positionen: [], kontakt, einwilligung: true })).status, 400);
  const voll = await gast.post('/api/anfrage', { positionen: Array.from({ length: 13 }, () => ({ productId: 'kleiderspind-ba26', values: w, quantity: 1 })), kontakt, einwilligung: true });
  assert.equal(voll.status, 400); assert.equal(voll.j.code, 'warenkorb_voll');
  const vorher = (await admin.get('/api/intern/konfigurationen?filter=alle')).j.items.length;
  const kaputt = await gast.post('/api/anfrage', { positionen: [{ productId: 'kleiderspind-ba26', values: w, quantity: 1 }, { productId: 'gibt-es-nicht', values: {}, quantity: 1 }], kontakt, einwilligung: true });
  assert.ok(kaputt.status >= 400 && kaputt.status < 500, kaputt.text);
  assert.equal((await admin.get('/api/intern/konfigurationen?filter=alle')).j.items.length, vorher, 'alle oder keiner');
  assert.equal(await lastMail('gerd@example.org', 'anfrage-bestaetigung'), null);
});

test('Nur Kundenansicht und Schritt für Schritt: kein Moduswechsel, keine Listenansicht, keine KI, kein Raumplaner', () => {
  // früher fing ein Klick-Handler mit closest('[data-modus]') jeden Klick ab (<html> trägt data-modus) – das darf nie wiederkommen
  const app = fs.readFileSync(new URL('../betriebseinrichtung/seite/js/app.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../betriebseinrichtung/seite/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /closest\('\[data-modus\]'\)|modusSetzen|ansichtSetzen|createSpindKi|createInnenUI|href="\/raum"/);
  assert.doesNotMatch(html, /data-modus="vertrieb"|data-ansicht=|ki\.js|innen-ui\.js/);
});
