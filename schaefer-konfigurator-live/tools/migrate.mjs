/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbank-Schema aktualisieren
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf: DATABASE_URL=… npm run migrate   (lokal ohne Variable: PGlite in data/pglite)
     2. Führt fehlende Migrationen aus (server/lib/db.js) und legt beim ersten Mal
        das Startprodukt an. Mehrfaches Ausführen ist unschädlich.
   Der Server macht das beim Start ebenfalls selbst; das Werkzeug ist für
   Prüfungen vor einer Veröffentlichung (GitHub Actions) gedacht.
   ===================================================================== */
import { openDb, closeDb, q, SCHEMA_VERSION, dbKind } from '../server/lib/db.js';
import { ensureSeed } from '../server/lib/seed.js';

await openDb();
await ensureSeed();
const v = await q.one("SELECT value FROM meta WHERE key = 'schema'");
const n = await q.one('SELECT COUNT(*)::int AS n FROM products');
console.log(`Datenbank (${dbKind()}): Schema ${v.value}/${SCHEMA_VERSION}, ${n.n} Produkt(e).`);
await closeDb();
