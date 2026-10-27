/* =====================================================================
   Mitarbeiterbereich – Produkte (Liste und „Neues Produkt“)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste aller Produkte mit Stand: veröffentlicht, Entwurf offen, offline, archiviert
     1b Datenqualität des Materialstamms (doppelte SAP-/Shop-Nummern, uneinheitliche Preise) – aufklappbar
     1c Fehlende Bilder für die Produktübersicht automatisch aus der Kundenansicht erstellen (titelbild.js)
     2. Neues Produkt: Name + Startpunkt wählen (Spind-Baukasten, eigenes GLB, Bilder, leer, Kopie)
        → öffnet den Produkt-Assistenten; „Mit KI importieren“ → ki-import.js
   ===================================================================== */
import { BEREICH, can, go, pageHead, helpBox, noteBox, fail, esc, icon, api, $, $$ } from './app.js';
import { openDialog, relTime, errHtml } from '../ui.js';
import { autoCoversFor } from './titelbild.js';

const STATE = p => p.status === 'archiviert' ? ['grau', 'archiviert'] : p.live ? ['gruen', `veröffentlicht · Version ${p.publishedVersion}`] : p.publishedVersion ? ['gelb', 'offline'] : ['grau', 'noch nie veröffentlicht'];

/* ---------- 1. Liste ---------- */
export async function render(el, params = {}) {
  const r = await api('/api/intern/produkte');
  el.innerHTML = pageHead({ title: 'Produkte', lead: 'Was Kunden im Konfigurator sehen.', acts: r.darfBearbeiten ? `<button class="btn primary" id="neu">${icon('plus', 's')} Neues Produkt</button>${BEREICH !== 'rack' ? `<a class="btn ghost" href="/intern/produkte/ki-import">${icon('wand', 's')} Mit KI importieren</a>` : ''}` : '' })
    + helpBox('Wie Änderungen sichtbar werden', 'Bearbeitungen werden erst mit „Als Entwurf speichern“ gesichert. Erst „Veröffentlichen“ macht den gespeicherten Entwurf für Kunden sichtbar.')
    + (r.darfBearbeiten ? '' : noteBox('eye', 'Nur ansehen', 'Ihre Rolle darf Produkte ansehen und im Konfigurator testen, aber nicht ändern. Änderungswünsche bitte an das Produktmanagement.'))
    + `<div class="prod-grid">${r.items.map(p => { const [c, t] = STATE(p); return `<a class="card prod-card" data-pid="${esc(p.id)}" href="/intern/produkte/${encodeURIComponent(p.id)}">
        <span class="im">${p.image || p.rackModel ? `<img src="${esc(p.image || '/rack/assets/thumbs/cut-model-' + p.rackModel + '.webp')}" alt="">` : icon('cube', 'xl')}<span class="badges"><span class="badge ${c}">${t}</span>${p.hasDraft && p.publishedVersion ? '<span class="badge blau">Entwurf offen</span>' : ''}</span></span>
        <span class="bd"><b>${esc(p.name)}</b><span class="small muted">${esc(p.tagline || p.category || '')}</span><span class="m"><span>${p.characteristics} Merkmale</span><span>${p.articles} Artikel</span><span>${p.konfigurationen} Konfigurationen</span>${p.draftUpdatedAt ? `<span>geändert ${relTime(p.draftUpdatedAt)}${p.draftUpdatedBy ? ' von ' + esc(p.draftUpdatedBy) : ''}</span>` : ''}</span></span></a>`; }).join('')}</div>`;
  $('#neu') && ($('#neu').onclick = () => newProduct(r.items, r.grundmodelle));
  if (BEREICH !== 'rack') quality(el).catch(() => { /* Datenqualität ist ein Zusatz – die Liste bleibt nutzbar */ });
  // 1c. Jedes Produkt braucht ein Bild für die Übersicht: fehlende im Hintergrund rendern und sofort einsetzen
  if (r.darfBearbeiten) autoCoversFor(r.items, { alive: () => el.isConnected, onDone: p => {
    const im = $(`[data-pid="${CSS.escape(p.id)}"] .im`, el); if (!im || !p.image) return;
    const img = im.querySelector('img'); if (img) img.src = p.image; else im.insertAdjacentHTML('afterbegin', `<img src="${esc(p.image)}" alt="">`);
  } });
  // Aus der Befehlsleiste: „Neues Produkt“ öffnet den Dialog direkt
  if ($('#neu') && params.query && params.query.get('neu') === '1') { history.replaceState(null, '', location.pathname); newProduct(r.items, r.grundmodelle); }
}

/* ---------- 1b. Datenqualität ---------- */
const BEFUND = { SAP_NR_MEHRFACH: ['SAP-Materialnummer mehrfach', 'Eine SAP-Nummer gehört zu mehreren Artikeln – der SAP-Export kann sie nicht eindeutig zuordnen.'],
  SHOP_NR_MEHRFACH: ['Shop-Nummer mehrfach', 'Eine Shop-Artikelnummer gehört zu mehreren Artikeln.'],
  PREIS_UNEINHEITLICH: ['Preis uneinheitlich', 'Derselbe Artikel hat in verschiedenen Produkten unterschiedliche Listenpreise.'] };
async function quality(el) {
  const r = await api('/api/intern/katalog/datenqualitaet');
  if (!r.items.length) return;
  const groups = Object.entries(r.items.reduce((m, x) => ((m[x.befund] ||= []).push(x), m), {}));
  el.insertAdjacentHTML('beforeend', `<details class="card box" id="datenqualitaet" style="margin-top:18px"><summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px"><b>Datenqualität im Materialstamm</b><span class="badge gelb">${r.items.length} Auffälligkeiten</span></summary>
    <p class="small muted" style="margin:10px 0">Vor einer SAP-Anbindung fachlich klären. Korrigiert wird im jeweiligen Produkt (Artikeltabelle) – danach neu veröffentlichen.</p>
    ${groups.map(([k, xs]) => `<h3 style="margin:14px 0 4px">${esc((BEFUND[k] || [k])[0])} (${xs.length})</h3><p class="small muted">${esc((BEFUND[k] || ['', ''])[1])}</p><div class="tscroll"><table class="vtable"><thead><tr><th>Nummer</th><th>Anzahl</th><th>Betroffen</th></tr></thead><tbody>${xs.map(x => `<tr><td class="mono">${esc(x.nummer)}</td><td>${x.anzahl}</td><td class="small">${esc(x.details)}</td></tr>`).join('')}</tbody></table></div>`).join('')}</details>`);
  if (location.hash === '#datenqualitaet') { const d = $('#datenqualitaet'); d.open = true; d.scrollIntoView({ block: 'start' }); }
}

/* ---------- 2. Neues Produkt ---------- */
const STARTS = [
  ['spind', 'cube', 'Spind (Baukasten)', 'Kleiderspind mit Abteilen, Unterbau, Verschluss und Farben. 3D entsteht automatisch – sofort startklar.'],
  ['glb', 'upload', 'Eigenes 3D-Modell (GLB)', 'Modell aus CAD/Blender hochladen. Es wird automatisch geprüft und für Web und Ultra optimiert.'],
  ['bilder', 'image', 'Nur Bilder', 'Ohne 3D: Produktfotos zeigen, Auswahl und Preise wie gewohnt.'],
  ['leer', 'file', 'Leer beginnen', 'Für Fortgeschrittene: alles selbst anlegen.'],
];
function newProduct(items, rackModels = []) {
  const starts = BEREICH === 'rack' ? rackModels.map(m => [`rack:${m.id}`, 'cube', m.name, m.line]) : STARTS;
  let start = starts[0]?.[0] || 'spind';
  const d = openDialog({ title: 'Neues Produkt', sub: '„Als Entwurf speichern“ legt den gewählten Startpunkt an und öffnet den Assistenten. Weitere Änderungen speichern Sie dort ausdrücklich. Für Kunden ist noch nichts sichtbar.',
    body: `<div class="field"><label for="pn">Produktname</label><input id="pn" placeholder="${BEREICH === 'rack' ? 'z. B. Serverrack Rechenzentrum' : 'z. B. Kleiderspind Serie 3'}" autofocus><div class="help">Kann später geändert werden. Daraus entsteht die Kurzbezeichnung (ID) für Links und Nummern.</div></div>
      <div class="label" style="margin-bottom:8px">Womit beginnen?</div><div class="big-choice" id="bc">${starts.map(([k, i, t, s]) => `<button type="button" data-k="${k}" aria-pressed="${k === start}">${icon(i)}<b>${t}</b><span>${s}</span></button>`).join('')}</div>
      ${items.length ? `<div class="field" style="margin-top:16px"><label for="cp">… oder ein bestehendes Produkt kopieren</label><select id="cp"><option value="">– keine Kopie –</option>${items.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
      <div class="note err" id="ne" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="go">${icon('wand', 's')} Als Entwurf speichern</button>` });
  $$('#bc button', d.el).forEach(b => b.onclick = () => { start = b.dataset.k; $$('#bc button', d.el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  d.$('#go').onclick = async () => {
    const err = d.$('#ne'), button = d.$('#go'); if (button.disabled) return; button.disabled = true; err.hidden = true;
    try { const r = await api('/api/intern/produkte', { method: 'POST', body: { name: d.$('#pn').value, vorlage: start, kopieVon: d.$('#cp') ? d.$('#cp').value : '' } }); d.close(); go(`/intern/produkte/${encodeURIComponent(r.id)}`); }
    catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    finally { if (button.isConnected) button.disabled = false; }
  };
}
export { can, fail };
