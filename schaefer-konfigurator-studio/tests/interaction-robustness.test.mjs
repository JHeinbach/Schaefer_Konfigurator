/* =====================================================================
   Regressionen für schnelle Änderungen und Fehlerfälle
   Inhalt
     1. Autospeichern serialisiert, bündelt und wartet bis zur letzten Änderung
     2. Fehler behalten ungespeicherte Daten; Abbau stoppt ausstehende Arbeit
     3. HTTP-Fehler, ungültige Bestätigungen, Timeout und bewusster Abbruch
     4. Geteilte Produkte, deflate-raw-Fallback und beschädigte Eingänge
     5. Datei-Zuordnung und leere/zu große Dateien
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutosave } from '../public/assets/js/autosave.js';
import { requestJson, RequestError } from '../public/assets/js/request.js';
import { packSelection, unpackSelection } from '../public/assets/js/share-state.js';
import { draftRecovery } from '../public/assets/js/draft-recovery.js';
import { lockerLayout, modelDimensions } from '../shared/model-dimensions.js';
import { checkUploadFile } from '../public/assets/js/intern/upload.js';
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('Autospeichern: langsame Antwort und weitere Änderungen werden ohne Überholen vollständig gespeichert', async () => {
  let state = 'A', revision = 1, concurrent = 0, maximum = 0;
  const first = deferred(), writes = [], states = [];
  const saver = createAutosave({ delay: 10000, read: () => ({ state, revision }), write: async value => { concurrent++; maximum = Math.max(maximum, concurrent); writes.push(value); if (writes.length === 1) await first.promise; revision++; concurrent--; }, onState: s => states.push(s) });
  saver.mark(); const flushed = saver.flush(); await Promise.resolve();
  state = 'B'; saver.mark(); state = 'C'; saver.mark();
  assert.equal(saver.flush(), flushed); assert.equal(writes.length, 1);
  first.resolve(); await flushed;
  assert.deepEqual(writes, [{ state: 'A', revision: 1 }, { state: 'C', revision: 2 }]);
  assert.equal(maximum, 1); assert.equal(saver.pending, false); assert.equal(states.at(-1), 'ok'); saver.dispose();
});
test('Autospeichern: Fehler behält Daten und ist ohne neue Änderung erneut versuchbar', async () => {
  let attempts = 0; const states = [];
  const saver = createAutosave({ read: () => 'Entwurf', write: async () => { if (++attempts === 1) throw new Error('offline'); }, onState: s => states.push(s) });
  saver.mark(); await assert.rejects(saver.flush(), /offline/); assert.equal(saver.pending, true); assert.equal(states.at(-1), 'err');
  await saver.flush(); assert.equal(saver.pending, false); assert.equal(attempts, 2); saver.dispose();
});
test('Autospeichern: ungültiger Snapshot und Verlassen lösen keine verspätete Speicherung aus', async () => {
  let calls = 0;
  const saver = createAutosave({ read: () => { throw new Error('ungültige Zahl'); }, write: async () => calls++ });
  saver.mark(); await assert.rejects(saver.flush(), /ungültige Zahl/); assert.equal(calls, 0); saver.dispose(); await saver.flush(); assert.equal(calls, 0);
});
test('HTTP: ungültige erfolgreiche Antworten werden nicht als gespeichert gewertet', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>Gateway</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  await assert.rejects(requestJson('/test'), error => error.code === 'antwort_unlesbar' && /bereits übernommen/.test(error.hint));
});
test('HTTP: Proxyfehler und Drosselung erhalten verständliche Handlungshinweise', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Bad Gateway', { status: 502 }));
  await assert.rejects(requestJson('/test'), error => error.code === 'http_502' && !!error.hint && !error.message.includes('Bad Gateway'));
  globalThis.fetch.mock.restore();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ fehler: 'Zu viele Versuche', code: 'limit' }, { status: 429 }));
  await assert.rejects(requestJson('/test'), error => error.code === 'limit' && /warten/.test(error.hint));
});
test('HTTP: Timeout und expliziter Abbruch werden unterschieden', async t => {
  t.mock.method(globalThis, 'fetch', async (_, opts) => new Promise((_, reject) => { if (opts.signal.aborted) reject(opts.signal.reason); else opts.signal.addEventListener('abort', () => reject(opts.signal.reason), { once: true }); }));
  await assert.rejects(requestJson('/test', { timeoutMs: 5 }), error => error instanceof RequestError && error.code === 'zeitueberschreitung');
  const controller = new AbortController(); controller.abort();
  await assert.rejects(requestJson('/test', { signal: controller.signal }), error => error.name === 'AbortError');
});
test('HTTP: leere 204-Antwort ist erlaubt; Bestätigungen werden unverändert geliefert', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 })); assert.equal(await requestJson('/test'), null);
  globalThis.fetch.mock.restore(); t.mock.method(globalThis, 'fetch', async () => Response.json({ revision: 7 })); assert.deepEqual(await requestJson('/test'), { revision: 7 });
});
test('Teilen: importiertes anderes Produkt bleibt im Link erhalten', async () => {
  const values = { abteile: '4', farbe: 'blau', text: 'Maße ü ß' };
  const code = await packSelection(values, 'anderes-produkt'); assert.deepEqual(await unpackSelection(code), { p: 'anderes-produkt', v: values });
});
test('Teilen: Browser ohne deflate-raw-Unterstützung bekommt einen gültigen JSON-Link', async t => {
  t.mock.property(globalThis, 'CompressionStream', class { constructor() { throw new Error('Nicht unterstützt'); } });
  const code = await packSelection({ a: '1' }, 'spind'); assert.equal(code[0], 'j'); assert.deepEqual(await unpackSelection(code), { p: 'spind', v: { a: '1' } });
});
test('Teilen: fehlende Entpackfunktion erklärt den nächsten Schritt', async t => {
  const code = await packSelection({ a: '1' }, 'spind'); assert.equal(code[0], 'z');
  t.mock.property(globalThis, 'DecompressionStream', undefined); await assert.rejects(unpackSelection(code), /aktuellen Browser/);
});
test('Teilen: beschädigte Links, falsche Auswahlformen und übergroße Daten werden abgelehnt', async () => {
  for (const code of ['x123', 'z!', '', 'j' + 'a'.repeat(2200000)]) await assert.rejects(unpackSelection(code));
  await assert.rejects(packSelection([], 'spind')); await assert.rejects(packSelection({ text: 'a'.repeat(1048576) }, 'spind'));
});
test('Upload: Zieltyp, leere Dateien und Größenlimit werden vor dem Senden geprüft', () => {
  assert.equal(checkUploadFile({ name: 'MODELL.GLB', size: 100 }, 'modell'), 'glb');
  assert.throws(() => checkUploadFile({ name: 'foto.png', size: 100 }, 'modell'), error => error.code === 'datei_zuordnung');
  assert.throws(() => checkUploadFile({ name: 'modell.glb', size: 100 }, 'bild'), error => error.code === 'datei_zuordnung');
  assert.throws(() => checkUploadFile({ name: 'modell.glb', size: 0 }), error => error.code === 'leer');
  assert.throws(() => checkUploadFile({ name: 'modell.glb', size: 151 * 1048576 }), error => error.code === 'zu_gross');
});

test('Vorlagenmaße berücksichtigen Rahmen, Sockel und Sitzbank ohne vorherigen 3D-Aufbau', () => {
  assert.deepEqual(modelDimensions({ type: 'builder', builder: 'locker' }, { compartments: 4, compWidth: '300', height: 1700, depth: 500, base: 'sitzbank' }), { w: 1230, h: 2120, d: 820, exact: true });
  assert.deepEqual(lockerLayout({ compartments: 3, compWidth: '400', base: 'sockel' }).dims, { w: 1230, h: 1800, d: 500, exact: true });
  assert.deepEqual(lockerLayout({ compartments: 2, base: 'sockel' }).dims, { w: 630, h: 1800, d: 500, exact: true });
});

test('HTTP: Zeitgrenze gilt auch während einer stockenden Antwortübertragung', async t => {
  t.mock.method(globalThis, 'fetch', async (_, opts) => ({ ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: () => new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(opts.signal.reason), { once: true })) }));
  await assert.rejects(requestJson('/test', { timeoutMs: 5 }), error => error.code === 'zeitueberschreitung');
});

test('Lokaler Entwurf derselben Vorgangsrevision wird wiederhergestellt; fremder oder neuerer Stand bleibt geschützt', () => {
  const saved = { id: 'K26-00001', revision: 3, dirtyFrom: JSON.stringify({ a: 'alt' }), qty: 1, title: 'Alt', status: 'entwurf' };
  const draft = { savedId: saved.id, savedRevision: 3, v: { a: 'neu' }, quantity: 2, name: 'Neu' };
  assert.equal(draftRecovery(draft, saved), 'restore');
  assert.equal(draftRecovery(draft, { ...saved, revision: 4 }), 'conflict');
  assert.equal(draftRecovery(draft, { ...saved, status: 'angebot' }), 'conflict');
  assert.equal(draftRecovery(draft, { ...saved, id: 'K26-00002' }), 'none');
  assert.equal(draftRecovery({ ...draft, v: [] }, saved), 'none');
  assert.equal(draftRecovery({ ...draft, v: { a: 'alt' }, quantity: 1, name: 'Alt' }, saved), 'none');
});
