/* Inhalt: Abgleich des geteilten Warenkorbs bei verspäteten Antworten, Netzfehler und vollem Warenkorb. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWarenkorb } from '../app/konfigurator/warenkorb.js';

function umgebung(t, api) {
  const speicher = new Map(), hinweise = [];
  const global = { document: { querySelectorAll: () => [] }, addEventListener() {},
    localStorage: { getItem: k => speicher.get(k), setItem: (k, v) => speicher.set(k, v), removeItem: k => speicher.delete(k) } };
  for (const [k, v] of Object.entries(global)) {
    const alt = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { configurable: true, value: v });
    t.after(() => { if (alt) Object.defineProperty(globalThis, k, alt); else delete globalThis[k]; });
  }
  const starten = () => createWarenkorb({ api, onHinweis: h => hinweise.push(h) });
  const korb = starten();
  return { korb, starten, hinweise };
}
const pos = i => ({ id: 'p' + i, zustand: { breite: String(i) }, menge: 1 });
const server = { schluessel: 'test', nummer: 7, positionen: [] };

test('Späte Antwort nach lokaler Änderung überschreibt die Stückzahl auch nach dem Upload nicht', async t => {
  const laden = Promise.withResolvers();
  const { korb } = umgebung(t, url => url.endsWith('oeffnen') ? laden.promise : server);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = korb.hinzufuegen(pos(1)); await korb.anlegen();
  const holt = korb.aktualisieren();
  korb.setzeMenge(p.id, 9); t.mock.timers.tick(650); await Promise.resolve();
  assert.ok(!korb.verbindung().offen);
  laden.resolve(server); await holt;
  assert.equal(korb.stueck(), 9);
});
test('Nach dem Trennen stellt eine verspätete Antwort die Verbindung nicht wieder her', async t => {
  const laden = Promise.withResolvers();
  const { korb } = umgebung(t, url => url.endsWith('oeffnen') ? laden.promise : server);
  await korb.anlegen(); const holt = korb.aktualisieren();
  korb.trennen(); laden.resolve({ ...server, positionen: [pos(2)] }); await holt;
  assert.equal(korb.verbindung(), null); assert.equal(korb.anzahl(), 0);
});
test('Netzfehler beim Abgleich übersteht einen Seitenwechsel', async t => {
  let aufrufe = 0;
  const { korb, starten, hinweise } = umgebung(t, async (url, opts) => {
    if (url.endsWith('speichern')) {
      assert.equal(opts.body.positionen[0].menge, 4);
      if (++aufrufe === 1) throw Error('offline');
    }
    return server;
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await korb.anlegen(); korb.hinzufuegen({ ...pos(1), menge: 4 });
  t.mock.timers.tick(650); await Promise.resolve();
  assert.equal(hinweise.length, 1); assert.ok(korb.verbindung().offen);
  const neu = starten(); await neu.aktualisieren();
  assert.equal(aufrufe, 2); assert.equal(neu.stueck(), 4); assert.ok(!neu.verbindung().offen);
});
test('Mehr als zwölf verschiedene Ausführungen beim Verbinden lassen die lokale Auswahl vollständig', async t => {
  const { korb } = umgebung(t, () => ({ ...server, positionen: Array.from({ length: 12 }, (_, i) => pos(i)) }));
  const hier = korb.hinzufuegen(pos(15));
  await assert.rejects(korb.verbinden('test'), /12 Ausführungen/);
  assert.deepEqual(korb.lesen(), [hier]); assert.equal(korb.verbindung(), null);
});
