/* =====================================================================
   Verwaltung – Farben und Texturen
   Inhalt
     1. Bekannte und eigene Oberflächen auflisten, Vorschau, Suche
     2. Farben mit RGB, Texturen mit Holzparametern oder eigenem Bild bearbeiten
     3. Anlegen, konfliktgeschützt speichern, löschen und wieder aktivieren
   ===================================================================== */
import { app, pageHead, helpBox, api, esc, icon, toast, fail, $, $$ } from './app.js';
import { openDialog, confirmDialog } from '../ui.js';
import { uploadFile } from './upload.js';
import { applySurfaceLibrary, DEFAULT_TEXTURES } from '/shared/surface-library.js';
import { loadSurfaceLibrary } from '../surface-library.js';
const rgbOf = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const rgbCss = rgb => `rgb(${rgb.join(',')})`;
const sample = (kind, item) => kind === 'colors' ? item.hex : item.type === 'image' ? `url("${item.imageUrl}") center/cover` : `repeating-linear-gradient(4deg, ${rgbCss(item.early)} 0 5px, ${rgbCss(item.late)} 6px, ${rgbCss(item.early)} 9px 16px)`;
const field = (name,label,value,type = 'text',extra = '') => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const rgbFields = (name,label,value) => `<fieldset style="border:0;padding:0;margin:12px 0"><legend>${label}</legend><div class="grid3">${['R','G','B'].map((c,i) => field(name+i,c,value[i],'number','min="0" max="255" step="1" required')).join('')}</div></fieldset>`;
export async function render(el) {
  let library, kind = 'colors', query = '', showDeleted = false, alive = true;
  app.cleanup = () => { alive = false; };
  el.innerHTML = pageHead({ title: 'Farben & Texturen', lead: 'Zentrale Oberflächen für Produkte, Farbauswahl und 3D-Darstellung.' })
    + helpBox('Wie pflege ich Farben und Materialien?', 'Änderungen gelten nach erneutem Laden auch für bestehende Produkte. Gelöschte Einträge sind nicht mehr auswählbar; bestehende Produkte behalten ihre Darstellung. Die Kennung bleibt nach dem Anlegen fest. RAL-Farben verwenden ihre vierstellige Nummer als Kennung.')
    + `<div class="toolbar"><div class="chipsel"><button data-kind="colors" aria-pressed="true">Farben</button><button data-kind="textures" aria-pressed="false">Texturen</button></div><label class="search">${icon('search')}<input class="input" id="surface-search" placeholder="Name oder Kennung suchen" aria-label="Oberflächen suchen"></label><label><input type="checkbox" id="surface-deleted"> Gelöschte zeigen</label><button class="btn primary" id="surface-new">${icon('plus')} Neu anlegen</button></div><div class="card" id="surface-list"></div>`;
  const load = async () => { const result = await api('/api/intern/oberflaechen'); if (!alive) return; library = result; applySurfaceLibrary(result); paint(); };
  function paint() {
    const items = Object.entries(library[kind]).filter(([id,item]) => (showDeleted || item.active !== false) && `${id} ${item.name}`.toLowerCase().includes(query));
    $('#surface-list',el).innerHTML = items.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th>Vorschau</th><th>Name / Kennung</th><th>${kind === 'colors' ? 'RGB / Hex' : 'Textur'}</th><th></th></tr></thead><tbody>${items.map(([id,item]) => `<tr><td><span style="display:block;width:64px;height:40px;border-radius:6px;border:1px solid var(--line);background:${esc(sample(kind,item))}" aria-label="${esc(item.name)}"></span></td><td><b>${esc(item.name)}</b>${item.active === false ? ' <span class="badge">gelöscht</span>' : ''}<br><small>${esc(id)}</small></td><td>${kind === 'colors' ? `${(item.rgb || rgbOf(item.hex)).join(' / ')}<br><small>${item.hex}${item.metallic ? ' · Metallisch' : ''}</small>` : item.type === 'wood' ? 'Holzmaserung' : 'Texturbild'}</td><td style="text-align:right"><button class="btn ghost sm" data-edit="${id}">Bearbeiten</button> <button class="btn ghost sm" data-delete="${id}">${item.active === false ? 'Wieder aktivieren' : 'Löschen'}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">Keine Einträge gefunden.</div>';
    $$('[data-edit]',el).forEach(b => b.onclick = () => edit(b.dataset.edit));
    $$('[data-delete]',el).forEach(b => b.onclick = async () => {
      const id = b.dataset.delete, item = library[kind][id], active = item.active === false;
      if (!active && !(await confirmDialog({ title: 'Oberfläche löschen?', text: `„${esc(item.name)}“ wird aus der Auswahl entfernt. Bestehende Produkte behalten die Darstellung.`, ok: 'Löschen', danger: true }))) return;
      b.disabled = true;
      try { await api(`/api/intern/oberflaechen/${kind}/${id}`, { method: 'PUT', body: { ...item, rgb: item.rgb || (item.hex ? rgbOf(item.hex) : undefined), metallic: !!item.metallic, active, expectedRevision: item.revision || 0 } }); await load(); await loadSurfaceLibrary(true); toast(active ? 'Oberfläche wieder aktiviert.' : 'Oberfläche gelöscht.', { kind: 'ok' }); } catch(e) { b.disabled = false; fail(e); }
    });
  }
  function edit(id) {
    const editKind = kind, old = id ? library[kind][id] : null;
    const item = old || (kind === 'colors' ? { name: '', hex: '#CDCFCC', metallic: false } : { ...DEFAULT_TEXTURES.buche, name: '' });
    const d = openDialog({ title: `${kind === 'colors' ? 'Farbe' : 'Textur'} ${old ? 'bearbeiten' : 'anlegen'}`, cls: 'wide', body: `<form id="surface-form"><div class="grid2">${field('id','Kennung',id || '','text',`${old ? 'readonly' : ''} pattern="[a-z0-9][a-z0-9_-]{0,49}" maxlength="50" required`)}${field('name','Name',item.name,'text','maxlength="100" required')}</div>
      ${kind === 'colors' ? `${rgbFields('rgb','RGB-Werte',item.rgb || rgbOf(item.hex))}<label><input name="metallic" type="checkbox" ${item.metallic ? 'checked' : ''}> Metallische Oberfläche</label>` : `<label class="field">Art<select name="type"><option value="wood" ${item.type === 'wood' ? 'selected' : ''}>Holzmaserung</option><option value="image" ${item.type === 'image' ? 'selected' : ''}>Eigenes Texturbild</option></select></label><div id="wood-fields">${rgbFields('early','Grundfarbe (RGB)',item.early || DEFAULT_TEXTURES.buche.early)}${rgbFields('late','Maserungsfarbe (RGB)',item.late || DEFAULT_TEXTURES.buche.late)}<div class="grid2">${[['ring','Jahresringe',1,40],['pores','Poren',0,2],['rays','Holzstrahlen',0,2],['warp','Maserungsverzug',0,30]].map(([k,label,min,max]) => field(k,label,item[k] ?? DEFAULT_TEXTURES.buche[k],'number',`min="${min}" max="${max}" step="any" required`)).join('')}</div></div><div id="image-fields"><label class="field">Texturbild (JPG, PNG oder WebP)<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label><p id="image-status" role="status">${item.imageUrl ? 'Ein Texturbild ist hinterlegt.' : 'Bitte ein Texturbild hochladen.'}</p>${field('repeat','Kacheln pro UV-Fläche',item.repeat ?? 1,'number','min="0.1" max="100" step="any" required')}</div>${field('roughness','Rauheit (0 = glatt, 1 = matt)',item.roughness ?? .62,'number','min="0" max="1" step="any" required')}`}
      <div style="width:100%;height:72px;margin-top:16px;border-radius:8px;background:${esc(sample(kind,item))}" id="surface-preview" role="img" aria-label="Oberflächenvorschau"></div><p class="help">Die Holzvorschau ist schematisch. Die genaue Maserung sehen Sie am Produkt in 3D.</p><div id="surface-error" role="alert"></div><div class="actions" style="margin-top:16px"><button class="btn primary" type="submit">Speichern</button><button class="btn ghost" type="button" id="surface-cancel">Abbrechen</button></div></form>` });
    const form = $('#surface-form',d.el), controls = form.elements;
    let imageUrl = item.imageUrl || '', uploading = false;
    const val = name => controls.namedItem(name).value;
    const number = name => Number(val(name));
    const rgb = name => [0,1,2].map(i => number(name+i));
    const body = () => ({ isNew: !old, name: val('name'), active: item.active !== false, expectedRevision: item.revision || 0, ...(editKind === 'colors' ? { rgb: rgb('rgb'), metallic: controls.namedItem('metallic').checked } : { type: val('type'), early: rgb('early'), late: rgb('late'), ring: number('ring'), pores: number('pores'), rays: number('rays'), warp: number('warp'), imageUrl, repeat: number('repeat'), roughness: number('roughness') }) });
    const refresh = () => {
      if (editKind === 'textures') { $('#wood-fields',d.el).hidden = val('type') !== 'wood'; $('#image-fields',d.el).hidden = val('type') !== 'image'; }
      const b = body(); if (editKind === 'colors') b.hex = rgbCss(b.rgb);
      $('#surface-preview',d.el).style.background = sample(editKind,b);
    };
    form.oninput = refresh; refresh();
    $('#surface-cancel',d.el).onclick = () => d.close();
    if (editKind === 'textures') controls.namedItem('image').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      uploading = true; const submit = $('button[type="submit"]',form); submit.disabled = true;
      $('#image-status',d.el).textContent = 'Bild wird hochgeladen …';
      try { const r = await uploadFile(file, { kind: 'bild' }); imageUrl = r.item.url; $('#image-status',d.el).textContent = 'Texturbild hochgeladen.'; refresh(); } catch(e) { $('#image-status',d.el).textContent = 'Upload fehlgeschlagen.'; fail(e); } finally { uploading = false; submit.disabled = false; }
    };
    form.onsubmit = async e => {
      e.preventDefault(); if (uploading || !form.reportValidity()) return;
      const b = $('button[type="submit"]',form); b.disabled = true;
      try { await api(`/api/intern/oberflaechen/${editKind}/${encodeURIComponent(val('id'))}`, { method: 'PUT', body: body() }); d.close(); await load(); await loadSurfaceLibrary(true); toast('Oberfläche gespeichert.', { kind: 'ok' }); } catch(e) { $('#surface-error',d.el).textContent = `${e.message} ${e.hint || ''}`; b.disabled = false; }
    };
  }
  $$('[data-kind]',el).forEach(b => b.onclick = () => { kind = b.dataset.kind; $$('[data-kind]',el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); });
  $('#surface-search',el).oninput = e => { query = e.target.value.toLowerCase(); paint(); };
  $('#surface-deleted',el).onchange = e => { showDeleted = e.target.checked; paint(); };
  $('#surface-new',el).onclick = () => edit(null);
  await load();
}
