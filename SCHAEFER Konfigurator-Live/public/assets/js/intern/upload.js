/* =====================================================================
   Mitarbeiterbereich – Datei hochladen (Bilder, GLB-Modelle)
   ---------------------------------------------------------------------
   Inhalt
     1. uploadFile(datei, { produkt, onProgress, onPhase })
        • lokal: Datei direkt an den Server (POST /api/intern/medien)
        • Vercel: direkt in den privaten Blob-Speicher (umgeht die 4,5-MB-Grenze
          von Vercel-Funktionen), danach Anmeldung beim Server zur Prüfung/Optimierung
     2. Vorprüfung im Browser: Dateityp und Größe – mit verständlicher Meldung

   Rückgabe: { item: { id, url, urlUltra, report, … }, vorhanden? }
   ===================================================================== */
import { api, ApiError } from '../ui.js';

const LIMITS = { glb: 150, jpg: 25, jpeg: 25, png: 25, webp: 25 };

/* 2. Vorprüfung */
function precheck(file) {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (!LIMITS[ext]) throw new ApiError(415, `Der Dateityp „${ext ? '.' + ext : 'ohne Endung'}“ wird nicht unterstützt.`, { hint: 'Erlaubt sind Bilder (JPG, PNG, WebP) und 3D-Modelle als GLB. STEP, FBX oder OBJ bitte vorher in Blender/CAD als GLB exportieren (Texturen „eingebettet“).' });
  if (file.size > LIMITS[ext] * 1024 * 1024) throw new ApiError(413, `Die Datei ist zu groß (${(file.size / 1048576).toFixed(1)} MB, erlaubt ${LIMITS[ext]} MB).`, { hint: ext === 'glb' ? 'Unsichtbare Innenteile entfernen und Texturen auf 4096 px begrenzen.' : 'Bitte das Bild verkleinern.' });
  return ext;
}

/* 1. Hochladen */
export async function uploadFile(file, { produkt = '', onProgress = () => {}, onPhase = () => {} } = {}) {
  precheck(file);
  const start = await api('/api/intern/medien/start', { method: 'POST', body: { name: file.name } });
  if (start.modus === 'lokal') {
    onPhase('hochladen');
    const r = await xhrPost(`/api/intern/medien?name=${encodeURIComponent(file.name)}&produkt=${encodeURIComponent(produkt)}`, file, onProgress);
    return r;
  }
  onPhase('hochladen');
  const { upload } = await import('/vendor/blob-client.js');
  await upload(start.pfad, file, { access: 'private', handleUploadUrl: '/api/intern/medien/blob-token', headers: { 'X-SKP': '1' }, multipart: file.size > 8 * 1024 * 1024, onUploadProgress: e => onProgress(e.percentage / 100) });
  onPhase('verarbeiten');
  return api('/api/intern/medien/registrieren', { method: 'POST', body: { pfad: start.pfad, name: file.name, produkt } });
}

/** POST mit Fortschrittsanzeige (fetch kann keinen Upload-Fortschritt melden) */
function xhrPost(url, body, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url); x.setRequestHeader('X-SKP', '1'); x.withCredentials = true;
    x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = null; try { d = JSON.parse(x.responseText); } catch { /* keine JSON-Antwort */ }
      if (x.status >= 200 && x.status < 300) resolve(d);
      else reject(new ApiError(x.status, (d && d.fehler) || `Upload fehlgeschlagen (Fehler ${x.status}).`, { hint: d && d.hinweis, code: d && d.code }));
    };
    x.onerror = () => reject(new ApiError(0, 'Der Upload wurde unterbrochen.', { hint: 'Bitte die Verbindung prüfen und erneut versuchen.' }));
    x.send(body);
  });
}
