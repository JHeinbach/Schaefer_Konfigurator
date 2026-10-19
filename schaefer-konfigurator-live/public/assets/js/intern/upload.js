/* =====================================================================
   Mitarbeiterbereich – Datei hochladen
   Inhalt
     1. Typ, Inhalt und Größe vor dem Upload prüfen
     2. Lokaler Upload mit Fortschritt, Zeitgrenze und Abbruch
     3. Vercel-Blob-Upload mit anschließender Prüfung und Optimierung
   ===================================================================== */
import { api, ApiError } from '../ui.js';
import { responseError } from '../request.js';

const LIMITS = { glb: 150, jpg: 25, jpeg: 25, png: 25, webp: 25 };
export function checkUploadFile(file, kind = '') {
  const ext = (file?.name?.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (!LIMITS[ext]) throw new ApiError(415, `Der Dateityp „${ext ? '.' + ext : 'ohne Endung'}“ wird nicht unterstützt.`, { code: 'dateityp', hint: 'Erlaubt sind JPG, PNG, WebP und GLB. STEP, FBX oder OBJ vorher in Blender/CAD als GLB mit eingebetteten Texturen exportieren.' });
  if (kind && (kind === 'modell') !== (ext === 'glb')) throw new ApiError(415, kind === 'modell' ? 'Hier wird eine 3D-Modelldatei als GLB benötigt.' : 'Hier wird eine Bilddatei benötigt.', { code: 'datei_zuordnung', hint: kind === 'modell' ? 'Bitte eine Datei mit der Endung .glb auswählen. Bilder können Sie im Schritt Grunddaten hochladen.' : 'Bitte JPG, PNG oder WebP auswählen. GLB-Dateien gehören in den Schritt 3D-Darstellung.' });
  if (!file.size) throw new ApiError(400, 'Die ausgewählte Datei ist leer.', { code: 'leer', hint: 'Bitte die Datei neu exportieren und erneut auswählen.' });
  if (file.size > LIMITS[ext] * 1048576) throw new ApiError(413, `Die Datei ist zu groß (${(file.size / 1048576).toFixed(1)} MB, erlaubt ${LIMITS[ext]} MB).`, { code: 'zu_gross', hint: ext === 'glb' ? 'Unsichtbare Innenteile entfernen und Texturen auf 4096 px begrenzen.' : 'Bitte das Bild verkleinern.' });
  return ext;
}
export async function uploadFile(file, { produkt = '', kind = '', signal, onProgress = () => {}, onPhase = () => {} } = {}) {
  checkUploadFile(file, kind);
  const start = await api('/api/intern/medien/start', { method: 'POST', body: { name: file.name }, signal });
  onPhase('hochladen');
  if (start.modus === 'lokal') return xhrPost(`/api/intern/medien?name=${encodeURIComponent(file.name)}&produkt=${encodeURIComponent(produkt)}`, file, { signal, onProgress, onPhase });
  const { upload } = await import('/vendor/blob-client.js');
  await upload(start.pfad, file, { access: 'private', handleUploadUrl: '/api/intern/medien/blob-token', headers: { 'X-SKP': '1' }, multipart: file.size > 8 * 1048576, abortSignal: signal, onUploadProgress: e => onProgress(e.percentage / 100) });
  onPhase('verarbeiten');
  return api('/api/intern/medien/registrieren', { method: 'POST', body: { pfad: start.pfad, name: file.name, produkt }, timeoutMs: 360000, signal });
}
function xhrPost(url, body, { signal, onProgress, onPhase }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Upload abgebrochen', 'AbortError')); return; }
    const x = new XMLHttpRequest();
    const abort = () => x.abort();
    const done = (fn, value) => { signal?.removeEventListener('abort', abort); fn(value); };
    x.open('POST', url); x.setRequestHeader('X-SKP', '1'); x.withCredentials = true; x.timeout = 360000;
    signal?.addEventListener('abort', abort, { once: true });
    x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
    x.upload.onload = () => { onProgress(1); onPhase('verarbeiten'); };
    x.onload = () => {
      let data = null; try { data = JSON.parse(x.responseText); } catch { /* lesbare Fehlermeldung folgt */ }
      if (x.status >= 200 && x.status < 300 && data?.item) done(resolve, data);
      else if (x.status >= 200 && x.status < 300) done(reject, new ApiError(x.status, 'Der Upload wurde nicht lesbar bestätigt.', { code: 'antwort_unlesbar', hint: 'Bitte den Medienstand neu laden und prüfen, ob die Datei bereits vorhanden ist, bevor Sie erneut hochladen.' }));
      else done(reject, responseError(x.status, data));
    };
    x.onerror = () => done(reject, new ApiError(0, 'Der Upload wurde unterbrochen.', { code: 'upload_verbindung', hint: 'Bitte die Verbindung prüfen und erneut versuchen. Das bisherige Modell bleibt erhalten.' }));
    x.ontimeout = () => done(reject, new ApiError(0, 'Der Upload oder die Optimierung dauert zu lange.', { code: 'upload_zeit', hint: 'Bitte den aktuellen Stand prüfen und erneut versuchen. Bei großen Modellen unsichtbare Innenteile und sehr große Texturen vor dem Export entfernen.' }));
    x.onabort = () => done(reject, new DOMException('Upload abgebrochen', 'AbortError'));
    x.send(body);
  });
}
