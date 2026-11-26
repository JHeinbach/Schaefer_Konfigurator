/* =====================================================================
   Bild aus Datei – Foto, Scan, Skizze oder PDF (erste Seite) als JPEG-Daten-URL
   ---------------------------------------------------------------------
   Für KI-Auswertungen im Browser vorbereiten: auf eine Kantenlänge verkleinern und so weit komprimieren,
   dass die Datei übertragbar bleibt. PDF über pdf.js (/vendor/pdfjs, wie im Raumplaner).
   Inhalt: alsBild(Zeichenfläche) · dateiAlsBild(Datei) · verkleinert(Daten-URL)
   ===================================================================== */

/** Zeichenfläche → { url, breite, hoehe } (JPEG auf weißem Grund, höchstens „grenze“ Zeichen) */
export function alsBild(c, { kante = 2000, grenze = 4_000_000 } = {}) {
  for (let runde = 0; ; runde++) {
    const s = Math.min(1, kante / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * s)), h = Math.max(1, Math.round(c.height * s));
    const z = document.createElement('canvas'); z.width = w; z.height = h;
    const g = z.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
    const url = z.toDataURL('image/jpeg', Math.max(0.5, 0.9 - runde * 0.08));
    if (url.length < grenze || runde > 6) return { url, breite: w, hoehe: h };
    kante *= 0.82;
  }
}
let pdfBib = null;
async function pdfErsteSeite(datei, kante) {
  if (!pdfBib) { pdfBib = await import('/vendor/pdfjs/pdf.min.js'); pdfBib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js'; }
  let doc;
  try { doc = await pdfBib.getDocument({ data: new Uint8Array(await datei.arrayBuffer()), isEvalSupported: false }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Dieses PDF ist mit einem Passwort geschützt.' : 'Das PDF konnte nicht geöffnet werden.'); }
  const p = await doc.getPage(1), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: kante / Math.max(v0.width, v0.height) });
  const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await p.render({ canvasContext: g, viewport: v }).promise;
  return { c, seiten: doc.numPages };
}
/** Datei → { url, breite, hoehe, seiten? } */
export async function dateiAlsBild(datei, { kante = 2000 } = {}) {
  if (datei.type === 'application/pdf' || /\.pdf$/i.test(datei.name)) { const { c, seiten } = await pdfErsteSeite(datei, kante); return { ...alsBild(c, { kante }), seiten }; }
  if (!/^image\//.test(datei.type)) throw new Error('Diese Datei kann nicht gelesen werden. Möglich sind JPG, PNG, WebP und PDF.');
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    return alsBild(c, { kante });
  } catch { throw new Error('Das Bild konnte nicht geöffnet werden. Möglich sind JPG, PNG, WebP und PDF.'); }
  finally { URL.revokeObjectURL(url); }
}
/** Daten-URL kleiner rechnen (z. B. als Anhang der Anfrage) */
export async function verkleinert(url, { kante = 1200, grenze = 210_000 } = {}) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
  return alsBild(c, { kante, grenze }).url;
}
