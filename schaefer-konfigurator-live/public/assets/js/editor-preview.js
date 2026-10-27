/* =====================================================================
   Vorschau des ungespeicherten Produktentwurfs im echten Konfigurator
   Inhalt
     1. Elternseite: Bereitschaft abwarten, aktuellen Entwurf senden
     2. Konfigurator: ausschließlich gleichartige Nachrichten vom eigenen
        Elternfenster annehmen; niemals speichern oder Code ausführen
     3. Titelbild: aktuelle Ansicht der Vorschau (Blickwinkel und Auswahl) freigestellt
        rendern, auf das Produkt zuschneiden und als Bild an die Elternseite geben
     4. Testen: eine Bewegung/Gesamtanimation in der echten Kundenansicht öffnen oder schließen
   ===================================================================== */
const PREFIX = 'schaefer:editor-preview:';
const trusted = (event, source, win) => event.source === source && event.origin === win.location.origin;

export function connectEditorPreview({ frame, read, onStatus = () => {}, win = window }) {
  let ready = false, revision = 0;
  const send = data => frame.contentWindow?.postMessage(data, win.location.origin);
  const update = () => { if (ready) { onStatus('updating'); send({ type: PREFIX + 'definition', revision: ++revision, definition: read() }); } };
  const connect = () => { ready = false; onStatus('loading'); send({ type: PREFIX + 'connect' }); };
  const receive = event => {
    if (!trusted(event, frame.contentWindow, win)) return;
    if (event.data?.type === PREFIX + 'ready') { ready = true; update(); }
    if (event.data?.type === PREFIX + 'applied' && event.data.revision === revision) onStatus('ready');
    if (event.data?.type === PREFIX + 'error') onStatus('error', event.data.message);
  };
  // Aufnahmen: jede Anfrage bekommt eine eigene Nummer, die Antwort wird genau ihr zugeordnet
  const shots = new Map(); let shotNo = 0;
  const receiveShot = event => {
    if (!trusted(event, frame.contentWindow, win)) return;
    const d = event.data, wait = d && shots.get(d.id);
    if (!wait || (d.type !== PREFIX + 'captured' && d.type !== PREFIX + 'capture-error')) return;
    shots.delete(d.id); clearTimeout(wait.timer);
    if (d.type === PREFIX + 'captured' && d.blob instanceof Blob) wait.resolve(d.blob);
    else wait.reject(new Error(d.message || 'Die Ansicht konnte nicht aufgenommen werden.'));
  };
  win.addEventListener('message', receiveShot);
  /** Aktuelle Ansicht der Vorschau als freigestelltes Bild (WebP) @returns {Promise<Blob>} */
  function capture({ timeoutMs = 60000 } = {}) {
    if (!ready) return Promise.reject(new Error('Die Kundenansicht ist noch nicht bereit.'));
    return new Promise((resolve, reject) => {
      const id = ++shotNo;
      shots.set(id, { resolve, reject, timer: setTimeout(() => { shots.delete(id); reject(new Error('Die Aufnahme dauert zu lange.')); }, timeoutMs) });
      send({ type: PREFIX + 'capture', id });
    });
  }
  win.addEventListener('message', receive); frame.addEventListener('load', connect); connect();
  /** Bewegung in der Kundenansicht umschalten (wie ein Klick auf ihren Button) @returns {boolean} gesendet */
  const play = id => { if (!ready || typeof id !== 'string' || !id || id.length > 120) return false; send({ type: PREFIX + 'animate', id }); return true; };
  return { update, capture, play, get ready() { return ready; }, dispose() { win.removeEventListener('message', receive); win.removeEventListener('message', receiveShot); frame.removeEventListener('load', connect); } };
}

/* ---------- 3. Titelbild ---------- */
// Transparenten Rand entfernen und auf ein einheitliches Seitenverhältnis (4:3) mit etwas Luft setzen:
// Alle Kacheln der Übersicht zeigen ihr Produkt so gleich groß und mittig.
export async function trimToCard(blob, { ratio = 4 / 3, pad = .08, maxW = 1200 } = {}) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y += 2) for (let i = 0; i < c.width; i += 2) if (d[(y * c.width + i) * 4 + 3] > 10) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error('Auf der Aufnahme ist kein Produkt zu sehen.');
  const w = x1 - x0 + 2, h = y1 - y0 + 2;
  let ow = w * (1 + 2 * pad), oh = h * (1 + 2 * pad);
  if (ow / oh < ratio) ow = oh * ratio; else oh = ow / ratio;
  const scale = Math.min(1, maxW / ow), out = document.createElement('canvas');
  out.width = Math.round(ow * scale); out.height = Math.round(oh * scale);
  out.getContext('2d').drawImage(c, x0, y0, w, h, (out.width - w * scale) / 2, (out.height - h * scale) / 2, w * scale, h * scale);
  return new Promise((res, rej) => out.toBlob(b => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden.'))), 'image/webp', .92));
}

export function serveEditorPreview({ productId, apply, capture = null, animate = null, win = window }) {
  let lastRevision = -1;
  const send = data => win.parent.postMessage(data, win.location.origin);
  const ready = () => send({ type: PREFIX + 'ready' });
  const receive = event => {
    if (win.parent === win || !trusted(event, win.parent, win)) return;
    const data = event.data;
    if (data?.type === PREFIX + 'connect') { ready(); return; }
    if (data?.type === PREFIX + 'animate') { if (animate && typeof data.id === 'string' && data.id.length <= 120) animate(data.id); return; }
    if (data?.type === PREFIX + 'capture' && Number.isSafeInteger(data.id)) {
      if (!capture) { send({ type: PREFIX + 'capture-error', id: data.id, message: 'Diese Vorschau kann keine Aufnahmen erstellen.' }); return; }
      Promise.resolve().then(capture).then(raw => trimToCard(raw))
        .then(blob => send({ type: PREFIX + 'captured', id: data.id, blob }))
        .catch(error => send({ type: PREFIX + 'capture-error', id: data.id, message: error.message || 'Die Ansicht konnte nicht aufgenommen werden.' }));
      return;
    }
    if (data?.type !== PREFIX + 'definition' || !Number.isSafeInteger(data.revision) || data.revision <= lastRevision) return;
    const def = data.definition;
    if (!def || def.id !== productId || !def.model || !Array.isArray(def.characteristics)) return;
    try {
      apply(structuredClone(def)); lastRevision = data.revision;
      send({ type: PREFIX + 'applied', revision: lastRevision });
    } catch (error) { send({ type: PREFIX + 'error', message: error.message || 'Die Vorschau konnte nicht aktualisiert werden.' }); }
  };
  win.addEventListener('message', receive); ready();
  return () => win.removeEventListener('message', receive);
}
