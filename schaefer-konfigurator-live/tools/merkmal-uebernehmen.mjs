/* =====================================================================
   SCHÄFER Konfigurator Live – ein neues Merkmal aus der Startdatei in ein veröffentlichtes Produkt übernehmen
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  npm run merkmal -- --produkt kleiderspind-ba26 --merkmal tuermuster [--nach unterbau] [--ersetzen] [--ausfuehren]
                 --ersetzen: ein schon vorhandenes Merkmal durch die Fassung aus der Startdatei ersetzen (Werte, Namen, Codes)
                 (gegen die Cloud-Datenbank: DATABASE_URL=… npm run merkmal -- …)
        Ohne --ausfuehren wird nur angezeigt, was geschehen würde.
     2. Ablauf: veröffentlichte Version lesen → Merkmal aus data/seed/products/*.json einfügen (hinter --nach, sonst am
        Ende) → prüfen → als Entwurf speichern → neue Version veröffentlichen (catalogService, wie im Mitarbeiterbereich)
     3. Schutz: Alles andere am Produkt bleibt, wie es im Mitarbeiterbereich gepflegt ist. Gibt es schon einen offenen
        Entwurf (jemand arbeitet gerade daran) oder das Merkmal bereits, passiert nichts.
   Kein SQL: Zugriff nur über den Katalogdienst (server/lib/data/catalogService.js).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../server/lib/config.js';
import { openDb, closeDb } from '../server/lib/db.js';
import * as catalog from '../server/lib/data/catalogService.js';
import { checkProduct, blocking } from '../shared/product-check.js';

/* 1. Aufruf */
const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? '' : (process.argv[i + 1] || '').startsWith('--') ? '' : process.argv[i + 1] || ''; };
const produkt = arg('produkt'), merkmal = arg('merkmal'), nach = arg('nach'), ausfuehren = process.argv.includes('--ausfuehren'), ersetzen = process.argv.includes('--ersetzen');
if (!produkt || !merkmal) { console.error('Aufruf: npm run merkmal -- --produkt <id> --merkmal <id> [--nach <merkmal>] [--ausfuehren]'); process.exit(1); }

/* 2. Merkmal aus der Startdatei */
const ORDNER = path.join(ROOT, 'data', 'seed', 'products');
const start = fs.readdirSync(ORDNER).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(ORDNER, f), 'utf8'))).find(d => d.id === produkt);
const neu = start?.characteristics?.find(c => c.id === merkmal);
if (!neu) { console.error(`In data/seed/products gibt es kein Merkmal „${merkmal}“ für „${produkt}“.`); process.exit(1); }

/** @returns {Promise<void>} */
async function uebernehmen() {
  const row = await catalog.productRow(produkt);
  if (!row || !row.published_version) throw new Error(`Das Produkt „${produkt}“ ist in dieser Datenbank nicht veröffentlicht.`);
  if (row.draft) throw new Error('Es gibt einen offenen Entwurf (jemand bearbeitet das Produkt gerade). Bitte zuerst im Mitarbeiterbereich veröffentlichen oder verwerfen.');
  const def = await catalog.publishedDefinition(produkt);
  const da = def.characteristics.findIndex(c => c.id === merkmal);
  if (da >= 0 && JSON.stringify(def.characteristics[da]) === JSON.stringify(neu)) { console.log(`„${merkmal}“ ist in Version ${row.published_version} schon so enthalten – nichts zu tun.`); return; }
  if (da >= 0 && !ersetzen) { console.log(`„${merkmal}“ ist in Version ${row.published_version} schon enthalten, aber anders. Zum Ersetzen: --ersetzen anhängen.`); return; }
  const characteristics = [...def.characteristics];
  if (da >= 0) characteristics[da] = neu;
  else { const i = nach ? characteristics.findIndex(c => c.id === nach) : -1; characteristics.splice(i < 0 ? characteristics.length : i + 1, 0, neu); }
  // Felder, die der Katalogdienst beim Lesen ergänzt, nicht mitspeichern
  const { _draft, _version, _publishedAt, ...rest } = /** @type {any} */ (def);
  const neuDef = { ...rest, characteristics };
  const fehler = blocking(checkProduct(neuDef));
  if (fehler.length) throw new Error('Die Prüfung meldet: ' + fehler.map(f => f.message).join(' | '));
  console.log(`${produkt}: Version ${row.published_version} → neu mit Merkmal „${neu.name}“ (${neu.values.map(v => v.name).join(', ')})${da >= 0 ? ', ersetzt' : ''}.`);
  if (!ausfuehren) { console.log('Nur angezeigt. Zum Veröffentlichen: --ausfuehren anhängen.'); return; }
  const actor = { name: 'Werkzeug merkmal-uebernehmen', email: 'werkzeug@konfigurator' };
  const { revision } = await catalog.saveDraft(produkt, neuDef, actor, row.draft_revision);
  const { version } = await catalog.publishProduct(produkt, actor, `Merkmal „${neu.name}“ ${da >= 0 ? 'aktualisiert' : 'ergänzt'}`, revision);
  console.log(`Veröffentlicht: Version ${version}.`);
}

await openDb();
try { await uebernehmen(); } catch (e) {
  console.error('Nicht übernommen:', e.message, e.hinweis || '');
  process.exitCode = 1;
} finally {
  await closeDb();
}
