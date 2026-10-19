/* =====================================================================
   KONTO – Anmeldung (Kundennummer), Speichern, Übermitteln, Gast-Anfrage,
   Vorgang für Kunden anlegen (Mitarbeiter). Die Infrastruktur dahinter ist
   die Plattform: Kundenportal (/portal) und Mitarbeiterbereich (/intern).
   ===================================================================== */
function renderAccount() {
  const u = P.user, b = $('#accBtn'), l = $('#accLbl');
  b.dataset.in = u ? '1' : '0';
  l.textContent = u ? (u.kind === 'kunde' ? (u.firma || u.name) : u.name) : 'Anmelden';
  b.title = u ? (u.kind === 'kunde' ? `Angemeldet: Kundennummer ${u.kundennummer}` : 'Angemeldet im Mitarbeiterbereich') : 'Anmelden';
  b.querySelector('svg').innerHTML = ICONS[u && u.kind === 'mitarbeiter' ? 'shield' : 'user'];
  refreshProjCount();
}
async function refreshProjCount() {
  const c = $('#projCount');
  if (!isCustomer()) { c.hidden = true; return; }
  try { const n = ((await API.call('/api/meine/konfigurationen')).items || []).length; c.textContent = n; c.hidden = !n; } catch (e) { c.hidden = true; }
}
function openAccountMenu(anchor) {
  const u = P.user;
  if (!u) { openLogin(); return; }
  const m = $('#menu'), it = (act, ic, t, d, href) => href ? `<a role="menuitem" href="${href}" style="display:grid;grid-template-columns:20px 1fr;gap:12px;padding:10px 12px;border-radius:10px;text-decoration:none;color:inherit">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></a>` : `<button role="menuitem" data-act="${act}">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></button>`;
  m.innerHTML = u.kind === 'kunde'
    ? `<div class="lbl">${esc(u.firma || u.name)} · ${esc(u.kundennummer)}</div>${it('', 'folder', 'Meine Konfigurationen', 'Gespeichert und übermittelt', '#')}${it('', 'user', 'Kundenportal', 'Status, Nachrichten, Exporte', '/portal')}${it('pwChange', 'lock', 'Passwort ändern', '')}<hr>${it('logout', 'logout', 'Abmelden', '')}`
    : `<div class="lbl">${esc(u.name)} · ${esc(u.roleName || 'Mitarbeiter')}</div>${it('', 'folder', 'Vorgänge', 'Anfragen bearbeiten', '/intern/vorgaenge')}${it('', 'shield', 'Mitarbeiterbereich', 'Kunden, Produkte, SAP-Import', '/intern')}<hr>${it('logout', 'logout', 'Abmelden', '')}`;
  m.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeOverlays(); showView('projects'); }));
  m.style.minWidth = '300px';
  placeMenu(m, anchor.getBoundingClientRect());
}
function openLogin({ reason = '', then = null } = {}) {
  App.afterLogin = then;
  $('#modal').innerHTML = `<div class="dh"><div><h2>Anmelden</h2><p>${esc(reason || 'Mit Ihrer SCHÄFER-Kundennummer speichern Sie Konfigurationen, übermitteln sie direkt an SCHÄFER und verfolgen den Bearbeitungsstand.')}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="loginForm" style="padding-top:18px">
      <div class="field"><label for="lgNr">Kundennummer</label><input id="lgNr" autocomplete="username" inputmode="numeric" required></div>
      <div class="field"><label for="lgPw">Passwort oder Zugangscode</label><input id="lgPw" type="password" autocomplete="current-password" required></div>
      <p class="hint" id="lgErr" hidden style="color:var(--err)"></p>
      <p class="hint">Noch keinen Zugang? Ihre Ansprechpartnerin oder Ihr Ansprechpartner bei SCHÄFER richtet ihn ein – Sie erhalten einen Zugangscode. Ohne Konto können Sie jederzeit unverbindlich anfragen.</p>
    </form>
    <div class="df"><a class="btn ghost" href="/intern">${icon('shield', 's')} Mitarbeiterbereich</a><button class="btn primary" type="submit" form="loginForm">Anmelden</button></div>`;
  openModal();
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#lgErr'); err.hidden = true;
    try {
      const r = await API.call('/api/auth/kunde', { method: 'POST', body: { kundennummer: $('#lgNr').value.trim(), passwort: $('#lgPw').value } });
      await afterAuth(r.mustChange);
    } catch (x) { err.hidden = false; err.textContent = x.message; }
  });
  setTimeout(() => $('#lgNr').focus(), 60);
}
async function afterAuth(mustChange) {
  await loadSessionUser();
  if (P.id) { try { const r = await API.call(`/api/produkt/${encodeURIComponent(P.id)}${P.preview ? '?entwurf=1' : ''}`); P.discount = r.discount || 0; evMemo.clear(); applyState(App.state, { rebuild: false }); } catch (e) {} }
  renderAccount(); closeOverlays();
  if (mustChange) { openPwChange(true); return; }
  toast(`Angemeldet – willkommen, ${P.user.name || P.user.firma}.${P.discount ? ` Ihr Rabatt von ${Math.round(P.discount * 100)} % ist eingerechnet.` : ''}`);
  const then = App.afterLogin; App.afterLogin = null; if (then) then();
}
function openPwChange(first = false) {
  $('#modal').innerHTML = `<div class="dh"><div><h2>${first ? 'Eigenes Passwort festlegen' : 'Passwort ändern'}</h2><p>${first ? 'Sie haben sich mit dem Zugangscode angemeldet. Bitte legen Sie jetzt ein eigenes Passwort fest (mindestens 10 Zeichen).' : 'Mindestens 10 Zeichen.'}</p></div>${first ? '' : `<button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button>`}</div>
    <form class="db" id="pwForm" style="padding-top:18px">
      <div class="field"><label for="pwOld">${first ? 'Zugangscode' : 'Bisheriges Passwort'}</label><input id="pwOld" type="password" autocomplete="current-password" required></div>
      <div class="grid2"><div class="field"><label for="pwNew">Neues Passwort</label><input id="pwNew" type="password" autocomplete="new-password" minlength="10" required></div><div class="field"><label for="pwNew2">Wiederholen</label><input id="pwNew2" type="password" autocomplete="new-password" minlength="10" required></div></div>
      <p class="hint" id="pwErr" hidden style="color:var(--err)"></p></form>
    <div class="df"><button class="btn primary" type="submit" form="pwForm">Passwort speichern</button></div>`;
  openModal();
  $('#pwForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#pwErr'); err.hidden = true;
    if ($('#pwNew').value !== $('#pwNew2').value) { err.hidden = false; err.textContent = 'Die beiden neuen Passwörter stimmen nicht überein.'; return; }
    try { await API.call('/api/auth/passwort', { method: 'POST', body: { alt: $('#pwOld').value, neu: $('#pwNew').value } }); closeOverlays(); await loadSessionUser(); renderAccount(); toast('Passwort gespeichert.'); const then = App.afterLogin; App.afterLogin = null; if (then) then(); }
    catch (x) { err.hidden = false; err.textContent = x.message; }
  });
}
async function logout() { try { await API.call('/api/auth/abmelden', { method: 'POST' }); } catch (e) {} location.reload(); }

/* ---------- Speichern ---------- */
let saveT = null;
function setSaveState(st) {
  const el = $('#saveState'); el.dataset.s = st;
  const lbl = el.querySelector('.lbl');
  lbl.textContent = st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : App.saved && App.saved.id ? `Gespeichert · ${App.saved.id}` : 'Speichern';
  el.title = App.saved && App.saved.id ? `Gespeichert als ${App.saved.id}` : isCustomer() ? 'In „Meine Konfigurationen“ speichern' : 'Anmelden und speichern – Ihre Auswahl wird bis dahin in diesem Browser zwischengespeichert';
}
// Lokale Sicherung jeder Änderung (Gäste und Angemeldete) – nach dem Neuladen geht nichts verloren
function saveSoon() {
  if (!P.id || !App.state) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => { LS.set(draftKey(), JSON.stringify({ v: App.state, t: Date.now(), name: $('#projName').value || '' })); if (App.saved && App.saved.id && App.saved.dirtyFrom !== JSON.stringify(App.state)) { App.saved.dirty = true; setSaveState('dirty'); } }, 400);
}
function heroThumb() {
  return new Promise(res => {
    const hero = Shell.views.thumbFull('hero'); if (!hero) { res(null); return; }
    const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = 480; c.height = 300; const sc = Math.max(480 / im.width, 300 / im.height); c.getContext('2d').drawImage(im, (480 - im.width * sc) / 2, (300 - im.height * sc) / 2, im.width * sc, im.height * sc); res(c.toDataURL('image/jpeg', 0.82)); } catch (e) { res(null); } }; im.onerror = () => res(null); im.src = hero;
  });
}
const cfgTitle = () => ($('#projName').value || '').trim() || DEF.name;
async function saveNow({ submit = false, kommentar = '' } = {}) {
  if (isStaff()) { openStaffSave(); return null; }
  if (!isCustomer()) { openLogin({ reason: 'Zum Speichern melden Sie sich bitte mit Ihrer Kundennummer an. Ihre Auswahl bleibt erhalten.', then: () => saveNow({ submit, kommentar }) }); return null; }
  setSaveState('saving');
  try {
    const body = { productId: P.id, values: App.state, title: cfgTitle(), quantity: App.ui.qty || 1, thumb: await heroThumb(), submit, kommentar };
    if (App.saved && App.saved.id && ['entwurf', 'rueckfrage'].includes(App.saved.status)) body.id = App.saved.id;
    const r = await API.call('/api/meine/konfigurationen', { method: 'POST', body });
    App.saved = { id: r.item.id, status: r.item.status, dirtyFrom: JSON.stringify(App.state) };
    history.replaceState(null, '', `/konfigurator?p=${encodeURIComponent(P.id)}&vorgang=${encodeURIComponent(r.item.id)}`);
    setSaveState('saved'); refreshProjCount(); renderFoot();
    return r.item;
  } catch (e) { setSaveState('error'); toast(e.message, { kind: 'err', ms: 6000 }); return null; }
}

/* ---------- Anfrage / Übermitteln / Vorgang anlegen ---------- */
function openRequest() {
  if (isStaff()) { openStaffSave(); return; }
  const s = App.state, b0 = App.bom, a = articleStatus(s);
  const head = `<div class="dh"><div><h2>${isCustomer() ? 'An SCHÄFER übermitteln' : 'Jetzt anfragen'}</h2><p>${esc(DEF.name)} · ${esc(a.art)}${b0.complete ? ` · ${fmtPrice(b0.netAfter)} netto` : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>`;
  if (isCustomer()) {
    $('#modal').innerHTML = `${head}<form class="db" id="reqForm" style="padding-top:18px">
      <div class="grid2"><div class="field"><label for="rqTitle">Bezeichnung</label><input id="rqTitle" value="${esc(cfgTitle())}"></div><div class="field"><label for="rqQty">Menge</label><input id="rqQty" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="field"><label for="rqNote">Kommentar an SCHÄFER</label><textarea id="rqNote" rows="3" placeholder="z. B. gewünschter Liefertermin, Lieferadresse, Montage vor Ort"></textarea></div>
      <p class="hint">Die Konfiguration wird in „Meine Konfigurationen“ gespeichert und an Ihre Ansprechpartnerin bzw. Ihren Ansprechpartner übermittelt. Den Bearbeitungsstand sehen Sie im Kundenportal.</p></form>
      <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('send', 's')} Übermitteln</button></div>`;
    openModal();
    $('#reqForm').addEventListener('submit', async e => {
      e.preventDefault(); $('#rqSend').disabled = true;
      $('#projName').value = $('#rqTitle').value; App.ui.qty = Math.max(1, Number($('#rqQty').value) || 1);
      const it = await saveNow({ submit: true, kommentar: $('#rqNote').value.trim() });
      if (it) { closeOverlays(); doneDialog(it.id, it.nummer, 'Übermittelt – vielen Dank!', (P.texte && P.texte.dank) || 'Ihre Konfiguration ist bei SCHÄFER eingegangen. Den Bearbeitungsstand und Nachrichten sehen Sie im Kundenportal.'); }
      else $('#rqSend').disabled = false;
    });
    return;
  }
  $('#modal').innerHTML = `${head}<form class="db" id="reqForm" style="padding-top:18px" novalidate>
      <div class="grid2"><div class="field"><label for="rqName">Name</label><input id="rqName" autocomplete="name" required></div><div class="field"><label for="rqCompany">Unternehmen</label><input id="rqCompany" autocomplete="organization"></div></div>
      <div class="grid2"><div class="field"><label for="rqMail">E-Mail</label><input id="rqMail" type="email" autocomplete="email" required></div><div class="field"><label for="rqPhone">Telefon</label><input id="rqPhone" type="tel" autocomplete="tel"></div></div>
      <div class="grid2"><div class="field"><label for="rqZip">PLZ / Ort</label><input id="rqZip" autocomplete="postal-code"></div><div class="field"><label for="rqQty">Menge</label><input id="rqQty" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="field"><label for="rqNote">Anmerkungen</label><textarea id="rqNote" rows="3" placeholder="z. B. Liefertermin, Aufstellort, Montage vor Ort"></textarea></div>
      <input id="rqWeb" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <label class="consent"><input type="checkbox" id="rqConsent" required> <span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung der Anfrage verwendet. Hinweise in der <a href="${esc(CONFIG.url('privacy'))}" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>
      <p class="hint" id="rqErr" hidden style="color:var(--err)"></p>
      <p class="hint">Sie haben eine Kundennummer? <button type="button" class="lnk" data-act="login">Anmelden</button> – dann wird Ihr Rabatt eingerechnet und Sie verfolgen den Stand im Kundenportal.</p></form>
    <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('mail', 's')} Anfrage senden</button></div>`;
  openModal();
  $('#reqForm').addEventListener('submit', async e => {
    e.preventDefault();
    const v = id => $('#' + id).value.trim(), err = $('#rqErr'); err.hidden = true;
    if (!v('rqName') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('rqMail'))) { err.hidden = false; err.textContent = 'Bitte Namen und eine gültige E-Mail-Adresse angeben.'; return; }
    if (!$('#rqConsent').checked) { err.hidden = false; err.textContent = 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'; return; }
    const btn = $('#rqSend'); btn.disabled = true;
    const [plz, ...ort] = v('rqZip').split(/\s+/);
    try {
      const r = await API.call('/api/anfrage', { method: 'POST', body: { productId: P.id, values: App.state, title: cfgTitle(), quantity: Math.max(1, Number(v('rqQty')) || 1), kommentar: v('rqNote'), thumb: await heroThumb(), einwilligung: true, website: v('rqWeb'), kontakt: { name: v('rqName'), unternehmen: v('rqCompany'), email: v('rqMail'), telefon: v('rqPhone'), plz: plz || '', ort: ort.join(' ') } } });
      closeOverlays(); doneDialog(r.vorgang, r.nummer, 'Vielen Dank für Ihre Anfrage!', (P.texte && P.texte.dank) || 'Bitte geben Sie die Vorgangsnummer bei Rückfragen an. Wir melden uns in der Regel innerhalb von zwei Werktagen.');
    } catch (x) { btn.disabled = false; err.hidden = false; err.textContent = x.message; }
  });
}
function doneDialog(vorgang, nummer, title, text) {
  $('#modal').innerHTML = `<div class="dh"><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db"><div class="codebox"><b class="num">${esc(vorgang)}</b></div><dl class="kv" style="margin-top:14px"><dt>Vorgangsnummer</dt><dd class="num">${esc(vorgang)}</dd><dt>Endproduktnummer</dt><dd class="num">${esc(nummer || articleStatus().art)}</dd></dl></div>
    <div class="df">${isCustomer() ? `<a class="btn ghost" href="/portal">${icon('user', 's')} Kundenportal</a>` : ''}<button class="btn primary" data-act="close">Fertig</button></div>`;
  openModal();
}
// Mitarbeiter: Vorgang für einen Kunden anlegen bzw. aktualisieren (z. B. am Telefon)
async function openStaffSave() {
  let kunden = [];
  try { kunden = (await API.call('/api/intern/kunden')).items || []; } catch (e) {}
  const upd = App.saved && App.saved.staff && App.saved.id;
  $('#modal').innerHTML = `<div class="dh"><div><h2>${upd ? `Vorgang ${esc(App.saved.id)} aktualisieren` : 'Als Vorgang anlegen'}</h2><p>${esc(DEF.name)} · ${esc(articleStatus().art)}${P.preview ? ' · <b>Entwurfsstand</b>' : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="stForm" style="padding-top:18px">
      ${upd ? '' : `<div class="field"><label for="stK">Kunde</label><select id="stK"><option value="">– ohne Kunde (intern) –</option>${kunden.map(k => `<option value="${k.id}">${esc(k.kundennummer)} · ${esc(k.firma)}</option>`).join('')}</select></div>`}
      <div class="grid2"><div class="field"><label for="stT">Bezeichnung</label><input id="stT" value="${esc(cfgTitle())}"></div><div class="field"><label for="stQ">Menge</label><input id="stQ" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <p class="hint">Der Vorgang erscheint im Mitarbeiterbereich${upd ? '' : ' und – mit Kunde – im Kundenportal des Kunden'}.</p></form>
    <div class="df"><button class="btn primary" type="submit" form="stForm">${upd ? 'Aktualisieren' : 'Vorgang anlegen'}</button></div>`;
  openModal();
  $('#stForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const title = $('#stT').value.trim() || DEF.name, quantity = Math.max(1, Number($('#stQ').value) || 1), thumb = await heroThumb();
      const r = upd ? await API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}`, { method: 'PUT', body: { values: App.state, title, quantity, thumb } })
        : await API.call('/api/intern/konfigurationen', { method: 'POST', body: { customerId: Number($('#stK').value) || null, productId: P.id, values: App.state, title, quantity, thumb, entwurf: P.preview } });
      App.saved = { id: r.item.id, status: r.item.status, staff: true, dirtyFrom: JSON.stringify(App.state) };
      closeOverlays(); setSaveState('saved'); renderFoot();
      toast(`Vorgang ${r.item.id} gespeichert.`, { ms: 8000, action: { act: 'openIntern', arg: r.item.id, t: 'Im Mitarbeiterbereich öffnen' } });
    } catch (x) { toast(x.message, { kind: 'err' }); }
  });
}
// Gespeicherte Konfiguration öffnen (Kunde: eigene, Mitarbeiter: jeder Vorgang)
async function openSavedConfig(id) {
  const r = isStaff() ? await API.call(`/api/intern/konfigurationen/${encodeURIComponent(id)}`) : await API.call(`/api/meine/konfigurationen/${encodeURIComponent(id)}`);
  const it = r.item; if (!it) throw new Error('Konfiguration nicht gefunden.');
  if (it.productId !== P.id && it.product_id !== P.id) { location.href = `/konfigurator?p=${encodeURIComponent(it.productId || it.product_id)}&vorgang=${encodeURIComponent(id)}`; return null; }
  return it;
}
