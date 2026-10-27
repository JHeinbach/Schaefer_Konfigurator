/* =====================================================================
   Manuelles Entwurf-Speichern – Regressionen
   Inhalt
     1. Eingaben erzeugen keine automatischen Schreibzugriffe
     2. Ein ausdrücklicher Aufruf speichert genau seinen Stand
     3. Fehler, Mehrfachklicks und Verlassen behalten konsistente Daten
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraftSession } from '../public/assets/js/draft-session.js';
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
test('Änderungen markieren und Warten speichern nichts; nur save schreibt', async () => {
  let data = 'alt'; const writes = [], states = [];
  const session = createDraftSession({ read: () => data, write: async value => writes.push(value), onState: s => states.push(s) });
  data = 'neu'; session.mark(); session.mark(); await session.wait(); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(writes, []); assert.equal(session.dirty, true); assert.equal(states.at(-1), 'dirty');
  await session.save(); assert.deepEqual(writes, ['neu']); assert.equal(session.dirty, false); assert.equal(states.at(-1), 'ok');
  await session.save(); assert.equal(writes.length, 1); session.dispose();
});
test('Eingaben während einer Speicherung werden nicht ohne weiteren Klick mitgespeichert', async () => {
  let data = 'erster Stand'; const writes = [], gate = deferred();
  const session = createDraftSession({ read: () => data, write: async value => { writes.push(value); if (writes.length === 1) await gate.promise; } });
  session.mark(); const first = session.save();
  data = 'spätere Eingabe'; session.mark(); assert.equal(session.save(), first);
  gate.resolve(); await first;
  assert.deepEqual(writes, ['erster Stand']); assert.equal(session.dirty, true);
  await session.wait(); assert.equal(writes.length, 1);
  await session.save(); assert.deepEqual(writes, ['erster Stand', 'spätere Eingabe']); assert.equal(session.dirty, false);
});
test('Speicherfehler bewahrt Änderungen und lässt sich ausdrücklich erneut versuchen', async () => {
  let attempts = 0; const states = [];
  const session = createDraftSession({ read: () => 'Entwurf', write: async () => { if (++attempts === 1) throw new Error('offline'); }, onState: s => states.push(s) });
  session.mark(); await assert.rejects(session.save(), /offline/); assert.equal(session.dirty, true); assert.equal(states.at(-1), 'err');
  await session.save(); assert.equal(session.dirty, false); assert.equal(attempts, 2);
});
test('Ungültige Zahlen lösen keine Anfrage aus; Verwerfen startet keine verspätete Speicherung', async () => {
  let writes = 0;
  const invalid = createDraftSession({ read: () => { throw new Error('ungültig'); }, write: async () => writes++ });
  invalid.mark(); await assert.rejects(invalid.save(), /ungültig/); assert.equal(writes, 0);
  invalid.dispose(); await invalid.save(); assert.equal(writes, 0);
  const closed = createDraftSession({ read: () => 'ungespeichert', write: async () => writes++ });
  closed.mark(); closed.dispose(); await closed.save(); assert.equal(writes, 0);
});
