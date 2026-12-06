// Oberfläche ohne Browser: index.html in jsdom, app.js laden, klicken, Ergebnis prüfen.
// Braucht jsdom (nicht im Projekt): JSDOM_PFAD=/pfad/zu/node_modules/jsdom npm test – sonst übersprungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const pfad = process.env.JSDOM_PFAD;
let dom = null;
if (pfad) {
  const { JSDOM } = await import(pathToFileURL(`${pfad}/lib/api.js`).href);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  dom = new JSDOM(html, { url: 'https://example.test/ast31/', pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.CSS = { escape: s => String(s).replace(/["\\]/g, '\\$&') };
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.scrollTo = () => {};
  for (const k of ['window', 'document', 'localStorage', 'history', 'location', 'navigator', 'CSS', 'FormData', 'Event', 'HTMLElement', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'scrollTo', 'print'])
    Object.defineProperty(globalThis, k, { value: w[k] ?? (() => {}), configurable: true, writable: true });
  await import('../js/app.js');
}
const d = () => dom.window.document;
const klick = sel => { const el = d().querySelector(sel); assert.ok(el, `fehlt: ${sel}`); el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); };
const A = () => dom.window.AST31 || globalThis.window.AST31;

test('Oberfläche: Schritte, Auswahl, Sperren mit Begründung', { skip: !pfad }, () => {
  assert.match(d().querySelector('.ds-cur .t').textContent, /Tisch/);
  klick('[data-k="antrieb"][data-v="\\"el\\""]');
  assert.equal(A().zustand.antrieb, 'el');
  assert.equal(A().zustand.gestell, '9006');
  const grau = d().querySelector('[data-k="gestell"][data-v="\\"7035\\""]');
  assert.equal(grau.getAttribute('aria-disabled'), 'true');
  assert.match(grau.querySelector('.opt-tip').textContent, /Weißaluminium/);
  klick('[data-ds="weiter"]');
  assert.match(d().querySelector('.ds-cur .t').textContent, /Blenden/);
  assert.equal(d().querySelector('[data-k="seitenblende"][data-v="\\"beide\\""]').getAttribute('aria-disabled'), 'true');
});

test('Oberfläche: Aufbau, Mengen, Halter, Anordnung frei', { skip: !pfad }, () => {
  klick('[data-geh="2"]');
  klick('[data-k="aufbau"][data-v="\\"hoch\\""]');
  klick('[data-k="lochwaende"][data-v="2"]');
  klick('[data-k="boeden"][data-v="2"]');
  assert.equal(A().zustand.boeden, 2);
  assert.equal(d().querySelector('[data-k="boeden"][data-v="3"]').getAttribute('aria-disabled'), 'true');
  klick('[data-k="energie"][data-v="true"]');
  assert.equal(A().zustand.energie, true);
  klick('[data-geh="3"]');
  klick('[data-menge="halter.monitor"][data-d="1"]');
  assert.equal(A().zustand.halter.monitor, 1);
  klick('[data-geh="4"]');
  klick('[data-anordnung="frei"]');
  assert.ok(A().zustand.anordnung);
  const r = d().querySelector('[data-an="boden.0.neig"]');
  r.value = '25'; r.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(A().zustand.anordnung.boden[0].neig, 25);
  assert.ok(d().querySelector('#anSvg [data-zieh="lw-1"]'));
});

test('Oberfläche: Rückgängig, Zusammenfassung mit Stückliste, Vertrieb zeigt Preise', { skip: !pfad }, () => {
  const vorher = A().code();
  klick('[data-akt="rueck"]');
  assert.notEqual(A().code(), vorher);
  klick('[data-akt="vor"]');
  assert.equal(A().code(), vorher);
  klick('[data-akt="zusammenfassung"]');
  const tab = d().querySelector('.stueck');
  assert.ok(tab && tab.textContent.includes('Aufbauportal'));
  assert.ok(!tab.textContent.includes('€'));
  klick('.fa [data-modus="vertrieb"]');
  assert.ok(d().querySelector('.stueck').textContent.includes('€'));
  assert.match(d().querySelector('#zusCode').textContent, /^AST31-/);
  assert.match(dom.window.location.search, /c=AST31/);
});

test('Oberfläche: Anfrage prüft Pflichtfelder', { skip: !pfad }, () => {
  klick('[data-akt="anfragen"]');
  d().querySelector('#anfrage').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(d().querySelector('#e-name').textContent, /Namen/);
  assert.match(d().querySelector('#e-zustimmung').textContent, /zustimmen/);
});

test('Oberfläche: Alles untereinander zeigt alle Schritte als Karten', { skip: !pfad }, () => {
  klick('.fa [data-ansicht="liste"]');
  assert.equal(d().querySelectorAll('.abschnitt.karte').length, 7);
});
