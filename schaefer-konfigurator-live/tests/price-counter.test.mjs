/* =====================================================================
   Preiszähler – Verhalten bei schnellen und unterbrochenen Preisänderungen
   Inhalt
     1. Monotone Cent-Anzeige und exakter Endpreis in beiden Richtungen
     2. Überholende Auswahl, fehlender Preis und identische Wiederholungen
     3. Reduzierte Bewegung und pausierte Seiten ohne veraltete Zwischenstände
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPriceCounter } from '../public/assets/js/price-counter.js';

function setup() {
  let time = 0, id = 0, reduce = false;
  const queue = new Map(), rendered = [], announced = [];
  const counter = createPriceCounter({
    render: value => rendered.push(value), announce: value => announced.push(value),
    reduced: () => reduce, now: () => time,
    requestFrame: fn => { queue.set(++id, fn); return id; }, cancelFrame: key => queue.delete(key),
  });
  function step(ms) { time += ms; const frames = [...queue.values()]; queue.clear(); frames.forEach(fn => fn(time)); }
  return { counter, rendered, announced, queue, step, reduce: () => { reduce = true; } };
}
test('Preis zählt in ganzen Cent monoton hoch und herunter und endet exakt', () => {
  const s = setup(); s.counter.set(104601);
  for (let i = 0; i < 45; i++) s.step(16);
  assert.equal(s.counter.value, 104601); assert.equal(s.queue.size, 0);
  assert.ok(s.rendered.every(Number.isSafeInteger));
  assert.ok(s.rendered.every((n, i, list) => !i || n >= list[i - 1]));
  const start = s.rendered.length; s.counter.set(87900);
  for (let i = 0; i < 45; i++) s.step(16);
  assert.equal(s.counter.value, 87900);
  assert.ok(s.rendered.slice(start).every((n, i, list) => !i || n <= list[i - 1]));
  assert.deepEqual(s.announced, [104601, 87900]);
});
test('Schnelle neue Auswahl beginnt am sichtbaren Preis, ohne alten Zielpreis durchzusetzen', () => {
  const s = setup(); s.counter.set(100000); s.step(180);
  const visible = s.counter.value; s.counter.set(30000);
  assert.equal(s.counter.value, visible); assert.equal(s.queue.size, 1);
  s.step(100); assert.ok(s.counter.value < visible && s.counter.value > 30000);
  s.step(1000); assert.equal(s.counter.value, 30000); assert.equal(s.queue.size, 0);
  assert.ok(!s.rendered.includes(100000));
});
test('Identische Renderwiederholungen starten den Zähler nicht wieder von vorn', () => {
  const s = setup(); s.counter.set(87900);
  for (let i = 0; i < 8; i++) { s.step(100); s.counter.set(87900); }
  assert.equal(s.counter.value, 87900); assert.equal(s.queue.size, 0);
  assert.deepEqual(s.announced, [87900]);
});
test('Auf Anfrage erscheint auch initial; fehlender Preis bricht die laufende Anzeige ab', () => {
  const s = setup(); s.counter.set(null); assert.deepEqual(s.rendered, [null]);
  s.counter.set(87900); s.step(100); s.counter.set(null);
  assert.equal(s.counter.value, null); assert.equal(s.queue.size, 0);
  s.step(1000); assert.equal(s.rendered.at(-1), null);
  s.counter.set(61900); s.step(1000); assert.equal(s.counter.value, 61900);
});
test('Reduzierte Bewegung setzt sofort den Endpreis, auch während eines laufenden Zählers', () => {
  const s = setup(); s.counter.set(87900); s.step(100); s.reduce(); s.step(16);
  assert.equal(s.counter.value, 87900); assert.equal(s.queue.size, 0);
  s.counter.set(72900); assert.equal(s.counter.value, 72900); assert.equal(s.queue.size, 0);
});
test('Beim Verstecken beendet finish die Animation, ohne Zwischenwerte anzukündigen', () => {
  const s = setup(); s.counter.set(104601); s.step(100); s.counter.finish();
  assert.equal(s.counter.value, 104601); assert.equal(s.queue.size, 0);
  assert.deepEqual(s.announced, [104601]);
});
