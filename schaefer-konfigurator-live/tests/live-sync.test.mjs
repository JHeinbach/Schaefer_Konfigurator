/* =====================================================================
   SCHÄFER Konfigurator Live – Browser-Bausteine der Zusammenarbeit (public/assets/js/live-sync.js)
   ---------------------------------------------------------------------
   Inhalt
     1. diffValues: nur geänderte Merkmale, entfernte Merkmale als unset
     2. createPoller: fragt regelmäßig, pausiert in Hintergrund-Tabs, wartet nach Fehlern länger,
        fragt beim Zurückkehren sofort
     3. watchChanges: meldet nur echte Änderungen der Marke (nicht die erste Abfrage)
     4. Entwurf ohne ausstehende Änderungen wird beim Öffnen nicht als Konflikt gemeldet
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { diffValues, isEmptyPatch, changedKeys, createPoller, watchChanges, newSessionKey, presenceText, initials } from '../public/assets/js/live-sync.js';
import { draftRecovery } from '../public/assets/js/draft-recovery.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
function fakeDoc() {
  const l = new Set();
  return { hidden: false, addEventListener: (t, f) => l.add(f), removeEventListener: (t, f) => l.delete(f), fire() { for (const f of l) f(); } };
}

test('diffValues: nur Geändertes, Entferntes als unset, gleiche Stände ergeben nichts', () => {
  const p = diffValues({ a: '1', b: '2', c: '3' }, { a: '1', b: '5', d: '4' });
  assert.deepEqual(p, { set: { b: '5', d: '4' }, unset: ['c'] });
  assert.ok(isEmptyPatch(diffValues({ a: '1' }, { a: '1' })));
  assert.deepEqual(changedKeys({ a: 1, b: 2 }, { a: 1, b: 3, c: 1 }).sort(), ['b', 'c']);
  assert.match(newSessionKey(null), /^[a-z0-9]{8,40}$/);
  assert.equal(initials('Lena Kunde (Muster Werke GmbH)'), 'LK');
  assert.equal(presenceText({ name: 'Vera', art: 'mitarbeiter', ort: 'intern' }), 'Vera – im Mitarbeiterbereich');
});

test('createPoller: regelmäßig, Pause im Hintergrund, längere Wartezeit nach Fehlern, sofort beim Zurückkehren', async () => {
  const doc = fakeDoc(); let n = 0, fail = false;
  const p = createPoller({ doc, win: null, interval: () => 20, run: async () => { n++; if (fail) throw new Error('weg'); } });
  p.start(); await wait(75);
  assert.ok(n >= 3, `fragt regelmäßig (${n})`);
  doc.hidden = true; const before = n; await wait(60);
  assert.ok(n - before <= 1, 'Hintergrund-Tab fragt nicht weiter');
  doc.hidden = false; doc.fire(); await wait(10);
  assert.ok(n > before, 'beim Zurückkehren sofort');
  fail = true; const atFail = n; await wait(120);
  assert.ok(n - atFail <= 2, 'nach Fehler längere Pause'); assert.ok(p.failures >= 1);
  p.stop(); const stopped = n; await wait(50); assert.equal(n, stopped, 'gestoppt');
});

test('watchChanges: erste Marke ist der Ausgangsstand, danach nur bei Änderung', async () => {
  const doc = fakeDoc(); let marke = 'a', changes = 0;
  const w = watchChanges({ doc, win: null, every: 15, fetchMarker: async () => marke, onChange: () => { changes++; } });
  await wait(60); assert.equal(changes, 0);
  marke = 'b'; await wait(40); assert.equal(changes, 1);
  await wait(40); assert.equal(changes, 1, 'gleiche Marke: keine weitere Meldung');
  w.stop();
});

test('Entwurf: vollständig gesendeter Live-Stand (pending: false) ist kein Konflikt; offene Änderungen schon', () => {
  const saved = { id: 'K26-00001', revision: 7, status: 'entwurf', dirtyFrom: JSON.stringify({ a: '1' }), qty: 1, title: 'T' };
  const draft = { savedId: 'K26-00001', savedRevision: 5, v: { a: '2' }, quantity: 1, name: 'T' };
  assert.equal(draftRecovery({ ...draft, pending: false }, saved), 'none');
  assert.equal(draftRecovery({ ...draft, pending: true }, saved), 'conflict');
  assert.equal(draftRecovery({ ...draft, savedRevision: 7, pending: true }, saved), 'restore');
});
