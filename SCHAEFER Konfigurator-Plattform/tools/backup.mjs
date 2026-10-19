/* Datensicherung: Datenbank (konsistente Kopie im laufenden Betrieb) + hochgeladene Dateien.
     node tools/backup.mjs                     → ./backups/2026-10-06_2130/
     BACKUP_DIR=/mnt/sicherung node tools/backup.mjs
   Wiederherstellen: Server stoppen, plattform.sqlite und uploads/ aus dem Sicherungsordner nach DATA_DIR kopieren, Server starten.
   Empfehlung: täglich per Zeitplan (cron/Aufgabenplanung), 30 Tage aufbewahren (BACKUP_KEEP_DAYS). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
const OUT_ROOT = path.resolve(ROOT, process.env.BACKUP_DIR || 'backups');
const KEEP = Number(process.env.BACKUP_KEEP_DAYS || 30);

const d = new Date(); const pad = n => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
const out = path.join(OUT_ROOT, stamp);
fs.mkdirSync(out, { recursive: true });

// 1) Datenbank: VACUUM INTO erzeugt eine in sich stimmige Kopie, auch während der Server läuft
const dbFile = path.join(DATA_DIR, 'plattform.sqlite');
if (!fs.existsSync(dbFile)) { console.error('Keine Datenbank gefunden: ' + dbFile); process.exit(1); }
const db = new DatabaseSync(dbFile);
db.exec('PRAGMA busy_timeout = 10000');
db.exec(`VACUUM INTO '${path.join(out, 'plattform.sqlite').replace(/'/g, "''")}'`);
const counts = Object.fromEntries(['products', 'configurations', 'customers', 'users', 'assets'].map(t => [t, db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n]));
db.close();

// 2) Hochgeladene Dateien (Bilder, 3D-Modelle)
const up = path.join(DATA_DIR, 'uploads');
let files = 0;
if (fs.existsSync(up)) { fs.cpSync(up, path.join(out, 'uploads'), { recursive: true }); files = fs.readdirSync(up).length; }

fs.writeFileSync(path.join(out, 'INHALT.json'), JSON.stringify({ erstellt: d.toISOString(), quelle: DATA_DIR, ...counts, dateien: files }, null, 2));
console.log(`Sicherung erstellt: ${out}`);
console.log(`  ${counts.products} Produkte · ${counts.configurations} Vorgänge · ${counts.customers} Kunden · ${counts.users} Benutzer · ${files} Dateien`);

// 3) Alte Sicherungen entfernen
const limit = Date.now() - KEEP * 86400e3;
for (const name of fs.readdirSync(OUT_ROOT)) {
  const p = path.join(OUT_ROOT, name);
  if (/^\d{4}-\d{2}-\d{2}_\d{4}$/.test(name) && fs.statSync(p).mtimeMs < limit) { fs.rmSync(p, { recursive: true, force: true }); console.log(`  alte Sicherung entfernt: ${name}`); }
}
