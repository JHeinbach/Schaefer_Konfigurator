/* =====================================================================
   SCHÄFER Konfigurator Live – Medien (Produktbilder, 3D-Modelle)
   ---------------------------------------------------------------------
   Inhalt
     1. Datei annehmen: Typ prüfen, Bilder neu kodieren, GLB optimieren
     2. Varianten speichern (web, ultra, bild) und in der Datenbank vermerken
     3. Ausliefern über /media/<id>/<variante> mit Rechteprüfung
     4. Liste und Ausgabeformat

   Sicherheit
   • Erlaubt sind nur JPG/PNG/WebP und GLB (keine SVG/HTML/PDF – diese können Skripte enthalten).
   • Bilder werden mit sharp vollständig neu kodiert: Metadaten (GPS, Kamera,
     Personen) entfallen, versteckte Inhalte in der Datei werden verworfen.
   • GLB wird mit dem Khronos-Validator geprüft und neu geschrieben.
   • Nicht veröffentlichte Dateien sieht nur der Mitarbeiterbereich.
   ===================================================================== */
import crypto from 'node:crypto';
import path from 'node:path';
import { q, audit } from './db.js';
import { HttpError } from './http.js';
import { putObject, getObjectStream, UPLOAD_TYPES } from './storage.js';
import { optimizeGlb } from './glb-optimize.js';

const rid = (n = 16) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, '').slice(0, n).toLowerCase();
export const newUploadName = ext => `eingang/${rid(20)}${ext}`;

/* ---------------------------------------------------------------------
   1./2. Datei annehmen und speichern
   --------------------------------------------------------------------- */
export async function ingestAsset(buf, originalName, actor, { productId = null } = {}) {
  const name = String(originalName || 'datei').replace(/[^\p{L}\p{N} ._()-]+/gu, '_').slice(0, 120);
  const ext = path.extname(name).toLowerCase(), type = UPLOAD_TYPES[ext];
  if (!type) throw new HttpError(415, `Der Dateityp „${ext || 'ohne Endung'}“ wird nicht unterstützt.`, { hinweis: 'Erlaubt sind Bilder (JPG, PNG, WebP) und 3D-Modelle im Format GLB. Andere 3D-Formate (STEP, FBX, OBJ) bitte vorher in Blender oder im CAD-Programm als GLB exportieren.', code: 'dateityp' });
  if (!buf || !buf.length) throw new HttpError(400, 'Die Datei ist leer.', { hinweis: 'Bitte die Datei erneut exportieren und hochladen.', code: 'leer' });
  if (buf.length > type.max) throw new HttpError(413, `Die Datei ist zu groß (${mb(buf.length)} MB, erlaubt ${mb(type.max)} MB).`, { hinweis: type.kind === 'modell' ? 'Im 3D-Programm unsichtbare Innenteile entfernen und Texturen auf 4096 px begrenzen.' : 'Bitte das Bild verkleinern (z. B. 3000 px Kantenlänge genügt).', code: 'zu_gross' });
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const dup = await q.one('SELECT * FROM assets WHERE sha256 = $1', sha);
  if (dup) return { item: assetOut(dup), vorhanden: true };
  const id = rid(14);
  let variants = {}, report = null, mime = type.mime;
  if (type.kind === 'bild') {
    const { default: sharp } = await import('sharp');
    let img;
    try { img = await sharp(buf, { limitInputPixels: 80e6 }).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer({ resolveWithObject: true }); }
    catch { throw new HttpError(422, 'Das Bild konnte nicht gelesen werden.', { hinweis: 'Die Datei ist beschädigt oder kein echtes JPG/PNG/WebP. Bitte neu speichern und erneut hochladen.', code: 'bild_defekt' }); }
    const key = `assets/${id}/bild.webp`;
    await putObject(key, img.data, 'image/webp');
    variants = { bild: { key, size: img.data.length, mime: 'image/webp', w: img.info.width, h: img.info.height } };
    mime = 'image/webp';
  } else {
    let r;
    try { r = await optimizeGlb(buf, { name }); }
    catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(422, e.message || 'Das 3D-Modell konnte nicht verarbeitet werden.', { hinweis: 'Häufige Ursachen: externe Texturdateien (beim Export „Einbetten“ wählen), beschädigter Export oder nicht unterstützte Erweiterungen. Bitte erneut als GLB exportieren.', code: 'modell_defekt' }); }
    for (const [k, v] of Object.entries(r.variants)) {
      const key = `assets/${id}/${k}.glb`;
      await putObject(key, v.bytes, 'model/gltf-binary');
      variants[k] = { key, size: v.size, mime: 'model/gltf-binary', sha256: v.sha256 };
    }
    report = r.report;
  }
  // Original nur für Modelle aufbewahren (für spätere Neu-Optimierung); Bilder liegen bereits neu kodiert vor
  const originalKey = type.kind === 'modell' ? `assets/${id}/original${ext}` : variants.bild.key;
  if (type.kind === 'modell') await putObject(originalKey, buf, type.mime);
  await q.run('INSERT INTO assets(id, name, mime, size, sha256, kind, storage_key, variants, report, product_id, created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    id, name, mime, buf.length, sha, type.kind, originalKey, JSON.stringify(variants), report ? JSON.stringify(report) : null, productId, actor.name);
  await audit(actor.email, 'medium-hochgeladen', name, { id, groesse: buf.length, art: type.kind });
  return { item: assetOut(await q.one('SELECT * FROM assets WHERE id = $1', id)) };
}
const mb = n => Math.round(n / 1024 / 1024 * 10) / 10;

/* ---------------------------------------------------------------------
   3. Ausliefern
   --------------------------------------------------------------------- */
const publicCache = new Map();   // asset-id → { ok, until } – vermeidet wiederholte Prüfungen
async function isPublished(id) {
  const c = publicCache.get(id); if (c && c.until > Date.now()) return c.ok;
  const r = await q.one("SELECT 1 AS ok FROM products p JOIN product_versions v ON v.product_id = p.id AND v.version = p.published_version WHERE p.status = 'live' AND strpos(v.definition::text, $1) > 0 LIMIT 1", `/media/${id}/`);
  publicCache.set(id, { ok: !!r, until: Date.now() + 60_000 });
  return !!r;
}
export async function serveAsset(req, res, user, id, variant) {
  if (!/^[a-z0-9]{8,20}$/.test(id) || !/^(web|ultra|bild)$/.test(variant)) throw new HttpError(404, 'Datei nicht gefunden.', { code: 'datei_fehlt' });
  const a = await q.one('SELECT * FROM assets WHERE id = $1', id);
  const v = a && a.variants[variant];
  if (!v) throw new HttpError(404, 'Datei nicht gefunden.', { code: 'datei_fehlt' });
  const staff = user && user.kind === 'staff';
  if (!staff && !(await isPublished(id))) throw new HttpError(404, 'Datei nicht gefunden.', { code: 'datei_fehlt' });
  const obj = await getObjectStream(v.key, { ifNoneMatch: req.headers['if-none-match'] });
  if (!obj) throw new HttpError(404, 'Datei nicht gefunden.', { code: 'datei_fehlt' });
  // Inhalte ändern sich nie (neue Datei = neue ID) → lange zwischenspeichern; Entwürfe nur privat
  const cache = staff ? 'private, max-age=3600' : 'public, max-age=86400';
  if (obj.notModified) { res.writeHead(304, { ETag: obj.etag, 'Cache-Control': cache }); res.end(); return; }
  res.writeHead(200, { 'Content-Type': v.mime, ...(obj.size ? { 'Content-Length': obj.size } : {}), ETag: obj.etag, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' });
  if (req.method === 'HEAD') { obj.stream.destroy?.(); res.end(); return; }
  obj.stream.pipe(res);
  await new Promise((resolve, reject) => { res.on('finish', resolve); res.on('close', resolve); obj.stream.on('error', reject); });
}

/* ---------------------------------------------------------------------
   4. Ausgabe
   --------------------------------------------------------------------- */
export function assetOut(a) {
  const v = a.variants || {};
  return {
    id: a.id, name: a.name, kind: a.kind, size: Number(a.size), createdAt: a.created_at, createdBy: a.created_by, productId: a.product_id,
    url: a.kind === 'bild' ? `/media/${a.id}/bild` : `/media/${a.id}/web`,
    urlUltra: a.kind === 'modell' ? `/media/${a.id}/ultra` : null,
    varianten: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { size: x.size, w: x.w, h: x.h }])),
    report: a.report || null,
  };
}
export async function listAssets(kind) {
  const rows = kind ? await q.all('SELECT * FROM assets WHERE kind = $1 ORDER BY created_at DESC LIMIT 300', kind) : await q.all('SELECT * FROM assets ORDER BY created_at DESC LIMIT 300');
  return rows.map(assetOut);
}
