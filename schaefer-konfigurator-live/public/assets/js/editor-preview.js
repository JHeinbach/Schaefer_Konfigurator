/* =====================================================================
   Vorschau des ungespeicherten Produktentwurfs im echten Konfigurator
   Inhalt
     1. Elternseite: Bereitschaft abwarten, aktuellen Entwurf senden
     2. Konfigurator: ausschließlich gleichartige Nachrichten vom eigenen
        Elternfenster annehmen; niemals speichern oder Code ausführen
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
  win.addEventListener('message', receive); frame.addEventListener('load', connect); connect();
  return { update, dispose() { win.removeEventListener('message', receive); frame.removeEventListener('load', connect); } };
}

export function serveEditorPreview({ productId, apply, win = window }) {
  let lastRevision = -1;
  const send = data => win.parent.postMessage(data, win.location.origin);
  const ready = () => send({ type: PREFIX + 'ready' });
  const receive = event => {
    if (win.parent === win || !trusted(event, win.parent, win)) return;
    const data = event.data;
    if (data?.type === PREFIX + 'connect') { ready(); return; }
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
