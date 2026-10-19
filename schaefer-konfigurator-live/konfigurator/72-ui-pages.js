/* =====================================================================
   UI – Überlagerungen, Prüfbericht, Produktwelt, Meine Konfigurationen,
   Export, Anfrage (Aufbau wie Rack-Konfigurator; Speichern, Anmelden und
   Übermitteln laufen über die Plattform: Kundenportal und Mitarbeiterbereich)
   ---------------------------------------------------------------------
   Inhalt
     1. Meldungen (toast)
     2. Prüfbericht
     3. Produktwelt (nur bei mehreren Produkten)
     4. Meine Konfigurationen (Kundenkonto, auch vom Vertrieb freigegebene)
     5. Export (Bilder, GLB, USDZ, CSV, JSON; nach dem Speichern Excel/SAP-CSV vom Server)
     6. Angebotsunterlage (Druck/PDF)
   ===================================================================== */

/* ---------- Meldungen ---------- */
let toastTimer = null;
function toast(msg, { undo: withUndo = false, kind = '', ms = 3800, action = null } = {}) {
  const t = $('#toast');
  t.innerHTML = `${kind === 'err' ? icon('alert', 's') : ''}<span>${esc(msg)}</span>${withUndo ? `<button data-act="undo">Rückgängig</button>` : ''}${action ? `<button data-act="${esc(action.act)}" data-arg="${esc(action.arg || '')}">${esc(action.t)}</button>` : ''}`;
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
function openDrawer(id) { closeOverlays(true); $('#scrim').classList.add('on'); lockScroll(true); $(id).classList.add('on'); const f = $(id).querySelector('button, input'); f && f.focus({ preventScroll: true }); }
function openModal(wide = false) { closeOverlays(true); const m = $('#modal'); m.classList.toggle('wide', !!wide); m.scrollTop = 0; $('#scrim').classList.add('on'); lockScroll(true); m.classList.add('on'); }
function lockScroll(on) { document.documentElement.classList.toggle('ovl', on); if (on) { $('#scrim').style.background = ''; $('#scrim').style.backdropFilter = ''; } }
function closeOverlays(keepScrim = false) { $$('.drawer.on, .modal.on, .menu.on, .flyout.on, .isheet.on').forEach(e => e.classList.remove('on')); if (!keepScrim) { $('#scrim').classList.remove('on'); $('#scrim').style.background = ''; $('#scrim').style.backdropFilter = ''; lockScroll(false); } }
addEventListener('scroll', () => { const m = $('#menu'); if (m && m.classList.contains('on')) closeOverlays(); }, { passive: true });

/* Inhalt: Fokus innerhalb geöffneter Überlagerungen halten und beim Schließen zurückgeben. */
let overlayReturnFocus = null, activeOverlay = null;
const overlayRoots = $$('.drawer, .modal, .menu, .flyout, .isheet, .sheet');
function syncOverlayFocus() {
  const active = overlayRoots.filter(el => el.classList.contains('on')).at(-1) || null;
  for (const el of overlayRoots) { el.inert = el !== active; el.setAttribute('aria-hidden', String(el !== active)); }
  if (active) {
    if (!activeOverlay) overlayReturnFocus = document.activeElement;
    if (active.matches('.modal, .drawer, .flyout, .isheet, .sheet')) { active.setAttribute('role', 'dialog'); active.setAttribute('aria-modal', 'true'); active.setAttribute('aria-label', active.matches('.sheet') ? 'Zusammenfassung' : active.querySelector('h2, h3')?.textContent || 'Dialog'); }
    if (!active.contains(document.activeElement)) {
      const focus = active.querySelector('input:not([type=hidden]), select, textarea, button:not(:disabled), [href]');
      (focus || active).focus({ preventScroll: true });
    }
  }
  for (const el of document.body.children) {
    if (el.matches('script, style, #scrim, #toast') || overlayRoots.includes(el)) continue;
    el.inert = !!active && !el.contains(active);
  }
  if (!active && activeOverlay && overlayReturnFocus?.isConnected) overlayReturnFocus.focus({ preventScroll: true });
  document.documentElement.classList.toggle('ovl', overlayRoots.some(el => el.classList.contains('on') && !el.matches('.menu')));
  activeOverlay = active;
}
const overlayObserver = new MutationObserver(() => { App.motionUntil = performance.now() + 400; syncOverlayFocus(); });
for (const root of overlayRoots) overlayObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
syncOverlayFocus();
document.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || !activeOverlay) return;
  const focusable = $$('button:not(:disabled), [href], input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]', activeOverlay).filter(el => el.getClientRects().length && !el.closest('[inert]'));
  if (!focusable.length) { event.preventDefault(); return; }
  const first = focusable[0], last = focusable.at(-1);
  if (event.shiftKey && (document.activeElement === first || !activeOverlay.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && (document.activeElement === last || !activeOverlay.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
}, true);

/* ---------- Prüfbericht ---------- */
function openChecks() { renderChecks(); openDrawer('#checkDrawer'); }
function renderChecks() {
  const r = App.report;
  const groups = Object.keys(CHECK_CATS).map(k => [k, r.items.filter(i => i.cat === k)]).filter(([, l]) => l.length);
  const order = { err: 0, warn: 1, info: 2, ok: 3 };
  const adj = (App.lastAdj || []);
  $('#checkDrawer').innerHTML = `<div class="dh"><div><h2 id="chkH">Prüfbericht</h2><p>${esc(configTitle(App.state))}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db">
      <div class="sumbar"><div class="e"><b class="num">${r.errs}</b><span>Fehler</span></div><div class="w"><b class="num">${r.items.filter(i => i.level === 'info').length}</b><span>Hinweise</span></div><div class="o"><b class="num">${r.items.filter(i => i.level === 'ok').length}</b><span>erfüllt</span></div></div>
      ${groups.map(([k, list]) => `<div class="cgroup"><h3>${icon(CHECK_ICON[k] || 'info', 's')}${esc(CHECK_CATS[k].name)}</h3>${list.slice().sort((a, b) => order[a.level] - order[b.level]).map(it => `
        <div class="citem ${it.level}"><span class="lv ${it.level}">${icon(LV_ICON[it.level], 's')}</span><div>
          <div class="t"><span>${esc(it.title)}</span></div>
          <div class="d">${esc(it.detail)}</div>
        </div></div>`).join('')}</div>`).join('')}
      <div class="cgroup"><h3>${icon('info', 's')}Regeln dieses Produkts</h3>${(DEF.rules || []).filter(x => x.enabled !== false).slice(0, 40).map(x => `<div class="citem ok"><span class="lv ok">${icon('check', 's')}</span><div><div class="d">${esc(x.message || Engine.describeRule(DEF, x))}</div></div></div>`).join('') || '<p class="hint">Für dieses Produkt gelten nur die Kombinationen der Artikeltabelle.</p>'}</div>
    </div>
    <div class="df"><button class="btn ghost" data-act="close">Schließen</button><button class="btn primary" data-act="summary">Zusammenfassung</button></div>`;
}

/* ---------- Produktwelt (Aufbau wie Rack-Konfigurator: je Produkt Bild, Kennwerte, Konfigurieren, Vorlagen) ----------
   Alle bestellbaren Schränke und Tische von SCHÄFER; Klick öffnet den Konfigurator bzw. lädt eine Vorlage. */
const CAT_ORDER = ['Arbeitsplätze', 'Arbeitstische & Werkbänke', 'Werkstatt- & Materialschränke', 'Schubladenschränke', 'Umwelt- & Gefahrstoffschränke', 'Spinde & Garderobe', 'Kleiderspinde', 'Büroschränke & Regale', 'Registraturen & Container', 'IT-Infrastruktur', 'Lochbleche'];
const catRank = c => (CAT_ORDER.indexOf(c) + 1) || 99;
function renderCatalog() {
  const page = $('#catalogPage');
  const list = (P.catalog || []).slice().sort((a, b) => catRank(a.category) - catRank(b.category) || (a.sort || 0) - (b.sort || 0));
  const own = list.filter(p => !p.external), total = own.reduce((n, p) => n + (p.presets || []).length, 0);
  const href = (p, extra = '') => p.external ? esc(p.external) : `/konfigurator?p=${encodeURIComponent(p.id)}${extra}`;
  const card = (p, pr) => {
    const cur = p.id === P.id, loaded = cur && App.preset === pr.id;
    const img = cur ? `<span class="ri" data-pv="${esc(Previews.keyFor(Shell.presetState(pr)))}"></span>` : `<span class="ri">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}</span>`;
    const price = cur ? (() => { try { const b = bom(Shell.presetState(pr)); return b.complete ? `<b class="num">${fmtPrice(b.netAfter * priceFactor())}</b>` : '<span class="rq">Preis auf Anfrage</span>'; } catch (e) { return ''; } })() : `<span class="rq">${esc(p.name)}</span>`;
    const body = `${img}<span class="rb"><span class="rt">${esc(pr.name)}</span><span class="rd">${esc(pr.description || '')}</span><span class="rp">${price}<span>${loaded ? 'Geladen' : 'Übernehmen'} ›</span></span></span>`;
    return cur ? `<button class="rc" data-act="pwPreset" data-arg="${esc(pr.id)}" aria-pressed="${loaded}">${body}</button>` : `<a class="rc" href="${href(p, `&vorlage=${encodeURIComponent(pr.id)}`)}">${body}</a>`;
  };
  page.innerHTML = `<div class="page-in">${P.def ? `<button class="lnk page-back" data-go="config">${icon('left', 's')} Zurück zur Konfiguration</button>` : ''}
    <div class="page-h"><div><h1>Produktwelt</h1><p>${plural(own.length, 'Produktfamilie', 'Produktfamilien')} von SCHÄFER – Arbeitsplätze, Werkstatt-, Material-, Umwelt- und Büroschränke, Spinde und Registraturen, mit Auswahlmöglichkeiten im Konfigurator. Dazu ${plural(total, 'Konfigurationsvorlage', 'Konfigurationsvorlagen')} für typische Einsatzzwecke. Auswahlregeln, Artikelnummern und Preise nach den hinterlegten Produktdaten; Datenstand ${esc(BRAND.dataDate)}.</p></div>
      ${P.def ? `<button class="btn ghost" data-go="config">${icon('cube', 's')} Zum Konfigurator</button>` : ''}</div>
    <nav class="pw-nav" aria-label="Produkte">${list.map((p, i) => `<button class="chip" data-act="pwJump" data-arg="pw-${esc(p.id)}" aria-pressed="${i === 0}">${esc(p.name)}</button>`).join('')}</nav>
    ${list.map(p => { const cur = p.id === P.id, presets = p.presets || [], src = (p.sources || [])[0]; return `<section class="pw-model" id="pw-${esc(p.id)}" aria-labelledby="pwh-${esc(p.id)}">
      <div class="pw-head">
        <div><div class="pw-img">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}</div><small class="pw-image-note">Produktabbildung kann Beispielausstattung enthalten. Maßgeblich ist Ihre gewählte Konfiguration.</small></div>
        <div class="pw-info">
          <span class="pw-fam">${esc([FAMILIES[p.family], p.category].filter(Boolean).join(' · '))}${cur ? ' · <b>aktuelles Produkt</b>' : ''}${!p.live ? ' · <b>Entwurf</b>' : ''}</span>
          <h2 id="pwh-${esc(p.id)}">${esc(p.name)}</h2>
          <p class="pw-line">${esc(p.tagline || p.description || '')}</p>
          ${(p.facts || []).length ? `<dl class="kv">${p.facts.map(f => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join('')}</dl>` : ''}
          <div class="pw-acts">${cur ? `<button class="btn primary" data-go="config">${icon('cube', 's')} Weiter konfigurieren</button>` : `<a class="btn primary" href="${href(p)}">${icon('cube', 's')} ${p.external ? 'Zum Konfigurator' : 'Konfigurieren'}</a>`}${src && src.url ? `<a class="btn ghost" href="${esc(src.url)}" target="_blank" rel="noopener">${icon('link', 's')} Produktinformationen</a>` : ''}<span class="pw-pr">${p.priceFrom != null ? `ab <b class="num">${fmtPrice(p.priceFrom * priceFactor())}</b> netto` : p.external ? 'eigener Konfigurator' : 'Preis auf Anfrage'}</span></div>
          ${src ? `<p class="pw-src">Quelle: ${esc(src.title)}${src.date ? `, Stand ${esc(new Date(src.date).toLocaleDateString('de-DE'))}` : ''}</p>` : ''}
        </div>
      </div>
      ${presets.length ? `<h3 class="pw-sub">Vorlagen <span>${presets.length}</span></h3><div class="pw-presets">${presets.map(pr => card(p, pr)).join('')}</div>` : ''}
    </section>`; }).join('')}
  </div>`;
  Previews.observe(page);
}
const pwSpy = (() => {
  let raf = 0, lockUntil = 0;
  const mark = id => $$('.pw-nav .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.arg === id));
  function update() {
    if (App.view !== 'catalog' || performance.now() < lockUntil) return;
    const secs = $$('.pw-model'); if (!secs.length) return;
    const off = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cbar-h')) || 72) + 90;
    let cur = secs[0].id;
    for (const sec of secs) if (sec.getBoundingClientRect().top - off <= 0) cur = sec.id;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = secs[secs.length - 1].id;
    mark(cur);
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  addEventListener('scrollend', () => { lockUntil = 0; update(); });
  return { lock(id) { mark(id); lockUntil = performance.now() + 2000; }, update };
})();

/* ---------- Meine Konfigurationen (Kundenkonto) ---------- */
const STATUS_COL = { entwurf: '', uebermittelt: 'blau', in_bearbeitung: 'blau', rueckfrage: 'gelb', geprueft: 'blau', angebot: 'gruen', bestellt: 'gruen', abgelehnt: 'rot', archiviert: '' };
async function renderProjects() {
  const page = $('#projectsPage'), u = P.user;
  const head = (lead, acts = '') => `<div class="page-in">${P.def ? `<button class="lnk page-back" data-go="config">${icon('left', 's')} Zurück zur Konfiguration</button>` : ''}<div class="page-h"><div><h1>Meine Konfigurationen</h1><p>${lead}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${acts}</div></div>`;
  if (!u) {
    const local = LS.get(draftKey());
    page.innerHTML = head('Melden Sie sich mit Ihrem Kundenkonto an (oder legen Sie in einer Minute eines an), um Konfigurationen zu speichern, mit Ihrer Ansprechperson bei SCHÄFER zu teilen und den Bearbeitungsstand zu verfolgen.', `<button class="btn primary" data-act="login">${icon('user', 's')} Anmelden</button>`)
      + `<div class="folder">${icon('folder', 'l')}<div class="grow"><div class="t">Ohne Anmeldung</div><div class="d">Ihre aktuelle Auswahl wird in diesem Browser zwischengespeichert${local ? ' und beim nächsten Öffnen wiederhergestellt' : ''}. Für eine Anfrage ohne Konto nutzen Sie „Unverbindlich anfragen“.</div></div><button class="btn sm dark" data-act="request">Unverbindlich anfragen</button></div></div>`;
    return;
  }
  if (u.kind === 'staff') { page.innerHTML = head(`Angemeldet als ${esc(u.name)} (Mitarbeiterbereich). Konfigurationen für Kunden speichern Sie über „Speichern“ – sie erscheinen dann im Mitarbeiterbereich.`, `<a class="btn primary" href="/intern/konfigurationen">${icon('folder', 's')} Zu den Konfigurationen</a>`) + '</div>'; return; }
  page.innerHTML = head(`${esc(u.firma || u.name)}${u.kundennummer ? ` · Kundennummer <span class="num">${esc(u.kundennummer)}</span>` : ''} · ${esc(u.email || '')}`, `<a class="btn ghost" href="/portal">${icon('user', 's')} Kundenportal</a>`) + `<div class="empty"><span class="spin"></span></div></div>`;
  let items = [];
  try { items = (await API.call('/api/meine/konfigurationen')).items || []; } catch (e) { toast(errText(e), { kind: 'err', ms: 7000 }); }
  const fmtD = t => t ? new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  items = items.map(c => ({ ...c, productName: (c.summary && c.summary.productName) || c.productId, net: c.summen && c.summen.vollstaendig ? c.summen.netto : null, updated_at: c.updatedAt }));
  page.querySelector('.page-in').lastElementChild.outerHTML = items.length ? `<div class="plist">${items.map(c => `<article class="pj ${App.saved && App.saved.id === c.id ? 'cur' : ''}"><div class="pv" data-act="openCfg" data-arg="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.title || c.productName)} öffnen">${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : icon('cube', 'l')}</div>
      <div class="pb"><div class="t">${esc(c.title || c.productName)}</div><div class="m">${esc(c.productName || '')} · <span class="num">${esc(c.id)}</span></div><div class="m"><span class="st-badge ${STATUS_COL[c.status] || ''}">${esc(c.statusName || c.status)}</span> · geändert ${fmtD(c.updated_at)}</div><div class="m">${c.net != null ? `<b class="num" style="color:var(--ink)">${fmtPrice(c.net)}</b> netto` : 'Preis auf Anfrage'} · <span class="num">${esc(c.nummer || '')}</span></div></div>
      <div class="acts">${App.saved && App.saved.id === c.id ? `<span class="pill ok">${icon('check', 's')} Geöffnet</span>` : `<button class="btn sm dark" data-act="openCfg" data-arg="${esc(c.id)}">Öffnen</button>`}<button class="btn sm ghost" data-act="copyCfg" data-arg="${esc(c.id)}">${icon('copy', 's')} Kopie</button>${['entwurf', 'rueckfrage'].includes(c.status) ? `<button class="btn sm ghost" data-act="submitCfg" data-arg="${esc(c.id)}">${icon('send', 's')} Übermitteln</button>` : ''}${c.status === 'entwurf' ? `<button class="btn sm ghost" data-act="delCfg" data-arg="${esc(c.id)}" aria-label="Löschen">${icon('trash', 's')}</button>` : ''}</div></article>`).join('')}</div>`
    : `<div class="empty">Noch keine gespeicherten Konfigurationen. Stellen Sie ein Produkt zusammen und wählen Sie „Speichern“.</div>`;
}

/* ---------- Export ---------- */
const EXPORTS = [
  { k: 'pdf', ext: 'PDF', t: 'Angebotsunterlage', d: 'Bild, Daten und Stückliste zum Drucken oder als PDF' },
  { k: 'png', ext: 'PNG', t: 'Rendering 4K', d: '3.840 × 2.160 Pixel, geglättet' },
  { k: 'pngT', ext: 'PNG', t: 'Freigestelltes Rendering', d: 'transparenter Hintergrund, 3.000 × 3.000' },
  { k: 'glb', ext: 'GLB', t: '3D-Modell', d: 'Blender, CAD-Viewer, Unreal (glTF 2.0)' },
  { k: 'usdz', ext: 'USDZ', t: 'AR-Modell', d: 'Augmented Reality auf iPhone und iPad' },
  { k: 'csv', ext: 'CSV', t: 'Stückliste', d: 'Artikelnummern, Mengen, Preise' },
  { k: 'json', ext: 'JSON', t: 'Konfiguration', d: 'vollständige Daten mit Endproduktnummer' },
];
const SAVED_EXPORTS = [
  { k: 'srv:xlsx', ext: 'XLSX', t: 'Excel-Stückliste', d: 'Übersicht, Stückliste, Merkmale' },
  { k: 'srv:csv', ext: 'CSV', t: 'SAP-Upload', d: 'Positionen und Merkmalsbewertung (nur Mitarbeiter)', staff: true },
];
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
const fileBase = () => `${P.id}_${articleStatus().art}`.replace(/[^\w.-]+/g, '_');
const Exporter = {
  async glb() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const src = Stage.root.children[0]; if (!src) throw new Error('Kein 3D-Modell');
    const g = src.clone(true); g.name = DEF.name; g.userData = { endproduktnummer: articleStatus().art, auswahl: App.state };
    const buf = await new Promise((res, rej) => new GLTFExporter().parse(g, res, rej, { binary: true, onlyVisible: true }));
    saveBlob(new Blob([buf], { type: 'model/gltf-binary' }), fileBase() + '.glb');
  },
  async usdz() {
    const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
    const src = Stage.root.children[0]; if (!src) throw new Error('Kein 3D-Modell');
    const buf = await new USDZExporter().parseAsync(src.clone(true));
    saveBlob(new Blob([buf], { type: 'model/vnd.usdz+zip' }), fileBase() + '.usdz');
  },
  csv() {
    const o = offerData(), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, n = v => (v === null || v === undefined ? '' : v.toFixed(2).replace('.', ','));
    const rows = [['Pos.', 'SAP-Material', 'Shop-Nr.', 'Bezeichnung', 'Menge je Stück', 'Menge gesamt', 'Listenpreis netto', 'Rabatt %', 'Einzelpreis netto', 'Gesamt netto', 'Gruppe'],
      ...o.lines.map(l => [l.position, l.sap, l.shop, l.name, l.qtyPerUnit, l.qty, l.listUnit === null ? 'auf Anfrage' : n(l.listUnit), String(o.rabattProzent).replace('.', ','), l.unit === null ? 'auf Anfrage' : n(l.unit), n(l.total), l.group]),
      [], ['Stückzahl', o.menge], ['Summe Listenpreis netto', n(o.summen.listenpreis)], ['Rabatt', n(o.summen.rabatt)], ['Summe netto', o.vollstaendig ? n(o.summen.netto) : 'auf Anfrage'],
      [`MwSt. ${Math.round(o.mwstSatz * 100)} %`, n(o.summen.mwst)], ['Gesamt brutto', o.vollstaendig ? n(o.summen.brutto) : 'auf Anfrage'],
      [], ['Endproduktnummer', o.nummern.endproduktnummer], ['Typenschlüssel', o.nummern.typenschluessel], ['Produkt', o.produkt.name], ['Bezeichnung', o.titel], ['Stand', o.datum.toLocaleString('de-DE')]];
    if (o.vorgang) rows.push(['Vorgang', o.vorgang.nummer + (o.vorgang.ungespeichert ? ' (mit ungespeicherten Änderungen)' : '')]);
    saveBlob(new Blob(['\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), fileBase() + '_Stueckliste.csv');
  },
  json() {
    const o = offerData();
    const data = { format: 'schaefer-konfiguration-browser', version: 2, erstellt: o.datum.toISOString(), produkt: o.produkt, titel: o.titel, menge: o.menge, kundenrabattProzent: o.rabattProzent, vorgang: o.vorgang,
      auswahl: App.state, nummern: o.nummern, merkmale: o.merkmale,
      stueckliste: o.lines.map(l => ({ position: l.position, rolle: l.role, gruppe: l.group, sapMaterial: l.sap, shopArtikel: l.shop, bezeichnung: l.name, mengeJeStueck: l.qtyPerUnit, menge: l.qty, listenpreis: l.listUnit, einzelpreis: l.unit, gesamtpreis: l.total, ohneArtikel: l.missing })),
      preise: { waehrung: o.waehrung, vollstaendig: o.vollstaendig, mwstSatz: o.mwstSatz, ...o.summen } };
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), fileBase() + '.json');
  },
  async png(w, h, transparent, onProgress) { const blob = await Stage.renderBlob(w, h, { transparent, samples: 48, pose: Stage.shotPose('hero', w / h), onProgress }); saveBlob(blob, `${fileBase()}${transparent ? '_freigestellt' : ''}.png`); },
};
async function doExport(k) {
  closeOverlays();
  try {
    if (k.startsWith('srv:')) {
      if (!App.saved || !App.saved.id) { toast('Bitte zuerst speichern – die Unterlage entsteht aus dem gespeicherten Vorgang.', { action: { act: 'saveNow', t: 'Jetzt speichern' } }); return; }
      if (isDirty()) { toast(`Sie haben ${App.saved.id} seit dem Speichern geändert. Bitte zuerst speichern – sonst passt die Unterlage nicht zur aktuellen Konfiguration.`, { ms: 9000, action: { act: 'saveNow', t: 'Jetzt speichern' } }); return; }
      location.href = `/api/konfigurationen/${encodeURIComponent(App.saved.id)}/export?format=${k.slice(4)}`; return;
    }
    if (k === 'glb') { toast('3D-Modell wird erstellt …', { ms: 8000 }); await Exporter.glb(); toast('GLB exportiert – in Blender: Datei › Importieren › glTF 2.0'); }
    else if (k === 'usdz') { toast('AR-Modell wird erstellt …', { ms: 8000 }); await Exporter.usdz(); toast('USDZ exportiert'); }
    else if (k === 'csv') { Exporter.csv(); toast('Stückliste exportiert'); }
    else if (k === 'json') { Exporter.json(); toast('Konfiguration exportiert'); }
    else if (k === 'png' || k === 'pngT') {
      if (Stage.exporting) { toast('Es wird bereits ein Rendering berechnet – bitte einen Moment warten.'); return; }
      const [w, h, tr, label] = { png: [3840, 2160, false, 'Rendering 4K'], pngT: [3000, 3000, true, 'Freigestelltes Rendering'] }[k];
      let pct = -1; const prog = f => { const p = Math.min(99, Math.floor(f * 100)); if (p !== pct) { pct = p; toast(`${label} wird berechnet … ${p} %`, { ms: 120000 }); } };
      prog(0); await new Promise(r => setTimeout(r, 30));
      await Exporter.png(w, h, tr, prog);
      toast(`${label} exportiert (${fmtNum(w)} × ${fmtNum(h)} Pixel)`);
    }
    else if (k === 'pdf') {
      // Stückzahl/Bezeichnung aus einem offenen Speichern-/Anfrage-Dialog übernehmen: die Unterlage zeigt, was gerade eingetragen ist
      const qIn = $('#rqQty') || $('#stQ'), tIn = $('#rqTitle') || $('#stT');
      if (qIn) App.ui.qty = Math.max(1, Math.min(9999, Math.round(Number(qIn.value) || 1)));
      if (tIn && tIn.value.trim()) $('#projName').value = tIn.value.trim();
      printDoc();
    }
  } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + errText(e), { kind: 'err', ms: 6000 }); }
}
function openExportMenu(anchor) {
  const m = $('#menu'), r = anchor.getBoundingClientRect();
  const item = e => `<button role="menuitem" data-act="export" data-arg="${e.k}"><span class="ext" style="font-size:10px;font-weight:800;color:var(--ink-3)">${e.ext}</span><span><span class="t">${e.t}</span><br><span class="d">${e.d}</span></span></button>`;
  m.innerHTML = `<div class="lbl">Bilder und Export</div>${EXPORTS.map(item).join('')}<hr><div class="lbl">${App.saved && App.saved.id ? `Gespeichert als ${esc(App.saved.id)}` : 'Nach dem Speichern'}</div>${SAVED_EXPORTS.filter(e => !e.staff || isStaff()).map(item).join('')}`;
  placeMenu(m, r);
}

/* ---------- Angebotsunterlage (Druck/PDF) ---------- */
function printDoc() {
  const o = offerData();
  let img = ''; try { img = Stage.render(2000, 1400, { pose: Stage.shotPose('hero', 2000 / 1400), samples: 16 }); } catch (e) {}
  const disc = o.rabattProzent > 0, eur = v => (v === null || v === undefined ? 'auf Anfrage' : fmtPrice(v));
  const kunde = P.user && P.user.kind === 'kunde' ? `${P.user.firma || ''}${P.user.kundennummer ? ` · Kundennummer ${P.user.kundennummer}` : ''}` : '';
  const stand = o.vorgang ? `Vorgang ${o.vorgang.nummer}${o.vorgang.ungespeichert ? ' – Stand mit ungespeicherten Änderungen' : ''}` : 'Nicht gespeicherte Konfiguration';
  $('#printDoc').innerHTML = `<div class="ph"><span class="gh-word"><b>SCHÄFER</b><small>Betriebseinrichtungen</small></span><div style="text-align:right;font-size:9pt">Angebotsunterlage vom ${esc(o.datum.toLocaleDateString('de-DE'))}, ${esc(o.datum.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))} Uhr<br>${esc(stand)}${kunde ? `<br>${esc(kunde)}` : ''}</div></div>
    <h1>${esc(o.titel)}</h1><div style="font-size:10pt;margin-bottom:4mm">${esc(o.produkt.name)}${o.produkt.version ? ` (Produktversion ${o.produkt.version})` : ''}${o.produkt.entwurf ? ' – <b>Entwurfsstand, nicht freigegeben</b>' : ''} · Stückzahl <b>${fmtNum(o.menge)}</b><br>Endproduktnummer <b class="num">${esc(o.nummern.endproduktnummer)}</b> · Typenschlüssel <span class="num">${esc(o.nummern.typenschluessel)}</span>${o.nummern.basisartikel && o.nummern.basisartikel !== o.nummern.endproduktnummer ? ` · Grundartikel <span class="num">${esc(o.nummern.basisartikel)}</span>` : ''}</div>
    ${img ? `<img class="hero2" src="${img}" alt="">` : ''}
    <h2>Technische Daten</h2><table><tbody>${o.technischeDaten.map(([k, v]) => `<tr><td style="width:40%">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</tbody></table>
    <h2 class="pb">Stückliste${o.menge > 1 ? ` für ${fmtNum(o.menge)} Stück` : ''}</h2><table class="bomp"><thead><tr><th class="nw">Pos.</th><th class="nw">Artikel-Nr.</th><th>Bezeichnung</th><th class="r">Menge</th>${disc ? '<th class="r">Liste</th>' : ''}<th class="r">Einzel netto</th><th class="r">Gesamt netto</th></tr></thead><tbody>${o.lines.map(l => `<tr><td class="nw">${l.position}</td><td class="nw num">${esc(l.artikel || '–')}${l.sap && l.shop ? `<br><small>Shop ${esc(l.shop)}</small>` : ''}</td><td><b>${esc(l.name)}</b>${l.detail ? `<br>${esc(l.detail)}` : ''}${o.menge > 1 && l.qtyPerUnit !== 1 ? `<br><small>${fmtNum(l.qtyPerUnit)} je Stück</small>` : ''}</td><td class="r">${fmtNum(l.qty)}</td>${disc ? `<td class="r">${eur(l.listUnit)}</td>` : ''}<td class="r">${eur(l.unit)}</td><td class="r">${l.total != null ? fmtPrice(l.total) : '–'}</td></tr>`).join('')}</tbody>
    <tfoot>${o.vollstaendig ? `${disc ? `<tr><td colspan="${disc ? 6 : 5}">Summe Listenpreise netto</td><td class="r">${fmtPrice(o.summen.listenpreis)}</td></tr><tr><td colspan="6">Kundenrabatt ${fmtPct(o.rabattProzent / 100)}</td><td class="r">– ${fmtPrice(o.summen.rabatt)}</td></tr>` : ''}<tr><td colspan="${disc ? 6 : 5}"><b>Summe netto</b></td><td class="r"><b>${fmtPrice(o.summen.netto)}</b></td></tr><tr><td colspan="${disc ? 6 : 5}">MwSt. ${Math.round(o.mwstSatz * 100)} %</td><td class="r">${fmtPrice(o.summen.mwst)}</td></tr><tr><td colspan="${disc ? 6 : 5}"><b>Gesamt brutto</b></td><td class="r"><b>${fmtPrice(o.summen.brutto)}</b></td></tr>` : `<tr><td colspan="${disc ? 7 : 6}"><b>Gesamtpreis auf Anfrage</b> – mindestens eine Position hat keinen hinterlegten Preis.</td></tr>`}</tfoot></table>
    <h2 class="pb">Technische Zeichnung</h2><div class="drawing2">${drawingSVG()}</div>
    <div class="foot">${esc(priceLegal(App.bom))}. Unverbindliche Angebotsunterlage; verbindliches Angebot: ${esc(BRAND.name)}, ${esc(BRAND.phone)}. Angaben nach ${esc(o.quelle)}; technische Änderungen vorbehalten.</div>`;
  setTimeout(() => window.print(), 250);
}
// Technische Zeichnung: Vorder- und Seitenansicht mit Außenmaßen (aus dem 3D-Modell)
function drawingSVG() {
  const b = Stage.contentBox; if (!b || b.isEmpty()) return '<p class="hint">Zeichnung entsteht, sobald das 3D-Modell geladen ist.</p>';
  const g = Stage.root.children[0], ud = (g && g.userData.dims) || {};
  const W = ud.w || Math.round((b.max.x - b.min.x) * 1000), H = ud.h || Math.round(b.max.y * 1000), D = ud.d || Math.round((b.max.z - b.min.z) * 1000);
  const sc = 300 / Math.max(W + D + 400, H * 1.2), x0 = 60, y0 = 30, fw = W * sc, fh = H * sc, dw = D * sc, gap = 70;
  const dim = (x1, y1, x2, y2, t, v) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dl"/><text x="${(x1 + x2) / 2 + (v ? -6 : 0)}" y="${(y1 + y2) / 2 + (v ? 0 : -6)}" class="dt"${v ? ` transform="rotate(-90 ${(x1 + x2) / 2 - 6} ${(y1 + y2) / 2})"` : ''}>${fmtNum(t)}</text>`;
  return `<svg viewBox="0 0 ${x0 + fw + gap + dw + 40} ${y0 + fh + 60}" class="drw" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto"><style>.o{fill:none;stroke:currentColor;stroke-width:1.4}.dl{stroke:#009FE3;stroke-width:.8}.dt{font:600 10px Inter,Arial,sans-serif;fill:#009FE3;text-anchor:middle}.lb{font:600 10px Inter,Arial,sans-serif;fill:currentColor;text-anchor:middle;opacity:.6}</style>
    <rect class="o" x="${x0}" y="${y0}" width="${fw}" height="${fh}"/><text class="lb" x="${x0 + fw / 2}" y="${y0 + fh + 46}">Vorderansicht</text>
    ${dim(x0, y0 + fh + 18, x0 + fw, y0 + fh + 18, W)}${dim(x0 - 18, y0, x0 - 18, y0 + fh, H, true)}
    <rect class="o" x="${x0 + fw + gap}" y="${y0}" width="${dw}" height="${fh}"/><text class="lb" x="${x0 + fw + gap + dw / 2}" y="${y0 + fh + 46}">Seitenansicht</text>
    ${dim(x0 + fw + gap, y0 + fh + 18, x0 + fw + gap + dw, y0 + fh + 18, D)}</svg>`;
}
