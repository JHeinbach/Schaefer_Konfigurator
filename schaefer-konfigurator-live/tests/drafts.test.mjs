/* =====================================================================
   Produktentwürfe löschen
   Inhalt
     1. Veröffentlichte Version erhalten, Revisionen und fehlenden Entwurf prüfen
     2. Unveröffentlichtes Produkt im Papierkorb sichern und wiederherstellen
     3. Verwendete Produkte vor dem Löschen schützen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

const srv = await startServer();
test.after(() => srv.close());
const admin = await unlocked(srv.base), password = strongPw();
assert.equal((await registerStaff(admin, { name: 'Entwurf Verwaltung', email: TEST_ADMIN, passwort: password })).status, 200);
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: password })).status, 200);

test('Entwurf löschen erhält die veröffentlichte Version und schützt vor veralteten Revisionen', async () => {
  const path = '/api/intern/produkte/spind';
  const original = (await admin.get(path)).j;
  const definition = structuredClone(original.definition);
  definition.name = 'Unveröffentlichter anderer Name';
  const saved = await admin.put(path, { definition, expectedRevision: original.revision });
  assert.equal(saved.status, 200);
  const stale = await admin.post(path + '/verwerfen', { expectedRevision: original.revision });
  assert.equal(stale.status, 409); assert.equal(stale.j.code, 'veraltet');
  assert.equal((await admin.get(path)).j.product.hasDraft, true);
  const deleted = await admin.post(path + '/verwerfen', { expectedRevision: saved.j.revision });
  assert.equal(deleted.status, 200); assert.equal(deleted.j.removed, false);
  const current = (await admin.get(path)).j;
  assert.equal(current.product.hasDraft, false);
  assert.equal(current.product.name, original.product.name);
  assert.equal(current.product.status, original.product.status);
  assert.equal(current.product.publishedVersion, original.product.publishedVersion);
  assert.deepEqual(current.definition, original.definition);
  assert.equal(current.revision, saved.j.revision + 1);
  const missing = await admin.post(path + '/verwerfen', { expectedRevision: current.revision });
  assert.equal(missing.status, 409); assert.equal(missing.j.code, 'kein_entwurf');
});

test('Unveröffentlichtes Produkt wird entfernt und mit handelnder Person im Papierkorb wiederherstellbar', async () => {
  const created = await admin.post('/api/intern/produkte', { name: 'Entwurf Papierkorb', vorlage: 'leer' });
  assert.equal(created.status, 200);
  const path = `/api/intern/produkte/${created.j.id}`;
  const original = (await admin.get(path)).j;
  const stale = await admin.post(path + '/verwerfen', { expectedRevision: original.revision - 1 });
  assert.equal(stale.status, 409);
  const deleted = await admin.post(path + '/verwerfen', { expectedRevision: original.revision });
  assert.equal(deleted.status, 200); assert.equal(deleted.j.removed, true);
  assert.equal((await admin.get(path)).status, 404);
  assert.ok(!(await admin.get('/api/intern/produkte')).j.items.some(p => p.id === created.j.id));
  const trash = (await admin.get('/api/intern/papierkorb?suche=Entwurf')).j.items;
  const entry = trash.find(e => e.art === 'products' && e.objekt === created.j.id);
  assert.ok(entry); assert.equal(entry.geloeschtVon, TEST_ADMIN);
  assert.equal((await admin.post(`/api/intern/papierkorb/${entry.id}/wiederherstellen`)).status, 200);
  const restored = await admin.get(path);
  assert.equal(restored.status, 200); assert.equal(restored.j.product.hasDraft, true);
  assert.deepEqual(restored.j.definition, original.definition);
});

test('Endproduktnummern verhindern das Löschen eines unveröffentlichten Produkts', async () => {
  const created = await admin.post('/api/intern/produkte', { name: 'Verwendeter Entwurf', vorlage: 'leer' });
  assert.equal(created.status, 200);
  const path = `/api/intern/produkte/${created.j.id}`, original = (await admin.get(path)).j;
  const { q } = await import('../server/lib/db.js');
  await q.run('INSERT INTO product_numbers(product_number, product_id, canonical_key, base_material, type_key) VALUES($1, $2, $3, $4, $5)', 'ENTWURF-001', created.j.id, 'entwurf-test', 'TEST', 'TEST');
  const rejected = await admin.post(path + '/verwerfen', { expectedRevision: original.revision });
  assert.equal(rejected.status, 409); assert.equal(rejected.j.code, 'entwurf_verwendet'); assert.ok(rejected.j.hinweis);
  assert.deepEqual((await admin.get(path)).j.definition, original.definition);
  assert.ok(await q.one('SELECT product_number FROM product_numbers WHERE product_number = $1', 'ENTWURF-001'));
});
