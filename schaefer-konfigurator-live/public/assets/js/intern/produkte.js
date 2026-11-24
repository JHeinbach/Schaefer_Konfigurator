/* =====================================================================
   Mitarbeiterbereich – Produkte (Liste und „Neues Produkt“)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste aller Produkte mit Stand: Suche, Filter (Stand, offene Fehler), Gruppen je Kategorie, Sortierung,
        Kachel- oder Listenansicht
     0. Aufbau: Reiter Produkte · Kundensicht · Datenqualität (nur Betriebseinrichtung), gemerkt in der Adresse (?bereich=)
     1b Reiter „Datenqualität“ des Materialstamms (doppelte SAP-/Shop-Nummern, uneinheitliche Preise), je Befund eine Karte
     1c Fehlende Bilder für die Produktübersicht automatisch aus der Kundenansicht erstellen (titelbild.js)
     1d Reiter „Kundensicht“: Preise im Konfigurator (global, je Produkt), Datenquelle echt/generiert und Postfach
        für Anfragen als eigene Karten (kundensicht.js); Liste filtert nach Herkunft (Standard: wie der Schalter)
     2. Neues Produkt: Name + Startpunkt wählen (Spind-Baukasten, eigenes GLB, Bilder, leer, Kopie)
        → öffnet den Produkt-Assistenten; „Mit KI importieren“ → ki-import.js
   ===================================================================== */
import { BEREICH, can, go, pageHead, helpBox, noteBox, fail, esc, icon, api, $, $$, area, emptyState, tabsHtml, initTabs } from './app.js';
import { openDialog, relTime, errHtml } from '../ui.js';
import { autoCoversFor } from './titelbild.js';
import { kundensichtBar } from './kundensicht.js';

const STATE = p => p.status === 'archiviert' ? ['grau', 'archiviert'] : p.live ? ['gruen', `veröffentlicht · Version ${p.publishedVersion}`] : p.publishedVersion ? ['gelb', 'offline'] : ['grau', 'noch nie veröffentlicht'];

/* ---------- 1. Liste ----------
   Viele Produkte bleiben übersichtlich: Suche (Name, Kategorie, ID), Filter nach Stand und offenen Fehlern,
   Gruppen je Kategorie, Sortierung und Kachel-/Listenansicht. Die Auswahl bleibt in der Sitzung erhalten. */
const FILTERS = [['alle', 'Alle'], ['online', 'Veröffentlicht'], ['entwurf', 'Entwurf offen'], ['offline', 'Offline'], ['fehler', 'Mit Fehlern'], ['archiv', 'Archiviert']];
const matchFilter = (p, f) => f === 'online' ? p.live : f === 'entwurf' ? p.hasDraft : f === 'offline' ? !p.live && p.status !== 'archiviert' : f === 'fehler' ? (p.offen?.fehler || 0) > 0 : f === 'archiv' ? p.status === 'archiviert' : p.status !== 'archiviert';
const SORTS = { kategorie: 'Nach Kategorie', name: 'Name A–Z', geaendert: 'Zuletzt geändert', fehler: 'Offene Fehler zuerst' };
const listState = (() => { try { return { q: '', f: 'alle', sort: 'kategorie', view: 'kacheln', ...JSON.parse(sessionStorage.getItem('produkte-liste') || '{}') }; } catch { return { q: '', f: 'alle', sort: 'kategorie', view: 'kacheln' }; } })();
const ORIGINS = [['echt', 'Echte Daten'], ['generiert', 'Generiert'], ['alle', 'Alle']];
const originBadge = p => p.herkunft === 'echt' ? '<span class="badge gruen" title="Aus echten Unterlagen">echt</span>' : '<span class="badge grau" title="Beispieldaten">generiert</span>';
const keepState = () => { try { sessionStorage.setItem('produkte-liste', JSON.stringify(listState)); } catch { /* nur Komfort */ } };
const imageOf = p => p.image || '';
const FOTO = { foto: 'Echtes Foto', produktbild: 'Produktfoto', gewaehlt: 'Produktbild' };
const issueBadge = p => p.offen?.fehler ? `<a class="badge rot" href="/intern/produkte/${encodeURIComponent(p.id)}?schritt=pruefen" title="Offene Fehler ansehen und beheben">${icon('warn', 's')} ${p.offen.fehler} Fehler</a>` : p.offen?.warnungen ? `<span class="badge gelb" title="Sollte geklärt werden">${p.offen.warnungen} Hinweis${p.offen.warnungen === 1 ? '' : 'e'}</span>` : '';
/** Kennzahlen je Produkt mit Piktogramm – Racks: Ausführungen und Artikel, Betriebseinrichtung: Merkmale und Artikel */
function metaHtml(p) {
  const n = (v, eins, viele) => `${v} ${v === 1 ? eins : viele}`;
  const teile = p.area === 'rack'
    ? [p.ausfuehrungen ? [icon('ruler'), n(p.ausfuehrungen, 'Ausführung', 'Ausführungen')] : null, p.articles ? [icon('table'), n(p.articles, 'Artikel', 'Artikel')] : null]
    : [[icon('settings'), n(p.characteristics, 'Merkmal', 'Merkmale')], [icon('table'), n(p.articles, 'Artikel', 'Artikel')]];
  teile.push([icon('inbox'), n(p.konfigurationen || 0, 'Konfiguration', 'Konfigurationen')]);
  return teile.filter(Boolean).map(([i, t]) => `<span>${i}${t}</span>`).join('');
}
const stateBadges = p => { const [c, t] = STATE(p); return `${originBadge(p)}<span class="badge ${c}">${t}</span>${p.hasDraft && p.publishedVersion ? '<span class="badge blau">Entwurf offen</span>' : ''}`; };
function cardHtml(p) {
  const img = imageOf(p);
  return `<a class="card prod-card" data-pid="${esc(p.id)}" href="/intern/produkte/${encodeURIComponent(p.id)}">
    <span class="im">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : icon('cube', 'xl')}${FOTO[p.imageArt] ? `<span class="foto" title="Kein 3D-Bild, sondern ein echtes Foto">${icon('camera', 's')}${FOTO[p.imageArt]}</span>` : ''}</span>
    <span class="bd"><span class="badges">${stateBadges(p)}</span><span class="t-row"><b>${esc(p.name)}</b>${issueBadge(p)}</span><span class="small muted">${esc(p.tagline || p.category || '')}</span><span class="m">${metaHtml(p)}</span>${p.draftUpdatedAt ? `<span class="foot">${icon('clock', 's')}geändert ${relTime(p.draftUpdatedAt)}${p.draftUpdatedBy ? ' von ' + esc(p.draftUpdatedBy) : ''}</span>` : ''}</span></a>`;
}
function rowHtml(p) {
  const img = imageOf(p);
  return `<a class="prod-row" data-pid="${esc(p.id)}" href="/intern/produkte/${encodeURIComponent(p.id)}"><span class="im">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : icon('cube')}</span>
    <span class="nm"><b>${esc(p.name)}</b><span class="small muted">${esc(p.tagline || p.id)}</span></span><span class="st">${stateBadges(p)}</span>
    <span class="is">${issueBadge(p) || '<span class="small muted">–</span>'}</span><span class="num small muted">${p.area === 'rack' ? `${p.ausfuehrungen || 0} Ausführungen · ${p.articles} Artikel` : `${p.characteristics} Merkmale · ${p.articles} Artikel`}</span><span class="small muted">${p.draftUpdatedAt ? relTime(p.draftUpdatedAt) : ''}</span></a>`;
}
export async function render(el, params = {}) {
  const r = await api('/api/intern/produkte');
  const items = r.items, cats = [...new Set(items.map(p => p.category || 'Ohne Kategorie'))];
  const mitQualitaet = BEREICH !== 'rack';
  const reiter = [['liste', 'Produkte', 'box'], ['kundensicht', 'Kundensicht', 'eye'], ...(mitQualitaet ? [['qualitaet', 'Datenqualität', 'table']] : [])];
  el.innerHTML = pageHead({ title: 'Produkte', lead: `${items.filter(p => p.live).length} von ${items.length} Produkten sind für Kunden sichtbar.`, acts: r.darfBearbeiten ? `<button class="btn primary" id="neu">${icon('plus', 's')} Neues Produkt</button>${BEREICH !== 'rack' ? `<a class="btn ghost" href="/intern/produkte/ki-import">${icon('wand', 's')} Mit KI importieren</a>` : ''}` : '' })
    + (r.darfBearbeiten ? '' : noteBox('eye', 'Nur ansehen', 'Ihre Rolle darf Produkte ansehen und im Konfigurator testen, aber nicht ändern. Änderungswünsche bitte an das Produktmanagement.'))
    + helpBox('Wie werden Änderungen für Kunden sichtbar?', 'Bearbeitungen werden erst mit „Als Entwurf speichern“ gesichert. Erst „Veröffentlichen“ macht den gespeicherten Entwurf für Kunden sichtbar. Bis dahin sehen Kunden die zuletzt veröffentlichte Version.')
    + tabsHtml(reiter)
    + `<div class="tabpanel" data-panel="liste" role="tabpanel">
      <div class="prod-tools" role="search">
        <div class="prod-tools-row"><label class="prod-search">${icon('search', 's')}<input id="pq" type="search" placeholder="Produkt suchen – Name, Kategorie oder Kurzbezeichnung" value="${esc(listState.q)}" aria-label="Produkte durchsuchen"></label>
          <div class="prod-tools-r"><select id="ph" aria-label="Herkunft" title="Echte Daten oder generierte Beispieldaten zeigen">${ORIGINS.map(([k, t]) => `<option value="${k}" ${(listState.h || 'echt') === k ? 'selected' : ''}>${t} (${k === 'alle' ? items.length : items.filter(p => p.herkunft === k).length})</option>`).join('')}</select>
          <select id="ps" aria-label="Sortierung">${Object.entries(SORTS).map(([k, t]) => `<option value="${k}" ${listState.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <div class="chipsel" role="group" aria-label="Ansicht"><button type="button" data-v="kacheln" aria-pressed="${listState.view === 'kacheln'}" title="Kacheln" aria-label="Kacheln">${icon('grid', 's')}</button><button type="button" data-v="liste" aria-pressed="${listState.view === 'liste'}" title="Liste" aria-label="Liste">${icon('menu', 's')}</button></div></div></div>
        <div class="chipsel" id="pf" role="group" aria-label="Filter nach Stand">${FILTERS.map(([k, t]) => { const n = items.filter(p => matchFilter(p, k)).length; return `<button type="button" data-f="${k}" aria-pressed="${listState.f === k}">${t}<span class="cnt">${n}</span></button>`; }).join('')}</div>
      </div>
      <div id="plist" aria-live="polite"></div>
</div>
    <div class="tabpanel" data-panel="kundensicht" role="tabpanel" hidden><div id="ksHost"></div></div>
    ${mitQualitaet ? '<div class="tabpanel" data-panel="qualitaet" role="tabpanel" hidden><div id="dq"></div></div>' : ''}`;
  const reiterLeiste = initTabs(el, reiter);
  if (location.hash === '#datenqualitaet' && mitQualitaet) reiterLeiste.show('qualitaet', false);
  const paintList = () => {
    const q = listState.q.trim().toLowerCase();
    const h = listState.h || 'echt';
    const shown = items.filter(p => matchFilter(p, listState.f) && (h === 'alle' || p.herkunft === h) && (!q || [p.name, p.category, p.tagline, p.id].some(x => String(x || '').toLowerCase().includes(q))));
    const by = { name: (a, b) => a.name.localeCompare(b.name, 'de'), geaendert: (a, b) => String(b.draftUpdatedAt || '').localeCompare(String(a.draftUpdatedAt || '')), fehler: (a, b) => (b.offen?.fehler || 0) - (a.offen?.fehler || 0) || a.name.localeCompare(b.name, 'de'), kategorie: (a, b) => cats.indexOf(a.category || 'Ohne Kategorie') - cats.indexOf(b.category || 'Ohne Kategorie') || (a.sort || 0) - (b.sort || 0) };
    shown.sort(by[listState.sort] || by.kategorie);
    const one = listState.view === 'liste' ? rowHtml : cardHtml, wrap = html => listState.view === 'liste' ? `<div class="prod-list card">${html}</div>` : `<div class="prod-grid">${html}</div>`;
    // Nach Kategorie: jede Gruppe hat ihre Überschrift – unabhängig von Filter, Suche oder Ansicht (Kacheln/Liste),
    // damit beim Umschalten nichts springt oder verschwindet
    const groups = listState.sort === 'kategorie' ? cats.map(c => [c, shown.filter(p => (p.category || 'Ohne Kategorie') === c)]).filter(([, xs]) => xs.length) : [['', shown]];
    $('#plist', el).innerHTML = !shown.length ? `<div class="empty card">${icon('search', 'xl')}<b>Keine Produkte gefunden</b><span class="small muted">${q ? `Für „${esc(listState.q)}“ gibt es keinen Treffer.` : h !== 'alle' && items.length ? `Mit der Herkunft „${ORIGINS.find(o => o[0] === h)[1]}“ gibt es in diesem Filter keine Produkte.` : 'In diesem Filter gibt es keine Produkte.'}</span><button class="btn ghost sm" data-reset>Filter zurücksetzen</button></div>`
      : groups.map(([c, xs]) => `${c ? `<h2 class="prod-group">${esc(c)}<span class="n">${xs.length}</span></h2>` : ''}${wrap(xs.map(one).join(''))}`).join('');
    $('[data-reset]', el)?.addEventListener('click', () => { listState.q = ''; listState.f = 'alle'; listState.h = 'alle'; keepState(); $('#pq', el).value = ''; $('#ph', el).value = 'alle'; $$('#pf button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.f === 'alle')); paintList(); });
  };
  paintList();
  kundensichtBar($('#ksHost', el), items.filter(p => p.status !== 'archiviert'));
  const setOrigin = h => { listState.h = h; keepState(); $('#ph', el).value = h; paintList(); };
  $('#ph', el).onchange = e => setOrigin(e.target.value);
  // Schalter „Datenquelle“ umgestellt oder Herkunft geändert: Liste folgt
  $('#ksHost', el).addEventListener('datenquelle', e => setOrigin(e.detail));
  $('#pq', el).addEventListener('input', e => { listState.q = e.target.value; keepState(); paintList(); });
  $$('#pf button', el).forEach(b => b.onclick = () => { listState.f = b.dataset.f; keepState(); $$('#pf button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); paintList(); });
  $('#ps', el).onchange = e => { listState.sort = e.target.value; keepState(); paintList(); };
  $$('[data-v]', el).forEach(b => b.onclick = () => { listState.view = b.dataset.v; keepState(); $$('[data-v]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); paintList(); });
  $('#neu') && ($('#neu').onclick = () => newProduct(items, r.grundmodelle));
  if (mitQualitaet) quality($('#dq', el), reiterLeiste).catch(() => { $('#dq', el).innerHTML = noteBox('warn', 'Datenqualität nicht geladen', 'Bitte die Seite neu laden.'); });
  // 1c. Jedes Produkt braucht ein Bild für die Übersicht: fehlende im Hintergrund rendern und sofort einsetzen
  if (r.darfBearbeiten) autoCoversFor(items, { alive: () => el.isConnected, onDone: p => {
    const im = $(`[data-pid="${CSS.escape(p.id)}"] .im`, el); if (!im || !p.image) return;
    const img = im.querySelector('img'); if (img) img.src = p.image; else { im.querySelector('svg')?.remove(); im.insertAdjacentHTML('afterbegin', `<img src="${esc(p.image)}" alt="">`); }
  } });
  // Aus der Suche oder der Übersicht: „Neues Produkt“ öffnet den Dialog direkt
  if ($('#neu') && params.query && params.query.get('neu') === '1') { history.replaceState(null, '', location.pathname); newProduct(items, r.grundmodelle); }
}

/* ---------- 1b. Datenqualität ---------- */
const BEFUND = { SAP_NR_MEHRFACH: ['SAP-Materialnummer mehrfach', 'Eine SAP-Nummer gehört zu mehreren Artikeln – der SAP-Export kann sie nicht eindeutig zuordnen.'],
  SHOP_NR_MEHRFACH: ['Shop-Nummer mehrfach', 'Eine Shop-Artikelnummer gehört zu mehreren Artikeln.'],
  PREIS_UNEINHEITLICH: ['Preis uneinheitlich', 'Derselbe Artikel hat in verschiedenen Produkten unterschiedliche Listenpreise.'] };
async function quality(host, reiterLeiste) {
  const r = await api('/api/intern/katalog/datenqualitaet');
  reiterLeiste.count('qualitaet', r.items.length);
  if (!r.items.length) { host.innerHTML = `<section class="card">${emptyState('ok', 'Keine Auffälligkeiten', 'SAP- und Shop-Nummern sind eindeutig, die Listenpreise einheitlich.')}</section>`; return; }
  const groups = Object.entries(r.items.reduce((m, x) => ((m[x.befund] ||= []).push(x), m), {}));
  host.innerHTML = `<div class="pg" id="datenqualitaet">${noteBox('info', 'Vor einer SAP-Anbindung fachlich klären', 'Korrigiert wird im jeweiligen Produkt (Artikeltabelle) – danach neu veröffentlichen.')}
    ${groups.map(([k, xs]) => area('warn', esc((BEFUND[k] || [k])[0]), esc((BEFUND[k] || ['', ''])[1]),
    `<div class="tscroll"><table class="vtable"><thead><tr><th>Nummer</th><th>Anzahl</th><th>Betroffen</th></tr></thead><tbody>${xs.map(x => `<tr><td class="mono">${esc(x.nummer)}</td><td>${x.anzahl}</td><td class="small">${esc(x.details)}</td></tr>`).join('')}</tbody></table></div>`,
    { flat: true, acts: `<span class="badge gelb">${xs.length}</span>` })).join('')}</div>`;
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
