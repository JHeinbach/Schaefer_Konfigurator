/* =====================================================================
   Bearbeiten-Modus – Bildergalerie: Bilder sammeln, hochladen und zuordnen
   ---------------------------------------------------------------------
   Mitarbeiter legen viele Bilder auf einmal ab (einzelne Dateien, eine ZIP-Datei oder einen ganzen Ordner).
   Alle Bilder der Medienbibliothek erscheinen in der Galerie; zugeordnet wird per Ziehen auf eine Option
   bzw. einen Zubehörartikel oder per Klick auf das gewählte Element (die Zuordnung selbst macht editor.js).

   Inhalt
     1. Dateien einsammeln: Auswahl, Ablage (auch Ordner), ZIP im Browser entpacken (DecompressionStream)
     2. Hochladen über den bestehenden Weg (intern/upload.js: lokal oder Vercel Blob), drei gleichzeitig
     3. Bibliothek laden (GET /api/intern/medien?art=bild), suchen, Raster zeichnen
     4. Seitenleiste „Bilder“: Ablagefeld, Fortschritt, Suche, Raster (Bilder ziehbar)
   Erlaubt sind JPG, PNG und WebP (wie überall im Mitarbeiterbereich); der Server kodiert jedes Bild neu.
   ===================================================================== */
const BILD = /\.(jpe?g|png|webp)$/i;
const TYP = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const ZIEH_TYP = 'application/x-eb-bild';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 1. Dateien einsammeln ---------- */
/** Bilder aus einer ZIP-Datei (ohne Zip64; Ordner und macOS-Beiwerk werden übersprungen) @param {File} file @returns {Promise<File[]>} */
export async function zipBilder(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error(`„${file.name}“ ist keine lesbare ZIP-Datei.`);
  const anzahl = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = [];
  for (let k = 0; k < anzahl && dv.getUint32(p, true) === 0x02014b50; k++) {
    const art = dv.getUint16(p + 10, true), groesse = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), kl = dv.getUint16(p + 32, true), lage = dv.getUint32(p + 42, true);
    const pfad = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + xl + kl;
    const name = pfad.split('/').pop();
    if (!BILD.test(name) || pfad.startsWith('__MACOSX') || name.startsWith('.')) continue;
    const start = lage + 30 + dv.getUint16(lage + 26, true) + dv.getUint16(lage + 28, true), roh = buf.subarray(start, start + groesse);
    let daten;
    if (art === 0) daten = roh;
    else if (art === 8) daten = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else continue;
    out.push(new File([daten], name, { type: TYP[name.split('.').pop().toLowerCase()] }));
  }
  return out;
}
/** Ordner aus der Ablage rekursiv lesen @param {any} eintrag @returns {Promise<File[]>} */
async function ausOrdner(eintrag) {
  if (eintrag.isFile) return [await new Promise((ok, fehler) => eintrag.file(ok, fehler))];
  const leser = eintrag.createReader(), alle = [];
  for (;;) { const teil = await new Promise((ok, fehler) => leser.readEntries(ok, fehler)); if (!teil.length) break; alle.push(...teil); }
  return (await Promise.all(alle.map(ausOrdner))).flat();
}
/** Bilddateien aus Auswahl oder Ablage: Bilder direkt, ZIP entpackt, Ordner durchsucht @param {DataTransfer | FileList | File[]} quelle */
export async function sammle(quelle) {
  let dateien = [];
  const items = quelle && quelle.items ? [...quelle.items].filter(i => i.kind === 'file') : null;
  if (items && items.some(i => i.webkitGetAsEntry?.()?.isDirectory)) dateien = (await Promise.all(items.map(i => i.webkitGetAsEntry()).filter(Boolean).map(ausOrdner))).flat();
  else dateien = [...(quelle.files || quelle)];
  const out = [];
  for (const f of dateien) {
    if (/\.zip$/i.test(f.name)) out.push(...await zipBilder(f));
    else if (BILD.test(f.name) && !f.name.startsWith('.')) out.push(f);
  }
  return out;
}

/* ---------- 2./3./4. Galerie ---------- */
/**
 * @param {{ api: (pfad: string, o?: object) => Promise<any>, produkt: () => string, beiKlick: (url: string, name: string) => void, melde: (text: string, o?: object) => void, zu: () => void, ziele?: string }} o
 */
export function createGalerie(o) {
  let liste = null, laeuft = null, el = null, suche = '';
  const ziele = o.ziele || 'eine Option oder einen Zubehörartikel';   // worauf sich Bilder ziehen lassen (je Konfigurator)
  const neu = new Set();
  async function laden(neuLaden = false) {
    if (liste && !neuLaden) return liste;
    if (!laeuft) laeuft = o.api('/api/intern/medien?art=bild').then(r => { liste = (r.items || []).filter(i => i.kind === 'bild'); return liste; }).finally(() => { laeuft = null; });
    return laeuft;
  }
  /** Raster der Bilder; aktuell = Adresse, die gerade zugeordnet ist */
  function raster(items, { aktuell = '', ziehbar = true } = {}) {
    if (!items.length) return '<p class="eb-klein eb-gal-leer">Noch keine Bilder. Dateien, eine ZIP-Datei oder einen Ordner ablegen.</p>';
    return `<div class="eb-gal-raster">${items.map(i => `<button type="button" class="eb-gal-b${i.url === aktuell ? ' eb-gal-aktiv' : ''}${neu.has(i.id) ? ' eb-gal-neu' : ''}" data-url="${esc(i.url)}" data-name="${esc(i.name)}" title="${esc(i.name)}"${ziehbar ? ' draggable="true"' : ''}><img src="${esc(i.url)}" alt="" loading="lazy" draggable="false"><span>${esc(i.name.replace(/\.[a-z0-9]+$/i, ''))}</span></button>`).join('')}</div>`;
  }
  const passt = i => !suche || suche.toLowerCase().split(/\s+/).every(w => i.name.toLowerCase().includes(w));
  /** Hochladen: drei gleichzeitig, Fortschritt im Ablagefeld; gleiche Bilder erkennt der Server (keine Doppelten) */
  async function hochladen(dateien, beiFortschritt = () => {}) {
    const { uploadFile } = await import('/assets/js/intern/upload.js');
    let fertig = 0, fehler = 0; const gruende = [];
    const warte = [...dateien];
    const arbeiter = async () => {
      for (let f = warte.shift(); f; f = warte.shift()) {
        try {
          const r = await uploadFile(f, { produkt: o.produkt(), kind: 'bild' });
          neu.add(r.item.id);
          liste = [r.item, ...(liste || []).filter(x => x.id !== r.item.id)];
        } catch (x) { fehler++; if (gruende.length < 5) gruende.push(`${f.name}: ${x.message || 'nicht geladen'}`); }
        fertig++; beiFortschritt(fertig, dateien.length);
      }
    };
    await Promise.all([arbeiter(), arbeiter(), arbeiter()]);
    return { fertig: fertig - fehler, fehler, gruende };
  }

  function zeichne() {
    if (!el) return;
    const items = (liste || []).filter(passt);
    el.querySelector('.eb-gal-zahl').textContent = liste ? `${items.length}${suche ? ` von ${liste.length}` : ''} Bilder` : 'Lädt …';
    const box = el.querySelector('.eb-gal-liste'), h = liste ? raster(items) : '';
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
  }
  async function annehmen(quelle) {
    const ablage = el.querySelector('.eb-gal-ablage'), info = el.querySelector('.eb-gal-info');
    let dateien;
    try { dateien = await sammle(quelle); } catch (x) { info.textContent = x.message; info.hidden = false; return; }
    if (!dateien.length) { info.textContent = 'Keine Bilder gefunden – erlaubt sind JPG, PNG und WebP (auch in einer ZIP-Datei oder einem Ordner).'; info.hidden = false; return; }
    ablage.classList.add('eb-laedt'); info.hidden = false;
    const r = await hochladen(dateien, (n, von) => { info.textContent = `${n} von ${von} hochgeladen …`; zeichne(); });
    ablage.classList.remove('eb-laedt');
    info.textContent = `${r.fertig} ${r.fertig === 1 ? 'Bild' : 'Bilder'} in der Galerie${r.fehler ? ` · ${r.fehler} nicht geladen (${r.gruende.join('; ')})` : ''}. Jetzt auf ${ziele} ziehen.`;
    zeichne();
  }
  /** Seitenleiste ein- oder ausblenden @param {HTMLElement} wurzel @param {boolean} [an] */
  function panel(wurzel, an) {
    if (!el) {
      el = document.createElement('aside'); el.className = 'eb-gal'; el.setAttribute('aria-label', 'Bildergalerie'); el.hidden = true;
      el.innerHTML = `<div class="eb-gal-kopf"><b>Bilder</b><span class="eb-gal-zahl"></span><button type="button" class="eb-gal-zu" aria-label="Galerie schließen">×</button></div>
        <label class="eb-gal-ablage"><input type="file" multiple accept="image/jpeg,image/png,image/webp,.zip,application/zip" hidden><b>Bilder hierher ziehen</b><span>oder klicken · JPG, PNG, WebP, eine ZIP-Datei oder ein Ordner</span></label>
        <p class="eb-klein eb-gal-info" hidden></p>
        <input class="eb-gal-suche" type="search" placeholder="Bilder suchen (Dateiname)" aria-label="Bilder suchen">
        <p class="eb-klein">Bild auf ${esc(ziele)} ziehen – oder erst das Element anklicken, dann das Bild.</p>
        <div class="eb-gal-liste"></div>`;
      wurzel.append(el);
      const ablage = el.querySelector('.eb-gal-ablage');
      el.querySelector('.eb-gal-zu').onclick = () => { panel(wurzel, false); o.zu(); };
      el.querySelector('input[type=file]').onchange = e => { annehmen(e.target.files); e.target.value = ''; };
      ablage.ondragover = e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); ablage.classList.add('eb-gal-ueber'); } };
      ablage.ondragleave = () => ablage.classList.remove('eb-gal-ueber');
      ablage.ondrop = e => { e.preventDefault(); ablage.classList.remove('eb-gal-ueber'); annehmen(e.dataTransfer); };
      el.querySelector('.eb-gal-suche').oninput = e => { suche = e.target.value.trim(); zeichne(); };
      el.querySelector('.eb-gal-liste').onclick = e => { const b = e.target.closest('[data-url]'); if (b) o.beiKlick(b.dataset.url, b.dataset.name); };
      el.addEventListener('dragstart', e => { const b = e.target.closest('[data-url]'); if (!b) return; e.dataTransfer.setData(ZIEH_TYP, b.dataset.url); e.dataTransfer.setData('text/plain', b.dataset.name); e.dataTransfer.effectAllowed = 'copy'; document.documentElement.classList.add('eb-bild-zieht'); });
      el.addEventListener('dragend', () => document.documentElement.classList.remove('eb-bild-zieht'));
    }
    el.hidden = an === undefined ? !el.hidden : !an;
    document.documentElement.classList.toggle('eb-gal-an', !el.hidden);
    if (!el.hidden) { zeichne(); laden().then(zeichne).catch(x => o.melde(x.message || 'Die Bilder konnten nicht geladen werden.', { art: 'err' })); }
    return !el.hidden;
  }
  return { laden, raster, hochladen, sammle, panel, get offen() { return !!el && !el.hidden; }, set suche(v) { suche = v; } };
}
