/* =====================================================================
   Mitarbeiterbereich – Konfigurations-Studio: Übersicht
   ---------------------------------------------------------------------
   Inhalt
     1. Projekte des Bereichs (aktiv, archiviert) mit Herkunft (Klon von …), Ziel (→ Produkt), Stand und Verlauf
     2. Neues Projekt aus einer Vorlage (Kleiderschrank, Regal, Spind, leer)
     3. Bestehendes Produkt klonen – zum gefahrlosen Ausprobieren; das Produkt bleibt unverändert
     4. Sprung aus dem Produkt-Assistenten (?produkt=…): vorhandenes Projekt öffnen oder neu klonen

   Das Studio ist ein eigener Bereich: Für Kunden ist nichts sichtbar, erst „In Produkt übernehmen“
   schreibt einen Entwurf ins Produkt (veröffentlicht wird im Produkt-Assistenten).
   ===================================================================== */
import { go, pageHead, helpBox, noteBox, fail, esc, icon, api, $, $$ } from './app.js';
import { openDialog, relTime, errHtml } from '../ui.js';

const KIND = { angelegt: 'Angelegt', geklont: 'Geklont', manuell: 'Gesichert', automatisch: 'Zwischenstand', ki: 'KI', code: 'Code', wiederhergestellt: 'Wiederhergestellt', uebernommen: 'Übernommen' };
const TEMPLATE_ICON = { kleiderschrank: 'door', regal: 'grid', spind: 'box', leer: 'file' };

/* ---------- 1. Übersicht ---------- */
export async function render(el, params = {}) {
  const r = await api('/api/intern/studio');
  const active = r.items.filter(i => i.status === 'aktiv'), archived = r.items.filter(i => i.status === 'archiviert');
  const productName = id => r.produkte.find(p => p.id === id)?.name || id;
  const card = i => `<a class="card studio-card" href="/intern/studio/${encodeURIComponent(i.id)}">
      <span class="studio-card-ic">${icon(i.modell?.type === 'studio' ? 'ruler' : 'cube', 'xl')}</span>
      <span class="bd"><b>${esc(i.name)}</b>
        <span class="small muted">${i.quelle ? `Klon von ${esc(productName(i.quelle))}` : 'eigenes Projekt'}${i.ziel ? ` · übernommen in ${esc(productName(i.ziel))}` : ''}</span>
        <span class="m"><span>${i.modell?.type === 'studio' ? `${i.modell.parts} Bauteile` : 'noch kein Studio-Modell'}</span><span>${i.versionen} Stände</span><span>geändert ${relTime(i.geaendert)}${i.geaendertVon ? ' von ' + esc(i.geaendertVon) : ''}</span>
        ${i.letzterStand ? `<span class="badge grau">${esc(KIND[i.letzterStand.kind] || i.letzterStand.kind)}</span>` : ''}</span></span></a>`;
  el.innerHTML = pageHead({ title: 'Konfigurations-Studio', lead: 'Konfigurationen und 3D-Regeln bauen: Bauteile einrasten, Maße ziehen, Beziehungen setzen – getrennt vom Konfigurator, mit vollständigem Entwurfsverlauf.',
      acts: r.darfBearbeiten ? `<button class="btn primary" id="sNeu">${icon('plus', 's')} Neues Projekt</button><button class="btn ghost" id="sKlon">${icon('copy', 's')} Produkt klonen</button>` : '' })
    + (r.darfBearbeiten ? '' : noteBox('eye', 'Nur ansehen', 'Ihre Rolle darf Studio-Projekte ansehen, aber nicht ändern.'))
    + `<div class="studio-steps"><div><b>1 · Starten</b><span>Vorlage wählen oder ein bestehendes Produkt klonen – das Original bleibt unberührt.</span></div>
        <div><b>2 · Bauen &amp; testen</b><span>Bauteile hineinziehen, anklicken, ziehen. Sie rasten ein und wachsen mit. Ausführungen sofort durchspielen.</span></div>
        <div><b>3 · Übernehmen</b><span>Als Entwurf ins Produkt übernehmen und dort wie gewohnt veröffentlichen. Jeder Stand bleibt im Verlauf.</span></div></div>`
    + (active.length ? `<div class="studio-grid">${active.map(card).join('')}</div>` : `<div class="empty card">${icon('ruler', 'xl')}<b>Noch keine Studio-Projekte</b><span class="small muted">Mit einer Vorlage beginnen oder ein Produkt klonen.</span></div>`)
    + (archived.length ? `<details class="card box" style="margin-top:18px"><summary style="cursor:pointer"><b>Archiviert</b> <span class="small muted">${archived.length}</span></summary><div class="studio-grid" style="margin-top:12px">${archived.map(card).join('')}</div></details>` : '')
    + helpBox('Was passiert beim Übernehmen?', 'Das Studio schreibt nur einen <b>Entwurf</b> in das gewählte Produkt – entweder nur das 3D-Modell (Merkmale, Artikel und Preise des Produkts bleiben) oder alles. Für Kunden ändert sich erst etwas, wenn der Entwurf im Produkt-Assistenten veröffentlicht wird. Das bisherige 3D-Modell bleibt im Produkt umschaltbar erhalten.');
  $('#sNeu', el)?.addEventListener('click', () => newProject(r));
  $('#sKlon', el)?.addEventListener('click', () => cloneProduct(r));
  // 4. Aus dem Produkt-Assistenten
  const pid = params.query?.get('produkt');
  if (pid && r.darfBearbeiten) {
    history.replaceState(null, '', location.pathname);
    const linked = r.items.filter(i => i.ziel === pid || i.quelle === pid);
    if (linked.length) chooseLinked(r, pid, linked); else cloneProduct(r, pid);
  }
}

/* ---------- 2. Neues Projekt ---------- */
function newProject(r) {
  let pick = r.vorlagen[0]?.id || 'kleiderschrank';
  const d = openDialog({ title: 'Neues Studio-Projekt', sub: 'Eine Vorlage ist sofort vollständig: Merkmale (z. B. Breite), Größen und Bauteile mit Beziehungen. Alles lässt sich danach ändern.',
    body: `<div class="field"><label for="sn">Projektname</label><input id="sn" placeholder="z. B. Kleiderschrank 2 Türen – Test" autofocus></div>
      <div class="label" style="margin-bottom:8px">Vorlage</div><div class="big-choice" id="sv">${r.vorlagen.map(v => `<button type="button" data-k="${esc(v.id)}" aria-pressed="${v.id === pick}">${icon(TEMPLATE_ICON[v.id] || 'cube')}<b>${esc(v.name)}</b><span>${esc(v.text)}</span></button>`).join('')}</div>
      <div class="note err" id="se" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="sgo">${icon('plus', 's')} Anlegen und öffnen</button>` });
  $$('#sv button', d.el).forEach(b => b.onclick = () => { pick = b.dataset.k; $$('#sv button', d.el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (!d.$('#sn').value.trim()) d.$('#sn').placeholder = `${b.querySelector('b').textContent} – Test`; });
  d.$('#sgo').onclick = () => create(d, { name: d.$('#sn').value.trim() || d.$('#sn').placeholder.replace(/^z\. B\. /, ''), vorlage: pick });
}
async function create(d, body) {
  const btn = d.$('#sgo'), err = d.$('#se'); if (btn.disabled) return; btn.disabled = true; err.hidden = true;
  try { const x = await api('/api/intern/studio', { method: 'POST', body }); d.close(); go(`/intern/studio/${encodeURIComponent(x.id)}`); }
  catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
  finally { if (btn.isConnected) btn.disabled = false; }
}

/* ---------- 3. Produkt klonen ---------- */
function cloneProduct(r, preselect = '') {
  const items = r.produkte.filter(p => p.status !== 'archiviert');
  let pick = preselect && items.some(p => p.id === preselect) ? preselect : '';
  const label = t => ({ builder: 'Baukasten', glb: 'GLB-Modell', studio: 'Studio-Modell', images: 'Bilder', none: 'ohne 3D', rack: 'Rack' })[t] || t;
  const d = openDialog({ title: 'Produkt klonen', cls: 'wide', sub: 'Das Studio arbeitet mit einer Kopie. Das Produkt selbst bleibt unverändert, bis Sie ausdrücklich übernehmen. Schränke und Spinde aus dem Baukasten werden dabei automatisch in Bauteile zerlegt.',
    body: `<label class="prod-search" style="margin-bottom:12px">${icon('search', 's')}<input id="cq" type="search" placeholder="Produkt suchen" aria-label="Produkt suchen"></label>
      <div class="studio-pick" id="cl"></div>
      <div class="field" style="margin-top:12px"><label for="cn">Name des Projekts</label><input id="cn" placeholder="Name"></div>
      <div class="note err" id="se" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="sgo" ${pick ? '' : 'disabled'}>${icon('copy', 's')} Klonen und öffnen</button>` });
  const paint = () => {
    const q = d.$('#cq').value.trim().toLowerCase();
    d.$('#cl').innerHTML = items.filter(p => !q || `${p.name} ${p.category} ${p.id}`.toLowerCase().includes(q)).map(p => `<button type="button" data-p="${esc(p.id)}" aria-pressed="${p.id === pick}">
      <span class="im">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : icon('cube')}</span><b>${esc(p.name)}</b><span class="small muted">${esc(p.category || '')} · ${esc(label(p.modelType))}</span></button>`).join('') || '<p class="small muted">Kein Produkt gefunden.</p>';
    $$('#cl button', d.el).forEach(b => b.onclick = () => { pick = b.dataset.p; d.$('#cn').value = `${items.find(p => p.id === pick)?.name || pick} (Studio-Kopie)`; d.$('#sgo').disabled = false; paint(); });
  };
  d.$('#cq').oninput = paint; paint();
  if (pick) d.$('#cn').value = `${items.find(p => p.id === pick)?.name || pick} (Studio-Kopie)`;
  d.$('#sgo').onclick = () => pick && create(d, { kopieVon: pick, name: d.$('#cn').value.trim() });
}

/* ---------- 4. Vorhandenes Projekt zum Produkt ---------- */
function chooseLinked(r, pid, linked) {
  const name = r.produkte.find(p => p.id === pid)?.name || pid;
  const d = openDialog({ title: `„${name}“ im Studio`, cls: 'narrow', sub: 'Zu diesem Produkt gibt es schon Studio-Projekte.',
    body: `<div class="studio-pick">${linked.map(i => `<a class="btn ghost block" href="/intern/studio/${encodeURIComponent(i.id)}" data-close>${icon('ruler', 's')} ${esc(i.name)} <span class="small muted">· geändert ${relTime(i.geaendert)}</span></a>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="neuKlon">${icon('copy', 's')} Neu klonen</button>` });
  d.$('#neuKlon').onclick = () => { d.close(); cloneProduct(r, pid); };
}
export { fail };
