/* =====================================================================
   SCHÄFER Konfigurator Live – Test: einmalige Umstellung des Kleiderspinds auf KL26 beim Start
   ---------------------------------------------------------------------
   Inhalt
     1. Alte Fassung (BA26, ohne Produktgruppe) live → seedUmstellen() veröffentlicht eine neue Version mit den Feldern der
        Startdatei; 3D-Modell, Artikelnummern und Bilder aus dem Mitarbeiterbereich bleiben
     2. Zweiter Lauf ändert nichts (Kennung in der Version)
     3. Offener Entwurf im Mitarbeiterbereich → übersprungen, der Entwurf bleibt unangetastet
     4. „Nur anzeigen“ schreibt nichts
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers.mjs';

const { openDb, closeDb } = await import('../server/lib/db.js');
const catalog = await import('../server/lib/data/catalogService.js');
const { evaluate } = await import('../shared/engine.js');

await openDb();
await catalog.ensureSeed();
test.after(() => closeDb());

const ID = 'kleiderspind-ba26';
const ICH = { name: 'Test Produktmanagement', email: 'pm@test.schaefer.example' };
/** Alte Fassung wie vor KL26 live setzen: ohne Produktgruppe und Schloss, Name BA26, eigene Pflege (Modell, Artikelnummer) */
async function alteFassungLive() {
  const d = /** @type {any} */ (await catalog.publishedDefinition(ID));
  const { _draft, _version, _publishedAt, umstellung, ...rest } = d;
  const alt = { ...rest, name: 'Kleiderspind BA26', numbering: { prefix: 'KLEID' },
    characteristics: rest.characteristics.filter((/** @type {any} */ c) => !['produktgruppe', 'schloss'].includes(c.id)),
    rules: rest.rules.filter((/** @type {any} */ r) => r.when[0].c === 'abteilbreite'),
    groups: rest.groups.filter((/** @type {any} */ g) => g.id !== 'typ'),
    model: { ...rest.model, url: '/media/gepflegt/web' },
    positions: rest.positions.map((/** @type {any} */ p) => ({ ...p, rows: p.rows.map((/** @type {any} */ r) => ({ ...r, sap: 'B-GEPFLEGT' })) })) };
  const row = await catalog.productRow(ID);
  const { revision } = await catalog.saveDraft(ID, alt, ICH, row.draft_revision);
  await catalog.publishProduct(ID, ICH, 'alte Fassung (Test)', revision);
}

/* 1.–2. */
test('Alte Fassung wird einmal auf KL26 umgestellt, gepflegte Felder bleiben, zweiter Lauf ändert nichts', async () => {
  await alteFassungLive();
  const vorher = /** @type {any} */ (await catalog.publishedDefinition(ID));
  assert.equal(vorher.characteristics.some((/** @type {any} */ c) => c.id === 'produktgruppe'), false);

  const nur = await catalog.seedUmstellen({ anzeigen: true });
  assert.equal(nur.find(r => r.id === ID)?.stand, 'würde umstellen');
  assert.equal((await catalog.productRow(ID)).published_version, vorher._version, '„anzeigen“ schreibt nichts');

  const r = (await catalog.seedUmstellen()).find(x => x.id === ID);
  assert.equal(r?.stand, 'umgestellt');
  const nach = /** @type {any} */ (await catalog.publishedDefinition(ID));
  assert.equal(nach._version, vorher._version + 1);
  assert.equal(nach.name, 'Kleiderspind KL26');
  assert.equal(nach.umstellung, 'kl26');
  assert.equal(nach.model.url, '/media/gepflegt/web', '3D-Modell aus dem Mitarbeiterbereich bleibt');
  assert.equal(nach.positions[0].rows[0].sap, 'B-GEPFLEGT', 'Artikelnummern bleiben');
  assert.equal(evaluate(nach, { produktgruppe: 'kl26-w4fb', 'anzahl-abteile': '4' }).numbers.typeKey, 'KL26-W4FB 4/1 300 K DV 0 G7035 T7035');

  const nochmal = (await catalog.seedUmstellen()).find(x => x.id === ID);
  assert.equal(nochmal?.stand, 'schon umgestellt');
  assert.equal((await catalog.productRow(ID)).published_version, nach._version);
});

/* 3. */
test('Offener Entwurf im Mitarbeiterbereich: Umstellung wartet und fasst den Entwurf nicht an', async () => {
  await alteFassungLive();
  const row = await catalog.productRow(ID);
  const d = /** @type {any} */ (await catalog.publishedDefinition(ID));
  const { _draft, _version, _publishedAt, ...rest } = d;
  await catalog.saveDraft(ID, { ...rest, description: 'Jemand arbeitet gerade daran' }, ICH, row.draft_revision);
  const r = (await catalog.seedUmstellen()).find(x => x.id === ID);
  assert.match(String(r?.stand), /offener Entwurf/);
  const danach = await catalog.productRow(ID);
  assert.equal(danach.published_version, row.published_version);
  assert.equal(/** @type {any} */ (danach.draft).description, 'Jemand arbeitet gerade daran');
});
