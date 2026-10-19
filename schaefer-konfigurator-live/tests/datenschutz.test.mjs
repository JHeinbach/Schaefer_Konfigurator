/* =====================================================================
   SCHÄFER Konfigurator Live – Kein Datenverlust, Papierkorb, smarte Helfer
   ---------------------------------------------------------------------
   Inhalt
     1. Papierkorb: gelöschter Kunde, Teammitglied (mit Kundenzuordnung) und Kunden-Entwurf
        (mit Positionen und Verlauf) lassen sich vollständig wiederherstellen; „gelöscht von“ stimmt
     2. Konflikt beim Wiederherstellen wird verständlich gemeldet; nur die Verwaltung darf
     3. Datenbank-Schutz: kein Leeren ganzer Tabellen, Papierkorb und Protokoll unveränderlich
     4. Kein Reset: Migrationen ab 0006 ergänzen nur; lokaler Server ersetzt die Datenbank nicht
        beim Start; ein Abgleich legt die bisherige Datenbank als Sicherung ab statt sie zu löschen
     5. „Was ist zu tun“ und Schnellsuche: richtige Aufgaben, Sichtbarkeit je Rolle
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked, strongPw, TEST_ADMIN } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());
const { q } = await import('../server/lib/db.js');

const adminPw = strongPw(), veraPw = strongPw(), rolfPw = strongPw(), kundePw = strongPw();
let admin, vera, rolf, kunde, veraId, rolfId;

test('Vorbereitung: Verwaltung, zwei Vertriebskonten, ein Kundenkonto', async () => {
  admin = await unlocked(B);
  await admin.post('/api/auth/mitarbeiter/registrieren', { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
  for (const [email, name, pw] of [['vera@test.schaefer.example', 'Vera Vertrieb', veraPw], ['rolf@test.schaefer.example', 'Rolf Vertrieb', rolfPw]]) {
    await (await unlocked(B)).post('/api/auth/mitarbeiter/registrieren', { name, email, passwort: pw });
    const id = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email).id;
    assert.equal((await admin.put(`/api/intern/team/${id}`, { status: 'aktiv', role: 'vertrieb' })).status, 200);
  }
  const team = (await admin.get('/api/intern/team')).j.items;
  veraId = team.find(u => u.email === 'vera@test.schaefer.example').id; rolfId = team.find(u => u.email === 'rolf@test.schaefer.example').id;
  vera = await unlocked(B); assert.equal((await vera.post('/api/auth/mitarbeiter', { email: 'vera@test.schaefer.example', passwort: veraPw })).status, 200);
  rolf = await unlocked(B); assert.equal((await rolf.post('/api/auth/mitarbeiter', { email: 'rolf@test.schaefer.example', passwort: rolfPw })).status, 200);
  kunde = await unlocked(B);
  assert.equal((await kunde.post('/api/auth/kunde/registrieren', { firma: 'Portal GmbH', name: 'Paula Portal', email: 'paula@portal.example', passwort: kundePw, einwilligung: true })).status, 200);
});

/* 1. Papierkorb */
test('Gelöschter Kunde liegt im Papierkorb (mit „gelöscht von“) und kommt vollständig zurück', async () => {
  const c = await admin.post('/api/intern/kunden', { firma: 'Weg & Wieder GmbH', vorname: 'Wanda', nachname: 'Wieder', email: 'wanda@wieder.example', kundennummer: 'WW-1001', rabatt: '7,5', notiz: 'wichtig' });
  assert.equal(c.status, 200);
  assert.equal((await admin.del(`/api/intern/kunden/${c.j.item.id}`)).status, 200);
  assert.equal((await admin.get(`/api/intern/kunden/${c.j.item.id}`)).status, 404);
  const list = (await admin.get('/api/intern/papierkorb?suche=Wieder')).j.items;
  const e = list.find(x => x.art === 'customers' && x.objekt === c.j.item.id);
  assert.ok(e, 'Eintrag im Papierkorb'); assert.equal(e.geloeschtVon, TEST_ADMIN); assert.equal(e.details.kundennummer, 'WW-1001');
  const r = await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`);
  assert.equal(r.status, 200); assert.equal(r.j.art, 'customers');
  const back = await admin.get(`/api/intern/kunden/${c.j.item.id}`);
  assert.equal(back.status, 200);
  for (const k of ['firma', 'kundennummer', 'email', 'notiz']) assert.equal(back.j.item[k], c.j.item[k], k);
  assert.equal(String(back.j.item.rabatt), String(c.j.item.rabatt));
  assert.equal((await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`)).j.code, 'bereits_wiederhergestellt');
  const log = (await admin.get('/api/intern/protokoll?suche=wiederhergestellt')).j.items;
  assert.ok(log.some(x => x.object === `customers ${c.j.item.id}`));
});
test('Gelöschtes Teammitglied kommt samt Kundenzuordnung zurück (ohne Sitzungen und Zwei-Faktor)', async () => {
  const c = await admin.post('/api/intern/kunden', { firma: 'Betreut AG', email: 'b@betreut.example' });
  await admin.put(`/api/intern/kunden/${c.j.item.id}`, { ownerId: rolfId });
  assert.equal((await admin.get(`/api/intern/kunden/${c.j.item.id}`)).j.item.ownerId, rolfId);
  assert.equal((await admin.del(`/api/intern/team/${rolfId}`)).status, 200);
  assert.equal((await admin.get(`/api/intern/kunden/${c.j.item.id}`)).j.item.ownerId, null, 'Kunde kommt in den Eingang');
  const e = (await admin.get('/api/intern/papierkorb?suche=rolf')).j.items.find(x => x.art === 'profiles');
  assert.equal(e.details.betreuteKunden, 1);
  const r = await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`);
  assert.equal(r.status, 200); assert.match(r.j.hinweis, /Zwei-Faktor/);
  assert.equal((await admin.get(`/api/intern/kunden/${c.j.item.id}`)).j.item.ownerId, rolfId, 'Zuordnung wieder da');
  assert.equal((await rolf.get('/api/auth/ich')).j.user, null, 'alte Sitzung bleibt beendet');
  const again = await unlocked(B);
  assert.equal((await again.post('/api/auth/mitarbeiter', { email: 'rolf@test.schaefer.example', passwort: rolfPw })).status, 200, 'Anmeldung mit bisherigem Passwort');
  rolf = again;
});
test('Vom Kunden gelöschter Entwurf kommt mit Positionen, Merkmalen und Verlauf zurück', async () => {
  const s = await kunde.post('/api/meine/konfigurationen', { productId: 'spind', values: { abteile: '2' }, title: 'Entwurf zum Löschen' });
  assert.equal(s.status, 200);
  const id = s.j.item.id;
  const before = await q.one('SELECT (SELECT count(*)::int FROM quote_items i JOIN quotes c ON c.id = i.quote_id WHERE c.quote_number = $1) AS items, (SELECT count(*)::int FROM quote_characteristic_values v JOIN quotes c ON c.id = v.quote_id WHERE c.quote_number = $1) AS chars, (SELECT count(*)::int FROM quote_events e JOIN quotes c ON c.id = e.quote_id WHERE c.quote_number = $1) AS events', id);
  assert.ok(before.items > 0 && before.events > 0);
  assert.equal((await kunde.del(`/api/meine/konfigurationen/${id}`)).status, 200);
  assert.equal((await kunde.get(`/api/meine/konfigurationen/${id}`)).status, 404);
  const e = (await admin.get('/api/intern/papierkorb?suche=' + id)).j.items.find(x => x.art === 'quotes');
  assert.equal(e.geloeschtVon, 'Kunde paula@portal.example'); assert.equal(e.details.positionen, before.items);
  assert.equal((await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`)).status, 200);
  const after = await q.one('SELECT (SELECT count(*)::int FROM quote_items i JOIN quotes c ON c.id = i.quote_id WHERE c.quote_number = $1) AS items, (SELECT count(*)::int FROM quote_characteristic_values v JOIN quotes c ON c.id = v.quote_id WHERE c.quote_number = $1) AS chars, (SELECT count(*)::int FROM quote_events e JOIN quotes c ON c.id = e.quote_id WHERE c.quote_number = $1) AS events', id);
  assert.deepEqual(after, before);
  const k = await kunde.get(`/api/meine/konfigurationen/${id}`);
  assert.equal(k.status, 200); assert.equal(k.j.item.title, 'Entwurf zum Löschen');
});

/* 2. Konflikt, Rechte */
test('Wiederherstellen bei vergebener E-Mail wird verständlich abgelehnt; Vertrieb darf den Papierkorb nicht sehen', async () => {
  const c = await admin.post('/api/intern/kunden', { firma: 'Doppelt GmbH', email: 'doppelt@doppelt.example' });
  await admin.del(`/api/intern/kunden/${c.j.item.id}`);
  await admin.post('/api/intern/kunden', { firma: 'Doppelt Neu GmbH', email: 'doppelt@doppelt.example' });
  const e = (await admin.get('/api/intern/papierkorb?suche=Doppelt GmbH')).j.items.find(x => x.objekt === c.j.item.id);
  const r = await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`);
  assert.equal(r.status, 409); assert.equal(r.j.code, 'wiederherstellen_konflikt'); assert.ok(r.j.hinweis);
  assert.equal((await vera.get('/api/intern/papierkorb')).status, 403);
  assert.equal((await vera.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`)).status, 403);
});

/* 3. Datenbank-Schutz */
test('Datenbank: kein Leeren ganzer Tabellen; Papierkorb und Protokoll sind unveränderlich', async () => {
  for (const t of ['customers', 'quotes', 'profiles', 'audit_log', 'deleted_records', 'products']) {
    await assert.rejects(q.script(`TRUNCATE ${t} CASCADE`), /darf nicht geleert werden/, t);
  }
  await assert.rejects(q.run('DELETE FROM deleted_records'), /dauerhaft/);
  await assert.rejects(q.run("UPDATE deleted_records SET label = 'x'"), /dauerhaft/);
  await assert.rejects(q.run('DELETE FROM audit_log'), /dauerhaft/);
  await assert.rejects(q.run("UPDATE audit_log SET actor = 'x'"), /dauerhaft/);
  assert.ok((await q.one('SELECT count(*)::int AS n FROM customers')).n > 0);
});

/* 4. Kein Reset */
test('Kein Reset: Migrationen ab 0006 ergänzen nur; Server ersetzt die lokale Datenbank nicht beim Start', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f >= '0006')) {
    const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8').replace(/--.*$/gm, '');
    assert.doesNotMatch(sql, /\bDROP\s+(TABLE|COLUMN|SCHEMA)\b|\bALTER\s+TABLE\s+\w+\s+DROP\b|\bDELETE\s+FROM\b|^\s*TRUNCATE\b/im, `${f} enthält eine zerstörende Anweisung`);
  }
  const local = fs.readFileSync(path.join(ROOT, 'server/local.js'), 'utf8');
  assert.match(local, /process\.env\.KOPIE_BEIM_START === '1'\) await holeDaten/, 'Abgleich beim Start nur auf ausdrücklichen Wunsch');
  const holen = fs.readFileSync(path.join(ROOT, 'tools/daten-holen.mjs'), 'utf8');
  assert.doesNotMatch(holen, /rmSync\((dir|vorher|sicherung)\b/, 'bisherige lokale Datenbank wird nie gelöscht');
  assert.match(holen, /renameSync\(dir, sicherung\)/, 'bisherige lokale Datenbank wird als Sicherung abgelegt');
});

/* 5. Smarte Helfer */
test('„Was ist zu tun“: Aufgaben je Rolle mit Ziel und Aktion', async () => {
  await (await unlocked(B)).post('/api/anfrage', { productId: 'spind', values: {}, kontakt: { name: 'Gina Gast', email: 'gina@example.org' }, einwilligung: true });
  await (await unlocked(B)).post('/api/auth/mitarbeiter/registrieren', { name: 'Neu Ling', email: 'neu@test.schaefer.example', passwort: strongPw() });
  const a = (await admin.get('/api/intern/aufgaben')).j.items;
  const ids = a.map(x => x.id);
  for (const id of ['eingang', 'freischaltung', 'kunden-eingang', 'papierkorb']) assert.ok(ids.includes(id), `Admin-Aufgabe ${id} fehlt (${ids})`);
  for (const x of a) { assert.ok(x.titel && x.text && x.href && x.aktion); assert.ok(['fehler', 'warnung', 'hinweis'].includes(x.ton)); }
  assert.deepEqual([...a.map(x => x.ton)], [...a.map(x => x.ton)].sort((p, q2) => ['fehler', 'warnung', 'hinweis'].indexOf(p) - ['fehler', 'warnung', 'hinweis'].indexOf(q2)), 'dringend zuerst');
  const v = (await vera.get('/api/intern/aufgaben')).j.items.map(x => x.id);
  assert.ok(v.includes('eingang'));
  for (const id of ['freischaltung', 'papierkorb', 'fehlanmeldungen', 'datenqualitaet']) assert.ok(!v.includes(id), `Vertrieb sieht ${id}`);
});
test('Schnellsuche findet nur, was die Rolle sehen darf', async () => {
  const c = await rolf.post('/api/intern/kunden', { firma: 'Geheim Rolf KG', email: 'g@rolf.example' });
  assert.equal(c.status, 200);
  const own = (await rolf.get('/api/intern/suche?q=Geheim')).j;
  assert.ok(own.kunden.some(k => k.firma === 'Geheim Rolf KG'));
  const other = (await vera.get('/api/intern/suche?q=Geheim')).j;
  assert.equal(other.kunden.length, 0, 'fremder Kunde unsichtbar'); assert.equal(other.team.length, 0, 'Vertrieb sieht kein Team');
  const adm = (await admin.get('/api/intern/suche?q=rolf')).j;
  assert.ok(adm.team.some(u => u.email === 'rolf@test.schaefer.example'));
  assert.deepEqual((await admin.get('/api/intern/suche?q=x')).j, { kunden: [], konfigurationen: [], produkte: [], team: [] }, 'erst ab 2 Zeichen');
  assert.ok((await admin.get('/api/intern/suche?q=spind')).j.produkte.length >= 1);
});
