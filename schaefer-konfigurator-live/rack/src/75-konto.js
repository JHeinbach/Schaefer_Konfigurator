/* =====================================================================
   KONTO – Anmeldung, Produkte aus der Datenbank, Speichern, An SCHÄFER senden
   ---------------------------------------------------------------------
   Inhalt
     1. Sitzung und Rack-Produkte laden (/api/auth/ich, /api/katalog mit Bereich „rack“)
     2. Kontoanzeige oben rechts und Kontomenü (Mitarbeiter: Rack-Mitarbeiterbereich; Kunde: Portal)
     3. Speicherstand: „Speichern“ / „Gespeichert · K26-…“ / „Änderungen speichern“
     4. Speichern mit Konfliktschutz – Kunde: „Meine Konfigurationen“; Mitarbeiter: für einen Kunden
        (Vorgang im Mitarbeiterbereich). Der Server rechnet Preise und Stückliste neu (Rack-Engine).
     5. An SCHÄFER senden (Kunde) bzw. unverbindlich anfragen (Gast, nur bei RACK_OEFFENTLICH=1)
     6. Gespeicherte Konfiguration öffnen (/rack?vorgang=K26-…) und Liste „Im Konto gespeichert“

   Eine Infrastruktur, zwei Bereiche: Es gelten dieselben Konten wie im Konfigurator für Betriebs-
   einrichtung. Projekte auf diesem Gerät (60-projects.js) bleiben als automatische Sicherung erhalten.
   ===================================================================== */
Object.assign(ICONS, {
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/><path d="M11 13l9-9"/>',
});

/* ---------- 1. Sitzung und Produkte ---------- */
const API = { call: (path, opts) => requestJson(path, opts) };
const K = { user: null, catalog: [], saved: null };
const isStaff = () => !!K.user && K.user.kind === 'staff';
const isCustomer = () => !!K.user && K.user.kind === 'kunde';
const errText = e => `${e.message || 'Unbekannter Fehler'}${e.hint ? ' – ' + e.hint : ''}`;
async function loadSession() {
  try { K.user = (await API.call('/api/auth/ich')).user || null; } catch (e) { K.user = null; }
  CONFIG.internal = isStaff();   // CAD-Abgleich nur für Mitarbeiter
  return K.user;
}
async function loadRackProducts() {
  try {
    const r = await API.call('/api/katalog');
    K.catalog = r.items || [];
    // Titelbild der Übersicht (Mitarbeiterbereich: automatisch gerendert oder gewählte Ansicht) reist mit der Definition
    const defs = K.catalog.filter(i => i.definition).map(i => ({ ...i.definition, _cover: i.image || null }));
    // Mitarbeiter: Entwurfsstand eines Produkts testen (/rack?entwurf=<Produkt>, aus der Produktpflege)
    const pid = new URLSearchParams(location.search).get('entwurf');
    if (pid && isStaff()) {
      try {
        const d = (await API.call(`/api/produkt/${encodeURIComponent(pid)}?entwurf=1`)).definition;
        const i = defs.findIndex(x => x.id === pid); if (i >= 0) defs[i] = d; else defs.push(d);
        K.preview = pid;
      } catch (e) { toast(errText(e), { kind: 'err', ms: 8000 }); }
    }
    installProducts(defs);
  } catch (e) {
    console.warn('Rack-Produkte', e); installProducts([]);
    toast('Die Produktdaten konnten nicht geladen werden – es gelten die Katalogwerte. Speichern ist erst nach dem Neuladen möglich.', { kind: 'err', ms: 8000 });
  }
}
const productDraft = s => { const p = productOf(s); return !!(p && p.draft); };

/* ---------- 2. Kontoanzeige ---------- */
function renderAccount() {
  const b = $('#accBtn'), l = $('#accLbl'), u = K.user; if (!b) return;
  l.textContent = u ? (u.kind === 'kunde' ? (u.firma || u.name) : u.name) : 'Anmelden';
  b.title = u ? (u.kind === 'kunde' ? `Angemeldet als ${u.email}` : `Angemeldet als ${u.name} (${u.roleName || 'Mitarbeiter'})`) : 'Anmelden';
  b.querySelector('svg').innerHTML = ICONS[u && u.kind === 'staff' ? 'shield' : 'user'];
  refreshProjCount();
}
function openAccountMenu(anchor) {
  const u = K.user, m = $('#menu');
  const link = (ic, t, d, href) => `<a role="menuitem" href="${href}">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></a>`;
  const btn = (act, ic, t, d) => `<button role="menuitem" data-act="${act}">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></button>`;
  if (!u) m.innerHTML = `<div class="lbl">Anmelden</div>${link('user', 'Mit Kundenkonto anmelden', 'Dieselben Konten wie im SCHÄFER Konfigurator', '/rack')}${link('shield', 'Als Mitarbeiter anmelden', '', '/rack/intern?weiter=%2Frack')}`;
  else if (u.kind === 'kunde') m.innerHTML = `<div class="lbl">${esc(u.firma || u.name)} · ${esc(u.email)}</div>${btn('myConfigs', 'folder', 'Meine Konfigurationen', 'Im Konto gespeichert und auf diesem Gerät')}${link('user', 'Kundenportal', 'Status, Nachrichten, Exporte', '/portal')}<hr>${btn('logout', 'logout', 'Abmelden', '')}`;
  else m.innerHTML = `<div class="lbl">${esc(u.name)} · ${esc(u.roleName || 'Mitarbeiter')}</div>${Bearbeiten.darf() ? btn('bearbeiten', 'edit', Bearbeiten.an ? 'Bearbeiten beenden' : 'Konfigurator bearbeiten', 'Abschnitte, Gruppen und Optionen direkt hier anordnen') : ''}${btn('saveAsPreset', 'star', 'Als Vorlage für dieses Produkt speichern', 'Landet im Entwurf; veröffentlichen in der Produktpflege')}${link('folder', 'Konfigurationen IT-Racks', 'Kunden-Anfragen und eigene Vorgänge', '/rack/intern/konfigurationen')}${link('cube', 'Rack-Produkte pflegen', 'Ausführungen, Vorlagen, Preise, Veröffentlichung', '/rack/intern/produkte')}${link('shield', 'Mitarbeiterbereich IT-Racks', '', '/rack/intern')}${link('layers', 'Mitarbeiterbereich Betriebseinrichtung', '', '/intern')}<hr>${btn('logout', 'logout', 'Abmelden', '')}`;
  m.style.minWidth = '310px';
  placeMenu(m, anchor.getBoundingClientRect());
}
async function logout() { try { await API.call('/api/auth/abmelden', { method: 'POST' }); } catch (e) {} location.href = '/rack'; }

/* ---------- 3. Speicherstand ---------- */
const cleanState = s => { const o = clone(s); for (const k of Object.keys(o)) if (k.startsWith('_')) delete o[k]; return o; };
const savedKey = () => `${rackCanonical(App.state)}|${App.ui.qty || 1}`;
const isDirty = () => !!(K.saved && K.saved.from !== savedKey());
const savedEditable = () => !!(K.saved && K.saved.id && (isStaff() ? !['angebot', 'bestellt', 'abgelehnt', 'archiviert'].includes(K.saved.status) : ['entwurf', 'rueckfrage'].includes(K.saved.status)));
function renderSaveState(local) {
  const el = $('#saveState'); if (!el) return;
  const st = local === 'saving' ? 'saving' : local === 'error' ? 'error' : K.saved ? (isDirty() ? 'dirty' : 'saved') : 'new';
  el.dataset.s = st === 'new' ? 'saved' : st;
  el.querySelector('.lbl').textContent = st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : st === 'dirty' ? 'Änderungen speichern' : K.saved ? `Gespeichert · ${K.saved.id}` : 'Speichern';
  el.closest('button').title = K.saved ? (isDirty() ? `Änderungen sind noch nicht im Vorgang ${K.saved.id} gespeichert` : `Gespeichert als ${K.saved.id}`)
    : isStaff() ? 'Als Vorgang im Mitarbeiterbereich speichern (für einen Kunden)' : 'In „Meine Konfigurationen“ speichern – auf diesem Gerät wird automatisch gesichert';
}
function markSaved(item, values) {
  if(App.project){App.project.savedExplicit=true;Projects.put(App.project).catch(e=>toast(e.message));}
  K.saved = { id: item.id, status: item.status, revision: item.revision, staff: isStaff(), from: '' };
  App.ui.qty = item.quantity || App.ui.qty || 1;
  K.saved.from = `${rackCanonical(normalize(values))}|${App.ui.qty}`;
  Begonnen.fertig();
  history.replaceState(null, '', `/rack?vorgang=${encodeURIComponent(item.id)}`);
  renderSaveState(); refreshProjCount();
}
const Begonnen = angefangeneKonfigurationen({
  user: () => K.user, scope: () => App.project?.id, aktiv: () => !CONFIG.editorPreview,
  lesen: () => ({productId:App.state.product,bereich:'rack',name:cfgTitle(),daten:{values:cleanState(App.state),quantity:App.ui.qty||1,savedId:K.saved?.id||''}}),
  anwenden: async r => { const p=Projects.newProject(normalize({...r.daten.values,product:r.productId}),r.name);await Projects.put(p);loadProject(p);App.ui.qty=r.daten.quantity||1; }, toast
});
const cfgTitle = () => ($('#projName').value || '').trim() || productName(App.state);
function heroThumb() {
  return new Promise(res => {
    const hero = Shell.views.thumbFull('hero'); if (!hero) { res(null); return; }
    const im = new Image();
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = 960; c.height = 600; const sc = Math.max(960 / im.width, 600 / im.height); c.getContext('2d').drawImage(im, (960 - im.width * sc) / 2, (600 - im.height * sc) / 2, im.width * sc, im.height * sc); res(c.toDataURL('image/jpeg', 0.84)); } catch (e) { res(null); } };
    im.onerror = () => res(null); im.src = hero;
  });
}

/* ---------- 4. Speichern ---------- */
let saveFlight = null;
function saveToAccount(opts = {}) {
  if (saveFlight) return saveFlight;
  saveFlight = performSave(opts).finally(() => { saveFlight = null; });
  return saveFlight;
}
async function performSave({ submit = false, kommentar = '', asCopy = false } = {}) {
  if (isStaff()) { await openStaffSave(); return null; }
  if (!isCustomer()) { openAccountMenu($('#accBtn')); return null; }
  renderSaveState('saving');
  try {
    const values = cleanState(App.state), quantity = App.ui.qty || 1, title = cfgTitle();
    const body = { productId: values.product, values, title, quantity, thumb: await heroThumb(), submit, kommentar };
    if (!asCopy && savedEditable()) { body.id = K.saved.id; body.revision = K.saved.revision; }
    const r = await API.call('/api/meine/konfigurationen', { method: 'POST', body });
    markSaved(r.item, values);
    if (!submit) toast(`Gespeichert als ${r.item.id} – auch im Kundenportal sichtbar`);
    return r.item;
  } catch (e) {
    renderSaveState('error');
    if (e.code === 'veraltet' || e.code === 'gesperrt') { conflictDialog(e, () => saveToAccount({ submit, kommentar, asCopy: true })); return null; }
    toast(errText(e), { kind: 'err', ms: 9000 }); return null;
  }
}
/** Gleichzeitige Bearbeitung: nichts überschreiben, sondern zwei Wege anbieten */
function conflictDialog(e, saveCopy) {
  const by = e.details && e.details.von ? esc(e.details.von) : 'Ihre Ansprechperson';
  $('#modal').innerHTML = `<div class="dh"><div><h2>${e.code === 'veraltet' ? 'Inzwischen geändert' : 'Nicht mehr änderbar'}</h2><p>${esc(e.message)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db" style="padding-top:12px"><p>${e.code === 'veraltet' ? `${by} hat an derselben Konfiguration gearbeitet. Ihre Fassung wurde <b>nicht</b> darübergeschrieben.` : esc(e.hint || '')}</p>
      <ul class="hint" style="margin:10px 0 0 18px"><li><b>Neuen Stand laden</b>: zeigt die aktuelle Fassung.</li>${saveCopy ? '<li><b>Als Kopie speichern</b>: Ihre Fassung wird zusätzlich als eigene Konfiguration gespeichert.</li>' : ''}</ul></div>
    <div class="df">${saveCopy ? '<button class="btn ghost" data-act="conflictCopy">Als Kopie speichern</button>' : ''}<button class="btn primary" data-act="reloadApp">Neuen Stand laden</button></div>`;
  K.conflictCopy = saveCopy; openModal();
}
/** Mitarbeiter: Konfiguration für einen Kunden speichern bzw. bestehenden Vorgang aktualisieren */
async function openStaffSave() {
  let kunden = [];
  try { kunden = (await API.call('/api/intern/kunden?filter=meine')).items || []; } catch (e) { toast(errText(e), { kind: 'err' }); }
  const upd = K.saved && K.saved.staff && savedEditable();
  const copyOf = K.saved && K.saved.id && !upd ? K.saved.id : null;
  const draft = productDraft(App.state);
  $('#modal').innerHTML = `<div class="dh"><div><h2>${upd ? `Vorgang ${esc(K.saved.id)} aktualisieren` : copyOf ? `Neuer Vorgang (auf Basis von ${esc(copyOf)})` : 'Für einen Kunden speichern'}</h2><p>${esc(productName(App.state))} · ${esc(articleStatus(App.state).art)}${draft ? ' · <b>Entwurfsstand des Produkts</b>' : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="stForm" style="padding-top:18px">
      ${upd ? '' : `<div class="field"><label for="stK">Kunde</label><select id="stK"><option value="">– noch ohne Kunde –</option>${kunden.map(k => `<option value="${esc(k.id)}">${esc(k.firma)}${k.ansprechpartner ? ' · ' + esc(k.ansprechpartner) : ''}</option>`).join('')}</select>${kunden.length ? '' : '<p class="hint">Noch keine eigenen Kunden – im Mitarbeiterbereich unter „Kunden“ anlegen.</p>'}</div>`}
      <div class="grid2"><div class="field"><label for="stT">Bezeichnung</label><input id="stT" value="${esc(cfgTitle())}"></div><div class="field"><label for="stQ">Menge</label><input id="stQ" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="hint" id="stErr" hidden role="alert" style="color:var(--err)"></div>
      <p class="hint">${upd ? 'Ist der Vorgang für den Kunden freigegeben, sieht er die Änderung sofort.' : 'Der Vorgang erscheint im Mitarbeiterbereich IT-Racks. Für den Kunden sichtbar wird er erst mit „An Kunden senden“.'}</p></form>
    <div class="df"><button class="btn primary" type="submit" form="stForm" id="stBtn">${upd ? 'Aktualisieren' : 'Speichern'}</button></div>`;
  openModal();
  $('#stForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#stErr'), b = $('#stBtn'); if (b.disabled) return; b.disabled = true; err.hidden = true;
    try {
      const title = $('#stT').value.trim() || productName(App.state), quantity = Math.max(1, Math.min(9999, Math.round(Number($('#stQ').value) || 1)));
      const values = cleanState(App.state), thumb = await heroThumb();
      App.ui.qty = quantity;
      const r = upd ? await API.call(`/api/intern/konfigurationen/${encodeURIComponent(K.saved.id)}`, { method: 'PUT', body: { values, title, quantity, thumb, revision: K.saved.revision } })
        : await API.call('/api/intern/konfigurationen', { method: 'POST', body: { customerId: $('#stK').value || null, productId: values.product, values, title, quantity, thumb, entwurf: draft } });
      $('#projName').value = title; markSaved(r.item, values); closeOverlays();
      staffDone(r.item);
    } catch (x) {
      if (x.code === 'veraltet' || x.code === 'gesperrt') { closeOverlays(); conflictDialog(x, null); return; }
      err.hidden = false; err.innerHTML = `<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`;
    } finally { if (b.isConnected) b.disabled = false; }
  });
}
function staffDone(item) {
  $('#modal').innerHTML = `<div class="dh"><div><h2>Vorgang ${esc(item.id)} gespeichert</h2><p>Preise und Stückliste wurden vom Server neu berechnet und mit Bestellnummern gespeichert.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db"><dl class="kv" style="margin-top:6px"><dt>Vorgangsnummer</dt><dd class="num">${esc(item.id)}</dd><dt>Endproduktnummer</dt><dd class="num">${esc(item.nummer || '')}</dd><dt>Netto</dt><dd class="num">${item.summen && item.summen.vollstaendig ? fmtPrice(item.summen.netto) : 'auf Anfrage'}</dd></dl></div>
    <div class="df"><a class="btn ghost" href="/rack/intern/konfigurationen/${encodeURIComponent(item.id)}">${icon('shield', 's')} Im Mitarbeiterbereich öffnen</a><button class="btn primary" data-act="close">Weiter konfigurieren</button></div>`;
  openModal();
}

/* ---------- 5. An SCHÄFER senden / anfragen ---------- */
function openRequest() {
  if (isStaff()) { openStaffSave(); return; }
  const b0 = App.bom, head = `<div class="dh"><div><h2>${isCustomer() ? 'An SCHÄFER senden' : 'Jetzt unverbindlich anfragen'}</h2><p>${esc(configTitle(App.state))}${b0.complete ? ` · ${fmtPrice(b0.netAfter)} netto` : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>`;
  if (isCustomer()) {
    $('#modal').innerHTML = `${head}<form class="db" id="reqForm" style="padding-top:18px">
      <div class="grid2"><div class="field"><label for="rqTitle">Bezeichnung</label><input id="rqTitle" value="${esc(cfgTitle())}"></div><div class="field"><label for="rqQty">Menge</label><input id="rqQty" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="field"><label for="rqNote">Nachricht an SCHÄFER IT-Systems</label><textarea id="rqNote" rows="3" placeholder="z. B. Aufstellort, Liefertermin, Montage vor Ort"></textarea></div>
      <p class="hint">Die Konfiguration wird gespeichert und an Ihre Ansprechperson gesendet. Den Stand sehen Sie im Kundenportal.</p></form>
      <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('send', 's')} Senden</button></div>`;
    openModal();
    $('#reqForm').addEventListener('submit', async e => {
      e.preventDefault(); $('#rqSend').disabled = true;
      $('#projName').value = $('#rqTitle').value; App.ui.qty = Math.max(1, Number($('#rqQty').value) || 1);
      const it = await saveToAccount({ submit: true, kommentar: $('#rqNote').value.trim() });
      if (it) doneDialog(it, 'Vielen Dank – Ihre Anfrage ist bei uns.', 'Ihre Konfiguration liegt dem Vertrieb von SCHÄFER IT-Systems vor. Bearbeitungsstand und Nachrichten sehen Sie jederzeit im Kundenportal.');
      else if ($('#rqSend')) $('#rqSend').disabled = false;
    });
    return;
  }
  $('#modal').innerHTML = `${head}<form class="db" id="reqForm" style="padding-top:18px" novalidate>
      <div class="grid2"><div class="field"><label for="rqName">Name</label><input id="rqName" autocomplete="name" required></div><div class="field"><label for="rqCompany">Unternehmen</label><input id="rqCompany" autocomplete="organization"></div></div>
      <div class="grid2"><div class="field"><label for="rqMail">E-Mail</label><input id="rqMail" type="email" autocomplete="email" required></div><div class="field"><label for="rqPhone">Telefon</label><input id="rqPhone" type="tel" autocomplete="tel"></div></div>
      <div class="field"><label for="rqNote">Anmerkungen</label><textarea id="rqNote" rows="3"></textarea></div>
      <input id="rqWeb" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <label class="consent"><input type="checkbox" id="rqConsent" required> <span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung der Anfrage verwendet.</span></label>
      <div class="hint" id="rqErr" hidden role="alert" style="color:var(--err)"></div></form>
    <div class="df"><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('mail', 's')} Anfrage senden</button></div>`;
  openModal();
  $('#reqForm').addEventListener('submit', async e => {
    e.preventDefault(); const v = id => $('#' + id).value.trim(), err = $('#rqErr'); err.hidden = true;
    if (!v('rqName') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('rqMail'))) { err.hidden = false; err.textContent = 'Bitte Namen und eine gültige E-Mail-Adresse angeben.'; return; }
    if (!$('#rqConsent').checked) { err.hidden = false; err.textContent = 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'; return; }
    $('#rqSend').disabled = true;
    try {
      const values = cleanState(App.state);
      const r = await API.call('/api/anfrage', { method: 'POST', body: { productId: values.product, values, title: cfgTitle(), quantity: App.ui.qty || 1, kommentar: v('rqNote'), thumb: await heroThumb(), einwilligung: true, website: v('rqWeb'), kontakt: { name: v('rqName'), unternehmen: v('rqCompany'), email: v('rqMail'), telefon: v('rqPhone') } } });
      doneDialog({ id: r.vorgang, nummer: r.nummer }, 'Vielen Dank – Ihre Anfrage ist bei uns.', 'Ihre Konfiguration liegt unserem Vertrieb vor. Bitte geben Sie bei Rückfragen die Vorgangsnummer an.');
    } catch (x) { $('#rqSend').disabled = false; err.hidden = false; err.textContent = errText(x); }
  });
}
// Abschluss nach dem Senden: was jetzt passiert (Bestätigung mit PDF per E-Mail, Prüfung, Angebot) statt nur Nummern
function doneDialog(item, title, text) {
  $('#modal').innerHTML = `<div class="dh"><div><span class="done-ok" aria-hidden="true">${icon('check')}</span><h2>${esc(title)}</h2><p>${esc(text)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db"><div class="done-nr"><span>Ihre Vorgangsnummer</span><b class="num">${esc(item.id)}</b>${item.nummer ? `<small>Endproduktnummer ${esc(item.nummer)}</small>` : ''}</div><ol class="done-steps"><li><b>Bestätigung per E-Mail</b><span>mit Ihren Angebotsunterlagen als PDF – in wenigen Minuten in Ihrem Postfach</span></li><li><b>Technische Prüfung</b><span>unser Team prüft Ihre Konfiguration und klärt offene Punkte</span></li><li><b>Persönliches Angebot</b><span>Ihr Ansprechpartner meldet sich innerhalb von zwei Werktagen</span></li></ol></div>
    <div class="df">${isCustomer() ? `<a class="btn ghost" href="/portal">${icon('user', 's')} Kundenportal</a>` : ''}<button class="btn primary" data-act="close">Fertig</button></div>`;
  openModal();
}

/* ---------- 6. Gespeicherte Konfigurationen ---------- */
async function openSavedFromUrl() {
  const id = new URLSearchParams(location.search).get('vorgang'); if (!id || !K.user) return false;
  try {
    const r = await API.call(isStaff() ? `/api/intern/konfigurationen/${encodeURIComponent(id)}` : `/api/meine/konfigurationen/${encodeURIComponent(id)}`);
    const it = r.item;
    if (it.bereich && it.bereich !== 'rack') { location.href = `/konfigurator?p=${encodeURIComponent(it.productId)}&vorgang=${encodeURIComponent(id)}`; return true; }
    const state = normalize({ ...it.values, product: it.productId });
    const p = Projects.newProject(state, it.title || id);
    try { await Projects.put(p); } catch (e) {}
    App.ui.qty = it.quantity || 1;
    loadProject(p);
    markSaved(it, state);
    toast(`${it.id} geöffnet${it.statusName ? ` · ${it.statusName}` : ''}`);
    return true;
  } catch (e) { toast(errText(e), { kind: 'err', ms: 9000 }); history.replaceState(null, '', '/rack'); return false; }
}
async function savedList() {
  if (!K.user) return [];
  try {
    const items = isStaff() ? (await API.call('/api/intern/konfigurationen?filter=meine')).items || [] : ((await API.call('/api/meine/konfigurationen')).items || []).filter(i => i.bereich === 'rack');
    return items;
  } catch (e) { return []; }
}
function savedListHtml(items) {
  if (!K.user) return '';
  const row = i => `<article class="pj"><div class="pv">${i.thumb ? `<img src="${i.thumb}" alt="">` : icon('rack', 'l')}</div>
    <div class="pb"><div class="t">${esc(i.title || i.id)}</div><div class="m"><span class="num">${esc(i.id)}</span> · ${esc(i.statusName || '')}${i.firma ? ' · ' + esc(i.firma) : ''}</div><div class="m">${(i.net ?? (i.summen && i.summen.netto)) != null ? `<b class="num" style="color:var(--ink)">${fmtPrice(i.net ?? i.summen.netto)}</b> netto` : 'Preis auf Anfrage'}</div></div>
    <div class="acts">${K.saved && K.saved.id === i.id ? `<span class="pill ok">${icon('check', 's')} Geöffnet</span>` : `<a class="btn sm dark" href="/rack?vorgang=${encodeURIComponent(i.id)}">Öffnen</a>`}</div></article>`;
  return `<h2 style="margin:28px 0 12px">${isStaff() ? 'Meine Vorgänge IT-Racks' : 'Im Konto gespeichert'}</h2>
    ${items.length ? `<div class="plist">${items.map(row).join('')}</div>` : `<div class="empty">Noch nichts im Konto gespeichert – oben in der Leiste „Speichern“ wählen.</div>`}
    <h2 style="margin:32px 0 12px">Auf diesem Gerät</h2>`;
}

/** Entwurf testen: Produkt wählen und deutlich kennzeichnen */
function applyPreviewProduct() {
  if (!K.preview || !rackProductById(K.preview)) return;
  if (App.state.product !== K.preview) set(s => modelFrom(s, K.preview), { fit: true, quiet: true });
  toast(`Entwurfsstand von „${rackProductById(K.preview).name}“ – Kunden sehen weiterhin die veröffentlichte Version.`, { ms: 8000 });
}
/** Mitarbeiter: aktuelle Konfiguration als Vorlage in den Entwurf des Produkts übernehmen (veröffentlichen in der Produktpflege) */
async function saveAsPreset() {
  const pid = App.state.product, P = rackProductById(pid); if (!P) return;
  $('#modal').innerHTML = `<div class="dh"><div><h2>Als Vorlage speichern</h2><p>Für „${esc(P.name)}“. Die Vorlage landet im Entwurf des Produkts; Kunden sehen sie nach dem Veröffentlichen.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="pvForm" style="padding-top:18px"><div class="field"><label for="pvName">Name der Vorlage</label><input id="pvName" required value="${esc(cfgTitle())}"></div>
      <div class="field"><label for="pvText">Kurzbeschreibung</label><textarea id="pvText" rows="2" placeholder="Wofür eignet sich diese Ausführung?"></textarea></div><div class="hint" id="pvErr" hidden role="alert" style="color:var(--err)"></div></form>
    <div class="df"><a class="btn ghost" href="/rack/intern/produkte/${encodeURIComponent(pid)}?schritt=vorlagen">Produktpflege öffnen</a><button class="btn primary" type="submit" form="pvForm" id="pvBtn">Vorlage speichern</button></div>`;
  openModal();
  $('#pvForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#pvErr'); err.hidden = true; $('#pvBtn').disabled = true;
    try {
      const r = await API.call(`/api/intern/produkte/${encodeURIComponent(pid)}`);
      const def = r.definition; delete def._draft; delete def._version; delete def._publishedAt;
      const list = def.rack.presets || (def.rack.presets = []), pre = pid.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'rack';
      let n = list.length + 1; while (list.some(x => x.id === `${pre}_v${n}`)) n++;
      const state = cleanState(App.state); delete state.product; delete state.preset;
      list.push({ id: `${pre}_v${n}`, name: $('#pvName').value.trim() || cfgTitle(), text: $('#pvText').value.trim(), state });
      await API.call(`/api/intern/produkte/${encodeURIComponent(pid)}`, { method: 'PUT', body: { definition: def, expectedRevision: r.revision } });
      closeOverlays(); toast('Vorlage im Entwurf gespeichert – in der Produktpflege veröffentlichen, dann sehen Kunden sie.', { ms: 8000 });
    } catch (x) { err.hidden = false; err.textContent = errText(x); $('#pvBtn').disabled = false; }
  });
}

/* Aktionen (in 79-boot.js an ACTIONS angehängt) */
const KONTO_ACTIONS = {
  account: () => openAccountMenu($('#accBtn')),
  logout: () => logout(),
  myConfigs: () => { closeOverlays(); showView('projects'); },
  saveNow: () => saveToAccount(),
  saveAsPreset: () => { closeOverlays(); saveAsPreset(); },
  bearbeiten: () => { closeOverlays(); Bearbeiten.umschalten(); },
  request: () => openRequest(),
  conflictCopy: async () => { closeOverlays(); const f = K.conflictCopy; K.conflictCopy = null; K.saved = null; const it = f && await f(); if (it) toast(`Als Kopie gespeichert (${it.id})`); },
};
