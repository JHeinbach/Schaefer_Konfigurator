/* Produkte: Übersicht mit Status (live / Entwurf / archiviert) und Assistent „Neues Produkt“ */
import { app, can, go, pageHead, helpBox, $, $$, esc, icon, api, toast } from './app.js';
import { fmtDateTime, relTime } from '../ui.js';

const FAM = { betrieb: 'Betriebseinrichtung', buero: 'Büroeinrichtung', it: 'IT-Infrastruktur', blech: 'Lochbleche' };
const MODEL = { builder: '3D-Baukasten', glb: 'Eigenes 3D-Modell', images: 'Nur Bilder', none: 'ohne Darstellung', external: 'Externer Konfigurator' };

export async function render(el) {
  const r = await api('/api/intern/produkte');
  const filter = app.params.query.get('f') || 'alle';
  const items = r.items.filter(p => filter === 'alle' || (filter === 'live' ? p.live : filter === 'entwurf' ? (p.hasDraft || p.status === 'entwurf') : p.status === 'archiviert'));
  el.innerHTML = `${pageHead({ title: 'Produkte pflegen', lead: 'Hier legen Sie Produkte an, ändern Auswahlmöglichkeiten, Regeln, Artikelnummern und Preise – ganz ohne Programmierung. Änderungen landen zuerst in einem <b>Entwurf</b> und gehen erst nach der <b>Freigabe</b> live.',
    acts: can('produkte') ? `<a class="btn primary" href="/intern/produkte/neu">${icon('plus', 's')} Neues Produkt</a>` : '' })}
    ${helpBox('So funktioniert die Produktpflege', '1. Produkt öffnen → 2. im Entwurf ändern (wird automatisch gespeichert) → 3. „Vorschau“ ansehen und testen → 4. „Freigeben“. Bis zur Freigabe sehen Kunden weiterhin den bisherigen Stand. Jede Freigabe ist eine Version, die Sie jederzeit zurückholen können.')}
    <div class="toolbar"><div class="seg" role="toolbar">${[['alle', 'Alle'], ['live', 'Live'], ['entwurf', 'Mit Entwurf'], ['archiv', 'Archiviert']].map(([k, n]) => `<button data-f="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div></div>
    <div class="prod-grid">${items.map(p => `<a class="card prod-card" href="/intern/produkte/${esc(p.id)}">
      <div class="im">${p.image ? `<img src="${esc(p.image)}" alt="" onerror="this.remove()">` : icon('box', 'xl')}<div class="badges">${p.live ? '<span class="badge gruen">live</span>' : p.status === 'archiviert' ? '<span class="badge grau">archiviert</span>' : '<span class="badge gelb">nicht live</span>'}${p.hasDraft ? '<span class="badge gelb">Entwurf in Arbeit</span>' : ''}${p.liveFrom && p.liveFrom > new Date().toISOString() ? `<span class="badge blau">live ab ${esc(p.liveFrom.slice(0, 10))}</span>` : ''}</div></div>
      <div class="bd"><b style="font-size:1.08rem">${esc(p.name)}</b><span class="small muted">${esc(FAM[p.family] || p.family || '')}${p.category ? ' · ' + esc(p.category) : ''}</span>
        <div class="m"><span>${p.characteristics} Auswahlmöglichkeiten</span><span>${p.articles} Artikelzeilen</span><span>${esc(MODEL[p.modelType] || '')}</span></div>
        <div class="m"><span>${p.publishedVersion ? 'Version ' + p.publishedVersion : 'noch nie freigegeben'}</span>${p.draftUpdatedAt ? `<span>Entwurf geändert ${esc(relTime(p.draftUpdatedAt))} von ${esc(p.draftUpdatedBy || '')}</span>` : ''}<span>${p.anzahlVorgaenge} Vorgänge</span></div></div></a>`).join('') || '<p class="muted">Keine Produkte in dieser Ansicht.</p>'}</div>`;
  $$('[data-f]').forEach(b => b.onclick = () => go('/intern/produkte?f=' + b.dataset.f, { replace: true }));
}

export async function create(el) {
  const r = await api('/api/intern/produkte');
  const st = { art: 'schrank', name: '', kopie: r.items[0] ? r.items[0].id : '', family: 'betrieb' };
  const paint = () => {
    el.innerHTML = `${pageHead({ crumbs: '<a href="/intern/produkte">Produkte</a> / Neu', title: 'Neues Produkt anlegen', lead: 'Wählen Sie, womit Sie starten möchten. Alles lässt sich danach im Editor ändern. Das Produkt ist zunächst ein Entwurf und für Kunden unsichtbar.' })}
      <div class="card box"><h2>1. Womit möchten Sie starten?</h2><div class="big-choice">
        ${[['schrank', 'box', 'Schrank (3D-Baukasten)', 'Für Stahlschränke aller Art. Maße, Farben, Türen und Einrichtung werden automatisch als 3D-Modell dargestellt.'],
           ['glb', 'cube', 'Eigenes 3D-Modell hochladen', 'GLB aus CAD oder Blender: Bauteile, Farben, Türen, Schubladen und Hub im Editor zuordnen.'],
           ['kopie', 'copy', 'Kopie eines Produkts', 'Ein vorhandenes Produkt als Vorlage – ideal für eine neue Baureihe mit ähnlichen Optionen.'],
           ['sap', 'sap', 'Aus SAP-Liste', 'Materialliste (Excel/CSV) hochladen – Auswahlmöglichkeiten und Artikeltabelle entstehen automatisch.'],
           ['bilder', 'image', 'Nur mit Bildern', 'Ohne 3D: Sie laden Fotos hoch und ordnen sie den Auswahlmöglichkeiten zu.'],
           ['leer', 'file', 'Leeres Produkt', 'Alles selbst anlegen – für Fortgeschrittene.']].map(([k, i, t, s]) => `<button data-art="${k}" aria-pressed="${st.art === k}">${icon(i, 'l')}<b>${t}</b><span>${s}</span></button>`).join('')}
      </div></div>
      ${st.art === 'sap' ? `<div class="card box" style="margin-top:16px"><h2>2. Weiter zum SAP-Import</h2><p class="muted" style="margin-bottom:14px">Der Import-Assistent führt Sie Schritt für Schritt: Datei hochladen, Spalten zuordnen, Vorschau, Produkt anlegen.</p><a class="btn primary lg" href="/intern/import?modus=neu">${icon('upload', 's')} SAP-Liste hochladen</a></div>` : `
      <div class="card box" style="margin-top:16px"><h2>2. Name und Bereich</h2><div class="grid2">
        <div class="field"><label for="nm">Produktname *</label><input id="nm" value="${esc(st.name)}" placeholder="z. B. Werkzeugschrank WS"></div>
        <div class="field"><label for="fm">Bereich</label><select id="fm" class="input">${Object.entries(FAM).map(([k, n]) => `<option value="${k}" ${st.family === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        ${st.art === 'kopie' ? `<div class="field"><label for="kp">Vorlage</label><select id="kp" class="input">${r.items.filter(p => p.modelType !== 'external').map(p => `<option value="${esc(p.id)}" ${st.kopie === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : ''}
      </div><div class="note err" id="err" hidden>${icon('warn')}<span></span></div>
      <button class="btn primary lg" id="go">${icon('plus', 's')} Entwurf anlegen und Editor öffnen</button></div>`}`;
    $$('[data-art]').forEach(b => b.onclick = () => { st.name = ($('#nm') || {}).value || st.name; st.art = b.dataset.art; paint(); });
    const g = $('#go'); if (!g) return;
    $('#nm').oninput = e => { st.name = e.target.value; };
    g.onclick = async () => {
      const err = $('#err'); err.hidden = true;
      if (!st.name.trim()) { err.hidden = false; $('span', err).textContent = 'Bitte einen Produktnamen eingeben.'; return; }
      try {
        const body = { name: st.name.trim(), vorlage: st.art === 'kopie' ? undefined : st.art };
        if (st.art === 'kopie') body.kopieVon = $('#kp').value;
        const res = await api('/api/intern/produkte', { method: 'POST', body });
        // Bereich setzen (im Entwurf)
        const d = await api('/api/intern/produkte/' + res.id); d.definition.family = $('#fm').value;
        await api('/api/intern/produkte/' + res.id, { method: 'PUT', body: { definition: d.definition, expectedRevision: d.product.revision } });
        toast('Entwurf angelegt. Sie können jetzt Schritt für Schritt alles einstellen.', { kind: 'ok' });
        go('/intern/produkte/' + res.id + (st.art === 'glb' ? '?schritt=darstellung' : ''), { replace: true });
      } catch (e) { err.hidden = false; $('span', err).textContent = e.message; }
    };
  };
  paint();
}
