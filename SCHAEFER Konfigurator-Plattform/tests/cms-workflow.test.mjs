import { registerNumber } from '../server/lib/services.js';
import { extendedNumber, checkEndNumber } from '../shared/engine.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb, q, getDb } from '../server/lib/db.js';
import { writeDraft, releaseProduct, runDueReleases, plannedRelease, cancelReleaseJobs, restoreDraftHistory, discardDraft } from '../server/lib/product-workflow.js';
import { publishedDefinition, productListItem } from '../server/lib/services.js';
import { DraftWriter } from '../public/assets/js/intern/draft-writer.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'schaefer-cms-'));
openDb(dir);
after(() => { getDb().close(); fs.rmSync(dir, { recursive: true, force: true }); });
const actor = { name: 'Testredaktion', username: 'test', kind: 'mitarbeiter' };
const base = JSON.parse(fs.readFileSync(new URL('../data/seed/products/02-fs-serie.json', import.meta.url), 'utf8'));
let count = 0;
function fixture() {
  const id = 'cms-test-' + ++count, def = { ...structuredClone(base), id, name: 'Bisheriger Name' };
  q.run("INSERT INTO products(id,name,family,status,published_version,created_at) VALUES(?,?,?,'live',1,?)", id, def.name, def.family, '2026-01-01T00:00:00.000Z');
  q.run('INSERT INTO product_versions(product_id,version,definition,published_at) VALUES(?,1,?,?)', id, JSON.stringify(def), '2026-01-01T00:00:00.000Z');
  return { id, def };
}
test('Scheduled release preserves current live definition and activates precisely once', () => {
  const { id, def } = fixture(); def.name = 'Zukünftiger Name';
  const saved = writeDraft(id, def, actor, 0);
  const future = new Date(Date.now() + 3600000).toISOString();
  const r = releaseProduct(id, actor, 'Planung', { liveAb: future, expectedRevision: saved.revision });
  assert.equal(r.scheduled, true); assert.equal(publishedDefinition(id).name, 'Bisheriger Name');
  assert.equal(q.get('SELECT status FROM products WHERE id=?', id).status, 'live');
  assert.equal(plannedRelease(id).version, 2);
  assert.deepEqual(runDueReleases(future), [{ productId: id, version: 2, action: 'published' }]);
  assert.equal(publishedDefinition(id).name, 'Zukünftiger Name');
  assert.deepEqual(runDueReleases(future), []);
});
test('Concurrent editor gets 409, original changes retained', () => {
  const { id, def } = fixture(); def.name = 'Redaktion A';
  writeDraft(id, def, actor, 0);
  def.name = 'Redaktion B';
  assert.throws(() => writeDraft(id, def, actor, 0), err => err.status === 409);
  assert.equal(JSON.parse(q.get('SELECT draft FROM products WHERE id=?', id).draft).name, 'Redaktion A');
});
test('Draft history restores a previous state without modifying live', () => {
  const { id, def } = fixture(); def.name = 'Arbeitsstand A'; writeDraft(id, def, actor, 0);
  def.name = 'Arbeitsstand B'; writeDraft(id, def, actor, 1);
  const row = q.get('SELECT id FROM product_draft_history WHERE product_id=? AND revision=1', id);
  const result = restoreDraftHistory(id, row.id, actor, 2);
  assert.equal(result.revision, 3);
  assert.equal(JSON.parse(q.get('SELECT draft FROM products WHERE id=?', id).draft).name, 'Arbeitsstand A');
  assert.equal(publishedDefinition(id).name, 'Bisheriger Name');
});
test('Cancelling a release prevents later publication', () => {
  const { id, def } = fixture(); writeDraft(id, def, actor, 0);
  const future = new Date(Date.now() + 3600000).toISOString();
  releaseProduct(id, actor, '', { liveAb: future, expectedRevision: 1 });
  cancelReleaseJobs(id, actor); runDueReleases(future);
  assert.equal(publishedDefinition(id)._version, 1);
});
test('Expired campaigns are not published after a server downtime', () => {
  const { id, def } = fixture(); writeDraft(id, def, actor, 0);
  const start = new Date(Date.now() + 3600000).toISOString(), end = new Date(Date.now() + 7200000).toISOString();
  releaseProduct(id, actor, '', { liveAb: start, liveBis: end });
  runDueReleases(end);
  assert.equal(publishedDefinition(id)._version, 1);
  assert.equal(q.get('SELECT state FROM product_release_jobs WHERE product_id=?', id).state, 'expired');
});
test('Scheduled expiry never takes a newer independently published version offline', () => {
  const { id, def } = fixture(); writeDraft(id, def, actor, 0);
  const end = new Date(Date.now() + 3600000).toISOString();
  releaseProduct(id, actor, '', { liveBis: end });
  q.run('UPDATE products SET published_version=3 WHERE id=?', id);
  runDueReleases(end);
  assert.equal(q.get('SELECT status FROM products WHERE id=?', id).status, 'live');
});
test('Invalid dates and stale release requests cannot create versions', () => {
  const { id, def } = fixture(); writeDraft(id, def, actor, 0);
  assert.throws(() => releaseProduct(id, actor, '', { liveAb: 'morgen' }), e => e.status === 400);
  assert.throws(() => releaseProduct(id, actor, '', { liveAb: '2030-01-01T12:00' }), e => e.status === 400);
  assert.throws(() => releaseProduct(id, actor, '', { expectedRevision: 0 }), e => e.status === 409);
  assert.equal(q.get('SELECT COUNT(*) n FROM product_versions WHERE product_id=?', id).n, 1);
});
test('Discard keeps recoverable draft and restores public metadata', () => {
  const { id, def } = fixture(); def.name = 'Unveröffentlichter Entwurf'; writeDraft(id, def, actor, 0);
  const p = q.get('SELECT * FROM products WHERE id=?', id);
  assert.equal(productListItem(p, publishedDefinition(id)).name, 'Bisheriger Name');
  discardDraft(id, actor, 1);
  assert.equal(q.get('SELECT name FROM products WHERE id=?', id).name, 'Bisheriger Name');
  assert.equal(q.get('SELECT COUNT(*) n FROM product_draft_history WHERE product_id=?', id).n, 1);
});
test('Autosave serializes requests and flush waits for changes typed during saving', async () => {
  let resolveFirst, active = 0, maxActive = 0; const requests = [];
  const writer = new DraftWriter({ revision: 0, send: async payload => {
    active++; maxActive = Math.max(maxActive, active); requests.push(payload);
    if (requests.length === 1) await new Promise(r => { resolveFirst = r; });
    active--; return { revision: payload.expectedRevision + 1 };
  } });
  writer.mark({ name: 'A' }); const a = writer.flush();
  writer.mark({ name: 'B' }); const b = writer.flush();
  resolveFirst(); await Promise.all([a, b]);
  assert.equal(maxActive, 1); assert.equal(requests.length, 2);
  assert.deepEqual(requests[1], { definition: { name: 'B' }, expectedRevision: 1 });
  assert.equal(writer.dirty, false);
});
test('Failed saves remain dirty; conflicts do not automatically overwrite another editor', async () => {
  let attempts = 0;
  const writer = new DraftWriter({ revision: 0, send: async () => { attempts++; throw Object.assign(new Error('Konflikt'), { status: 409 }); } });
  writer.mark({ name: 'Eigene Eingabe' });
  await assert.rejects(writer.flush()); await assert.rejects(writer.flush());
  assert.equal(writer.dirty, true); assert.equal(attempts, 1);
});

test('Number collisions never reopen another configuration and retain valid check digits',()=>{
 const def={id:'collision-test'};
 const first={numbers:{endNumber:'TEST-00000000-0',configuredNumber:'TEST-00000000-0',canonical:'collision-test|a=1',isCatalogItem:false}};
 assert.equal(registerNumber(def,first),'TEST-00000000-0');
 const canonical='collision-test|a=2';
 q.run('INSERT INTO product_numbers(nummer,product_id,canonical,created_at) VALUES(?,?,?,?)',extendedNumber('TEST',canonical,10),def.id,'different canonical',new Date().toISOString());
 const second={numbers:{endNumber:first.numbers.endNumber,configuredNumber:first.numbers.endNumber,canonical,isCatalogItem:false}};
 const result=registerNumber(def,second);assert.ok(checkEndNumber(result));assert.equal(result.split('-')[1].length,24);
 assert.equal(q.get('SELECT canonical FROM product_numbers WHERE nummer=?',result).canonical,canonical);
 second.numbers.endNumber='OTHER-00000000-0';assert.equal(registerNumber(def,second),result);
});
