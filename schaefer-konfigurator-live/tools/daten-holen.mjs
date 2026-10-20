/* =====================================================================
   SCHÄFER Konfigurator Live – Online-Daten lokal kopieren („npm run daten:holen“)
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf:  npm run daten:holen [-- --dateien-neu]
                 nur ausdrücklich – nicht mehr automatisch beim Serverstart (außer KOPIE_BEIM_START=1)
     2. Ablauf: Online-Datenbank nur lesend öffnen (QUELLE_DATABASE_URL aus .env.quelle,
        Rolle lokal_kopie) → in eine NEUE lokale Datenbank kopieren → bei Erfolg die bisherige
        lokale Datenbank als datierte Sicherung ablegen (data/pglite-sicherungen/JJJJ-MM-TT_HH-MM-SS,
        wird NIE automatisch gelöscht) und die neue Kopie verwenden → Medien-Dateien laden
       Zurück zu einer Sicherung: Server beenden, data/pglite umbenennen, gewünschte Sicherung nach
       data/pglite kopieren, Server starten.
     3. Ergebnis: data/kopie-stand.json (Zeitpunkt, Tabellen, Dateien) – der lokale Server
        zeigt diesen Stand als Hinweis oben auf jeder Seite.

   Richtung: nur Online → lokal. Lokale Änderungen kommen nie online an; sie werden beim
   nächsten Abgleich durch den Online-Stand ersetzt. Schlägt der Abgleich fehl, bleibt die
   bisherige lokale Kopie unverändert.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, ROOT, supabaseCa } from '../server/lib/config.js';

const QUELLE_FILE = path.join(ROOT, '.env.quelle');
export const STAND_FILE = path.join(ROOT, 'data', 'kopie-stand.json');

/** Werte aus .env.quelle – bewusst NICHT in process.env, damit der Server sie nie sieht */
function readQuelle() {
  /** @type {Record<string, string>} */ const out = {};
  if (!fs.existsSync(QUELLE_FILE)) return out;
  for (const line of fs.readFileSync(QUELLE_FILE, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/** Zuletzt gespeicherter Stand der Kopie (oder null) */
export function readStand() {
  try { return JSON.parse(fs.readFileSync(STAND_FILE, 'utf8')); } catch { return null; }
}

/* ---------------------------------------------------------------------
   2. Ablauf
   --------------------------------------------------------------------- */
/** @param {{ beimStart?: boolean, dateienNeu?: boolean }} [o] */
export async function holeDaten({ beimStart = false, dateienNeu = false } = {}) {
  const quelle = readQuelle();
  if (!quelle.QUELLE_DATABASE_URL) {
    const msg = 'Keine Online-Quelle eingerichtet (.env.quelle mit QUELLE_DATABASE_URL fehlt) – siehe tools/db/lese-zugang.mjs.';
    if (beimStart) { console.log('Lokale Kopie: ' + msg + ' Der Server startet mit der vorhandenen lokalen Datenbank.'); return null; }
    throw new Error(msg);
  }
  if (config.localDbDir === 'memory://') throw new Error('PGLITE_DIR=memory: keine dauerhafte lokale Datenbank zum Befüllen.');

  const dir = config.localDbDir, neu = dir + '-neu';
  const sicherung = path.join(path.dirname(dir), 'pglite-sicherungen', new Date().toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-'));
  const t0 = Date.now();
  fs.rmSync(neu, { recursive: true, force: true });

  const db = await import('../server/lib/db.js');
  const kopie = await import('../server/lib/data/kopieService.js');
  const { default: pg } = await import('pg');
  const url = quelle.QUELLE_DATABASE_URL.replace(/([?&])sslmode=[^&]*(&|$)/, (m, a, b) => (b ? a : '')).replace(/\?$/, '');
  const host = new URL(url).hostname;
  const src = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: true, ca: supabaseCa(url) || undefined }, connectionTimeoutMillis: 10_000 });

  let result, keys;
  try {
    await db.openDb({ url: '', dir: neu });               // neue, leere lokale Datenbank mit aktuellem Schema
    await src.connect();
    await src.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');   // ein einheitlicher Stand aller Tabellen
    result = await kopie.copyFromSource({ all: async (s, p) => (await src.query(s, p)).rows });
    await src.query('COMMIT');
    keys = await kopie.assetKeys();
  } catch (e) {
    await db.closeDb().catch(() => {});
    fs.rmSync(neu, { recursive: true, force: true });
    const msg = `Online-Daten konnten nicht kopiert werden: ${e instanceof Error ? e.message : e}`;
    if (beimStart) { const s = readStand(); console.warn(`Lokale Kopie: ${msg}\nDer Server startet mit der vorhandenen Kopie${s ? ' vom ' + new Date(s.zeit).toLocaleString('de-DE') : ''}.`); return null; }
    throw new Error(msg);
  } finally { await src.end().catch(() => {}); }
  await db.closeDb();

  // Neue Kopie übernehmen; die bisherige lokale Datenbank bleibt als datierte Sicherung liegen (kein Datenverlust)
  try {
    if (fs.existsSync(dir)) { fs.mkdirSync(path.dirname(sicherung), { recursive: true }); fs.renameSync(dir, sicherung); }
    fs.renameSync(neu, dir);
  } catch (e) {
    // Bisherige Datenbank zurücklegen, falls sie schon verschoben war – die neue Kopie bleibt als -neu liegen (nichts löschen)
    if (!fs.existsSync(dir) && fs.existsSync(sicherung)) fs.renameSync(sicherung, dir);
    throw new Error(`Lokale Datenbank ist in Benutzung (${e instanceof Error ? e.message : e}). Bitte den lokalen Server beenden und erneut „npm run daten:holen“ ausführen.`);
  }

  // Medien-Dateien (nur fehlende; mit --dateien-neu alle)
  const files = { geladen: 0, vorhanden: 0, fehlend: /** @type {string[]} */ ([]) };
  if (quelle.BLOB_READ_WRITE_TOKEN) {
    const { get } = await import('@vercel/blob');
    for (const key of keys) {
      const file = path.join(config.uploadDir, ...key.split('/'));
      if (!dateienNeu && fs.existsSync(file)) { files.vorhanden++; continue; }
      try {
        const r = await get(key, { access: 'private', token: quelle.BLOB_READ_WRITE_TOKEN });
        if (!r || !r.stream) { files.fehlend.push(key); continue; }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(await new Response(r.stream).arrayBuffer()));
        files.geladen++;
      } catch { files.fehlend.push(key); }
    }
  } else if (keys.length) files.fehlend.push(...keys.filter(k => !fs.existsSync(path.join(config.uploadDir, ...k.split('/')))));

  const stand = { zeit: new Date().toISOString(), quelle: host, dauer_ms: Date.now() - t0, tabellen: result.tables, dateien: files, hinweise: result.warnings };
  fs.mkdirSync(path.dirname(STAND_FILE), { recursive: true });
  fs.writeFileSync(STAND_FILE, JSON.stringify(stand, null, 2) + '\n');

  const rows = Object.values(result.tables).reduce((a, b) => a + b, 0);
  console.log(`Lokale Kopie aktualisiert: ${Object.keys(result.tables).length} Tabellen, ${rows} Zeilen aus ${host} (${((Date.now() - t0) / 1000).toFixed(1)} s).`
    + (fs.existsSync(sicherung) ? ` Bisheriger lokaler Stand gesichert in ${path.relative(ROOT, sicherung)}.` : '')
    + ` Dateien: ${files.geladen} geladen, ${files.vorhanden} schon vorhanden${files.fehlend.length ? `, ${files.fehlend.length} nicht verfügbar${quelle.BLOB_READ_WRITE_TOKEN ? '' : ' (kein BLOB_READ_WRITE_TOKEN in .env.quelle)'}` : ''}.`);
  for (const w of result.warnings) console.warn('Hinweis:', w);
  return stand;
}

/* 1. Aufruf von der Kommandozeile */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  holeDaten({ dateienNeu: process.argv.includes('--dateien-neu') }).catch(e => { console.error(e.message); process.exit(1); });
}
