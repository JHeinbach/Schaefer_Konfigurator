/* =====================================================================
   SCHÄFER Konfigurator Live – Kleiderspind auf KL26 umstellen (von Hand; läuft sonst automatisch beim Start)
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  npm run kl26 [-- --ausfuehren]
                 (gegen die Cloud-Datenbank: DATABASE_URL=… npm run kl26 -- --ausfuehren)
        Ohne --ausfuehren wird nur angezeigt, was sich ändern würde.
     2. Ablauf: catalogService.seedUmstellen() – dieselbe Umstellung, die die App beim Start selbst ausführt („_umstellung“
        in data/seed/products/11-kleiderspind-ba26.json): Name, Gruppen, Merkmale, Regeln und Nummernkreis aus der Startdatei
        als neue Produktversion; 3D-Modell, Artikelnummern, Bilder und Anordnung bleiben. Einmalig (Kennung in der Version),
        offener Entwurf → übersprungen. Die Produkt-ID bleibt „kleiderspind-ba26“ (Vorgänge, Codes und Links bleiben gültig).
   Kein SQL: Zugriff nur über den Katalogdienst (server/lib/data/catalogService.js).
   ===================================================================== */
import { openDb, closeDb } from '../server/lib/db.js';
import { seedUmstellen } from '../server/lib/data/catalogService.js';

/* 1. Aufruf */
const ausfuehren = process.argv.includes('--ausfuehren');

/* 2. Ablauf */
await openDb();
try {
  const ergebnis = await seedUmstellen({ anzeigen: !ausfuehren });
  if (!ergebnis.length) console.log('Kein veröffentlichtes Produkt mit Umstellung in dieser Datenbank.');
  for (const r of ergebnis) console.log(`${r.id}: ${r.stand}${r.felder ? ` (${r.felder.join(', ')})` : ''}${r.version ? ` – Version ${r.version}` : ''}`);
  if (!ausfuehren && ergebnis.some(r => r.stand === 'würde umstellen')) console.log('Nur angezeigt. Zum Veröffentlichen: --ausfuehren anhängen.');
} catch (e) {
  console.error('Nicht umgestellt:', /** @type {Error} */ (e).message, /** @type {any} */ (e).hinweis || '');
  process.exitCode = 1;
} finally {
  await closeDb();
}
