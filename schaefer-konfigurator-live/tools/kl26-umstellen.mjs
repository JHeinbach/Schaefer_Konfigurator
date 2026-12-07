/* =====================================================================
   SCHÄFER Konfigurator Live – Kleiderspind auf KL26 umstellen (einmalig, gegen die Cloud-Datenbank)
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  npm run kl26 [-- --ausfuehren]
                 (gegen die Cloud-Datenbank: DATABASE_URL=… npm run kl26 -- --ausfuehren)
        Ohne --ausfuehren wird nur angezeigt, was sich ändern würde.
     2. Ablauf: veröffentlichte Version von „kleiderspind-ba26“ lesen → Name, Gruppen, Merkmale, Regeln und Nummernkreis
        aus data/seed/products/11-kleiderspind-ba26.json übernehmen (Typenübersicht KL26: Produktgruppen, Schloss, Codes des
        Typenschlüssels) → prüfen → als Entwurf speichern → neue Version veröffentlichen (catalogService, wie im Mitarbeiterbereich)
     3. Schutz: 3D-Modell, Artikelnummern (positions), Bilder, Anordnung und alles andere bleiben, wie es im Mitarbeiterbereich
        gepflegt ist. Offener Entwurf → nichts passiert. Die Produkt-ID bleibt „kleiderspind-ba26“, damit bestehende
        Vorgänge, Konfigurationscodes und Links gültig bleiben.
   Kein SQL: Zugriff nur über den Katalogdienst (server/lib/data/catalogService.js).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../server/lib/config.js';
import { openDb, closeDb } from '../server/lib/db.js';
import * as catalog from '../server/lib/data/catalogService.js';
import { checkProduct, blocking } from '../shared/product-check.js';

/* 1. Aufruf */
const PRODUKT = 'kleiderspind-ba26';
const ausfuehren = process.argv.includes('--ausfuehren');
const start = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'seed', 'products', '11-kleiderspind-ba26.json'), 'utf8'));
const FELDER = ['name', 'groups', 'characteristics', 'rules', 'numbering'];

/* 2. Ablauf */
/** @returns {Promise<void>} */
async function umstellen() {
  const row = await catalog.productRow(PRODUKT);
  if (!row || !row.published_version) throw new Error(`Das Produkt „${PRODUKT}“ ist in dieser Datenbank nicht veröffentlicht.`);
  if (row.draft) throw new Error('Es gibt einen offenen Entwurf (jemand bearbeitet das Produkt gerade). Bitte zuerst im Mitarbeiterbereich veröffentlichen oder verwerfen.');
  const def = await catalog.publishedDefinition(PRODUKT);
  const { _draft, _version, _publishedAt, ...rest } = /** @type {any} */ (def);
  const neuDef = { ...rest };
  for (const f of FELDER) neuDef[f] = start[f];
  // Vergleich ohne Reihenfolge der Schlüssel (die Datenbank speichert JSONB mit eigener Ordnung)
  const gleich = (/** @type {any} */ x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([k1], [k2]) => (k1 < k2 ? -1 : 1))) : v));
  const anders = FELDER.filter(f => gleich(rest[f]) !== gleich(start[f]));
  if (!anders.length) { console.log(`Version ${row.published_version} ist schon auf KL26 umgestellt – nichts zu tun.`); return; }
  const fehler = blocking(checkProduct(neuDef));
  if (fehler.length) throw new Error('Die Prüfung meldet: ' + fehler.map(f => f.message).join(' | '));
  console.log(`${PRODUKT}: Version ${row.published_version} → neue Version „${start.name}“. Geändert: ${anders.join(', ')}.`);
  console.log('Merkmale:', start.characteristics.map(c => `${c.name} (${c.values.map(v => v.code).join('/')})`).join(' · '));
  console.log('Typenschlüssel:', start.numbering.typeKey);
  if (!ausfuehren) { console.log('Nur angezeigt. Zum Veröffentlichen: --ausfuehren anhängen.'); return; }
  const actor = { name: 'Werkzeug kl26-umstellen', email: 'werkzeug@konfigurator' };
  const { revision } = await catalog.saveDraft(PRODUKT, neuDef, actor, row.draft_revision);
  const { version } = await catalog.publishProduct(PRODUKT, actor, 'Umstellung auf KL26: Produktgruppen, Schloss, Typenschlüssel nach SCHÄFER-Typenübersicht', revision);
  console.log(`Veröffentlicht: Version ${version}.`);
}

await openDb();
try { await umstellen(); } catch (e) {
  console.error('Nicht umgestellt:', e.message, e.hinweis || '');
  process.exitCode = 1;
} finally {
  await closeDb();
}
