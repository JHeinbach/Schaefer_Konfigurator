/* =====================================================================
   Mitgelieferte Produkte (Ordner produkte/): ein neuer Stand aus dem Deploy kommt ohne Upload im Konfigurator an,
   eine im Admin-Bereich veröffentlichte Version wird dabei nicht überschrieben
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { server, ROOT } from './hilfen.mjs';

const s = await server(); test.after(() => s.ende());
const produkte = await import('../server/produkte.js'), { q } = await import('../server/db.js');
const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'mitgeliefert-')), ziel = path.join(ordner, 'materialschrank');
fs.cpSync(path.join(ROOT, 'beispiele', 'materialschrank'), ziel, { recursive: true });
// Kurztext (tagline) in produkt.json des kopierten Ordners ändern = neuer Stand des mitgelieferten Produkts
const zeile = t => { const f = path.join(ziel, 'produkt.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...d, tagline: t }, null, 1)); };
// Versionen und Live-Version des Produkts aus der Datenbank
const stand = async () => {
  const p = await q.eine('SELECT live_version, sichtbar, (SELECT max(version) FROM versionen WHERE produkt = $1) AS neueste FROM produkte WHERE id = $1', 'materialschrank');
  const v = await q.eine('SELECT produktdaten FROM versionen WHERE produkt = $1 AND version = $2', 'materialschrank', p.live_version);
  return { live: p.live_version, neueste: p.neueste, sichtbar: p.sichtbar, zeile: v.produktdaten.tagline };
};
test.after(() => fs.rmSync(ordner, { recursive: true, force: true }));

test('Neuer Stand eines mitgelieferten Ordners geht live, gleicher Stand legt nichts an', async () => {
  await produkte.erstbefuellen(ordner);
  assert.deepEqual((await stand()).live, 1);
  zeile('Stand 2'); await produkte.erstbefuellen(ordner);
  assert.deepEqual(await stand(), { live: 2, neueste: 2, sichtbar: true, zeile: 'Stand 2' });
  await produkte.erstbefuellen(ordner);
  assert.equal((await stand()).neueste, 2);
});

test('Im Admin-Bereich veröffentlichte Version bleibt live, der neue Stand liegt als Entwurf bereit', async () => {
  const d = JSON.parse(fs.readFileSync(path.join(ziel, 'produkt.json'), 'utf8'));
  await produkte.dateiAendern('materialschrank', 'produkt.json', JSON.stringify({ ...d, tagline: 'Von Hand' }), { wer: 'admin@test', notiz: 'im Browser', live: false });
  await produkte.veroeffentlichen('materialschrank', 3, 'admin@test');
  zeile('Stand 4'); await produkte.erstbefuellen(ordner);
  assert.deepEqual(await stand(), { live: 3, neueste: 4, sichtbar: true, zeile: 'Von Hand' });
});

test('Ausgeblendet bleibt ausgeblendet, gelöscht kommt nicht wieder', async () => {
  await produkte.veroeffentlichen('materialschrank', 4, 'Mitgeliefert');
  await produkte.sichtbarkeit('materialschrank', false, 'admin@test');
  zeile('Stand 5'); await produkte.erstbefuellen(ordner);
  assert.deepEqual(await stand(), { live: 5, neueste: 5, sichtbar: false, zeile: 'Stand 5' });
  await produkte.loeschen('materialschrank', 'admin@test');
  zeile('Stand 6'); await produkte.erstbefuellen(ordner);
  assert.equal(await q.eine('SELECT 1 FROM produkte WHERE id = $1', 'materialschrank'), null);
});
