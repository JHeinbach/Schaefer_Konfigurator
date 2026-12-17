/* =====================================================================
   Dateiablage der Produktpakete: Ordner DATEN/dateien oder Vercel Blob (BLOB_READ_WRITE_TOKEN)
   ---------------------------------------------------------------------
   Jede Datei liegt genau einmal unter ihrer Prüfsumme (sha256). Neue Versionen verweisen auf unveränderte Dateien, statt sie zu
   kopieren; der Browser überträgt nur, was noch fehlt. Große Dateien kommen in Teilen (Vercel nimmt je Anfrage höchstens 4,5 MB an).
   Die Tabelle „dateien“ ist das Verzeichnis: Größe, öffentliche Adresse (nur Blob), bei 3D-Modellen der Inhalt.
   Vercel Blob ist öffentlich lesbar (Zugriff „public“): Modelle und Bilder lädt der Browser direkt von dort. Die Adresse enthält
   die Prüfsumme und ist deshalb nicht zu erraten, aber auch kein Geheimnis – in die Ablage gehören nur Produktpakete.
   Inhalt: 1. Ort (Ordner/Blob)  2. ablegen(), teil(), zusammensetzen()  3. fehlende(), eintraege(), inhalt(), pfadVon()
   ===================================================================== */
// Aufgerufen von: server/api.js (Upload-Routen), server/produkte.js, server/teile.js, server/start.js (inhalt, pfadVon).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { einstellungen as E } from './einstellungen.js';
import { q } from './db.js';
import { fail, MIME } from './http.js';
import { ARTEN, MAX, glbLesen } from '../gemeinsam/paket.js';

// SHA: volle SHA-256 als 64 Hex-Zeichen. blob(): @vercel/blob erst bei Bedarf laden (auf dem eigenen Server nie).
const SHA = /^[a-f0-9]{64}$/, blob = () => import('@vercel/blob');
// SHA-256 als Hex
const shaVon = b => crypto.createHash('sha256').update(b).digest('hex');
// Wirft 400, wenn Prüfsumme oder Endung nicht passt (erlaubte Endungen: ARTEN in gemeinsam/paket.js)
const pruefe = (sha, endung) => { if (!SHA.test(sha) || !(endung in ARTEN)) fail(400, 'Diese Datei kann nicht übernommen werden.', { code: 'datei_ungueltig', hinweis: `Erlaubt sind ${Object.keys(ARTEN).join(', ')}.` }); };

/* ---------- 1. Ort ---------- */
// Schlüssel wie „dateien/<sha>.glb“ → Pfad unter DATEN
const lokal = s => path.join(E.daten, ...s.split('/'));
/* Legt Bytes unter dem Schlüssel ab. Rückgabe: öffentliche Blob-Adresse oder '' (Ordner).
   Blob: cacheControlMaxAge 31 536 000 s = 1 Jahr, weil sich der Inhalt unter einer Prüfsumme nie ändert. */
async function schreiben(schluessel, b, typ = 'application/octet-stream') {
  if (E.blob) return (await (await blob()).put(schluessel, b, { access: 'public', token: E.blob, contentType: typ, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 31536000 })).url;
  const f = lokal(schluessel), halb = `${f}.${crypto.randomBytes(4).toString('hex')}`;
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(halb, b); fs.renameSync(halb, f);   // nie halbe Dateien
  return '';
}
// Ältere Dateien haben nur die Namen oder einen Baum ohne die Materialrollen.
// Knotenbaum eines 3D-Modells (für Teileregeln und Teileverwaltung); fehlt er, einmal aus der Datei lesen und in dateien.modell nachtragen
export async function baumVon(e) {
  if (e.modell?.baum && (!e.modell.baum.length || e.modell.baum[0].materialien)) return e.modell.baum;
  const { baum } = glbLesen(await inhalt(e));
  await q.tun("UPDATE dateien SET modell = jsonb_set(COALESCE(modell, '{}'::jsonb), '{baum}', $1::jsonb) WHERE sha = $2 AND endung = '.glb'", JSON.stringify(baum), e.sha);
  return baum;
}

// Datei von der Blob-Adresse laden (Netz)
async function holen(url) { const r = await fetch(url); if (!r.ok) throw new Error(`Dateiablage antwortet ${r.status}`); return Buffer.from(await r.arrayBuffer()); }

/* ---------- 2. Ablegen ---------- */
/** @param {Buffer} b @param {string} endung z. B. „.glb“ @param {string} [soll] erwartete Prüfsumme */
// Legt die Datei ab, falls noch nicht da. Höchstgröße MAX.datei (gemeinsam/paket.js, 150 MB; die Meldung unten nennt die Zahl fest).
// Rückgabe: Prüfsumme. Nebenwirkung: Ablage, Tabelle dateien.
export async function ablegen(b, endung, soll) {
  const sha = shaVon(b); pruefe(soll ?? sha, endung);
  if (soll && soll !== sha) fail(400, 'Die Datei kam beschädigt an.', { code: 'datei_beschaedigt', hinweis: 'Bitte noch einmal hochladen.' });
  if (b.length > MAX.datei) fail(413, 'Die Datei ist größer als 150 MB.', { code: 'datei_gross' });
  if (await q.eine('SELECT 1 FROM dateien WHERE sha = $1 AND endung = $2', sha, endung)) return sha;
  // 3D-Modelle werden hier einmal gelesen; die Paketprüfung braucht danach nur noch das Ergebnis
  let modell = null; if (endung === '.glb') { try { modell = glbLesen(b); } catch (e) { modell = { fehler: e.message }; } }
  const url = await schreiben(`dateien/${sha}${endung}`, b, MIME[endung]);
  await q.tun('INSERT INTO dateien(sha, endung, groesse, url, modell) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING', sha, endung, b.length, url, modell ? JSON.stringify(modell) : null);
  return sha;
}
// Ablageschlüssel eines Upload-Teils
const teilName = (sha, i) => `teile/${sha}-${i}`;
// Ein Teil einer großen Datei (Nummer 0–99; bei 4 MB je Teil also höchstens 400 MB). Wird beim Zusammensetzen gelöscht.
export async function teil(sha, endung, i, b) {
  pruefe(sha, endung); if (!Number.isInteger(i) || i < 0 || i >= 100) fail(400, 'Ungültiger Teil.', { code: 'teil' });
  const url = await schreiben(teilName(sha, i), b); await q.tun('INSERT INTO teile(sha, nr, url) VALUES($1,$2,$3) ON CONFLICT (sha, nr) DO UPDATE SET url = EXCLUDED.url, am = now()', sha, i, url);
}
// Teile 0…anzahl-1 aneinanderhängen, Prüfsumme prüfen (ablegen mit soll), Teile löschen. Nicht abgeschlossene Teile bleiben liegen.
export async function zusammensetzen(sha, endung, anzahl) {
  pruefe(sha, endung);
  const l = await q.alle('SELECT nr, url FROM teile WHERE sha = $1 AND nr < $2 ORDER BY nr', sha, Number(anzahl) || 0);
  if (!l.length || l.length !== Number(anzahl)) fail(400, 'Es fehlen noch Teile der Datei.', { code: 'teile_fehlen', hinweis: 'Bitte noch einmal hochladen.' });
  await ablegen(Buffer.concat(await Promise.all(l.map(t => (t.url ? holen(t.url) : fs.promises.readFile(lokal(teilName(sha, t.nr))))))), endung, sha);
  await q.tun('DELETE FROM teile WHERE sha = $1', sha);
  if (E.blob) await (await blob()).del(l.map(t => t.url), { token: E.blob }).catch(() => {}); else for (const t of l) fs.rmSync(lokal(teilName(sha, t.nr)), { force: true });
}

/* ---------- 3. Lesen ---------- */
/** Welche Dateien hat die Ablage noch nicht? @param {Array<{ sha: string, endung: string }>} l */
export async function fehlende(l) { const da = new Set((await q.alle('SELECT sha, endung FROM dateien WHERE sha = ANY($1::text[])', l.map(x => String(x.sha)))).map(x => x.sha + x.endung)); return l.filter(x => !da.has(x.sha + x.endung)).map(x => x.sha); }
/** @param {string[]} shas @returns {Promise<Map<string, any>>} sha + Endung → Eintrag */
export const eintraege = async shas => new Map((await q.alle('SELECT * FROM dateien WHERE sha = ANY($1::text[])', shas)).map(x => [x.sha + x.endung, x]));
// Pfad der Datei im Ordner DATEN (nur ohne Blob sinnvoll)
export const pfadVon = e => lokal(`dateien/${e.sha}${e.endung}`);
// Inhalt als Buffer, aus dem Ordner oder per Netz aus Blob
export const inhalt = e => (e.url ? holen(e.url) : fs.promises.readFile(pfadVon(e)));
