/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Anordnung im Konfigurator (direkt in der Kundenansicht bearbeitet)
   ---------------------------------------------------------------------
   Inhalt
     1. Bereinigen: nur bekannte Felder, begrenzte Texte, Bilder nur von eigenen Adressen, Leeres entfällt
     2. Reihenfolge: Wunsch über Grundreihenfolge, Neues bleibt bei seinen Nachbarn
     3. Schlüssel einer Option: einfache Auswahl, Schalter, verschachtelte Auswahl (PDU)
     4. Planung: Abschnitte, Gruppen (Hauptbereich / „Weitere Optionen“, eigene Hinweise), Optionen
        – Ausgeblendetes fehlt für Kunden, bleibt im Bearbeiten-Modus; die gewählte Option verschwindet nie
     5. Server: Entwurf speichern bereinigt die Anordnung, Veröffentlichen liefert sie an den Konfigurator,
        der ANTEROS-Abgleich erhält sie; ohne Recht „produkte“ kein Speichern
     6. Betriebseinrichtung: dieselbe Anordnung für ein Produkt des Konfigurators Betriebseinrichtung (Bereich „betrieb“) –
        Entwurf, Veröffentlichen, Produktbild in der Produktübersicht
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anordnungBereinigen, ordne, optionSchluessel, planAbschnitte, planGruppen, planOptionen, bildErlaubt } from '../shared/anordnung.js';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

/* ---------- 1. Bereinigen ---------- */
test('Bereinigen: Unbekanntes, Leeres und fremde Bilder fallen weg; Texte sind begrenzt', () => {
  const a = anordnungBereinigen({
    v: 7, boese: '<script>', reihenfolge: ['size', 'size', 42, '', 'model'],
    abschnitte: {
      size: { titel: '  Maße  ', aus: 'ja', extra: 1, reihenfolge: ['Breite', 'b:h1', 'b:fehlt'],
        gruppen: { Breite: { titel: 'B'.repeat(300), mehr: false, hinweis: 'x', optionen: { 'width=800': { titel: 'Breit', bild: 'https://fremd.example/x.png', aus: true }, 'width=700': { bild: '/media/abc_123/bild' }, leer: {} } }, Leer: {} },
        bausteine: { h1: { titel: 'Hinweis', text: 'Zeile 1\nZeile 2' }, 'UNGÜLTIG!': { text: 'x' }, h2: {} } },
      model: {}, __proto__: { titel: 'x' },
    },
  });
  assert.equal(a.v, 1); assert.equal(a.boese, undefined);
  assert.deepEqual(a.reihenfolge, ['size', 'model']);
  assert.deepEqual(Object.keys(a.abschnitte), ['size'], 'leere Abschnitte entfallen');
  const s = a.abschnitte.size;
  assert.equal(s.titel, 'Maße'); assert.equal(s.aus, undefined, 'nur echtes true blendet aus'); assert.equal(s.extra, undefined);
  assert.deepEqual(s.reihenfolge, ['Breite', 'b:h1'], 'Platz eines Hinweises, den es nicht gibt, entfällt');
  assert.equal(s.gruppen.Breite.titel.length, 90); assert.equal(s.gruppen.Breite.mehr, false, 'ausdrücklich „nicht unter Weitere Optionen“ bleibt');
  assert.deepEqual(s.gruppen.Breite.optionen, { 'width=800': { titel: 'Breit', aus: true }, 'width=700': { bild: '/media/abc_123/bild' } });
  assert.equal(s.gruppen.Leer, undefined);
  assert.deepEqual(s.bausteine, { h1: { titel: 'Hinweis', text: 'Zeile 1\nZeile 2' } });
  assert.equal(anordnungBereinigen({ v: 1, abschnitte: { x: { titel: '' } } }), null, 'nichts übrig = keine Anordnung');
  assert.equal(anordnungBereinigen('kaputt'), null); assert.equal(anordnungBereinigen(null), null);
  for (const ok of ['/media/a-B_9/bild', '/rack/assets/options/is1/9005/roof-entry.webp', '/assets/img/fotos/x.jpg']) assert.ok(bildErlaubt(ok), ok);
  for (const nein of ['//fremd.example/x.png', 'javascript:alert(1)', '/media/a/web', '/assets/../intern/x', 'data:image/png;base64,AAAA', '/api/intern/x']) assert.ok(!bildErlaubt(nein), nein);
});

/* ---------- 2. Reihenfolge ---------- */
test('Reihenfolge: Wunsch gilt, Neues bleibt hinter seinem Vorgänger, Entfallenes verschwindet', () => {
  assert.deepEqual(ordne(['a', 'b', 'c'], undefined), ['a', 'b', 'c']);
  assert.deepEqual(ordne(['a', 'b', 'c'], ['c', 'a', 'b']), ['c', 'a', 'b']);
  assert.deepEqual(ordne(['a', 'b', 'neu', 'c'], ['c', 'b', 'a']), ['c', 'b', 'neu', 'a'], 'neu folgt b wie im Katalog');
  assert.deepEqual(ordne(['neu', 'a', 'b'], ['b', 'a']), ['neu', 'b', 'a'], 'ohne Vorgänger ganz nach vorn');
  assert.deepEqual(ordne(['a', 'c'], ['c', 'weg', 'a', 'c']), ['c', 'a']);
});

/* ---------- 3. Schlüssel ---------- */
test('Schlüssel einer Option sind stabil – unabhängig vom übrigen Zustand', () => {
  assert.deepEqual(optionSchluessel([{ patch: { width: 600 } }, { patch: { width: 800 } }]), ['width=600', 'width=800']);
  assert.deepEqual(optionSchluessel([{ patch: { width: 800 } }]), ['width=800'], 'auch wenn nur eine Option übrig ist');
  assert.deepEqual(optionSchluessel([{ patch: { doorFront: 'glass', doorRear: 'steel' } }]), ['doorFront=glass|doorRear=steel']);
  assert.deepEqual(optionSchluessel([{ patch: { backCoolerIVU: true }, schalter: true }]), ['backCoolerIVU']);
  assert.deepEqual(optionSchluessel([{ patch: { backCoolerIVU: false }, schalter: true }]), ['backCoolerIVU'], 'Schalter: der Wert wechselt mit dem Zustand');
  // Monitoring setzt Sensoren mit – der Schlüssel hängt nur an der einfachen Angabe
  assert.deepEqual(optionSchluessel([{ patch: { rms: 'none', sensors: {} } }, { patch: { rms: 'rms421', sensors: { temp: 2, door: 2 } } }]), ['rms=none', 'rms=rms421']);
  // PDU-Klasse: verschachtelt, nur das unterscheidende Feld zählt – egal, wie viele PDUs gerade gewählt sind
  const pdu = count => optionSchluessel(['none', 'A', 'B'].map(cls => ({ patch: { pdu: { cls, count, id: null } } })));
  assert.deepEqual(pdu(1), ['pdu.cls=none', 'pdu.cls=A', 'pdu.cls=B']); assert.deepEqual(pdu(2), pdu(1));
  assert.deepEqual(optionSchluessel([{ patch: { a: 1 } }, { patch: { a: 1 } }]), ['a=1', 'a=1#2'], 'doppelte bleiben unterscheidbar');
});

/* ---------- 4. Planung ---------- */
test('Abschnitte: Reihenfolge und Ausblenden; im Bearbeiten-Modus bleibt alles sichtbar', () => {
  const a = { reihenfolge: ['size', 'model', 'fit', 'acc'], abschnitte: { fit: { aus: true } } }, ids = ['model', 'size', 'fit', 'acc'];
  assert.deepEqual(planAbschnitte(a, ids).map(x => x.id), ['size', 'model', 'acc']);
  assert.deepEqual(planAbschnitte(a, ids, true), [{ id: 'size', aus: false }, { id: 'model', aus: false }, { id: 'fit', aus: true }, { id: 'acc', aus: false }]);
  // Ein später hinzugekommener Abschnitt (eigene Merkmale) steht hinter seinem Vorgänger aus der Grundreihenfolge
  assert.deepEqual(planAbschnitte(a, [...ids, 'custom-x']).map(x => x.id), ['size', 'model', 'acc', 'custom-x']);
  assert.deepEqual(planAbschnitte(null, ids).map(x => x.id), ids);
  assert.equal(planAbschnitte({ abschnitte: { a: { aus: true }, b: { aus: true } } }, ['a', 'b']).length, 2, 'alles ausgeblendet = wieder alles');
});

test('Gruppen: Hauptbereich und „Weitere Optionen“, eigene Hinweise, Ausblenden', () => {
  const grund = [{ key: 'Breite', mehr: false }, { key: 'Höhe', mehr: false }, { key: 'Farbe', mehr: false }, { key: 'ebene', mehr: true }];
  const leer = planGruppen(undefined, grund);
  assert.deepEqual(leer.haupt.map(g => g.key), ['Breite', 'Höhe', 'Farbe']); assert.deepEqual(leer.mehr.map(g => g.key), ['ebene']);
  const A = { reihenfolge: ['Farbe', 'b:h1', 'Breite', 'ebene', 'Höhe'], gruppen: { Höhe: { mehr: true, titel: 'Bauhöhe' }, ebene: { mehr: false, hinweis: 'Für Fachleute' }, Breite: { aus: true } }, bausteine: { h1: { titel: 'Tipp', text: 'Text' }, h2: { text: 'ohne Platz' } } };
  const p = planGruppen(A, grund);
  assert.deepEqual(p.haupt.map(g => g.key), ['Farbe', 'b:h1', 'b:h2', 'ebene'], 'Breite ist ausgeblendet; Hinweis ohne Platz steht am Ende des Hauptbereichs');
  assert.deepEqual(p.haupt.find(g => g.key === 'b:h1').baustein, { id: 'h1', titel: 'Tipp', text: 'Text' });
  assert.equal(p.haupt.find(g => g.key === 'ebene').hinweis, 'Für Fachleute');
  assert.deepEqual(p.mehr.map(g => [g.key, g.titel, g.grundMehr]), [['Höhe', 'Bauhöhe', false]]);
  const edit = planGruppen(A, grund, true);
  assert.ok(edit.haupt.find(g => g.key === 'Breite').aus, 'im Bearbeiten-Modus sichtbar und gekennzeichnet');
});

test('Optionen: Reihenfolge, Bezeichnung, Bild; die gewählte Option verschwindet für Kunden nie', () => {
  const G = { reihenfolge: ['he=47', 'he=25'], optionen: { 'he=25': { aus: true }, 'he=43': { aus: true, titel: 'Klassiker' }, 'he=47': { bild: '/media/x/bild', text: 'Beschreibung' } } };
  const opts = gew => ['25', '43', '47'].map(h => ({ key: 'he=' + h, gewaehlt: h === gew }));
  assert.deepEqual(planOptionen(G, opts('47')), [{ key: 'he=47', titel: '', bild: '/media/x/bild', text: 'Beschreibung', aus: false }]);
  assert.deepEqual(planOptionen(G, opts('43')).map(o => [o.key, o.titel]), [['he=47', ''], ['he=43', 'Klassiker']], 'gewählt und ausgeblendet: bleibt sichtbar');
  assert.deepEqual(planOptionen(G, opts('47'), true).map(o => [o.key, o.aus]), [['he=47', false], ['he=25', true], ['he=43', true]]);
  const alle = { optionen: { a: { aus: true }, b: { aus: true } } };
  assert.equal(planOptionen(alle, [{ key: 'a' }, { key: 'b' }]).length, 2, 'alles ausgeblendet = wieder alles');
  assert.deepEqual(planOptionen(undefined, [{ key: 'a' }, { key: 'b' }]).map(o => o.key), ['a', 'b']);
});

/* ---------- 5. Server ---------- */
const fx = f => fs.readFileSync(fileURLToPath(new URL(`../data/seed/anteros/${f}`, import.meta.url)));
const srv = await startServer();
test.after(() => srv.close());
const admin = await unlocked(srv.base), pw = strongPw(), RACK = { headers: { 'X-Bereich': 'rack' } }, ID = 'rack-is1-anteros';
await registerStaff(admin, { name: 'Anordnung Verwaltung', email: TEST_ADMIN, passwort: pw });
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const produkt = async c => (await c.get('/api/katalog', RACK)).j.items?.find(p => p.id === ID);

test('Entwurf speichern bereinigt die Anordnung; nach dem Veröffentlichen sieht sie der Konfigurator', async () => {
  const r = (await admin.get(`/api/intern/produkte/${ID}`, RACK)).j;
  assert.ok(r.definition, 'Startprodukt aus den ANTEROS-Daten ist da');
  const anordnung = { v: 1, hack: true, reihenfolge: ['size', 'model'], abschnitte: { size: { titel: 'Maße zuerst', gruppen: { Höhe: { optionen: { 'he=25': { aus: true, bild: 'https://fremd.example/x.png' } } } }, bausteine: { h1: { text: 'Gut zu wissen' } }, reihenfolge: ['Höhe', 'b:h1'] } } };
  const s = await admin.put(`/api/intern/produkte/${ID}`, { definition: { ...r.definition, anordnung }, expectedRevision: r.revision }, RACK);
  assert.equal(s.status, 200, s.text);
  const e = (await admin.get(`/api/intern/produkte/${ID}`, RACK)).j;
  assert.equal(e.definition._draft, true);
  assert.deepEqual(e.definition.anordnung, { v: 1, reihenfolge: ['size', 'model'], abschnitte: { size: { titel: 'Maße zuerst', reihenfolge: ['Höhe', 'b:h1'], gruppen: { Höhe: { optionen: { 'he=25': { aus: true } } } }, bausteine: { h1: { text: 'Gut zu wissen' } } } } });
  assert.equal((await produkt(admin)).definition.anordnung, undefined, 'Kunden sehen den Entwurf noch nicht');
  // veraltete Revision: nichts wird still überschrieben
  assert.equal((await admin.put(`/api/intern/produkte/${ID}`, { definition: e.definition, expectedRevision: r.revision }, RACK)).status, 409);
  const v = await admin.post(`/api/intern/produkte/${ID}/veroeffentlichen`, { notiz: 'Anordnung', expectedRevision: e.revision }, RACK);
  assert.equal(v.status, 200, v.text);
  assert.equal((await produkt(admin)).definition.anordnung.abschnitte.size.titel, 'Maße zuerst');
});

test('ANTEROS-Abgleich: neue Version behält die Anordnung', async () => {
  const up = (name, buf, extra = '') => admin.post(`/api/intern/pim/importieren?name=${encodeURIComponent(name)}${extra}`, buf, RACK);
  assert.equal((await up('r.xlsx', fx('reihe-is1.xlsx'))).status, 200);
  const v1 = (await produkt(admin)).publishedVersion;
  // Preise einschalten erzwingt einen geänderten Stand und damit eine neue Version aus den ANTEROS-Daten
  const p = await up('p.xlsx', fx('produkte-is1.xlsx'), '&reihe=is-1_serverracks&modus=voll&gruppe=1');
  assert.equal(p.status, 200, p.text);
  const g = await admin.put('/api/intern/pim/gruppen/is-1_serverracks', { name: 'IS-1 Serverrack (neu)' }, RACK);
  assert.equal(g.status, 200, g.text);
  const nach = await produkt(admin);
  assert.ok(nach.publishedVersion > v1, 'der Abgleich hat neu veröffentlicht');
  assert.equal(nach.definition.name, 'IS-1 Serverrack (neu)');
  assert.equal(nach.definition.anordnung.abschnitte.size.titel, 'Maße zuerst', 'die Anordnung stammt nicht aus ANTEROS und bleibt');
  assert.deepEqual(nach.definition.anordnung.reihenfolge, ['size', 'model']);
});

test('Ohne Recht „produkte“ kein Speichern', async () => {
  const gast = await unlocked(srv.base);
  const r = await gast.put(`/api/intern/produkte/${ID}`, { definition: { id: ID, anordnung: { v: 1 } } }, RACK);
  assert.ok([401, 403].includes(r.status), String(r.status));
});

test('Produktbild: nur eigene Adressen bleiben, sonst entfällt das Feld', async () => {
  const { anordnungBereinigen } = await import('../shared/anordnung.js');
  assert.equal(anordnungBereinigen({ produktbild: '/media/abc123def/bild' }).produktbild, '/media/abc123def/bild');
  assert.equal(anordnungBereinigen({ produktbild: 'https://example.org/x.png' }), null);
  assert.equal(anordnungBereinigen({ produktbild: '/media/../x/bild', reihenfolge: ['size'] }).produktbild, undefined);
});

/* ---------- 6. Betriebseinrichtung ---------- */
test('Betriebseinrichtung: Anordnung im Entwurf, nach dem Veröffentlichen im Konfigurator und in der Übersicht', async () => {
  const BID = 'spind';   // Startprodukt „Kleiderspind“ (live), Bereich betrieb – ohne Kopfzeile X-Bereich
  const r = (await admin.get(`/api/intern/produkte/${BID}`)).j;
  assert.ok(r.definition && r.darfBearbeiten, 'Produkt der Betriebseinrichtung ist für die Verwaltung bearbeitbar');
  const gruppe = r.definition.characteristics[0], wert = gruppe.values[0];
  const anordnung = {
    v: 1, fremd: 1, produktbild: '/media/abc123def/bild', reihenfolge: [r.definition.groups.at(-1).id],
    abschnitte: { [gruppe.group]: { titel: 'Zuerst das Wichtigste', reihenfolge: ['b:t1', gruppe.id], bausteine: { t1: { titel: 'Tipp', text: 'Gut zu wissen' } },
      gruppen: { [gruppe.id]: { titel: 'Eigener Name', hinweis: 'Hinweis unter der Gruppe', optionen: { [`${gruppe.id}=${wert.id}`]: { titel: 'Umbenannt', text: 'Für das Info-Blatt', bild: 'https://fremd.example/x.png' } } } } } },
  };
  const s = await admin.put(`/api/intern/produkte/${BID}`, { definition: { ...r.definition, anordnung }, expectedRevision: r.revision });
  assert.equal(s.status, 200, s.text);
  const e = (await admin.get(`/api/intern/produkte/${BID}`)).j;
  assert.equal(e.definition._draft, true);
  assert.equal(e.definition.anordnung.fremd, undefined, 'unbekannte Felder fallen weg');
  assert.deepEqual(e.definition.anordnung.abschnitte[gruppe.group].gruppen[gruppe.id].optionen, { [`${gruppe.id}=${wert.id}`]: { titel: 'Umbenannt', text: 'Für das Info-Blatt' } }, 'fremdes Bild entfällt');
  assert.equal((await admin.get(`/api/produkt/${BID}`)).j.definition.anordnung, undefined, 'Kunden sehen den Entwurf noch nicht');
  const v = await admin.post(`/api/intern/produkte/${BID}/veroeffentlichen`, { notiz: 'Anordnung Betriebseinrichtung', expectedRevision: e.revision });
  assert.equal(v.status, 200, v.text);
  const gast = await unlocked(srv.base);
  const live = (await gast.get(`/api/produkt/${BID}`)).j.definition;
  assert.equal(live.anordnung.abschnitte[gruppe.group].titel, 'Zuerst das Wichtigste');
  assert.equal(live.anordnung.abschnitte[gruppe.group].bausteine.t1.text, 'Gut zu wissen');
  // Übersicht der Produktpflege (der Kundenkatalog zeigt standardmäßig nur echte Produkte; Startprodukte sind Beispieldaten)
  const item = (await admin.get('/api/intern/produkte')).j.items.find(p => p.id === BID);
  assert.equal(item.image, '/media/abc123def/bild', 'Produktbild aus dem Bearbeiten-Modus steht in der Produktübersicht vorn');
  assert.equal(item.imageArt, 'gewaehlt');
});
