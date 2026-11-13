/* =====================================================================
   Titelbild der Produktübersicht – automatisch gerendert oder bewusst gewählt
   ---------------------------------------------------------------------
   Inhalt
     1. Aufnahme: aus der sichtbaren Kundenansicht (gewählter Blickwinkel und gewählte
        Ausstattung) oder – ohne sichtbare Vorschau – aus einer unsichtbaren Kundenansicht
     2. Speichern: als Bild hochladen und am Produkt hinterlegen (gilt sofort, ohne neue Version)
     3. Baustein für den Produkt-Assistenten: Bild, Herkunft, Tasten
     4. Produktliste: fehlende Bilder nacheinander im Hintergrund erstellen

   Jedes neue Produkt bekommt so automatisch ein Bild für die Übersicht. Gibt es ein echtes Foto
   (gewähltes Produktbild, Produktbilder z. B. aus ANTEROS, Studiofoto des Grundmodells), zeigt die
   Übersicht das Foto – das 3D-Bild ist nur Ersatz (Reihenfolge: shared/produktfotos.js).
   Wer eine bestimmte Ansicht zeigen will, stellt sie in der Kundenansicht ein und übernimmt sie.
   Automatisch erstellte Bilder werden nach dem Veröffentlichen erneuert; gewählte bleiben.
   ===================================================================== */
import { connectEditorPreview } from '../editor-preview.js';
import { uploadFile } from './upload.js';
import { api, esc, icon } from './app.js';

/* ---------- 1. Aufnahme ---------- */
// Unsichtbare Kundenansicht: liegt im sichtbaren Bereich (sonst drosselt der Browser das Rendern),
// ist aber durchsichtig, nicht bedienbar und hinter allem.
async function captureHidden(url, read, { timeoutMs = 90000 } = {}) {
  const frame = document.createElement('iframe');
  frame.title = 'Aufnahme des Titelbilds';
  frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none;z-index:-1';
  frame.src = url;
  document.body.appendChild(frame);
  let conn = null;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Die Kundenansicht für das Titelbild lädt zu lange.')), timeoutMs);
      conn = connectEditorPreview({ frame, read, onStatus: (status, message) => {
        if (status === 'ready') { clearTimeout(timer); resolve(); }
        if (status === 'error') { clearTimeout(timer); reject(new Error(message || 'Die Kundenansicht ist nicht verfügbar.')); }
      } });
    });
    // Die Vorschau wartet selbst, bis das Modell fertig aufgebaut ist (captureCover)
    return await conn.capture({ view: 'hero' });
  } finally { conn?.dispose(); frame.remove(); }
}

/* ---------- 2. Speichern ---------- */
// Fassung des automatischen Bildaufbaus: ältere automatische Bilder (falscher Ausschnitt, zu klein) werden neu erstellt
export const COVER_VERSION = 2;
const outdated = cover => !!cover?.auto && (cover.v || 1) < COVER_VERSION;
/** Echtes Foto vorhanden (gewählt, Produktbild, Studiofoto) – dann zeigt die Übersicht das Foto statt eines 3D-Bilds */
const ECHT = ['gewaehlt', 'produktbild', 'foto'];
export const hasRealPhoto = p => ECHT.includes(p?.imageArt);
async function store(productId, blob, auto) {
  const file = new File([blob], `titelbild-${productId}.webp`, { type: 'image/webp' });
  const up = await uploadFile(file, { produkt: productId, kind: 'bild' });
  return (await api(`/api/intern/produkte/${encodeURIComponent(productId)}/titelbild`, { method: 'PUT', body: { url: up.item.url, auto, v: COVER_VERSION } })).cover;
}

/**
 * @param {object} o
 * @param {() => string} o.productId
 * @param {() => string} o.previewUrl        Adresse der Kundenansicht im Vorschaumodus
 * @param {() => object} o.read              aktueller Entwurf (auch ungespeichert)
 * @param {() => any} o.visiblePreview       verbundene sichtbare Kundenansicht oder null
 * @param {() => any} o.product              Produkt-Kurzinfo (enthält cover)
 * @param {(cover: any) => void} o.onChange
 */
export function createCoverTool({ productId, previewUrl, read, visiblePreview, product, onChange }) {
  let busy = '', error = '', autoTried = '';
  const canRender = () => ['builder', 'glb', 'rack'].includes(read()?.model?.type);
  async function run(kind, task) {
    if (busy) return;
    busy = kind; error = ''; onChange(product().cover);
    try {
      const cover = await task(), p = product();
      p.cover = cover;
      // Ein automatisches 3D-Bild verdrängt kein echtes Foto; eine bewusst gewählte Ansicht schon
      if (cover && (!cover.auto || !hasRealPhoto(p))) { p.image = cover.url; p.imageArt = cover.auto ? 'automatisch' : 'titelbild'; }
      onChange(cover);
    }
    catch (e) { error = e.message || String(e); onChange(product().cover); throw e; }
    finally { busy = ''; onChange(product().cover); }
  }
  return {
    get busy() { return busy; },
    // Gewählte Ansicht: genau das, was die sichtbare Kundenansicht gerade zeigt
    async takeVisible() {
      const pv = visiblePreview();
      if (!pv?.ready) throw new Error('Bitte warten, bis die Kundenansicht geladen ist.');
      await run('wahl', async () => store(productId(), await pv.capture({ view: 'current' }), false));
    },
    // Automatisch: Standardansicht des aktuellen Entwurfs (unsichtbar im Hintergrund)
    async refreshAuto({ force = false } = {}) {
      const p = product(), id = productId();
      if (!canRender() || busy || (p.cover && !p.cover.auto && !force) || (hasRealPhoto(p) && !force)) return;
      if (!force && ((p.cover && !outdated(p.cover)) || autoTried === id)) return;
      autoTried = id;
      await run('auto', async () => store(id, await captureHidden(previewUrl(), read), true)).catch(() => {});   // Fehler steht im Baustein
    },
    /* ---------- 3. Baustein ---------- */
    html({ withTake = true } = {}) {
      const p = product(), c = p.cover, foto = hasRealPhoto(p), img = foto ? p.image : (c?.url || p.image);
      const state = busy === 'auto' ? 'Wird automatisch aus der Kundenansicht erstellt …' : busy === 'wahl' ? 'Ansicht wird aufgenommen …' : busy ? 'Wird gespeichert …'
        : foto ? (p.imageArt === 'gewaehlt' ? 'Im Konfigurator gewähltes Produktbild.' : p.imageArt === 'produktbild' ? 'Erstes Produktbild (z. B. aus ANTEROS).' : 'Echtes Studiofoto des Grundmodells.') + ' Eine eigene Ansicht aus der Kundenansicht ersetzt es.'
        : c ? (c.auto ? 'Automatisch aus der Kundenansicht erstellt – wird nach jeder Veröffentlichung erneuert.' : 'Gewählte Ansicht – bleibt, bis Sie eine andere übernehmen.')
        : canRender() ? 'Noch kein Bild – es wird automatisch aus der Kundenansicht erstellt.' : img ? 'Es wird das erste Produktbild gezeigt.' : 'Noch kein Bild. Bitte ein Produktbild hochladen.';
      return `<div class="cover-tool${busy ? ' busy' : ''}">
        <div class="cover-img">${img ? `<img src="${esc(img)}" alt="Titelbild in der Produktübersicht">` : icon('image')}${busy ? '<span class="spinner"></span>' : ''}</div>
        <div class="cover-txt"><b>${foto ? 'Echtes Foto' : c && !c.auto ? 'Gewählte Ansicht' : '3D-Ansicht'}</b><span class="small muted">${esc(state)}</span>${error ? `<span class="small" style="color:var(--err)">${esc(error)}</span>` : ''}
          ${withTake ? `<span class="small muted">Blickwinkel und Ausstattung in der Kundenansicht einstellen, dann übernehmen.</span>` : ''}
          <div class="cover-acts">${withTake ? `<button type="button" class="btn sm primary" data-act="coverTake" ${busy || !canRender() ? 'disabled' : ''}>${icon('image', 's')} Diese Ansicht verwenden</button>` : ''}${canRender() && !foto ? `<button type="button" class="btn sm ghost" data-act="coverAuto" ${busy ? 'disabled' : ''}>${icon('rotate', 's')} Neu erstellen</button>` : ''}</div>
        </div></div>`;
    },
  };
}

/* ---------- 4. Produktliste ---------- */
// Nacheinander (eine unsichtbare Kundenansicht zur Zeit), damit Grafikkarte und Upload nicht überlastet werden
let listRun = null;
const previewFor = p => p.area === 'rack' ? `/rack?entwurf=${encodeURIComponent(p.id)}&editorVorschau=1` : `/konfigurator?p=${encodeURIComponent(p.id)}&editorVorschau=1`;
export function autoCoversFor(items, { onDone = () => {}, alive = () => true } = {}) {
  if (listRun) return listRun;
  // Nur Produkte ohne echtes Foto brauchen ein 3D-Bild für die Übersicht
  const todo = items.filter(p => !hasRealPhoto(p) && (!p.cover || outdated(p.cover)) && p.status !== 'archiviert' && ['builder', 'glb', 'rack'].includes(p.modelType));
  listRun = (async () => {
    for (const p of todo) {
      if (!alive()) break;
      try {
        const def = (await api(`/api/intern/produkte/${encodeURIComponent(p.id)}`)).definition;
        const coverInfo = await store(p.id, await captureHidden(previewFor(p), () => def), true);
        p.cover = coverInfo; if (coverInfo?.url) { p.image = coverInfo.url; p.imageArt = 'automatisch'; }
        if (alive()) onDone(p);
      } catch { /* Ein Produkt ohne Bild verhindert nicht die übrigen; es bekommt sein Bild beim Öffnen im Assistenten */ }
    }
  })().finally(() => { listRun = null; });
  return listRun;
}
