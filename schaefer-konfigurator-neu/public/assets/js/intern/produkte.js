/* =====================================================================
   Mitarbeiterbereich – Produkte (Liste und „Neues Produkt“)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste aller Produkte mit Stand: veröffentlicht, Entwurf offen, offline, archiviert
     2. Neues Produkt: Name + Startpunkt wählen (Spind-Baukasten, eigenes GLB, Bilder, leer, Kopie)
        → öffnet den Produkt-Assistenten; „Mit KI importieren“ → ki-import.js
   ===================================================================== */
import { can, go, pageHead, helpBox, fail, esc, icon, api, $, $$ } from './app.js';
import { openDialog, relTime, errHtml } from '../ui.js';

const STATE = p => p.status === 'archiviert' ? ['grau', 'archiviert'] : p.live ? ['gruen', `veröffentlicht · Version ${p.publishedVersion}`] : p.publishedVersion ? ['gelb', 'offline'] : ['grau', 'noch nie veröffentlicht'];

/* ---------- 1. Liste ---------- */
export async function render(el) {
  const r = await api('/api/intern/produkte');
  el.innerHTML = pageHead({ title: 'Produkte', lead: 'Was Kunden im Konfigurator sehen. Änderungen werden zuerst als Entwurf gespeichert und erst mit „Veröffentlichen“ sichtbar.', acts: r.darfBearbeiten ? `<button class="btn primary" id="neu">${icon('plus', 's')} Neues Produkt</button><a class="btn ghost" href="/intern/produkte/ki-import">${icon('wand', 's')} Mit KI importieren</a>` : '' })
    + (r.darfBearbeiten ? '' : helpBox('Nur ansehen', 'Ihre Rolle darf Produkte ansehen und im Konfigurator testen, aber nicht ändern. Änderungswünsche bitte an das Produktmanagement.'))
    + `<div class="prod-grid">${r.items.map(p => { const [c, t] = STATE(p); return `<a class="card prod-card" href="/intern/produkte/${encodeURIComponent(p.id)}">
        <span class="im">${p.image ? `<img src="${esc(p.image)}" alt="">` : icon('cube', 'xl')}<span class="badges"><span class="badge ${c}">${t}</span>${p.hasDraft && p.publishedVersion ? '<span class="badge blau">Entwurf offen</span>' : ''}</span></span>
        <span class="bd"><b>${esc(p.name)}</b><span class="small muted">${esc(p.tagline || p.category || '')}</span><span class="m"><span>${p.characteristics} Merkmale</span><span>${p.articles} Artikel</span><span>${p.konfigurationen} Konfigurationen</span>${p.draftUpdatedAt ? `<span>geändert ${relTime(p.draftUpdatedAt)}${p.draftUpdatedBy ? ' von ' + esc(p.draftUpdatedBy) : ''}</span>` : ''}</span></span></a>`; }).join('')}</div>`;
  $('#neu') && ($('#neu').onclick = () => newProduct(r.items));
}

/* ---------- 2. Neues Produkt ---------- */
const STARTS = [
  ['spind', 'cube', 'Spind (Baukasten)', 'Kleiderspind mit Abteilen, Unterbau, Verschluss und Farben. 3D entsteht automatisch – sofort startklar.'],
  ['glb', 'upload', 'Eigenes 3D-Modell (GLB)', 'Modell aus CAD/Blender hochladen. Es wird automatisch geprüft und für Web und Ultra optimiert.'],
  ['bilder', 'image', 'Nur Bilder', 'Ohne 3D: Produktfotos zeigen, Auswahl und Preise wie gewohnt.'],
  ['leer', 'file', 'Leer beginnen', 'Für Fortgeschrittene: alles selbst anlegen.'],
];
function newProduct(items) {
  let start = 'spind';
  const d = openDialog({ title: 'Neues Produkt', sub: 'Der Assistent führt danach Schritt für Schritt durch alles Nötige. Nichts ist für Kunden sichtbar, bis Sie veröffentlichen.',
    body: `<div class="field"><label for="pn">Produktname</label><input id="pn" placeholder="z. B. Kleiderspind Serie 3" autofocus><div class="help">Kann später geändert werden. Daraus entsteht die Kurzbezeichnung (ID) für Links und Nummern.</div></div>
      <div class="label" style="margin-bottom:8px">Womit beginnen?</div><div class="big-choice" id="bc">${STARTS.map(([k, i, t, s]) => `<button type="button" data-k="${k}" aria-pressed="${k === start}">${icon(i)}<b>${t}</b><span>${s}</span></button>`).join('')}</div>
      ${items.length ? `<div class="field" style="margin-top:16px"><label for="cp">… oder ein bestehendes Produkt kopieren</label><select id="cp"><option value="">– keine Kopie –</option>${items.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
      <div class="note err" id="ne" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="go">${icon('wand', 's')} Assistent starten</button>` });
  $$('#bc button', d.el).forEach(b => b.onclick = () => { start = b.dataset.k; $$('#bc button', d.el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  d.$('#go').onclick = async () => {
    const err = d.$('#ne'), button = d.$('#go'); if (button.disabled) return; button.disabled = true; err.hidden = true;
    try { const r = await api('/api/intern/produkte', { method: 'POST', body: { name: d.$('#pn').value, vorlage: start, kopieVon: d.$('#cp') ? d.$('#cp').value : '' } }); d.close(); go(`/intern/produkte/${encodeURIComponent(r.id)}`); }
    catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    finally { if (button.isConnected) button.disabled = false; }
  };
}
export { can, fail };
