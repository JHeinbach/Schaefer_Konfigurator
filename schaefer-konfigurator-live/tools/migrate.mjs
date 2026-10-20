/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbank-Schema aktualisieren
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf: DATABASE_URL=… [DATABASE_CA_CERT=…] npm run migrate   (lokal ohne Variable: PGlite in data/pglite)
     2. Führt fehlende Migrationen aus supabase/migrations/ aus (server/lib/db.js), erkennt eine
        Datenbank der ersten Live-Version und überführt sie verlustfrei, legt fehlende
        Startprodukte an und baut die Katalog-Projektion aller Produkte neu auf.
        Mehrfaches Ausführen ist unschädlich.
   Der Server macht das beim Start ebenfalls selbst; das Werkzeug ist für Prüfungen vor einer
   Veröffentlichung (GitHub Actions) und für die Ersteinrichtung einer Supabase-Datenbank gedacht.
   ===================================================================== */
import { openDb, closeDb, schemaVersion, dbKind } from '../server/lib/db.js';
import { ensureSeed, syncAllProjections } from '../server/lib/data/catalogService.js';
import { databaseStatus } from '../server/lib/data/system.js';

await openDb();
const added = await ensureSeed();
const synced = await syncAllProjections();
const st = await databaseStatus();
console.log(`Datenbank (${dbKind()}): Schema ${st.schema}/${schemaVersion()}, ${st.products} Produkt(e), davon ${st.live} für Kunden sichtbar, ${st.components} Materialien.`);
if (added.length) console.log(`Neu angelegt: ${added.join(', ')}`);
console.log(`Katalog-Projektion neu aufgebaut: ${synced.length} Produkt(e).`);
await closeDb();
