/* =====================================================================
   SCHÄFER Konfigurator Live – Mitarbeiter-Bereiche und Dauer des Entwicklerzugangs
   ---------------------------------------------------------------------
   Inhalt
     1. Verwaltung legt den Bereich fest (Betriebseinrichtungen / IT Systems / beide); Verwaltung hat immer beide
     2. Nur Betriebseinrichtungen: kein /rack/intern, keine Rack-Produkte, -Vorgänge oder -Konfigurator
     3. Nur IT Systems: kein /intern, keine Produkte und Vorgänge der Betriebseinrichtung
     4. Zugang mit Entwicklerpasswort: 3 Tage, ältere längere Zugänge gelten nicht mehr; Liste für die Verwaltung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';
import { createGateToken, verifyGateToken, gateDays } from '../shared/gate-token.js';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const RACK = { headers: { 'X-Bereich': 'rack' } };
const admin = await unlocked(B);
const adminPw = strongPw();
assert.equal((await registerStaff(admin, { name: 'Bea Verwaltung', email: TEST_ADMIN, passwort: adminPw })).status, 200);
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);

/** Person registrieren und mit Rolle und Bereich freischalten, angemeldeter Client */
async function person(name, email, role, bereich) {
  const c = await unlocked(B), pw = strongPw();
  assert.equal((await registerStaff(c, { name, email, passwort: pw })).status, 200);
  const u = (await admin.get('/api/intern/team')).j.items.find(x => x.email === email);
  assert.equal(u.bereich, 'beide', 'neue Konten starten mit beiden Bereichen, bis die Verwaltung entscheidet');
  const r = await admin.put(`/api/intern/team/${u.id}`, { status: 'aktiv', role, bereich });
  assert.equal(r.status, 200, r.text);
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).status, 200);
  return { c, id: u.id };
}

const betrieb = await person('Bernd Betrieb', 'bernd@test.schaefer.example', 'technik', 'betrieb');
const it = await person('Ina IT', 'ina@test.schaefer.example', 'technik', 'rack');

/* 1. Verwaltung */
test('Team: Bereiche werden angeboten, gespeichert und geprüft; Verwaltung sieht immer beide', async () => {
  const t = await admin.get('/api/intern/team');
  assert.deepEqual(Object.keys(t.j.bereiche), ['betrieb', 'rack', 'beide']);
  assert.equal(t.j.items.find(u => u.id === betrieb.id).bereich, 'betrieb');
  assert.equal(t.j.items.find(u => u.id === it.id).bereich, 'rack');
  const bad = await admin.put(`/api/intern/team/${it.id}`, { bereich: 'alles' });
  assert.equal(bad.status, 400); assert.equal(bad.j.code, 'bereich_unbekannt');
  const me = (await admin.get('/api/auth/ich')).j.user;
  assert.deepEqual(me.bereiche, ['betrieb', 'rack']);
  assert.equal((await admin.get('/api/intern/uebersicht', RACK)).status, 200);
  assert.equal((await admin.get('/api/intern/uebersicht')).status, 200);
  const log = await admin.get('/api/intern/protokoll?suche=mitarbeiter-geaendert');
  assert.ok(log.j.items.some(x => x.object === 'ina@test.schaefer.example' && x.details.bereich === 'rack'));
});

/* 2. Nur Betriebseinrichtungen */
let rackQuote = '';
test('Nur Betriebseinrichtungen: Rack-Bereich, Rack-Produkte und Rack-Vorgänge bleiben verborgen', async () => {
  const me = (await betrieb.c.get('/api/auth/ich')).j.user;
  assert.deepEqual(me.bereiche, ['betrieb']); assert.equal(me.bereich, 'betrieb');
  assert.equal((await betrieb.c.get('/api/intern/uebersicht')).status, 200);
  for (const p of ['/api/intern/uebersicht', '/api/intern/produkte', '/api/intern/konfigurationen', '/api/intern/aufgaben', '/api/intern/suche?q=rack']) {
    const r = await betrieb.c.get(p, RACK);
    assert.equal(r.status, 403, p); assert.equal(r.j.code, 'bereich', p); assert.ok(r.j.hinweis, p);
  }
  // Rack-Vorgang der Verwaltung: per Nummer nicht abrufbar, Rack-Produkt nicht ladbar oder änderbar
  const q = await admin.post('/api/intern/konfigurationen', { productId: 'rack-nt', values: { product: 'rack-nt', model: 'nt', he: 12, depth: 500 }, title: 'NT Box' }, RACK);
  assert.equal(q.status, 200, q.text); rackQuote = q.j.item.id;
  assert.equal((await betrieb.c.get(`/api/intern/konfigurationen/${rackQuote}`)).status, 404);
  assert.equal((await betrieb.c.get('/api/intern/produkte/rack-nt')).status, 404);
  assert.equal((await betrieb.c.post('/api/intern/konfigurationen', { productId: 'rack-nt', values: {}, title: 'x' })).status, 404);
  assert.ok(!(await betrieb.c.get('/api/intern/konfigurationen?filter=alle')).j.items.some(i => i.id === rackQuote));
  // Rack-Konfigurator: Seite mit Hinweis statt Konfigurator, Rack-Katalog gesperrt, kein Verweis im Betriebskatalog
  const page = await betrieb.c.get('/rack', { headers: { accept: 'text/html' } });
  assert.equal(page.status, 200); assert.match(page.text, /installProducts/);
  assert.equal((await betrieb.c.get('/api/katalog?bereich=rack')).status, 200);
  assert.ok((await betrieb.c.get('/api/katalog')).j.items.some(i => i.external));
  assert.equal((await betrieb.c.get('/api/produkt/rack-nt?bereich=rack&entwurf=1')).status,403);
});

/* 3. Nur IT Systems */
test('Nur IT Systems: Betriebseinrichtung gesperrt, Rack-Bereich frei', async () => {
  const r = await it.c.get('/api/intern/uebersicht');
  assert.equal(r.status, 403); assert.equal(r.j.code, 'bereich'); assert.equal(r.j.details.ziel, '/rack/intern');
  assert.equal((await it.c.get('/api/intern/uebersicht', RACK)).status, 200);
  assert.equal((await it.c.get('/api/intern/produkte/spind', RACK)).status, 404);
  const own = await it.c.get(`/api/intern/konfigurationen/${rackQuote}`, RACK);
  assert.equal(own.status, 200); assert.equal(own.j.item.bereich, 'rack');
  const list = await it.c.get('/api/intern/konfigurationen?filter=alle', RACK);
  assert.ok(list.j.items.length && list.j.items.every(i => i.bereich === 'rack'));
  assert.equal((await it.c.get('/rack', { headers: { accept: 'text/html' } })).text.includes('Kein Zugriff'), false);
  // Später auf beide erweitert: wirkt sofort, ohne neue Anmeldung
  assert.equal((await admin.put(`/api/intern/team/${it.id}`, { bereich: 'beide' })).status, 200);
  assert.equal((await it.c.get('/api/intern/uebersicht')).status, 200);
});

/* 4. Entwicklerzugang */
test('Entwicklerpasswort: Zugang gilt 3 Tage, länger ausgestellte Zugänge gelten nicht mehr', async () => {
  assert.equal(gateDays(undefined), 3); assert.equal(gateDays('30'), 7); assert.equal(gateDays('0'), 3); assert.equal(gateDays('1'), 1);
  const g = await unlocked(B);
  const r = await g.post('/api/zugang', { passwort: (await import('./helpers.mjs')).TEST_GATE_PASSWORD }, { raw: true });
  assert.equal(r.status, 200);
  const age = Number((/Max-Age=(\d+)/.exec(r.headers.getSetCookie().join(';')) || [])[1]);
  assert.equal(age, 3 * 86400);
  const key = 'k'.repeat(40);
  assert.equal(await verifyGateToken(key, await createGateToken(key, 3), 3), true);
  assert.equal(await verifyGateToken(key, await createGateToken(key, 7), 3), false, 'noch mit 7 Tagen ausgestellter Zugang');
  assert.equal(await verifyGateToken(key, await createGateToken(key, 7)), true, 'ohne Obergrenze wie bisher');
});
test('Verwaltung sieht Zugänge und Fehlversuche mit Entwicklerpasswort, andere nicht', async () => {
  const g = await unlocked(B);
  await g.post('/api/zugang', { passwort: 'falsch-falsch-falsch' }, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Firefox/130.0' } });
  const r = await admin.get('/api/intern/zugangscodes');
  assert.equal(r.status, 200);
  assert.equal(r.j.passwortTage, 3);
  assert.ok(r.j.passwortZugaenge.some(x => x.art === 'erteilt' && x.bis));
  assert.ok(r.j.passwortZugaenge.some(x => x.art === 'fehlversuch' && /Firefox/.test(x.geraet)));
  assert.equal((await betrieb.c.get('/api/intern/zugangscodes')).status, 403);
});
