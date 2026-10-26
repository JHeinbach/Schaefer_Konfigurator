/* =====================================================================
   Mitarbeiterbereich IT-Racks – Rack-Produkte (Liste, Anlegen, Bearbeiten, Veröffentlichen)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste (/rack/intern/produkte): alle Rack-Produkte mit Stand, Vorlagen, Preisen, Konfigurationen;
        „Neues Produkt“ auf Basis eines Katalog-Grundmodells oder als Kopie
     2. Editor (/rack/intern/produkte/:id) in fünf Schritten
        • Grunddaten: Name, Kurzbeschreibung, Beschreibung, Preishinweis
        • Ausführungen: erlaubte Breiten, Höhen, Tiefen, Farben (NT Box: Varianten) – leer = alle aus dem Katalog
        • Vorlagen: Name, Text, Reihenfolge, löschen; neue Vorlage aus einem gespeicherten Vorgang oder direkt
          im Rack-Konfigurator („Als Vorlage speichern“)
        • Artikel & Preise: Komplettschränke und Zubehör mit Bestellnummer, Netto-Listenpreis, Shop-Preis zum Übernehmen
        • Prüfen & Veröffentlichen: Befunde, Versionen, online/offline, Entwurf verwerfen, im Konfigurator testen
     3. Speichern nur ausdrücklich („Als Entwurf speichern“), mit Konfliktschutz (Revision); beim Verlassen
        mit ungespeicherten Änderungen wird nachgefragt

   Dieselben Schnittstellen wie der Produkt-Assistent (/api/intern/produkte …); Prüfung und Berechnung auf dem
   Server mit der Rack-Engine (server/lib/rack-engine.js). Freigegebene Versionen bleiben unveränderlich.
   ===================================================================== */
import { app, can, go, pageHead, helpBox, noteBox, fail, esc, icon, api, $, $$ } from './app.js';
import { openDialog, relTime, errHtml, toast, confirmDialog, fmtEUR } from '../ui.js';

const STATE = p => p.status === 'archiviert' ? ['grau', 'archiviert'] : p.live ? ['gruen', `veröffentlicht · Version ${p.publishedVersion}`] : p.publishedVersion ? ['gelb', 'offline'] : ['grau', 'noch nie veröffentlicht'];
const modelImg = m => `/rack/assets/thumbs/cut-model-${encodeURIComponent(m)}.webp`;

/* ---------- 1. Liste ---------- */
export async function list(el, params = {}) {
  const r = await api('/api/intern/produkte');
  el.innerHTML = pageHead({ title: 'Rack-Produkte', lead: 'Was Kunden im Rack-Konfigurator sehen – je Produkt Ausführungen, Vorlagen und Preise.',
    acts: `${r.darfBearbeiten ? `<button class="btn primary" id="neu">${icon('plus', 's')} Neues Produkt</button>` : ''}<a class="btn ghost" href="/rack" target="_blank" rel="noopener">${icon('cube', 's')} Rack-Konfigurator ↗</a>` })
    + helpBox('Wie Änderungen sichtbar werden', 'Änderungen werden erst mit „Als Entwurf speichern“ gesichert. „Veröffentlichen“ macht den Entwurf als neue Version für Kunden sichtbar; bestehende Vorgänge rechnen mit ihrer Version weiter.')
    + (r.darfBearbeiten ? '' : noteBox('eye', 'Nur ansehen', 'Ihre Rolle darf Produkte ansehen und im Konfigurator testen, aber nicht ändern.'))
    + `<div class="prod-grid">${r.items.map(p => { const [c, t] = STATE(p); return `<a class="card prod-card" href="/intern/produkte/${encodeURIComponent(p.id)}">
        <span class="im rack-im"><img src="${modelImg(p.rackModel)}" alt="" loading="lazy" onerror="this.remove()"><span class="badges"><span class="badge ${c}">${t}</span>${p.hasDraft && p.publishedVersion ? '<span class="badge blau">Entwurf offen</span>' : ''}</span></span>
        <span class="bd"><b>${esc(p.name)}</b><span class="small muted">${esc(p.tagline || '')}</span><span class="m"><span>${p.presetCount} Vorlagen</span><span>${p.articles} Preise</span><span>${p.konfigurationen} Konfigurationen</span></span>
        <span class="small muted">${p.draftUpdatedAt ? `Entwurf ${relTime(p.draftUpdatedAt)} von ${esc(p.draftUpdatedBy || '–')}` : ''}</span></span></a>`; }).join('') || '<p class="muted">Noch keine Rack-Produkte.</p>'}</div>`;
  if ($('#neu')) $('#neu').onclick = () => newProduct(r);
  if ($('#neu') && params.query && params.query.get('neu') === '1') { history.replaceState(null, '', location.pathname); newProduct(r); }
}
function newProduct(r) {
  let base = (r.grundmodelle || [])[0]?.id || 'is1server';
  const d = openDialog({ title: 'Neues Rack-Produkt', sub: 'Ausgangspunkt ist ein Grundmodell aus dem Katalog IT-Rack – mit allen Ausführungen, Vorlagen und Shop-Preisen. Danach einschränken, Vorlagen anpassen und Preise pflegen. Für Kunden ist noch nichts sichtbar.',
    body: `<div class="field"><label for="pn">Produktname</label><input id="pn" placeholder="z. B. Serverrack IS-1 Rechenzentrum"><div class="help">Kann später geändert werden.</div></div>
      <div class="label" style="margin-bottom:8px">Grundmodell</div><div class="big-choice" id="bc">${(r.grundmodelle || []).map(m => `<button type="button" data-k="${esc(m.id)}" aria-pressed="${m.id === base}"><img src="${modelImg(m.id)}" alt="" style="height:54px;object-fit:contain" onerror="this.remove()"><b>${esc(m.name)}</b><span>${esc(m.line)}</span></button>`).join('')}</div>
      ${r.items.length ? `<div class="field" style="margin-top:16px"><label for="cp">… oder ein bestehendes Rack-Produkt kopieren</label><select id="cp"><option value="">– keine Kopie –</option>${r.items.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
      <div class="note err" id="ne" hidden>${icon('warn')}<span></span></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="go">${icon('plus', 's')} Als Entwurf anlegen</button>` });
  $$('#bc button', d.el).forEach(b => b.onclick = () => { base = b.dataset.k; $$('#bc button', d.el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  setTimeout(() => d.$('#pn').focus(), 50);
  d.$('#go').onclick = async () => {
    const err = d.$('#ne'), button = d.$('#go'); if (button.disabled) return; button.disabled = true; err.hidden = true;
    try { const x = await api('/api/intern/produkte', { method: 'POST', body: { name: d.$('#pn').value, vorlage: `rack:${base}`, kopieVon: d.$('#cp') ? d.$('#cp').value : '' } }); d.close(); go(`/intern/produkte/${encodeURIComponent(x.id)}`); }
    catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    finally { if (button.isConnected) button.disabled = false; }
  };
}

/* ---------- 2. Editor ---------- */
const STEPS = [['grunddaten', 'Grunddaten'], ['ausfuehrungen', 'Ausführungen'], ['vorlagen', 'Vorlagen'], ['preise', 'Artikel & Preise'], ['pruefen', 'Prüfen & Veröffentlichen']];
const AREA_STEP = { Grunddaten: 'grunddaten', 'Ausführungen': 'ausfuehrungen', Vorlagen: 'vorlagen', 'Artikel & Preise': 'preise' };
const parsePrice = v => { const t = String(v).trim().replace(/[\s€]/g, ''); if (!t) return null; const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; };
const priceText = v => (v === null || v === undefined ? '' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export async function render(el, { id, query }) {
  const [r, cat] = await Promise.all([api(`/api/intern/produkte/${encodeURIComponent(id)}`), api('/api/intern/rack/katalog')]);
  if (!r.definition || r.definition.engine !== 'rack') { el.innerHTML = noteBox('warn', 'Kein Rack-Produkt', 'Dieses Produkt gehört zum Bereich Betriebseinrichtung.'); return; }
  const E = { id, def: r.definition, revision: r.revision, product: r.product, versions: r.versions, issues: r.issues || [], dirty: false, step: (query && query.get('schritt')) || 'grunddaten', search: '', onlyPriced: false };
  delete E.def._draft; delete E.def._version; delete E.def._publishedAt;
  const editable = !!r.darfBearbeiten;
  const R = () => E.def.rack;
  const model = () => cat.models.find(m => m.id === R().model) || cat.models[0];
  const touch = () => { E.dirty = true; app.leaveGuard = askLeave; $('#saveBtn') && ($('#saveBtn').disabled = false); $('#dirty') && ($('#dirty').hidden = false); };
  const askLeave = () => new Promise(res => confirmDialog({ title: 'Änderungen speichern?', text: 'Es gibt ungespeicherte Änderungen an diesem Produkt.', ok: 'Ja, speichern', cancel: 'Nein, verwerfen' }).then(async ok => { if (ok) { try { await save(); res(true); } catch (e) { fail(e); res(false); } } else res(true); }));

  async function save() {
    const x = await api(`/api/intern/produkte/${encodeURIComponent(id)}`, { method: 'PUT', body: { definition: E.def, expectedRevision: E.revision } });
    E.revision = x.revision; E.issues = x.issues || []; E.dirty = false; E.product.hasDraft = true; app.leaveGuard = null;
    toast('Entwurf gespeichert – für Kunden ändert sich erst etwas mit „Veröffentlichen“.', { kind: 'ok' });
    draw();
  }
  const errorsBy = step => E.issues.filter(i => AREA_STEP[i.area] === step && i.level === 'fehler').length;

  function draw() {
    const p = E.product, [c, t] = STATE(p);
    el.innerHTML = pageHead({ title: esc(E.def.name || p.name), crumbs: '<a href="/intern/produkte">Rack-Produkte</a> ›',
      lead: `<span class="badge ${c}">${t}</span> · Grundmodell ${esc(model().name)} · <span class="mono">${esc(id)}</span>`,
      acts: `<span class="small muted" id="dirty" ${E.dirty ? '' : 'hidden'}>Ungespeicherte Änderungen</span><a class="btn ghost" href="/rack?entwurf=${encodeURIComponent(id)}" target="_blank" rel="noopener">${icon('eye', 's')} Im Konfigurator testen</a>${editable ? `<button class="btn primary" id="saveBtn" ${E.dirty ? '' : 'disabled'}>${icon('check', 's')} Als Entwurf speichern</button>` : ''}` })
      + `<div class="chipsel" id="steps" style="margin:6px 0 18px;flex-wrap:wrap">${STEPS.map(([k, n], i) => `<button data-s="${k}" aria-pressed="${E.step === k}">${i + 1}. ${n}${errorsBy(k) ? ` <span class="badge rot">${errorsBy(k)}</span>` : ''}</button>`).join('')}</div>
      <div id="stepBody"></div>`;
    $$('#steps button').forEach(b => b.onclick = () => { E.step = b.dataset.s; history.replaceState(null, '', `?schritt=${E.step}`); draw(); });
    if ($('#saveBtn')) $('#saveBtn').onclick = async () => { $('#saveBtn').disabled = true; try { await save(); } catch (e) { fail(e); $('#saveBtn').disabled = false; } };
    ({ grunddaten: stepBasics, ausfuehrungen: stepVariants, vorlagen: stepPresets, preise: stepPrices, pruefen: stepPublish })[E.step]($('#stepBody'));
    if (!editable) $$('#stepBody input, #stepBody textarea, #stepBody select, #stepBody button:not([data-view])').forEach(x => { x.disabled = true; });
  }

  /* Grunddaten */
  function stepBasics(box) {
    box.innerHTML = `<div class="card box"><div class="grid2">
      <div class="field"><label for="fName">Produktname</label><input id="fName" value="${esc(E.def.name)}"></div>
      <div class="field"><label>Grundmodell</label><input value="${esc(model().name)}" disabled><div class="help">Bestimmt 3D-Modell, Bestellnummern und Katalogregeln. Für ein anderes Grundmodell ein neues Produkt anlegen.</div></div></div>
      <div class="field"><label for="fTag">Kurzbeschreibung (erscheint unter dem Namen)</label><input id="fTag" value="${esc(E.def.tagline || '')}" maxlength="160"></div>
      <div class="field"><label for="fDesc">Beschreibung</label><textarea id="fDesc" rows="4">${esc(E.def.description || '')}</textarea></div>
      <div class="field"><label for="fNote">Preishinweis (optional, z. B. Gültigkeit der Preisliste)</label><input id="fNote" value="${esc(R().priceNote || '')}" maxlength="240"></div></div>`;
    const bind = (sel, fn) => $(sel).addEventListener('input', e => { fn(e.target.value); touch(); });
    bind('#fName', v => { E.def.name = v; }); bind('#fTag', v => { E.def.tagline = v; }); bind('#fDesc', v => { E.def.description = v; }); bind('#fNote', v => { R().priceNote = v; });
  }

  /* Ausführungen */
  function stepVariants(box) {
    const m = model(), a = R().allowed || (R().allowed = { widths: [], hes: [], depths: [], colors: [], ntVariants: [] });
    const group = (key, title, values, label) => `<div class="field"><label>${title}</label><div class="chipsel" data-key="${key}" style="flex-wrap:wrap">${values.map(v => { const val = typeof v === 'object' ? v.id : v; const on = !(a[key] || []).length || (a[key] || []).includes(val); return `<button type="button" data-v="${esc(val)}" aria-pressed="${on}">${esc(label(v))}</button>`; }).join('')}</div><div class="help">${(a[key] || []).length ? `${a[key].length} von ${values.length} gewählt` : 'Alle aus dem Katalog'}</div></div>`;
    box.innerHTML = `<div class="card box">${helpBox('So funktionieren Ausführungen', 'Abgewählte Werte erscheinen im Konfigurator nicht mehr. Sind alle gewählt, gilt der vollständige Katalog. Nicht jede Kombination gibt es als Komplettschrank – der Konfigurator wählt dann den nächstgelegenen Katalogschrank.')}
      ${m.id === 'nt' ? group('ntVariants', 'Ausführungen der NT Box', m.ntVariants, v => v.name) : group('widths', 'Breiten (mm)', m.widths, v => v.toLocaleString('de-DE'))}
      ${group('hes', 'Höhen (HE)', m.hes, v => `${v} HE`)}
      ${group('depths', 'Tiefen (mm)', m.depths, v => v.toLocaleString('de-DE'))}
      ${group('colors', 'Farben', m.colors, v => v.name)}</div>`;
    $$('.chipsel[data-key]', box).forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const key = g.dataset.key, all = $$('button', g).map(x => x.dataset.v);
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      const sel = $$('button[aria-pressed="true"]', g).map(x => x.dataset.v);
      if (!sel.length) { toast('Mindestens ein Wert muss gewählt bleiben.', { kind: 'err' }); b.setAttribute('aria-pressed', 'true'); return; }
      const num = key !== 'colors' && key !== 'ntVariants';
      a[key] = sel.length === all.length ? [] : sel.map(v => (num ? Number(v) : v));
      g.nextElementSibling.textContent = a[key].length ? `${a[key].length} von ${all.length} gewählt` : 'Alle aus dem Katalog';
      touch();
    }));
  }

  /* Vorlagen */
  function stepPresets(box) {
    const list = R().presets || (R().presets = []);
    box.innerHTML = `<div class="card box">${helpBox('Vorlagen anlegen', 'Am einfachsten im Rack-Konfigurator: Ausführung zusammenstellen, dann im Konto-Menü „Als Vorlage für dieses Produkt speichern“. Alternativ einen gespeicherten Vorgang (z. B. K26-00012) übernehmen. Vorlagen erscheinen im Konfigurator unter „Vorlagen“.')}
      ${list.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th style="width:40px"></th><th>Name</th><th>Beschreibung</th><th>Ausführung</th><th></th></tr></thead><tbody>${list.map((x, i) => `<tr>
        <td><img src="/rack/assets/thumbs/cut-preset-${encodeURIComponent(x.id)}.webp" alt="" style="width:40px;height:40px;object-fit:contain" onerror="this.style.visibility='hidden'"></td>
        <td><input class="input" data-i="${i}" data-f="name" value="${esc(x.name)}" style="min-width:160px"><div class="small muted mono">${esc(x.id)}</div></td>
        <td><textarea class="input" data-i="${i}" data-f="text" rows="2" style="min-width:220px">${esc(x.text || '')}</textarea></td>
        <td class="small">${esc(stateText(x.state))}</td>
        <td style="white-space:nowrap"><button class="btn quiet sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Nach oben">↑</button><button class="btn quiet sm" data-del="${i}" aria-label="Löschen">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">Noch keine Vorlage – Kunden starten mit der Grundausführung.</p>'}
      <div class="toolbar" style="margin-top:14px"><a class="btn ghost" href="/rack?entwurf=${encodeURIComponent(id)}" target="_blank" rel="noopener" data-view>${icon('cube', 's')} Im Konfigurator zusammenstellen ↗</a><button class="btn ghost" id="fromQuote">${icon('plus', 's')} Aus Vorgang übernehmen</button></div></div>`;
    $$('[data-f]', box).forEach(inp => inp.addEventListener('input', () => { list[Number(inp.dataset.i)][inp.dataset.f] = inp.value; touch(); }));
    $$('[data-del]', box).forEach(b => b.onclick = () => { list.splice(Number(b.dataset.del), 1); touch(); stepPresets(box); });
    $$('[data-up]', box).forEach(b => b.onclick = () => { const i = Number(b.dataset.up); [list[i - 1], list[i]] = [list[i], list[i - 1]]; touch(); stepPresets(box); });
    $('#fromQuote', box).onclick = () => presetFromQuote(list, () => { touch(); stepPresets(box); });
  }
  function presetFromQuote(list, done) {
    const d = openDialog({ title: 'Vorlage aus Vorgang übernehmen', sub: 'Die gespeicherte Ausführung eines Rack-Vorgangs wird als Vorlage übernommen (ohne Kunde, Preise und Verlauf).',
      body: `<div class="field"><label for="qn">Vorgangsnummer</label><input id="qn" class="mono" placeholder="K26-00012"></div><div class="field"><label for="qt">Name der Vorlage</label><input id="qt"></div><div class="note err" id="qe" hidden>${icon('warn')}<span></span></div>`,
      foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="qok">Übernehmen</button>` });
    d.$('#qok').onclick = async () => {
      const err = d.$('#qe'); err.hidden = true;
      try {
        const x = await api(`/api/intern/konfigurationen/${encodeURIComponent(d.$('#qn').value.trim().toUpperCase())}`);
        if (x.item.bereich !== 'rack') throw Object.assign(new Error('Das ist kein Rack-Vorgang.'), { hint: 'Bitte die Nummer eines Vorgangs aus dem Rack-Konfigurator eingeben.' });
        const v = { ...x.item.values }; for (const k of Object.keys(v)) if (k.startsWith('_') || ['product', 'preset'].includes(k)) delete v[k];
        if (v.model && v.model !== R().model) throw Object.assign(new Error(`Der Vorgang beruht auf einem anderen Grundmodell (${v.model}).`), { hint: 'Vorlagen müssen zum Grundmodell des Produkts passen.' });
        list.push({ id: presetId(list), name: d.$('#qt').value.trim() || x.item.title, text: '', state: v });
        d.close(); done();
      } catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    };
  }
  const presetId = l => { const pre = id.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'rack'; let n = l.length + 1; while (l.some(x => x.id === `${pre}_v${n}`)) n++; return `${pre}_v${n}`; };
  function stateText(s) {
    if (!s || typeof s !== 'object') return '';
    const parts = [s.width && `B ${s.width}`, s.he && `${s.he} HE`, s.depth && `T ${s.depth}`, s.color && `RAL ${s.color}`, s.racksPerRow > 1 || s.rows > 1 ? `${(s.racksPerRow || 1) * (s.rows || 1)} Schränke` : '', s.cooling && s.cooling !== 'passive' ? s.cooling : '', Array.isArray(s.devices) && s.devices.length ? `${s.devices.length} Geräte` : ''];
    return parts.filter(Boolean).join(' · ');
  }

  /* Artikel & Preise */
  function stepPrices(box) {
    const m = model(), prices = R().prices || (R().prices = {});
    const shop = new Map(cat.shop.map(x => [x.id, x]));
    const rows = [
      ...cat.cabinets.filter(c => c.model === m.id).map(c => ({ id: c.id, name: c.name, group: 'Komplettschrank' })),
      ...cat.articles.filter(a => !a.series || a.series.includes(m.series) || (m.series === 'is1ip54' && a.series.includes('is1'))).map(a => ({ id: a.id, name: a.name, group: a.sub || a.cat })),
    ];
    const known = new Set(rows.map(x => x.id));
    for (const k of Object.keys(prices)) if (!known.has(k)) rows.push({ id: k, name: shop.has(k) ? 'Artikel aus dem SCHÄFER Shop' : 'Eigene Bestellnummer', group: 'Weitere' });
    const seen = new Set(), uniq = rows.filter(x => !seen.has(x.id) && seen.add(x.id));
    const q = E.search.toLowerCase();
    const shown = uniq.filter(x => (!q || x.id.toLowerCase().includes(q) || x.name.toLowerCase().includes(q)) && (!E.onlyPriced || x.id in prices));
    const priced = uniq.filter(x => x.id in prices).length;
    box.innerHTML = `<div class="card box">${helpBox('Preise', 'Netto-Listenpreis je Bestellnummer in Euro. Leer = „auf Anfrage“. Gespeicherte Vorgänge behalten ihren Preis; neue Preise gelten nach dem Veröffentlichen. Den Rabatt je Kunde rechnet der Server beim Speichern ein.')}
      <div class="toolbar"><input id="ps" class="input" type="search" placeholder="Bestellnummer oder Bezeichnung suchen" value="${esc(E.search)}" style="min-width:280px"><label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="po" ${E.onlyPriced ? 'checked' : ''}> nur mit Preis</label><span class="small muted">${priced} von ${uniq.length} Positionen mit Preis</span><button class="btn ghost sm" id="addArt">${icon('plus', 's')} Bestellnummer hinzufügen</button></div>
      <div class="tscroll" style="max-height:62vh"><table class="vtable"><thead><tr><th>Bestellnummer</th><th>Bezeichnung</th><th>Gruppe</th><th style="width:150px">Listenpreis netto</th><th>Shop-Preis</th></tr></thead><tbody>
      ${shown.slice(0, 400).map(x => { const sp = shop.get(x.id); return `<tr><td class="mono">${esc(x.id)}</td><td>${esc(x.name)}</td><td class="small muted">${esc(x.group)}</td>
         <td><input class="input" data-art="${esc(x.id)}" inputmode="decimal" value="${esc(priceText(prices[x.id]))}" placeholder="auf Anfrage" style="width:130px"></td>
        <td class="small">${sp ? `${fmtEUR(sp.price)} ${prices[x.id] !== sp.price ? `<button class="btn quiet sm" data-shop="${esc(x.id)}">übernehmen</button>` : ''}` : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${shown.length > 400 ? `<p class="small muted">${shown.length - 400} weitere – bitte die Suche nutzen.</p>` : ''}</div>`;
    $('#ps', box).addEventListener('input', e => { E.search = e.target.value; const pos = e.target.selectionStart; stepPrices(box); const n = $('#ps', box); n.focus(); n.setSelectionRange(pos, pos); });
    $('#po', box).onchange = e => { E.onlyPriced = e.target.checked; stepPrices(box); };
    $$('[data-art]', box).forEach(inp => inp.addEventListener('change', () => {
      const v = parsePrice(inp.value);
      if (Number.isNaN(v)) { toast(`Ungültiger Preis für ${inp.dataset.art}: bitte z. B. 1.249,00 eingeben.`, { kind: 'err' }); inp.focus(); return; }
      if (v === null) delete prices[inp.dataset.art]; else prices[inp.dataset.art] = v;
      inp.value = priceText(v); touch();
    }));
    $$('[data-shop]', box).forEach(b => b.onclick = () => { prices[b.dataset.shop] = shop.get(b.dataset.shop).price; touch(); stepPrices(box); });
    $('#addArt', box).onclick = () => {
      const d = openDialog({ title: 'Bestellnummer hinzufügen', body: `<div class="grid2"><div class="field"><label for="an">Bestellnummer</label><input id="an" class="mono"></div><div class="field"><label for="ap">Listenpreis netto (€)</label><input id="ap" inputmode="decimal"></div></div><div class="note err" id="ae" hidden>${icon('warn')}<span></span></div>`,
        foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="aok">Hinzufügen</button>` });
      d.$('#aok').onclick = () => {
        const art = d.$('#an').value.replace(/\s+/g, '').toUpperCase(), v = parsePrice(d.$('#ap').value), err = d.$('#ae');
        if (!/^[A-Z0-9]{5,20}$/.test(art)) { err.hidden = false; $('span', err).textContent = 'Bestellnummer: 5 bis 20 Buchstaben oder Ziffern.'; return; }
        if (v === null || Number.isNaN(v)) { err.hidden = false; $('span', err).textContent = 'Bitte einen gültigen Preis eingeben.'; return; }
        prices[art] = v; touch(); d.close(); E.search = art; stepPrices(box);
      };
    };
  }

  /* Prüfen & Veröffentlichen */
  function stepPublish(box) {
    const p = E.product, errs = E.issues.filter(i => i.level === 'fehler'), hints = E.issues.filter(i => i.level !== 'fehler');
    box.innerHTML = `<div class="card box">
      <h2 style="margin-top:0">Prüfung</h2>${E.dirty ? noteBox('warn', 'Noch nicht gespeichert', 'Die Prüfung gilt für den zuletzt gespeicherten Entwurf. Bitte zuerst „Als Entwurf speichern“.') : ''}
      ${errs.length || hints.length ? `<ul class="issues">${[...errs, ...hints].map(i => `<li class="${i.level === 'fehler' ? 'err' : 'hint'}">${icon(i.level === 'fehler' ? 'warn' : 'info', 's')} <span><b>${esc(i.area)}:</b> ${esc(i.message)}</span>${AREA_STEP[i.area] ? ` <button class="lnk" data-go-step="${AREA_STEP[i.area]}">Beheben</button>` : ''}</li>`).join('')}</ul>` : `<p>${icon('check', 's')} Keine offenen Punkte.</p>`}
      <h2>Veröffentlichen</h2>
      <p class="muted">${p.publishedVersion ? `Kunden sehen Version ${p.publishedVersion}${p.live ? '' : ' (zurzeit offline)'}.` : 'Noch nie veröffentlicht.'} ${p.hasDraft || E.dirty ? 'Ein Entwurf mit Änderungen liegt vor.' : ''}</p>
      ${can('freigabe') ? `<div class="field"><label for="pubNote">Notiz zur Version (optional)</label><input id="pubNote" placeholder="z. B. Preise Oktober 2026"></div>
        <div class="toolbar"><button class="btn primary" id="pub" ${errs.length || E.dirty || !p.hasDraft ? 'disabled' : ''} title="${!p.hasDraft && !E.dirty ? 'Keine Änderungen seit der letzten Version' : ''}">${icon('check', 's')} Veröffentlichen</button>
        ${p.publishedVersion ? `<button class="btn ghost" id="onoff">${p.live ? 'Offline schalten' : 'Wieder online schalten'}</button>` : ''}
        ${editable && (p.hasDraft || !p.publishedVersion) ? `<button class="btn ghost" id="discard">${icon('trash', 's')} ${p.publishedVersion ? 'Entwurf verwerfen' : 'Produkt löschen'}</button>` : ''}</div>` : noteBox('lock', 'Freigabe', 'Veröffentlichen darf nur, wer das Recht „Freigabe“ hat (Produktmanagement, Verwaltung).')}
      <h2>Versionen</h2>${E.versions.length ? `<table class="vtable"><thead><tr><th>Version</th><th>Veröffentlicht</th><th>von</th><th>Notiz</th></tr></thead><tbody>${E.versions.map(v => `<tr><td>${v.version}</td><td>${relTime(v.publishedAt)}</td><td>${esc(v.publishedBy)}</td><td>${esc(v.note || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch keine Version.</p>'}</div>`;
    $$('[data-go-step]', box).forEach(b => b.onclick = () => { E.step = b.dataset.goStep; draw(); });
    const refresh = async () => { const x = await api(`/api/intern/produkte/${encodeURIComponent(id)}`); E.product = x.product; E.revision = x.revision; E.versions = x.versions; E.issues = x.issues || []; draw(); };
    if ($('#pub', box)) $('#pub', box).onclick = async () => { try { const x = await api(`/api/intern/produkte/${encodeURIComponent(id)}/veroeffentlichen`, { method: 'POST', body: { notiz: $('#pubNote', box).value, expectedRevision: E.revision } }); toast(`Version ${x.version} ist veröffentlicht – Kunden sehen sie sofort.`, { kind: 'ok', ms: 7000 }); await refresh(); } catch (e) { fail(e); } };
    if ($('#onoff', box)) $('#onoff', box).onclick = async () => { try { await api(`/api/intern/produkte/${encodeURIComponent(id)}/status`, { method: 'POST', body: { status: E.product.live ? 'entwurf' : 'live', expectedRevision: E.revision } }); await refresh(); } catch (e) { fail(e); } };
    if ($('#discard', box)) $('#discard', box).onclick = async () => {
      if (!(await confirmDialog({ title: E.product.publishedVersion ? 'Entwurf verwerfen?' : 'Produkt löschen?', text: E.product.publishedVersion ? 'Alle gespeicherten, nicht veröffentlichten Änderungen gehen verloren. Die veröffentlichte Version bleibt.' : 'Das Produkt wurde nie veröffentlicht und wird entfernt (Kopie im Papierkorb).', ok: 'Ja', danger: true }))) return;
      try { const x = await api(`/api/intern/produkte/${encodeURIComponent(id)}/verwerfen`, { method: 'POST', body: { expectedRevision: E.revision } }); app.leaveGuard = null; if (x.removed) go('/intern/produkte'); else { const y = await api(`/api/intern/produkte/${encodeURIComponent(id)}`); E.def = y.definition; delete E.def._draft; delete E.def._version; delete E.def._publishedAt; E.dirty = false; await refresh(); } } catch (e) { fail(e); }
    };
  }
  draw();
}
