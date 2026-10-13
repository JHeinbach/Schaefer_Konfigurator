/* =====================================================================
   SCHÄFER Konfigurator Live – Dateiablage (Bilder, 3D-Modelle)
   ---------------------------------------------------------------------
   Inhalt
     1. Betriebsart: lokal (Ordner data/uploads) oder Vercel Blob (privat)
     2. Speichern, Lesen (als Stream oder Buffer), Löschen
     3. Direkt-Upload aus dem Browser zu Vercel Blob (große GLB-Dateien)

   Sicherheit
   • Der Blob-Speicher ist PRIVAT: Dateien sind nicht über eine öffentliche
     Adresse erreichbar. Ausgeliefert wird nur über /media/… nach Rechteprüfung
     (Entwürfe nur für Mitarbeiter).
   • Schlüssel (Dateipfade) werden ausschließlich vom Server erzeugt und auf
     erlaubte Zeichen geprüft – kein Pfad-Ausbruch möglich.
   • Direkt-Uploads benötigen ein kurzlebiges Token, das der Server nur nach
     Anmeldung mit Recht „medien“ ausstellt (Dateityp und Größe begrenzt).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { config } from './config.js';
import { HttpError } from './http.js';

/* ---------------------------------------------------------------------
   1. Betriebsart
   --------------------------------------------------------------------- */
export const storageMode = () => (config.blobToken ? 'blob' : 'lokal');
const KEY_RE = /^[a-z0-9][a-z0-9/_.-]{2,200}$/;
function checkKey(key) {
  if (!KEY_RE.test(key) || key.includes('..') || key.includes('//')) throw new HttpError(400, 'Ungültiger Dateipfad.', { code: 'pfad_ungueltig' });
  return key;
}
const localPath = key => path.join(config.uploadDir, ...checkKey(key).split('/'));
const blob = () => import('@vercel/blob');

/* ---------------------------------------------------------------------
   2. Speichern, Lesen, Löschen
   --------------------------------------------------------------------- */
export async function putObject(key, buf, contentType) {
  checkKey(key);
  if (storageMode() === 'lokal') {
    const file = localPath(key); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf);
    return { key, size: buf.length };
  }
  const { put } = await blob();
  await put(key, buf, { access: 'private', contentType, addRandomSuffix: false, allowOverwrite: true, token: config.blobToken });
  return { key, size: buf.length };
}
/** Datei als Node-Stream (für die Auslieferung) – oder null, wenn nicht vorhanden */
export async function getObjectStream(key, { ifNoneMatch } = {}) {
  checkKey(key);
  if (storageMode() === 'lokal') {
    const file = localPath(key);
    if (!fs.existsSync(file)) return null;
    const st = fs.statSync(file);
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    if (ifNoneMatch && ifNoneMatch === etag) return { notModified: true, etag };
    return { stream: fs.createReadStream(file), size: st.size, etag };
  }
  const { get } = await blob();
  const r = await get(key, { access: 'private', token: config.blobToken, ifNoneMatch: ifNoneMatch || undefined });
  if (!r) return null;
  if (r.statusCode === 304) return { notModified: true, etag: r.blob.etag };
  return { stream: Readable.fromWeb(r.stream), size: r.blob.size, etag: r.blob.etag };
}
export async function getObjectBuffer(key) {
  const r = await getObjectStream(key);
  if (!r || !r.stream) return null;
  const chunks = []; for await (const c of r.stream) chunks.push(c);
  return Buffer.concat(chunks);
}
export async function deleteObject(key) {
  checkKey(key);
  if (storageMode() === 'lokal') { fs.rmSync(localPath(key), { force: true }); return; }
  const { del } = await blob();
  await del(key, { token: config.blobToken }).catch(() => {});
}

/* ---------------------------------------------------------------------
   3. Direkt-Upload (nur Blob-Betrieb)
   Ablauf: Browser fragt Token an (POST /api/intern/medien/blob-token) →
   lädt direkt zu Vercel Blob in den Ordner „eingang/“ → meldet die Datei
   mit /api/intern/medien/registrieren an → Server prüft, optimiert, verschiebt.
   --------------------------------------------------------------------- */
export const UPLOAD_TYPES = {
  '.glb': { kind: 'modell', mime: 'model/gltf-binary', max: 150 * 1024 * 1024 },
  '.jpg': { kind: 'bild', mime: 'image/jpeg', max: 25 * 1024 * 1024 },
  '.jpeg': { kind: 'bild', mime: 'image/jpeg', max: 25 * 1024 * 1024 },
  '.png': { kind: 'bild', mime: 'image/png', max: 25 * 1024 * 1024 },
  '.webp': { kind: 'bild', mime: 'image/webp', max: 25 * 1024 * 1024 },
};
export async function handleBlobUploadToken(req, body, staffUser) {
  const { handleUpload } = await import('@vercel/blob/client');
  return handleUpload({
    body, request: req, token: config.blobToken,
    onBeforeGenerateToken: async pathname => {
      const ext = path.extname(String(pathname)).toLowerCase(), t = UPLOAD_TYPES[ext];
      if (!t) throw new Error('Dateityp nicht erlaubt.');
      if (!/^eingang\/[a-z0-9_-]{8,40}\.[a-z]{3,4}$/.test(pathname)) throw new Error('Ungültiger Ablageort.');
      return { allowedContentTypes: [t.mime, 'application/octet-stream'], maximumSizeInBytes: t.max, addRandomSuffix: false, tokenPayload: JSON.stringify({ staff: staffUser.id }) };
    },
    onUploadCompleted: async () => { /* Registrierung erfolgt ausdrücklich über /api/intern/medien/registrieren */ },
  });
}
