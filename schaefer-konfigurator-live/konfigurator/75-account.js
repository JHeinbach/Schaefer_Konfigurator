/* =====================================================================
   KONTO – Anmelden, Registrieren, Speichern, Teilen, Anfragen
   ---------------------------------------------------------------------
   Inhalt
     1. Kontoanzeige oben rechts und Kontomenü (Mitarbeiter mit Produktrechten: „Konfigurator bearbeiten“)
     2. Anmelden / Kundenkonto anlegen (Passwort zweimal; Konto erst nach dem 6-stelligen Code aus der E-Mail,
        der hier im Fenster eingegeben wird – die Auswahl bleibt erhalten), Passwort vergessen (Code + neues
        Passwort), Code aus E-Mail eingeben (Einladung). E-Mails enthalten keine Links.
     3. Passwort ändern, Abmelden
     4. Speichern mit Konfliktschutz: Hat die Ansprechperson (oder der Kunde)
        inzwischen geändert, wird nichts überschrieben – Dialog „Neu laden / Als Kopie“
     5. An SCHÄFER senden (Kunde) bzw. unverbindlich anfragen (Gast)
     6. Mitarbeiter: Konfiguration für einen Kunden speichern und optional freigeben
     7. Gespeicherte Konfiguration öffnen

   Die Infrastruktur dahinter: Kundenportal (/portal) und Mitarbeiterbereich (/intern).
   ===================================================================== */

/* ---------- 1. Kontoanzeige ---------- */
function renderAccount() {
  const u = P.user, b = $('#accBtn'), l = $('#accLbl');
  b.dataset.in = u ? '1' : '0';
  l.textContent = u ? (u.kind === 'kunde' ? (u.firma || u.name) : u.name) : 'Anmelden';
  b.setAttribute('aria-label', u ? `Konto: ${u.kind === 'kunde' ? u.firma || u.name : u.name}` : 'Anmelden');
  b.title = u ? (u.kind === 'kunde' ? `Angemeldet als ${u.email}` : 'Angemeldet im Mitarbeiterbereich') : 'Anmelden oder Kundenkonto anlegen';
  b.querySelector('svg').innerHTML = ICONS[u && u.kind === 'staff' ? 'shield' : 'user'];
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
  const m = $('#menu'), it = (act, ic, t, d, href) => href ? `<a role="menuitem" href="${href}">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></a>` : `<button role="menuitem" data-act="${act}">${icon(ic, 's')}<span><span class="t">${t}</span>${d ? `<br><span class="d">${d}</span>` : ''}</span></button>`;
  m.innerHTML = u.kind === 'kunde'
    ? `<div class="lbl">${esc(u.firma || u.name)} · ${esc(u.email)}</div>${it('', 'folder', 'Meine Konfigurationen', 'Gespeichert, geteilt und gesendet', '#')}${it('', 'user', 'Kundenportal', 'Status, Nachrichten, Exporte', '/portal')}${it('pwChange', 'lock', 'Passwort ändern', '')}<hr>${it('logout', 'logout', 'Abmelden', '')}`
    : `<div class="lbl">${esc(u.name)} · ${esc(u.roleName || 'Mitarbeiter')}</div>${Bearbeiten.darf() && DEF ? it('bearbeiten', 'edit', Bearbeiten.an ? 'Bearbeiten beenden' : 'Konfigurator bearbeiten', 'Abschnitte, Gruppen und Optionen direkt hier anordnen') : ''}${it('', 'folder', 'Konfigurationen', 'Meine Kunden und der Eingang', '/intern/konfigurationen')}${it('', 'shield', 'Mitarbeiterbereich', 'Kunden, Produkte, Team', '/intern')}<hr>${it('logout', 'logout', 'Abmelden', '')}`;
  m.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeOverlays(); showView('projects'); }));
  m.style.minWidth = '300px';
  placeMenu(m, anchor.getBoundingClientRect());
}

/* ---------- 2. Anmelden / Registrieren ---------- */
function openLogin({ reason = '', then = null, tab = 'login' } = {}) {
  App.afterLogin = then;
  const reg = tab === 'register';
  $('#modal').innerHTML = `<div class="dh"><div><img class="dh-logo" src="/assets/img/schaefer-betriebseinrichtungen-logo.png" alt="SCHÄFER Betriebseinrichtungen" width="983" height="197"><h2>${reg ? 'Kundenkonto anlegen' : 'Anmelden'}</h2><p>${esc(reason || (reg ? 'Kostenlos und in einer Minute: Konfigurationen speichern, mit Ihrer Ansprechperson bei SCHÄFER gemeinsam bearbeiten und den Stand verfolgen.' : 'Mit Ihrem Kundenkonto speichern Sie Konfigurationen und sehen, was Ihnen Ihre Ansprechperson bei SCHÄFER freigegeben hat.'))}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="loginForm" style="padding-top:18px" novalidate>
      ${reg ? `<div class="grid2"><div class="field"><label for="lgFirma">Firma</label><input id="lgFirma" autocomplete="organization" required></div><div class="field"><label for="lgName">Ihr Name</label><input id="lgName" autocomplete="name" required></div></div>` : ''}
      <div class="field"><label for="lgMail">E-Mail-Adresse</label><input id="lgMail" type="email" autocomplete="${reg ? 'email' : 'username'}" required></div>
      <div class="field"><label for="lgPw">Passwort</label><input id="lgPw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" ${reg ? 'minlength="10"' : ''} required>${reg ? '<p class="hint">Mindestens 10 Zeichen. Tipp: ein Satz aus mehreren Wörtern.</p>' : '<p class="hint"><button type="button" class="lnk" data-act="forgotPw">Passwort vergessen?</button></p>'}</div>
      ${reg ? `<div class="field"><label for="lgPw2">Passwort wiederholen</label><input id="lgPw2" type="password" autocomplete="new-password" required aria-describedby="lgMatch"><p class="hint" id="lgMatch" aria-live="polite"></p></div>
      <input id="lgWeb" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <label class="consent"><input type="checkbox" id="lgConsent" required> <span>Ich bin einverstanden, dass SCHÄFER meine Angaben für das Kundenkonto und die Bearbeitung meiner Konfigurationen verwendet. Hinweise in der <a href="${esc(CONFIG.url('privacy'))}" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>` : ''}
      <div class="hint" id="lgErr" hidden role="alert" style="color:var(--err)"></div>
      <p class="hint">${reg ? 'Sie erhalten einen 6-stelligen Code per E-Mail, mit dem Sie hier Ihre Adresse bestätigen – erst dann wird das Konto angelegt. Schon ein Konto? <button type="button" class="lnk" data-act="loginTab">Anmelden</button>' : 'Noch kein Konto? <button type="button" class="lnk" data-act="registerTab">Kundenkonto anlegen</button> – oder ohne Konto unverbindlich anfragen.'}</p>
      <p class="hint">Einladung oder Code per E-Mail erhalten? <button type="button" class="lnk" data-act="codeEntry">Code aus E-Mail eingeben</button></p>
    </form>
    <div class="df"><a class="btn ghost" href="/intern">${icon('shield', 's')} Mitarbeiterbereich</a><button class="btn primary" type="submit" form="loginForm" id="lgBtn">${reg ? 'Konto anlegen' : 'Anmelden'}</button></div>`;
  openModal();
  const match = reg ? pwMatch('lgPw', 'lgPw2', 'lgMatch') : null;
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#lgErr'); err.hidden = true;
    if (match && !match.check()) return;
    $('#lgBtn').disabled = true;
    try {
      const v = id => ($('#' + id) ? $('#' + id).value.trim() : '');
      if (reg) {
        if (!$('#lgConsent').checked) throw Object.assign(new Error('Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'), { hint: '' });
        persistDraft();   // Auswahl sichern (falls die Seite bis zur Code-Eingabe neu geladen wird)
        const body = { firma: v('lgFirma'), name: v('lgName'), email: v('lgMail'), passwort: $('#lgPw').value, passwortWiederholung: $('#lgPw2').value, einwilligung: true, website: v('lgWeb'), weiter: location.pathname + location.search };
        const r = await API.call('/api/auth/kunde/registrieren', { method: 'POST', body });
        signupSent(r, body);
        return;
      }
      await API.call('/api/auth/kunde', { method: 'POST', body: { email: v('lgMail'), passwort: $('#lgPw').value } });
      await afterAuth();
    } catch (x) { err.hidden = false; err.innerHTML = `<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`; $('#lgBtn').disabled = false; }
  });
  setTimeout(() => ($('#lgFirma') || $('#lgMail')).focus(), 60);
}
/** Zwei Passwortfelder: Live-Hinweis, ob sie übereinstimmen; check() vor dem Absenden (der Server prüft zusätzlich) */
function pwMatch(idA, idB, idMsg) {
  const a = $('#' + idA), b = $('#' + idB), m = $('#' + idMsg);
  const show = final => {
    if (!b.value) { m.textContent = ''; m.style.color = ''; return true; }
    if (a.value === b.value) { m.innerHTML = `${icon('check', 's')} Die Passwörter stimmen überein.`; m.style.color = 'var(--ok)'; return true; }
    if (final || b.value.length >= a.value.length) { m.textContent = 'Die Passwörter stimmen noch nicht überein.'; m.style.color = 'var(--err)'; }
    return false;
  };
  a.addEventListener('input', () => show(false)); b.addEventListener('input', () => show(false)); b.addEventListener('blur', () => show(true));
  return { check: () => {
    if (!b.value) { m.textContent = 'Bitte das Passwort zur Sicherheit ein zweites Mal eingeben.'; m.style.color = 'var(--err)'; b.focus(); return false; }
    if (!show(true)) { b.focus(); b.select(); return false; }
    return true;
  } };
}
/** Nach dem Registrieren: Code aus der E-Mail hier eingeben (Auswahl bleibt erhalten) */
function signupSent(r, body) {
  openCode({ email: r.email || body.email, fixed: true, title: 'Bitte bestätigen Sie Ihre E-Mail-Adresse', intro: r.meldung, submit: 'E-Mail-Adresse bestätigen',
    again: async () => { await API.call('/api/auth/kunde/registrieren', { method: 'POST', body }); } });
}
/** Passwort vergessen: Code per E-Mail, danach Code und neues Passwort im selben Fenster */
function openForgot(email = '') {
  $('#modal').innerHTML = `<div class="dh"><div><h2>Passwort vergessen?</h2><p>Geben Sie die E-Mail-Adresse Ihres Kundenkontos ein. Sie erhalten einen 6-stelligen Code, mit dem Sie hier ein neues Passwort festlegen.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="fgForm" style="padding-top:18px" novalidate><div class="field"><label for="fgMail">E-Mail-Adresse</label><input id="fgMail" type="email" autocomplete="username" required value="${esc(email)}"></div>
      <div class="hint" id="fgErr" hidden role="alert" style="color:var(--err)"></div>
      <p class="hint"><button type="button" class="lnk" data-act="loginTab">Zurück zur Anmeldung</button></p></form>
    <div class="df"><button class="btn primary" type="submit" form="fgForm" id="fgBtn">${icon('mail', 's')} Code senden</button></div>`;
  openModal();
  setTimeout(() => $('#fgMail').focus(), 60);
  $('#fgForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#fgErr'), mail = $('#fgMail').value.trim(); err.hidden = true;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.hidden = false; err.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; return; }
    $('#fgBtn').disabled = true;
    try {
      const r = await API.call('/api/auth/passwort-vergessen', { method: 'POST', body: { email: mail, bereich: 'kunde' } });
      openCode({ email: mail, fixed: true, withPw: true, title: 'Neues Passwort festlegen', intro: r.meldung,
        again: async () => { await API.call('/api/auth/passwort-vergessen', { method: 'POST', body: { email: mail, bereich: 'kunde' } }); } });
    } catch (x) { err.hidden = false; err.innerHTML = `<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`; $('#fgBtn').disabled = false; }
  });
}
/**
 * Code aus der E-Mail eingeben: Registrierung bestätigen, Einladung annehmen, neues Passwort setzen.
 * Der Server meldet passwortNoetig, wenn für den Code ein Passwort gewählt werden muss – dann erscheinen die Felder.
 */
function openCode({ email = '', fixed = false, withPw = false, title = 'Code aus E-Mail eingeben', submit = 'Bestätigen', again = null,
  intro = 'Für Registrierung, Einladung oder neues Passwort: Geben Sie Ihre E-Mail-Adresse und den 6-stelligen Code aus der E-Mail ein.' } = {}) {
  let needPw = withPw, info = '', codeVal = '';
  const draw = () => {
    $('#modal').innerHTML = `<div class="dh"><div><h2>${esc(title)}</h2><p>${esc(intro)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
      <form class="db" id="ecForm" style="padding-top:18px" novalidate>
        ${info ? `<p class="hint" style="color:var(--ok);font-weight:600;margin:0 0 14px">${icon('check', 's')} ${esc(info)}</p>` : ''}
        <div class="field"${fixed ? ' hidden' : ''}><label for="ecMail">E-Mail-Adresse</label><input id="ecMail" type="email" autocomplete="username" required value="${esc(email)}"></div>
        <div class="field"><label for="ecCode">Code aus der E-Mail (6 Ziffern)</label><input id="ecCode" inputmode="numeric" autocomplete="one-time-code" maxlength="9" spellcheck="false" placeholder="000000" required value="${esc(codeVal)}"${info ? ' readonly' : ''} style="font-size:1.35rem;letter-spacing:.25em;font-variant-numeric:tabular-nums"></div>
        ${needPw ? `<div class="field"><label for="ecPw">Neues Passwort</label><input id="ecPw" type="password" autocomplete="new-password" minlength="10" required><p class="hint">Mindestens 10 Zeichen. Tipp: ein Satz aus mehreren Wörtern.</p></div>
        <div class="field"><label for="ecPw2">Neues Passwort wiederholen</label><input id="ecPw2" type="password" autocomplete="new-password" required aria-describedby="ecMatch"><p class="hint" id="ecMatch" aria-live="polite"></p></div>` : ''}
        <div class="hint" id="ecErr" hidden role="alert" style="color:var(--err)"></div>
        ${again ? '<p class="hint">Nichts angekommen? Bitte auch im Spam-Ordner nachsehen. <button type="button" class="lnk" id="ecAgain">Erneut senden</button> · Es gilt nur der neueste Code.</p>' : ''}
      </form>
      <div class="df"><button class="btn primary" type="submit" form="ecForm" id="ecBtn">${needPw ? 'Passwort speichern' : esc(submit)}</button></div>`;
    openModal();
    const match = needPw ? pwMatch('ecPw', 'ecPw2', 'ecMatch') : null;
    setTimeout(() => (info ? $('#ecPw') : !fixed && !email ? $('#ecMail') : $('#ecCode')).focus(), 60);
    if (again) $('#ecAgain').addEventListener('click', async () => {
      try { await again(); toast('Die E-Mail wurde erneut gesendet. Es gilt nur der neueste Code.'); } catch (x) { toast(errText(x), { kind: 'err', ms: 8000 }); }
    });
    $('#ecForm').addEventListener('submit', async e => {
      e.preventDefault(); const err = $('#ecErr'); err.hidden = true;
      const show = t => { err.hidden = false; err.innerHTML = t; };
      const mail = $('#ecMail').value.trim(), code = $('#ecCode').value.replace(/[\s\-–.]/g, '');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { show('Bitte die E-Mail-Adresse eingeben, an die der Code geschickt wurde.'); return; }
      if (!/^\d{6}$/.test(code)) { show('Bitte die 6 Ziffern aus der E-Mail eingeben.'); $('#ecCode').focus(); return; }
      if (match && !match.check()) return;
      $('#ecBtn').disabled = true;
      try {
        const body = { bereich: 'kunde', email: mail, code, ...(needPw ? { passwort: $('#ecPw').value, passwortWiederholung: $('#ecPw2').value } : {}) };
        const r = await API.call('/api/auth/code', { method: 'POST', body });
        if (r.passwortNoetig) {
          needPw = true; email = mail; codeVal = code;
          info = r.zweck === 'einladung' ? `Code bestätigt. Willkommen${r.name ? ', ' + r.name : ''}! Wählen Sie jetzt Ihr Passwort.` : 'Code bestätigt. Wählen Sie jetzt Ihr neues Passwort.';
          draw(); return;
        }
        if (r.schonBestaetigt) { toast('Ihre E-Mail-Adresse ist schon bestätigt. Bitte melden Sie sich an.'); openLogin({ then: App.afterLogin }); return; }
        if (r.art === 'staff') { location.href = '/intern'; return; }
        await afterAuth();
      } catch (x) { show(`<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`); $('#ecBtn').disabled = false; }
    });
  };
  draw();
}
ACTIONS_EXTRA.loginTab = () => openLogin({ then: App.afterLogin });
ACTIONS_EXTRA.registerTab = () => openLogin({ then: App.afterLogin, tab: 'register' });
ACTIONS_EXTRA.forgotPw = () => openForgot(($('#lgMail') && $('#lgMail').value.trim()) || '');
ACTIONS_EXTRA.codeEntry = () => openCode({ email: ($('#lgMail') && $('#lgMail').value.trim()) || '' });
async function afterAuth() {
  await loadSessionUser();
  if (P.id) { try { const r = await API.call(`/api/produkt/${encodeURIComponent(P.id)}${P.preview ? '?entwurf=1' : ''}`); P.discount = r.discount || 0; evMemo.clear(); applyState(App.state, { rebuild: false }); } catch (e) {} }
  renderAccount(); closeOverlays();
  toast(`Angemeldet – willkommen, ${P.user.name || P.user.firma}.${P.discount ? ` Ihr Rabatt von ${fmtPct(P.discount)} ist eingerechnet.` : ''}`);
  const then = App.afterLogin; App.afterLogin = null; if (then) then();
}

/* ---------- 3. Passwort, Abmelden ---------- */
function openPwChange() {
  $('#modal').innerHTML = `<div class="dh"><div><h2>Passwort ändern</h2><p>Mindestens 10 Zeichen. Andere Geräte werden danach abgemeldet.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="pwForm" style="padding-top:18px">
      <div class="field"><label for="pwOld">Bisheriges Passwort</label><input id="pwOld" type="password" autocomplete="current-password" required></div>
      <div class="grid2"><div class="field"><label for="pwNew">Neues Passwort</label><input id="pwNew" type="password" autocomplete="new-password" minlength="10" required></div><div class="field"><label for="pwNew2">Wiederholen</label><input id="pwNew2" type="password" autocomplete="new-password" minlength="10" required></div></div>
      <div class="hint" id="pwErr" hidden role="alert" style="color:var(--err)"></div></form>
    <div class="df"><button class="btn primary" type="submit" form="pwForm">Passwort speichern</button></div>`;
  openModal();
  $('#pwForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#pwErr'); err.hidden = true;
    if ($('#pwNew').value !== $('#pwNew2').value) { err.hidden = false; err.textContent = 'Die beiden neuen Passwörter stimmen nicht überein.'; return; }
    try { await API.call('/api/auth/passwort', { method: 'POST', body: { alt: $('#pwOld').value, neu: $('#pwNew').value, wiederholung: $('#pwNew2').value } }); closeOverlays(); toast('Passwort gespeichert. Sie erhalten zur Sicherheit eine Bestätigung per E-Mail.'); }
    catch (x) { err.hidden = false; err.textContent = errText(x); }
  });
}
async function logout() { try { await API.call('/api/auth/abmelden', { method: 'POST' }); } catch (e) {} location.reload(); }

/* ---------- 4. Speichern ---------- */
const Begonnen = angefangeneKonfigurationen({
  user: () => P.user, scope: () => App.begonnenKey, aktiv: () => !CONFIG.editorPreview && !P.preview,
  lesen: () => ({productId:P.id, bereich:'betrieb', name:cfgTitle(), daten:{values:clone(App.state),quantity:App.ui.qty||1,savedId:App.saved?.id||''}}),
  anwenden: r => { startWith(r.daten.values, {name:r.name}); App.ui.qty=r.daten.quantity||1;renderAll(); }, toast
});
let saveT = null;
function setSaveState(st) {
  const el = $('#saveState'); el.dataset.s = st;
  const lbl = el.querySelector('.lbl');
  lbl.textContent = st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : st === 'dirty' ? 'Änderungen speichern' : App.saved && App.saved.id ? `Gespeichert · ${App.saved.id}` : 'Speichern';
  el.title = st === 'dirty' ? 'Diese Änderungen sind noch nicht im Vorgang gespeichert.' : st === 'error' ? 'Speichern fehlgeschlagen – bitte den Fehlerhinweis beachten.' : App.saved && App.saved.id ? `Gespeichert als ${App.saved.id}` : isStaff() ? 'Als Vorgang im Mitarbeiterbereich speichern' : isCustomer() ? 'In „Meine Konfigurationen“ speichern' : 'Anmelden und speichern – Ihre Auswahl wird bis dahin in diesem Browser zwischengespeichert';
}
// Lokale Sicherung jeder Änderung (Gäste und Angemeldete) – nach dem Neuladen geht nichts verloren
function persistDraft() {
  if (CONFIG.editorPreview || !P.id || !App.state) return true;
  // Bei einem Konflikt bleibt die alte lokale Fassung zusätzlich erhalten.
  if (App.localDraftConflict && !LS.set(draftKey() + ':konflikt', JSON.stringify(App.localDraftConflict))) return false;
  Begonnen.mark();
  const ok = LS.set(draftKey(), JSON.stringify({ begonnenKey: App.begonnenKey, v: App.state, quantity: App.ui.qty || 1, t: Date.now(), name: cfgTitle(), savedId: App.saved?.id || null, savedRevision: App.saved?.revision || null }));
  App.localBackupFailed = !ok;
  if (!ok && !saveSoon.warned) { saveSoon.warned = true; toast('Dieser Browser konnte Ihre Auswahl nicht zwischenspeichern. Bitte die Konfiguration über Teilen oder als JSON-Datei sichern, bevor Sie die Seite schließen.', { kind: 'err', ms: 12000 }); }
  return ok;
}
function saveSoon() {
  if (CONFIG.editorPreview || !P.id || !App.state) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    persistDraft();
    if (isDirty()) { App.saved.dirty = true; setSaveState('dirty'); }
    else if (App.saved?.dirty) { App.saved.dirty = false; setSaveState('saved'); }
  }, 400);
}
window.addEventListener('beforeunload', event => { if (!persistDraft()) { event.preventDefault(); event.returnValue = ''; } });

function heroThumb() {
  return new Promise(res => {
    const hero = Shell.views.thumbFull('hero'); if (!hero) { res(null); return; }
    const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = 960; c.height = 600; const sc = Math.max(960 / im.width, 600 / im.height); c.getContext('2d').drawImage(im, (960 - im.width * sc) / 2, (600 - im.height * sc) / 2, im.width * sc, im.height * sc); res(c.toDataURL('image/jpeg', 0.84)); } catch (e) { res(null); } }; im.onerror = () => res(null); im.src = hero;
  });
}
/** Stückzahl ändern (Zusammenfassung): Angebotszahlen sofort neu, gespeicherter Vorgang wird als geändert markiert */
function setQty(v) {
  const q = Math.max(1, Math.min(9999, Math.round(Number(v) || 1)));
  if (q === (App.ui.qty || 1)) { Shell.summary.refresh(); return; }
  App.ui.qty = q; saveSoon(); renderFoot(); Shell.summary.refresh();
}
const cfgTitle = () => ($('#projName').value || '').trim() || DEF.name;
const savedEditable = () => App.saved && App.saved.id && (isStaff() ? !['angebot', 'bestellt', 'abgelehnt', 'archiviert'].includes(App.saved.status) : ['entwurf', 'rueckfrage'].includes(App.saved.status));
let saveNowFlight = null;
async function saveNow(opts = {}) {
  if (saveNowFlight) return saveNowFlight;
  saveNowFlight = performSave(opts).finally(() => { saveNowFlight = null; });
  return saveNowFlight;
}
async function performSave({ submit = false, kommentar = '', asCopy = false } = {}) {
  if (isStaff()) { await openStaffSave(); return null; }
  if (!isCustomer()) { openLogin({ reason: 'Zum Speichern melden Sie sich bitte an oder legen ein kostenloses Kundenkonto an. Ihre Auswahl bleibt erhalten.', then: () => saveNow({ submit, kommentar }) }); return null; }
  setSaveState('saving');
  try {
    const values = clone(App.state), quantity = App.ui.qty || 1, title = cfgTitle();
    const body = { productId: P.id, values, title, quantity, thumb: await heroThumb(), submit, kommentar };
    if (!asCopy && savedEditable()) { body.id = App.saved.id; body.revision = App.saved.revision; }
    const r = await API.call('/api/meine/konfigurationen', { method: 'POST', body });
    if ((App.ui.qty || 1) === quantity) App.ui.qty = r.item.quantity || quantity;
    App.saved = { id: r.item.id, status: r.item.status, revision: r.item.revision, qty: r.item.quantity || quantity, title, dirtyFrom: JSON.stringify(values) };
    history.replaceState(null, '', `/konfigurator?p=${encodeURIComponent(P.id)}&vorgang=${encodeURIComponent(r.item.id)}`);
    await Begonnen.fertig(); setSaveState(isDirty() ? 'dirty' : 'saved'); persistDraft(); refreshProjCount(); renderAll();
    return r.item;
  } catch (e) {
    setSaveState('error');
    if (e.code === 'veraltet' || e.code === 'gesperrt') { conflictDialog(e, () => saveNow({ submit, kommentar, asCopy: true })); return null; }
    toast(errText(e), { kind: 'err', ms: 8000 }); return null;
  }
}
/** Gleichzeitige Bearbeitung: nichts überschreiben, sondern klar erklären und zwei Wege anbieten */
function conflictDialog(e, saveCopy) {
  const by = e.details && e.details.von ? esc(e.details.von) : 'Ihre Ansprechperson';
  $('#modal').innerHTML = `<div class="dh"><div><h2>${e.code === 'veraltet' ? 'Inzwischen geändert' : 'Nicht mehr änderbar'}</h2><p>${esc(e.message)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db" style="padding-top:12px"><p>${e.code === 'veraltet' ? `${by} hat an derselben Konfiguration gearbeitet. Damit niemandes Arbeit verloren geht, wurde Ihre Fassung <b>nicht</b> darübergeschrieben.` : esc(e.hint || '')}</p>
      <ul class="hint" style="margin:10px 0 0 18px"><li><b>Neuen Stand laden</b>: zeigt die aktuelle Fassung; Ihre Änderung tragen Sie dann erneut ein.</li><li><b>Als Kopie speichern</b>: Ihre Fassung wird zusätzlich als eigene Konfiguration gespeichert.</li></ul></div>
    <div class="df"><button class="btn ghost" data-act="conflictCopy">Als Kopie speichern</button><button class="btn primary" data-act="reloadApp">Neuen Stand laden</button></div>`;
  App.conflictCopy = saveCopy;
  openModal();
}
ACTIONS_EXTRA.conflictCopy = async () => { closeOverlays(); const f = App.conflictCopy; App.conflictCopy = null; App.saved = null; const it = f && await f(); if (it) toast(`Als Kopie gespeichert (${it.id})`); };

/* ---------- 5. An SCHÄFER senden / unverbindlich anfragen ---------- */
function openRequest() {
  if (isStaff()) { openStaffSave(); return; }
  const s = App.state, b0 = App.bom, a = articleStatus(s);
  const head = `<div class="dh"><div><h2>${isCustomer() ? 'An SCHÄFER senden' : 'Jetzt unverbindlich anfragen'}</h2><p>${esc(DEF.name)} · ${esc(a.art)}${b0.complete ? ` · ${fmtPrice(b0.netAfter)} netto` : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>`;
  if (b0.mainMissing) { toast('Diese Auswahl ist so nicht lieferbar. Bitte im Prüfbericht nachsehen, was fehlt – oder ohne Änderung anfragen, das Beratungsteam prüft Sonderwünsche.', { kind: 'err', ms: 9000 }); }
  if (isCustomer()) {
    $('#modal').innerHTML = `${head}<form class="db" id="reqForm" style="padding-top:18px">
      <div class="grid2"><div class="field"><label for="rqTitle">Bezeichnung</label><input id="rqTitle" value="${esc(cfgTitle())}"></div><div class="field"><label for="rqQty">Menge</label><input id="rqQty" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="field"><label for="rqNote">Nachricht an SCHÄFER</label><textarea id="rqNote" rows="3" placeholder="z. B. gewünschter Liefertermin, Lieferadresse, Montage vor Ort"></textarea></div>
      <p class="hint">Die Konfiguration wird gespeichert und an Ihre Ansprechperson gesendet. Danach kann sie nur noch nach Rückfrage geändert werden; den Stand sehen Sie im Kundenportal.</p></form>
      <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('send', 's')} Senden</button></div>`;
    openModal();
    $('#reqForm').addEventListener('submit', async e => {
      e.preventDefault(); $('#rqSend').disabled = true;
      $('#projName').value = $('#rqTitle').value; App.ui.qty = Math.max(1, Number($('#rqQty').value) || 1);
      const it = await saveNow({ submit: true, kommentar: $('#rqNote').value.trim() });
      if (it) { closeOverlays(); doneDialog(it.id, it.nummer, 'Vielen Dank – Ihre Anfrage ist bei uns.', 'Ihre Konfiguration liegt unserem Vertrieb vor. Bearbeitungsstand und Nachrichten sehen Sie jederzeit im Kundenportal.'); }
      else if ($('#rqSend')) $('#rqSend').disabled = false;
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
      <div class="hint" id="rqErr" hidden role="alert" style="color:var(--err)"></div>
      <p class="hint">Mit einem <button type="button" class="lnk" data-act="registerTab">kostenlosen Kundenkonto</button> speichern Sie Konfigurationen und bearbeiten sie gemeinsam mit Ihrer Ansprechperson.</p></form>
    <div class="df"><button class="btn ghost" data-act="export" data-arg="pdf">${icon('print', 's')} PDF</button><button class="btn primary" type="submit" form="reqForm" id="rqSend">${icon('mail', 's')} Anfrage senden</button></div>`;
  openModal();
  $('#reqForm').addEventListener('submit', async e => {
    e.preventDefault();
    const v = id => $('#' + id).value.trim(), err = $('#rqErr'); err.hidden = true;
    if (!v('rqName') || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('rqMail'))) { err.hidden = false; err.textContent = 'Bitte Namen und eine gültige E-Mail-Adresse angeben – sonst können wir nicht antworten.'; return; }
    if (!$('#rqConsent').checked) { err.hidden = false; err.textContent = 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'; return; }
    const btn = $('#rqSend'); btn.disabled = true;
    const [plz, ...ort] = v('rqZip').split(/\s+/);
    try {
      const r = await API.call('/api/anfrage', { method: 'POST', body: { productId: P.id, values: App.state, title: cfgTitle(), quantity: Math.max(1, Number(v('rqQty')) || 1), kommentar: v('rqNote'), thumb: await heroThumb(), einwilligung: true, website: v('rqWeb'), kontakt: { name: v('rqName'), unternehmen: v('rqCompany'), email: v('rqMail'), telefon: v('rqPhone'), plz: plz || '', ort: ort.join(' ') } } });
      closeOverlays(); doneDialog(r.vorgang, r.nummer, 'Vielen Dank – Ihre Anfrage ist bei uns.', 'Ihre Konfiguration liegt unserem Vertrieb vor. Bitte geben Sie bei Rückfragen die Vorgangsnummer an.');
    } catch (x) { btn.disabled = false; err.hidden = false; err.innerHTML = `<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`; }
  });
}
// Abschluss nach dem Senden: was jetzt passiert (Bestätigung mit PDF per E-Mail, Prüfung, Angebot) statt nur Nummern
function doneDialog(vorgang, nummer, title, text) {
  $('#modal').innerHTML = `<div class="dh"><div><span class="done-ok" aria-hidden="true">${icon('check')}</span><h2>${esc(title)}</h2><p>${esc(text)}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="db"><div class="done-nr"><span>Ihre Vorgangsnummer</span><b class="num">${esc(vorgang)}</b><small>Endproduktnummer ${esc(nummer || articleStatus().art)}</small></div><ol class="done-steps"><li><b>Bestätigung per E-Mail</b><span>mit Ihren Angebotsunterlagen als PDF – in wenigen Minuten in Ihrem Postfach</span></li><li><b>Technische Prüfung</b><span>unser Team prüft Ihre Konfiguration und klärt offene Punkte</span></li><li><b>Persönliches Angebot</b><span>Ihr Ansprechpartner meldet sich innerhalb von zwei Werktagen</span></li></ol></div>
    <div class="df">${isCustomer() ? `<a class="btn ghost" href="/portal">${icon('user', 's')} Kundenportal</a>` : ''}<button class="btn primary" data-act="close">Fertig</button></div>`;
  openModal();
}

/* ---------- 6. Mitarbeiter: für einen Kunden speichern ---------- */
async function openStaffSave() {
  let kunden = [];
  try { kunden = (await API.call('/api/intern/kunden?filter=meine')).items || []; } catch (e) { toast(errText(e), { kind: 'err' }); }
  // Abgeschlossene Vorgänge (Angebot, bestellt …) bleiben unverändert – gespeichert wird dann ein neuer Vorgang
  const upd = App.saved && App.saved.staff && App.saved.id && savedEditable();
  const copyOf = App.saved && App.saved.staff && App.saved.id && !upd ? App.saved.id : null;
  $('#modal').innerHTML = `<div class="dh"><div><h2>${upd ? `Konfiguration ${esc(App.saved.id)} aktualisieren` : copyOf ? `Neuer Vorgang (auf Basis von ${esc(copyOf)})` : 'Für einen Kunden speichern'}</h2><p>${esc(DEF.name)} · ${esc(articleStatus().art)}${P.preview ? ' · <b>Entwurfsstand des Produkts</b>' : ''}</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>
    <form class="db" id="stForm" style="padding-top:18px">
      ${upd ? '' : `<div class="field"><label for="stK">Kunde</label><select id="stK"><option value="">– noch ohne Kunde –</option>${kunden.map(k => `<option value="${k.id}" ${String(k.id) === new URLSearchParams(location.search).get('kunde') ? 'selected' : ''}>${esc(k.firma)}${k.ansprechpartner ? ' · ' + esc(k.ansprechpartner) : ''}</option>`).join('')}</select>${kunden.length ? '' : '<p class="hint">Noch keine eigenen Kunden – im Mitarbeiterbereich unter „Kunden“ anlegen.</p>'}</div>`}
      <div class="grid2"><div class="field"><label for="stT">Bezeichnung</label><input id="stT" value="${esc(cfgTitle())}"></div><div class="field"><label for="stQ">Menge</label><input id="stQ" type="number" min="1" max="999" value="${App.ui.qty || 1}"></div></div>
      <div class="hint" id="stErr" hidden role="alert" style="color:var(--err)"></div>
      <p class="hint">${upd ? 'Ist die Konfiguration für den Kunden freigegeben, sieht er die Änderung sofort.' : 'Die Konfiguration erscheint im Mitarbeiterbereich. Für den Kunden sichtbar wird sie erst mit „An Kunden senden“.'}</p></form>
    <div class="df"><button class="btn primary" type="submit" form="stForm">${upd ? 'Aktualisieren' : 'Speichern'}</button></div>`;
  openModal();
  $('#stForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#stErr'), button = e.target.querySelector('button[type=submit]') || $('#modal [form=stForm]'); if (button?.disabled) return; if (button) button.disabled = true; err.hidden = true;
    try {
      const title = $('#stT').value.trim() || DEF.name, quantity = Math.max(1, Math.min(9999, Math.round(Number($('#stQ').value) || 1))), values = clone(App.state), thumb = await heroThumb();
      const r = upd ? await API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}`, { method: 'PUT', body: { values, title, quantity, thumb, revision: App.saved.revision } })
        : await API.call('/api/intern/konfigurationen', { method: 'POST', body: { customerId: $('#stK').value || null, productId: P.id, values, title, quantity, thumb, entwurf: P.preview } });
      App.ui.qty = r.item.quantity || quantity;
      App.saved = { id: r.item.id, status: r.item.status, revision: r.item.revision, staff: true, qty: App.ui.qty, title, dirtyFrom: JSON.stringify(values) };
      $('#projName').value = title; history.replaceState(null, '', `/konfigurator?p=${encodeURIComponent(P.id)}&vorgang=${encodeURIComponent(r.item.id)}`);
      closeOverlays(); setSaveState('saved'); persistDraft(); renderAll();
      toast(`Konfiguration ${r.item.id} gespeichert.`, { ms: 8000, action: { act: 'openIntern', arg: r.item.id, t: 'Im Mitarbeiterbereich öffnen' } });
    } catch (x) {
      if (x.code === 'veraltet' || x.code === 'gesperrt') { closeOverlays(); conflictDialog(x, null); return; }
      err.hidden = false; err.innerHTML = `<b>${esc(x.message)}</b>${x.hint ? `<br>${esc(x.hint)}` : ''}`;
    } finally { if (button?.isConnected) button.disabled = false; }
  });
}

/* ---------- 7. Gespeicherte Konfiguration öffnen (Kunde: eigene/geteilte, Mitarbeiter: sichtbare) ---------- */
async function openSavedConfig(id) {
  const r = isStaff() ? await API.call(`/api/intern/konfigurationen/${encodeURIComponent(id)}`) : await API.call(`/api/meine/konfigurationen/${encodeURIComponent(id)}`);
  const it = r.item; if (!it) throw new Error('Konfiguration nicht gefunden.');
  if (it.productId !== P.id) { location.href = `/konfigurator?p=${encodeURIComponent(it.productId)}&vorgang=${encodeURIComponent(id)}`; return null; }
  return it;
}

/* Inhalt: Lokale Änderungen bei fremdem/neuerem Serverstand ausdrücklich als Kopie anbieten. */
ACTIONS_EXTRA.localDraft = () => {
  if (!App.localDraftConflict) return;
  $('#modal').innerHTML = `<div class="dh"><div><h2>Lokalen Entwurf wiederherstellen</h2><p>Der gespeicherte Vorgang wurde inzwischen geändert oder gesperrt. Ihr lokaler Entwurf wurde deshalb nicht darübergelegt. Sie können ihn als neue Konfiguration öffnen und anschließend als Kopie speichern.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div><div class="df"><button class="btn ghost" data-act="close">Serverstand ansehen</button><button class="btn primary" data-act="localDraftCopy">Entwurf als neue Konfiguration öffnen</button></div>`;
  openModal();
};
ACTIONS_EXTRA.localDraftCopy = () => {
  const draft = App.localDraftConflict; if (!draft) return;
  App.localDraftConflict = null; $('#draftRecoveryNotice').hidden = true; closeOverlays(); App.ui.qty = Math.max(1, Math.min(9999, Math.round(Number(draft.quantity) || 1)));
  history.replaceState(null, '', `/konfigurator?p=${encodeURIComponent(P.id)}`);
  startWith(draft.v, { name: draft.name || '' }); if (persistDraft()) LS.del(draftKey() + ':konflikt'); toast('Lokaler Entwurf als neue Konfiguration geöffnet. Der bestehende Vorgang wurde nicht geändert.');
};
