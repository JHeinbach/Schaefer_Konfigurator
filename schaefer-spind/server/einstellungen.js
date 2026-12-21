/* =====================================================================
   Einstellungen aus der Umgebung (.env, Vorlage: .env.example)
   Inhalt: ROOT · einstellungen
   ===================================================================== */
/* Aufgerufen von: fast allen Serverdateien (import { einstellungen as E }). Wird einmal beim Import ausgewertet;
   Änderungen an .env wirken erst nach einem Neustart. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Wurzel des Ordners (eine Ebene über server/)
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// OHNE_ENV=1 setzen nur die Tests: .env nicht lesen
if (process.env.OHNE_ENV !== '1' && fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
const env = process.env;
const adresse = String(env.ADRESSE || '').replace(/\/+$/, '');
/* Werte (Umgebungsvariable → Standard):
   port         PORT → 5200
   adresse      ADRESSE → leer. Öffentliche Adresse ohne Schrägstrich am Ende (https → HSTS-Kopfzeile)
   proxy        HINTER_PROXY=1: letzte Adresse aus X-Forwarded-For gilt als Absender (Drosseln je IP)
   daten        DATEN → ./daten (jede Anfrage als JSON, vergebene SCHÄFER-Codes)
   grenzen      Tagesgrenze gegen Spam, für alle Absender zusammen (je 24 Stunden): anfragen ANFRAGEN_PRO_TAG → 500 */
export const einstellungen = {
  port: Number(env.PORT || 5200), adresse, sicher: adresse.startsWith('https://'), proxy: env.HINTER_PROXY === '1',
  daten: path.resolve(ROOT, env.DATEN || 'daten'),
  grenzen: { anfragen: Math.max(1, Number(env.ANFRAGEN_PRO_TAG) || 500) },
};
