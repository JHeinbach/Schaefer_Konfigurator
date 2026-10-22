/* =====================================================================
   Inhalt: Entwurfsvorschau – Herkunft, Produktbindung, Reihenfolge und Abbau
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { connectEditorPreview, serveEditorPreview } from '../public/assets/js/editor-preview.js';

const type = suffix => 'schaefer:editor-preview:' + suffix;
function endpoint() {
  const listeners = new Map(), sent = [];
  return {
    location: { origin: 'https://konfig.example' }, sent,
    addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
    dispatch(name, event) { for (const fn of listeners.get(name) || []) fn(event); },
    postMessage(data, origin) { sent.push({ data, origin }); },
  };
}
const definition = () => ({ id: 'tuer', model: { type: 'glb' }, characteristics: [], name: 'Entwurf' });

test('Vorschau nimmt ausschließlich Nachrichten des eigenen Elternfensters und Produkts an', () => {
  const win = endpoint(), parent = endpoint(), applied = [];
  win.parent = parent;
  const stop = serveEditorPreview({ win, productId: 'tuer', apply: def => applied.push(def) });
  const data = { type: type('definition'), revision: 1, definition: definition() };
  const dispatch = (source, origin, payload = data) => win.dispatch('message', { source, origin, data: payload });
  dispatch(parent, 'https://fremd.example'); dispatch({}, win.location.origin);
  dispatch(parent, win.location.origin, { ...data, definition: { ...definition(), id: 'anderes-produkt' } });
  dispatch(parent, win.location.origin, { ...data, definition: { id: 'tuer' } });
  assert.equal(applied.length, 0);
  dispatch(parent, win.location.origin);
  assert.deepEqual(applied, [definition()]);
  applied[0].name = 'Geändert'; assert.equal(data.definition.name, 'Entwurf');
  assert.deepEqual(parent.sent.at(-1), { data: { type: type('applied'), revision: 1 }, origin: win.location.origin });
  stop(); dispatch(parent, win.location.origin, { ...data, revision: 2 }); assert.equal(applied.length, 1);
});

test('Veraltete Entwürfe überschreiben keine neuere Vorschau; fehlgeschlagene Aktualisierung bleibt wiederholbar', () => {
  const win = endpoint(); win.parent = endpoint(); const names = [];
  serveEditorPreview({ win, productId: 'tuer', apply: def => { if (def.name === 'Fehler') throw new Error('Ungültiger Entwurf'); names.push(def.name); } });
  const send = (revision, name) => win.dispatch('message', { origin: win.location.origin, source: win.parent, data: { type: type('definition'), revision, definition: { ...definition(), name } } });
  send(2, 'Neu'); send(1, 'Alt'); send(2, 'Doppelt'); send(NaN, 'Ungültig'); send(3, 'Fehler');
  assert.deepEqual(names, ['Neu']); assert.equal(win.parent.sent.at(-1).data.type, type('error'));
  send(3, 'Korrigiert'); assert.deepEqual(names, ['Neu', 'Korrigiert']);
});

test('Editor sendet den neuesten ungespeicherten Entwurf erst nach Bereitschaft und verbindet nach Neuladen erneut', () => {
  const win = endpoint(), frame = endpoint(); frame.contentWindow = endpoint(); let def = definition(); const states = [];
  const bridge = connectEditorPreview({ win, frame, read: () => def, onStatus: state => states.push(state) });
  bridge.update(); def = { ...def, name: 'Noch ungespeichert' };
  const ready = (source = frame.contentWindow, origin = win.location.origin) => win.dispatch('message', { source, origin, data: { type: type('ready') } });
  ready({}, win.location.origin); ready(frame.contentWindow, 'https://fremd.example');
  assert.equal(frame.contentWindow.sent.filter(x => x.data.definition).length, 0);
  ready(); assert.equal(frame.contentWindow.sent.at(-1).data.definition.name, 'Noch ungespeichert');
  win.dispatch('message', { source: frame.contentWindow, origin: win.location.origin, data: { type: type('applied'), revision: 0 } });
  assert.equal(states.at(-1), 'updating');
  win.dispatch('message', { source: frame.contentWindow, origin: win.location.origin, data: { type: type('applied'), revision: 1 } });
  assert.equal(states.at(-1), 'ready');
  frame.dispatch('load'); bridge.update(); assert.equal(frame.contentWindow.sent.at(-1).data.type, type('connect'));
  ready(); assert.equal(frame.contentWindow.sent.at(-1).data.revision, 2);
  bridge.dispose(); const count = frame.contentWindow.sent.length; ready(); frame.dispatch('load'); assert.equal(frame.contentWindow.sent.length, count);
});
