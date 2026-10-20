/* =====================================================================
   SCHÄFER Konfigurator Live – Gesamttest der Schnittstellen
   ---------------------------------------------------------------------
   Inhalt
     1. Zugangsschutz (Gate): ohne Cookie gesperrt, falsches Passwort, Drossel
     2. Mitarbeiterkonten: erster Admin, Registrierung wartet, Freischaltung, Rechte
     3. Kunden: anlegen, Sichtbarkeit nur für Betreuer, Eingang, Übernahme
     4. Konfiguration teilen: Einladung → Kunde setzt Passwort → beide bearbeiten denselben Stand
     5. Konfliktschutz: veraltete Revision wird mit Erklärung abgelehnt
     6. Preise kommen vom Server (manipulierte Preise wirkungslos), Status sperrt Änderungen
     7. Gast-Anfrage landet im Eingang
     8. Produkt-Assistent: anlegen, speichern, Prüfung blockiert, veröffentlichen
     8b. KI-Import: Prompt, Prüfung, Fehler blockieren, Übernahme als Entwurf
     9. Sicherheit: CSRF-Kopfzeile, fremde Herkunft, Fehlermeldungen ohne Interna
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { switchModel } from '../shared/model-editor.js';
import { startServer, client, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const adminPw = strongPw(), repPw = strongPw(), rep2Pw = strongPw();
let admin, rep, rep2, kunde;

/* 1. Zugangsschutz */
test('Ohne Zugangs-Cookie sind Schnittstellen gesperrt und erklären warum', async () => {
  const c = client(B);
  const r = await c.get('/api/katalog');
  assert.equal(r.status, 401); assert.equal(r.j.code, 'zugang'); assert.ok(r.j.hinweis);
  const w = await c.post('/api/zugang', { passwort: 'falsch' });
  assert.equal(w.status, 401); assert.equal(w.j.code, 'zugang_falsch');
  assert.equal((await c.get('/api/status')).status, 200);
});

/* 2. Mitarbeiterkonten */
test('Erster Admin wird sofort aktiv, weitere Registrierungen warten auf Freischaltung', async () => {
  admin = await unlocked(B);
  let r = await registerStaff(admin, { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw });
  assert.equal(r.status, 200); assert.equal(r.j.aktiv, true);
  r = await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  assert.equal(r.status, 200);
  rep = await unlocked(B);
  r = await registerStaff(rep, { name: 'Vera Vertrieb', email: 'vera@test.schaefer.example', passwort: repPw });
  assert.equal(r.status, 200); assert.equal(r.j.aktiv, false);
  r = await rep.post('/api/auth/mitarbeiter', { email: 'vera@test.schaefer.example', passwort: repPw });
  assert.equal(r.status, 403); assert.equal(r.j.code, 'wartet');
  // Falsches Passwort verrät den Kontostatus nicht
  r = await rep.post('/api/auth/mitarbeiter', { email: 'vera@test.schaefer.example', passwort: 'falsch-falsch' });
  assert.equal(r.status, 401); assert.equal(r.j.code, 'anmeldung');
  const team = await admin.get('/api/intern/team');
  const vera = team.j.items.find(u => u.email === 'vera@test.schaefer.example');
  assert.equal(vera.status, 'wartet');
  assert.equal((await admin.put(`/api/intern/team/${vera.id}`, { status: 'aktiv', role: 'vertrieb' })).status, 200);
  assert.equal((await rep.post('/api/auth/mitarbeiter', { email: 'vera@test.schaefer.example', passwort: repPw })).status, 200);
  // zweiter Vertriebler
  rep2 = await unlocked(B);
  await registerStaff(rep2, { name: 'Rolf Vertrieb', email: 'rolf@test.schaefer.example', passwort: rep2Pw });
  const rolf = (await admin.get('/api/intern/team')).j.items.find(u => u.email === 'rolf@test.schaefer.example');
  await admin.put(`/api/intern/team/${rolf.id}`, { status: 'aktiv', role: 'vertrieb' });
  assert.equal((await rep2.post('/api/auth/mitarbeiter', { email: 'rolf@test.schaefer.example', passwort: rep2Pw })).status, 200);
});
test('Rollen: Vertrieb darf weder Team verwalten noch Produkte veröffentlichen; Admin kann sich nicht selbst sperren', async () => {
  let r = await rep.get('/api/intern/team');
  assert.equal(r.status, 403); assert.equal(r.j.code, 'keine_berechtigung'); assert.match(r.j.fehler, /Vertrieb/);
  r = await rep.post('/api/intern/produkte', { name: 'Unerlaubt' });
  assert.equal(r.status, 403);
  const me = (await admin.get('/api/intern/team')).j.items.find(u => u.email === TEST_ADMIN);
  r = await admin.put(`/api/intern/team/${me.id}`, { status: 'gesperrt' });
  assert.equal(r.status, 409); assert.equal(r.j.code, 'selbst');
});
test('Schwache Passwörter werden mit Begründung abgelehnt', async () => {
  const c = await unlocked(B);
  const r = await c.post('/api/auth/mitarbeiter/registrieren', { name: 'X', email: 'x@test.schaefer.example', passwort: '123456789012', passwortWiederholung: '123456789012' });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_regel'); assert.match(r.j.fehler, /Ziffern/);
});

/* 3. Kunden */
let kundeId;
test('Kunden sind nur für die betreuende Person sichtbar', async () => {
  const r = await rep.post('/api/intern/kunden', { firma: 'Muster GmbH', ansprechpartner: 'Kai Kunde', email: 'kai@muster.example', rabatt: 10 });
  assert.equal(r.status, 200); kundeId = r.j.item.id; assert.equal(r.j.item.rabatt, 10);
  assert.equal((await rep.get(`/api/intern/kunden/${kundeId}`)).status, 200);
  const other = await rep2.get(`/api/intern/kunden/${kundeId}`);
  assert.equal(other.status, 404); assert.equal(other.j.code, 'kunde_fehlt');
  assert.equal((await admin.get(`/api/intern/kunden/${kundeId}`)).status, 200);
  const dup = await rep2.post('/api/intern/kunden', { firma: 'Doppelt AG', email: 'KAI@muster.example' });
  assert.equal(dup.status, 409); assert.equal(dup.j.code, 'email_vorhanden'); assert.ok(dup.j.hinweis);
});

/* 4. Teilen und gemeinsam bearbeiten */
let confId, rev;
test('Vertrieb legt Konfiguration an, teilt sie; Kunde nimmt Einladung an und sieht denselben Stand', async () => {
  let r = await rep.post('/api/intern/konfigurationen', { productId: 'spind', customerId: kundeId, values: { abteile: '3', abteilbreite: '300' }, title: 'Umkleide Halle 2' });
  assert.equal(r.status, 200); confId = r.j.item.id; assert.equal(r.j.item.shared, false);
  assert.match(r.j.item.nummer, /^[A-Z0-9-]+$/);
  // Rabatt des Kunden (10 %) ist serverseitig eingerechnet
  const bom = r.j.item.summary.bom; assert.equal(bom.discount, 0.1);
  r = await rep.post(`/api/intern/konfigurationen/${confId}/teilen`, { teilen: true });
  assert.equal(r.status, 200); assert.equal(r.j.zweck, 'einladung'); assert.match(r.j.code, /^\d{6}$/); assert.equal(r.j.link, null);
  const code = r.j.code;
  kunde = await unlocked(B);
  const info = await kunde.post('/api/auth/code', { email: 'kai@muster.example', code });
  assert.equal(info.status, 200); assert.equal(info.j.passwortNoetig, true); assert.equal(info.j.firma, 'Muster GmbH'); assert.equal(info.j.konfiguration, confId);
  const kpw = strongPw();
  r = await kunde.post('/api/auth/code', { email: 'kai@muster.example', code, passwort: kpw, passwortWiederholung: kpw });
  assert.equal(r.status, 200); assert.equal(r.j.konfiguration, confId);
  // Code ist nur einmal gültig
  assert.equal((await kunde.post('/api/auth/code', { email: 'kai@muster.example', code })).status, 400);
  const mine = await kunde.get('/api/meine/konfigurationen');
  assert.equal(mine.status, 200); assert.equal(mine.j.items.length, 1); assert.equal(mine.j.items[0].id, confId);
  const one = await kunde.get(`/api/meine/konfigurationen/${confId}`);
  rev = one.j.item.revision;
  assert.equal(one.j.item.betreuung.name, 'Vera Vertrieb');
  // Interne Felder bleiben verborgen
  assert.equal(one.j.item.kontakt, undefined); assert.equal(one.j.item.ownerId, undefined);
});
test('Kunde ändert, Vertrieb sieht die Änderung im Verlauf', async () => {
  const r = await kunde.post('/api/meine/konfigurationen', { id: confId, revision: rev, values: { abteile: '2', abteilbreite: '400' } });
  assert.equal(r.status, 200); assert.equal(r.j.item.revision, rev + 1); rev = r.j.item.revision;
  const s = await rep.get(`/api/intern/konfigurationen/${confId}`);
  assert.equal(s.j.item.values.abteile, '2');
  assert.ok(s.j.events.some(e => e.type === 'geaendert' && /Abteile/.test(e.text)));
});

/* 5. Konfliktschutz */
test('Veralteter Stand wird nicht überschrieben, sondern verständlich abgelehnt', async () => {
  const r = await rep.put(`/api/intern/konfigurationen/${confId}`, { revision: rev - 1, values: { abteile: '3' } });
  assert.equal(r.status, 409); assert.equal(r.j.code, 'veraltet'); assert.match(r.j.hinweis, /NICHT gespeichert/);
  const ok = await rep.put(`/api/intern/konfigurationen/${confId}`, { revision: rev, values: { abteile: '3', abteilbreite: '300' } });
  assert.equal(ok.status, 200); rev = ok.j.item.revision;
});

/* 6. Preise vom Server, Status sperrt */
test('Manipulierte Preise aus dem Browser sind wirkungslos; Angebot sperrt Kundenänderungen', async () => {
  let r = await kunde.post('/api/meine/konfigurationen', { productId: 'spind', values: { abteile: '2' }, summary: { bom: { net: 1 } }, price: 1 });
  assert.equal(r.status, 200); assert.ok(r.j.item.summary.bom.net > 100, 'Preis muss aus der Artikeltabelle kommen');
  r = await rep.put(`/api/intern/konfigurationen/${confId}`, { status: 'angebot' });
  assert.equal(r.status, 200);
  const k = await kunde.get(`/api/meine/konfigurationen/${confId}`);
  r = await kunde.post('/api/meine/konfigurationen', { id: confId, revision: k.j.item.revision, values: { abteile: '2' } });
  assert.equal(r.status, 409); assert.equal(r.j.code, 'gesperrt'); assert.match(r.j.hinweis, /Kopie/);
});

/* 7. Gast-Anfrage */
test('Gast-Anfrage landet im gemeinsamen Eingang und kann übernommen werden', async () => {
  const g = await unlocked(B);
  let r = await g.post('/api/anfrage', { productId: 'spind', values: {}, kontakt: { name: 'Gina Gast', email: 'gina@example.org' }, einwilligung: true });
  assert.equal(r.status, 200);
  const id = r.j.vorgang;
  r = await rep2.get('/api/intern/konfigurationen?filter=eingang');
  assert.ok(r.j.items.some(i => i.id === id));
  assert.equal((await rep2.post(`/api/intern/konfigurationen/${id}/uebernehmen`, {})).status, 200);
  const again = await rep.post(`/api/intern/konfigurationen/${id}/uebernehmen`, {});
  assert.equal(again.status, 404, 'nach Übernahme für andere unsichtbar');
  const ohne = await g.post('/api/anfrage', { productId: 'spind', values: {}, kontakt: { name: 'X' }, einwilligung: true });
  assert.equal(ohne.status, 400); assert.equal(ohne.j.code, 'kontakt_fehlt');
});

/* 8. Produkt-Assistent */
test('Produkt aus Spind-Vorlage: Prüfung erklärt fehlende Artikel, Veröffentlichung erst nach Behebung', async () => {
  let r = await admin.post('/api/intern/produkte', { name: 'Spind Serie Neu', vorlage: 'spind' });
  assert.equal(r.status, 200); const id = r.j.id; assert.equal(id, 'spind-serie-neu');
  r = await admin.get(`/api/intern/produkte/${id}`);
  const fehlt = r.j.issues.find(i => i.level === 'fehler' && i.step === 'artikel');
  assert.ok(fehlt, 'leere Artikeltabelle muss gemeldet werden'); assert.match(fehlt.hint, /Zeilen für alle Kombinationen/);
  let pub = await admin.post(`/api/intern/produkte/${id}/veroeffentlichen`, { expectedRevision: r.j.revision });
  assert.equal(pub.status, 422); assert.equal(pub.j.code, 'pruefung'); assert.ok(pub.j.details.issues.length);
  // Artikel für alle Kombinationen eintragen (wie der Assistent es tut)
  const def = r.j.definition; const main = def.positions[0]; main.rows = [];
  const keys = main.keys, vals = keys.map(k => def.characteristics.find(c => c.id === k).values.map(v => v.id));
  const combos = vals.reduce((acc, list, i) => acc.flatMap(a => list.map(v => ({ ...a, [keys[i]]: v }))), [{}]);
  combos.forEach((v, i) => main.rows.push({ v, sap: `KS-NEU-${String(i + 1).padStart(3, '0')}`, price: 399 + i }));
  def.description = 'Testspind.';
  r = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: r.j.revision });
  assert.equal(r.status, 200);
  assert.equal(r.j.issues.filter(i => i.level === 'fehler').length, 0, JSON.stringify(r.j.issues.filter(i => i.level === 'fehler')));
  // Konfliktschutz im Assistenten
  const stale = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: r.j.revision - 1 });
  assert.equal(stale.status, 409); assert.equal(stale.j.code, 'veraltet');
  // Regel ohne Begründung blockiert
  def.rules = [{ when: [{ c: 'abteile', in: ['3'] }], then: { c: 'abteilbreite', only: ['300'] } }];
  r = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: r.j.revision });
  assert.ok(r.j.issues.some(i => i.level === 'fehler' && /Begründung/.test(i.message)));
  def.rules[0].message = 'Drei Abteile gibt es nur mit 300 mm, sonst wird der Spind zu breit für Standardnischen.';
  r = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: r.j.revision });
  pub = await admin.post(`/api/intern/produkte/${id}/veroeffentlichen`, { expectedRevision: r.j.revision, notiz: 'Test' });
  assert.equal(pub.status, 200); assert.equal(pub.j.version, 1);
  const kat = await kunde.get('/api/katalog');
  assert.ok(kat.j.items.some(p => p.id === id));
});

test('Archiv zurückholen bleibt offline, prüft Rechte/Revision und erhält inaktive GLB-Einstellungen', async () => {
  const created = await admin.post('/api/intern/produkte', { name: 'Archiv GLB Regression', vorlage: 'glb' });
  const id = created.j.id, path = `/api/intern/produkte/${id}`;
  const loaded = await admin.get(path), def = loaded.j.definition;
  Object.assign(def.model, { url: '/test.glb', scale: .001, rotateY: 90, dimensions: { width: 900 }, repetitions: [{ name: 'Boden', count: 3, axis: 'y', step: 200 }] });
  const glb = structuredClone(def.model); switchModel(def, 'builder');
  const saved = await admin.put(path, { definition: def, expectedRevision: loaded.j.revision }); assert.equal(saved.status, 200);
  assert.equal((await admin.post(`${path}/status`, { status: 'archiviert', expectedRevision: saved.j.revision })).status, 200);
  const archived = await admin.get(path); assert.equal(archived.j.product.status, 'archiviert');
  assert.equal((await rep.post(`${path}/status`, { status: 'entwurf', expectedRevision: archived.j.revision })).status, 403);
  assert.equal((await admin.post(`${path}/status`, { status: 'entwurf', expectedRevision: saved.j.revision })).status, 409);
  assert.equal((await admin.post(`${path}/status`, { status: 'entwurf', expectedRevision: archived.j.revision })).status, 200);
  const restored = await admin.get(path); assert.equal(restored.j.product.status, 'entwurf'); assert.equal(restored.j.product.live, false);
  switchModel(restored.j.definition, 'glb'); assert.deepEqual(restored.j.definition.model, glb);
});

test('Erneute Produktänderung nach Freigabe erhält einen veröffentlichbaren Entwurf und eine neue Version', async () => {
  const path = '/api/intern/produkte/spind-serie-neu';
  const before = await admin.get(path);
  assert.equal(before.j.product.hasDraft, false); assert.equal(before.j.product.publishedVersion, 1);
  const def = before.j.definition; def.tagline = 'Neue Farben verfügbar';
  const saved = await admin.put(path, { definition: def, expectedRevision: before.j.revision });
  assert.equal(saved.status, 200);
  const changed = await admin.get(path);
  assert.equal(changed.j.product.hasDraft, true); assert.equal(changed.j.revision, saved.j.revision);
  const published = await admin.post(`${path}/veroeffentlichen`, { expectedRevision: saved.j.revision, notiz: 'Neue Farben' });
  assert.equal(published.status, 200); assert.equal(published.j.version, 2);
  const after = await admin.get(path);
  assert.equal(after.j.product.hasDraft, false); assert.equal(after.j.definition.tagline, def.tagline);
  const old = await admin.get(`${path}/version/1`);
  assert.notEqual(old.j.definition.tagline, def.tagline, 'Die vorherige Freigabe bleibt unverändert.');
  const duplicate = await admin.post(`${path}/veroeffentlichen`, { expectedRevision: after.j.revision });
  assert.equal(duplicate.status, 409); assert.equal(duplicate.j.code, 'keine_aenderung');
});

/* 8b. KI-Import */
test('KI-Import: Prompt, Prüfung, Fehler blockieren, Übernahme als Entwurf, nur mit Produktrecht', async () => {
  const fs = await import('node:fs');
  const beispiel = JSON.parse(fs.readFileSync(new URL('../data/ki-import/beispiel-produkt.json', import.meta.url), 'utf8'));
  let r = await admin.get('/api/intern/ki-import/vorlage?produktname=Kleiderspind%20KI');
  assert.equal(r.status, 200); assert.match(r.j.prompt, /Kleiderspind KI/); assert.equal(r.j.format, 'schaefer-produkt');
  assert.equal((await rep.get('/api/intern/ki-import/vorlage')).status, 403);
  // Antwort einer KI: Fließtext + Codeblock
  const antwort = 'Gern, hier die Daten:\n```json\n' + JSON.stringify({ format: 'schaefer-produkt', version: 1, produkt: { ...beispiel, id: 'ki-spind' } }) + '\n```';
  r = await admin.post('/api/intern/ki-import/pruefen', { text: antwort });
  assert.equal(r.status, 200); assert.equal(r.j.bericht.ok, true); assert.equal(r.j.definition.id, 'ki-spind');
  r = await admin.post('/api/intern/ki-import/pruefen', { text: 'kein json' });
  assert.equal(r.status, 422); assert.equal(r.j.code, 'ki_json'); assert.ok(r.j.hinweis);
  // Fehler blockieren ohne ausdrückliche Bestätigung
  const kaputt = { ...beispiel, id: 'ki-spind-kaputt', positions: [] };
  r = await admin.post('/api/intern/ki-import/uebernehmen', { definition: kaputt, ziel: 'neu' });
  assert.equal(r.status, 409); assert.equal(r.j.code, 'ki_fehler');
  r = await admin.post('/api/intern/ki-import/uebernehmen', { definition: { ...beispiel, id: '!' }, ziel: 'neu', trotzFehlern: true });
  assert.equal(r.status, 422); assert.equal(r.j.code, 'ki_grunddaten');
  // Übernahme: neuer Entwurf, nicht veröffentlicht, Katalog unverändert
  r = await admin.post('/api/intern/ki-import/uebernehmen', { text: antwort, ziel: 'neu' });
  assert.equal(r.status, 200); assert.equal(r.j.neu, true); const id = r.j.id;
  const p = await admin.get(`/api/intern/produkte/${id}`);
  assert.equal(p.status, 200); assert.equal(p.j.definition.name, beispiel.name);
  assert.equal(p.j.issues.filter(i => i.level === 'fehler').length, 0);
  assert.ok(!(await kunde.get('/api/katalog')).j.items.some(x => x.id === id), 'Entwurf darf nicht öffentlich sein');
  // gleiche ID erneut → eigener Entwurf, nichts wird überschrieben
  r = await admin.post('/api/intern/ki-import/uebernehmen', { text: antwort, ziel: 'neu' });
  assert.equal(r.status, 200); assert.notEqual(r.j.id, id);
  // vorhandenen Entwurf aktualisieren (mit Konfliktschutz)
  r = await admin.post('/api/intern/ki-import/uebernehmen', { text: antwort, ziel: id, expectedRevision: p.j.revision - 1 });
  assert.equal(r.status, 409);
  r = await admin.post('/api/intern/ki-import/uebernehmen', { text: antwort, ziel: id, expectedRevision: p.j.revision });
  assert.equal(r.status, 200); assert.equal(r.j.neu, false); assert.equal(r.j.id, id);
});

/* 9. Sicherheit */
test('CSRF-Schutz: ohne Kopfzeile bzw. von fremder Herkunft abgelehnt', async () => {
  let r = await rep.post('/api/intern/kunden', { firma: 'X' }, { headers: { 'X-SKP': '0' } });
  assert.equal(r.status, 403); assert.equal(r.j.code, 'herkunft');
  r = await rep.post('/api/intern/kunden', { firma: 'X' }, { headers: { Origin: 'https://boese.example' } });
  assert.equal(r.status, 403);
});
test('Unerwartete Fehler zeigen keine Interna; unbekannte Routen erklären sich', async () => {
  const r = await rep.get('/api/gibt-es-nicht');
  assert.equal(r.status, 404); assert.equal(r.j.code, 'unbekannt');
  const bad = await rep.post('/api/intern/kunden', Buffer.from('{kaputt'), { headers: { 'Content-Type': 'application/json' } });
  assert.equal(bad.status, 400); assert.equal(bad.j.code, 'json_ungueltig'); assert.ok(!/at |\.js/.test(bad.text));
});
test('Anmeldung wird nach 6 Fehlversuchen gedrosselt', async () => {
  const c = await unlocked(B);
  for (let i = 0; i < 6; i++) await c.post('/api/auth/kunde', { email: 'niemand@example.org', passwort: 'falsch-' + i });
  const r = await c.post('/api/auth/kunde', { email: 'niemand@example.org', passwort: 'egal' });
  assert.equal(r.status, 429); assert.equal(r.j.code, 'gedrosselt'); assert.match(r.j.hinweis, /Minute/);
});
