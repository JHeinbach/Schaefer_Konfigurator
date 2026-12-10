/* =====================================================================
   Tests Startseite der Konfigurator-Plattform (Produktauswahl unter / und /produkte)
   ---------------------------------------------------------------------
   Inhalt
     1. Katalog nennt je Produkt die Adresse seines Konfigurators; Fotos vorhanden
     2. Adressen in vercel.json: /, /produkte → Auswahl, /kl26 und /KL26 → Kleiderspind
     3. Seite ohne Inline-Skripte (strenge CSP) und ohne Links in interne Bereiche
     4. Ältere geteilte Links (/?abteilbreite=…, /?code=…) landen samt Angaben in /kl26
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { startServer, unlocked } from './helpers.mjs';
import { productPhotos } from '../shared/produktfotos.js';

const lesen = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const srv = await startServer();
test.after(() => srv.close());

test('Katalog: Kleiderspind führt nach /kl26, der Verweis auf IT-Racks hat keine Kachel', async () => {
  const { items } = (await (await unlocked(srv.base)).get('/api/katalog?bereich=betrieb')).j;
  assert.equal(items.find(i => i.id === 'kleiderspind-ba26')?.seite, '/kl26');
  assert.equal(items.find(i => i.external)?.seite, undefined);
  const fotos = productPhotos(items.find(i => i.id === 'kleiderspind-ba26'));
  assert.ok(fotos.length >= 4);
  for (const f of fotos) assert.ok(fs.existsSync(new URL('../public' + f, import.meta.url)), f);
});

test('Adressen: Auswahl und Kleiderspind, Groß- und Kleinschreibung', () => {
  const ziel = pfad => JSON.parse(lesen('vercel.json')).rewrites.find(r => !r.source.includes(':') && new RegExp(`^${r.source}$`).test(pfad))?.destination;
  for (const p of ['/', '/produkte']) assert.equal(ziel(p), '/startseite', p);
  for (const p of ['/kl26', '/KL26', '/Kl26', '/betriebseinrichtung']) assert.equal(ziel(p), '/kleiderspind', p);
});

test('Seite: keine Inline-Skripte, keine Links in interne Bereiche', () => {
  const html = lesen('public/startseite.html');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(html, /\son[a-z]+=/i);
  assert.doesNotMatch(html, /href="\/(raum|rack|portal|intern)\b/);
});

test('Ältere Links öffnen weiter die gespeicherte Ausführung', () => {
  const folgen = (pathname, search) => { let ziel = null; vm.runInNewContext(lesen('public/assets/js/startseite-alte-links.js'), { URLSearchParams, location: { pathname, search, hash: '', replace: u => { ziel = u; } } }); return ziel; };
  assert.equal(folgen('/', '?abteilbreite=400&anzahl-abteile=3'), '/kl26?abteilbreite=400&anzahl-abteile=3');
  assert.equal(folgen('/', '?code=KLEID-F5JF5M6P-6'), '/kl26?code=KLEID-F5JF5M6P-6');
  assert.equal(folgen('/', ''), null);
  assert.equal(folgen('/', '?utm_source=newsletter'), null);
});
