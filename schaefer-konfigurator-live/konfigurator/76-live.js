/* =====================================================================
   GEMEINSAM BEARBEITEN – Live-Abgleich einer gespeicherten Konfiguration
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand: letzter Serverstand (Werte, Menge, Titel, Revision), Bearbeitbarkeit, Anwesende
     2. Start/Stopp: sobald ein gespeicherter Vorgang offen ist (Kunde oder Mitarbeiter)
     3. Senden: jede Änderung geht nach kurzer Pause automatisch an den Server – nur die
        geänderten Merkmale; der Server legt sie auf den aktuellen Stand (nichts wird überschrieben),
        rechnet Regeln/Preise neu und speichert atomar
     4. Empfangen: Änderungen anderer erscheinen sofort (im Sekundentakt, solange jemand dabei ist);
        eigene, noch nicht gesendete Änderungen bleiben dabei erhalten
     5. Ohne Verbindung: Änderungen bleiben lokal gesichert und werden nachgeholt
     6. Anzeige: „Live“-Knopf mit den Anwesenden in der Leiste; Dialog „Gemeinsam bearbeiten“
        (Team-Mitglieder hinzufügen/entfernen, für den Kunden freigeben, Link)
     7. Tab schließen meldet ab
     8. „Meine Konfigurationen“ und der Zähler aktualisieren sich, sobald sich etwas ändert

   Schnittstellen: /api/live/vorgang/:id (server/api/live.js), Team-Freigaben unter
   /api/intern/konfigurationen/:id/mitglieder, Kunde: …/teilen.
   ===================================================================== */
const Live = (() => {
  /* ---------- 1. Zustand ---------- */
  const S = { id: null, rev: null, base: null, qty: 1, title: '', editable: false, status: '', people: [], sending: null, sendT: null,
    offline: false, notified: '', session: newSessionKey(), poller: null, lastThumb: 0, lockedShown: false };
  const active = () => !!S.id;
  const stateNow = () => clone(App.state);
  const titleNow = () => cfgTitle();
  const localPatch = () => {
    const p = diffValues(S.base, App.state);
    if ((App.ui.qty || 1) !== S.qty) p.menge = App.ui.qty || 1;
    if (titleNow() !== S.title) p.titel = titleNow();
    return p;
  };
  const hasLocal = () => { const p = localPatch(); return !isEmptyPatch(p) || p.menge !== undefined || p.titel !== undefined; };

  /* ---------- 2. Start / Stopp ---------- */
  function start({ id, revision, values, qty, title, status, editable }) {
    if (!P.user || (P.user.kind !== 'kunde' && P.user.kind !== 'staff') || !id) { stop(); return; }
    const same = S.id === id;
    Object.assign(S, { id, rev: revision, base: clone(values || {}), qty: qty || 1, title: title || DEF.name, status: status || '', editable: editable !== false, offline: false });
    if (!same) { S.people = []; S.notified = ''; S.lockedShown = false; }
    if (!S.poller) S.poller = createPoller({ run: poll, interval: () => (S.people.length || S.sending || hasLocal() ? 1000 : 3000) });
    S.poller.start();
    render(); setSaveState('saved'); if (App.state) renderFoot();   // Anzeige „Live · K26-…“ bzw. „Ansicht“, Hauptknopf „Teilen“
    if (hasLocal()) queue(0);          // z. B. wiederhergestellte lokale Änderungen sofort nachreichen
  }
  function stop() {
    if (S.id) leave();
    if (S.poller) S.poller.stop();
    clearTimeout(S.sendT);
    Object.assign(S, { id: null, rev: null, base: null, people: [], editable: false });
    render(); if (App.state && DEF) renderFoot();
  }

  /* ---------- 3. Senden ---------- */
  function queue(ms = 350) {
    if (!active() || S.applying) return;
    clearTimeout(S.sendT);
    if (!S.editable) { setSaveState(hasLocal() ? 'locked' : 'saved'); return; }
    if (hasLocal()) setSaveState('saving');
    S.sendT = setTimeout(() => { flush().catch(() => {}); }, ms);
  }
  /** Alles Ausstehende sofort senden; liefert true, wenn der Server den Stand hat */
  async function flush() {
    clearTimeout(S.sendT);
    if (!active()) return false;
    if (S.sending) { await S.sending.catch(() => {}); return hasLocal() ? flush() : true; }
    if (!S.editable) { setSaveState(hasLocal() ? 'locked' : 'saved'); return !hasLocal(); }
    const p = localPatch();
    if (isEmptyPatch(p) && p.menge === undefined && p.titel === undefined) { setSaveState('saved'); return true; }
    const sentState = stateNow(), sentQty = App.ui.qty || 1, sentTitle = titleNow(), id = S.id;
    const body = { set: p.set, unset: p.unset, sitzung: S.session, ort: 'konfigurator' };
    if (p.menge !== undefined) body.menge = p.menge;
    if (p.titel !== undefined) body.titel = p.titel;
    if (Date.now() - S.lastThumb > 20000) { const t = await heroThumb(); if (t) { body.thumb = t; S.lastThumb = Date.now(); } }
    setSaveState('saving');
    S.sending = API.call(`/api/live/vorgang/${encodeURIComponent(id)}`, { method: 'POST', body, timeoutMs: 20000 });
    try {
      const r = await S.sending;
      if (S.id !== id) return false;
      S.offline = false;
      // Was gerade noch geändert wurde (während der Anfrage), bleibt lokal und geht gleich hinterher
      const changedMeanwhile = JSON.stringify(App.state) !== JSON.stringify(sentState) || (App.ui.qty || 1) !== sentQty || titleNow() !== sentTitle;
      accept(r, { applyValues: !changedMeanwhile });
      if (changedMeanwhile) queue(150); else setSaveState('saved');
      return !changedMeanwhile;
    } catch (e) {
      if (S.id !== id) return false;
      failed(e); return false;
    } finally { S.sending = null; }
  }
  function failed(e) {
    if (e.status === 0) {           // keine Verbindung: lokal gesichert (persistDraft), wird nachgeholt
      S.offline = true; setSaveState('offline'); render();
      clearTimeout(S.sendT); S.sendT = setTimeout(() => { flush().catch(() => {}); }, 4000);
      return;
    }
    if (e.code === 'gesperrt' || e.code === 'abgeschlossen') { S.editable = false; setSaveState('locked'); render(); lockedNotice(e); return; }
    if (e.status === 404) { toast('Diese Konfiguration ist für Sie nicht mehr freigegeben oder wurde gelöscht. Ihre Auswahl bleibt hier erhalten – speichern Sie sie bei Bedarf als neue Konfiguration.', { kind: 'err', ms: 12000 }); App.saved = null; stop(); setSaveState('dirty'); return; }
    setSaveState('error'); toast(errText(e), { kind: 'err', ms: 9000 });
    clearTimeout(S.sendT); S.sendT = setTimeout(() => { flush().catch(() => {}); }, 6000);
  }
  function lockedNotice(e) {
    if (S.lockedShown) return; S.lockedShown = true;
    toast(`${e && e.message ? e.message + ' ' : ''}Ihre letzte Änderung ist nur hier gespeichert.`, { kind: 'err', ms: 12000, action: { act: 'liveCopy', t: 'Als Kopie speichern' } });
  }

  /* ---------- 4. Empfangen ---------- */
  async function poll() {
    if (!active()) return;
    const id = S.id;
    const r = await API.call(`/api/live/vorgang/${encodeURIComponent(id)}?rev=${encodeURIComponent(S.rev)}&sitzung=${S.session}&ort=konfigurator`, { timeoutMs: 15000 });
    if (S.id !== id) return;
    if (S.offline) { S.offline = false; if (hasLocal()) queue(0); }
    S.people = r.anwesend || [];
    if (r.status && r.status !== S.status) statusChanged(r);
    if (r.werte && !S.sending) {
      // Fremde Änderung: anwenden, sofern hier nichts Eigenes offen ist (sonst führt der Server beim Senden zusammen)
      if (!hasLocal()) accept(r, { applyValues: true });
      else if (S.editable) queue(0);
      else { S.rev = r.revision; toast(`${r.geaendertVon || 'Jemand'} hat die Konfiguration geändert. Ihre Auswahl hier weicht ab.`, { ms: 9000, action: { act: 'liveReload', t: 'Aktuellen Stand zeigen' } }); }
    }
    render();
  }
  function statusChanged(r) {
    const was = S.editable;
    S.status = r.status; S.editable = !!r.editierbar;
    if (App.saved) App.saved.status = r.status;
    if (was && !S.editable) { setSaveState(hasLocal() ? 'locked' : 'saved'); toast(`Status jetzt „${r.statusName}“ – die Konfiguration ist jetzt nur noch ansehbar; Änderungen anderer sehen Sie weiterhin sofort.`, { ms: 9000 }); }
    else if (!was && S.editable) { S.lockedShown = false; toast(`Status jetzt „${r.statusName}“ – Sie können wieder ändern.`, { ms: 7000 }); if (hasLocal()) queue(0); }
  }
  /** Serverstand übernehmen (Antwort auf Senden oder Abfrage) */
  function accept(r, { applyValues }) {
    const by = r.geaendertVon || '';
    S.rev = r.revision; S.status = r.status || S.status; S.editable = r.editierbar !== false;
    if (r.anwesend) S.people = r.anwesend;
    if (r.werte) {
      S.base = normalize(r.werte); S.qty = r.menge || 1; S.title = r.titel || DEF.name;
      if (App.saved) Object.assign(App.saved, { revision: r.revision, status: r.status, qty: S.qty, title: S.title, dirtyFrom: JSON.stringify(S.base), dirty: false });
      if (applyValues) {
        const keys = changedKeys(App.state, S.base);
        const fromOther = by && by !== (P.user.name || '') && (keys.length || (App.ui.qty || 1) !== S.qty || titleNow() !== S.title);
        S.applying = true;
        try {
          if (keys.length) applyState(clone(S.base), { fit: false });
          if ((App.ui.qty || 1) !== S.qty) { App.ui.qty = S.qty; renderFoot(); Shell.summary.refresh(); }
          if (titleNow() !== S.title && document.activeElement !== $('#projName')) $('#projName').value = S.title === DEF.name ? '' : S.title;
        } finally { S.applying = false; }
        if (fromOther) {
          const names = keys.map(k => { const ch = charById(k); return ch ? ch.name : null; }).filter(Boolean);
          const what = names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` und ${names.length - 3} weitere` : '') : 'die Konfiguration';
          toast(`${by} hat ${what} geändert.`, { ms: 4500 });
        }
        persistDraft();
      }
    } else if (App.saved) Object.assign(App.saved, { revision: r.revision, status: r.status });
  }

  /* ---------- 6. Anzeige ---------- */
  function render() {
    let el = $('#liveChip');
    if (!el) {
      el = document.createElement('button'); el.id = 'liveChip'; el.className = 'cb live-chip'; el.dataset.act = 'collab';
      $('#cbar [data-act="code"]').after(el);
    }
    const logged = !!(P.user && (P.user.kind === 'kunde' || P.user.kind === 'staff'));
    el.hidden = !logged || !DEF;
    const others = S.people.filter(p => !p.ich);
    el.dataset.on = active() ? (S.offline ? 'offline' : 'on') : 'off';
    el.title = active() ? (others.length ? 'Gerade dabei: ' + others.map(presenceText).join(', ') : 'Gemeinsam bearbeiten – Änderungen sind sofort für alle sichtbar') : 'Gemeinsam bearbeiten: speichern und mit Team oder Kunde teilen';
    el.setAttribute('aria-label', el.title);
    el.innerHTML = `${icon('users', 's')}<span class="lbl">${active() ? (S.offline ? 'Offline' : 'Live') : 'Gemeinsam'}</span>${others.slice(0, 3).map(p => `<span class="av ${p.art === 'kunde' ? 'k' : ''}" aria-hidden="true">${esc(initials(p.name))}</span>`).join('')}${others.length > 3 ? `<span class="av more" aria-hidden="true">+${others.length - 3}</span>` : ''}`;
    if ($('#modal.on [data-collab]')) paintPeople();
  }
  function paintPeople() {
    const box = $('#collabPeople'); if (!box) return;
    const others = S.people.filter(p => !p.ich);
    box.innerHTML = others.length ? others.map(p => `<li><span class="av ${p.art === 'kunde' ? 'k' : ''}">${esc(initials(p.name))}</span><span>${esc(presenceText(p))}</span></li>`).join('') : '<li class="hint">Gerade ist niemand sonst dabei. Sobald jemand die Konfiguration öffnet, erscheint er hier – Änderungen sehen alle sofort.</li>';
  }

  async function openDialog() {
    if (!P.user) { openLogin({ reason: 'Zum gemeinsamen Bearbeiten melden Sie sich bitte an. Ihre Auswahl bleibt erhalten.', then: () => openDialog() }); return; }
    if (!App.saved || !App.saved.id) {
      if (isStaff()) { toast('Bitte zuerst speichern – danach können Sie die Konfiguration mit Team oder Kunde teilen.', { ms: 6000 }); await saveNow(); return; }
      const it = await saveNow(); if (!it) return;
    }
    const id = App.saved.id, link = `${location.origin}/konfigurator?p=${encodeURIComponent(P.id)}&vorgang=${encodeURIComponent(id)}`;
    const head = `<div class="dh"><div><h2>Gemeinsam bearbeiten</h2><p>Konfiguration <b class="num">${esc(id)}</b> · Änderungen speichern sich automatisch und erscheinen sofort bei allen, die sie geöffnet haben.</p></div><button class="xbtn" data-act="close" aria-label="Schließen">${icon('x')}</button></div>`;
    const people = `<h3 class="collab-h">Gerade dabei</h3><ul class="collab-list" id="collabPeople"></ul>`;
    if (isCustomer()) {
      $('#modal').innerHTML = `${head}<div class="db" data-collab>${people}
        <h3 class="collab-h">Ihre Ansprechperson</h3><p class="hint">Ihre Ansprechperson bei SCHÄFER sieht diese Konfiguration und arbeitet mit, sobald sie sie öffnet. Über das Kundenportal können Sie ihr auch eine Nachricht schreiben.</p>
        <div class="field"><label for="collabLink">Link zu dieser Konfiguration</label><div class="collab-row"><input id="collabLink" readonly value="${esc(link)}"><button class="btn ghost" data-act="collabCopy">${icon('copy', 's')} Kopieren</button></div><p class="hint">Der Link funktioniert für Sie und Ihre Ansprechperson (mit Anmeldung).</p></div></div>
        <div class="df"><a class="btn ghost" href="/portal">${icon('user', 's')} Kundenportal</a><button class="btn primary" data-act="close">Fertig</button></div>`;
      openModal(); paintPeople(); return;
    }
    $('#modal').innerHTML = `${head}<div class="db" data-collab>${people}
      <h3 class="collab-h">Team</h3><ul class="collab-list" id="collabTeam"><li class="hint">Wird geladen …</li></ul>
      <div class="collab-row"><select id="collabAdd" aria-label="Teammitglied auswählen"><option value="">Teammitglied auswählen …</option></select><button class="btn primary" data-act="collabAdd">${icon('users', 's')} Teilen</button></div>
      <p class="hint">Geteilte Teammitglieder sehen die Konfiguration im Mitarbeiterbereich unter „Meine“ und „Mit mir geteilt“ und bearbeiten sie mit.</p>
      <h3 class="collab-h">Kunde</h3><div id="collabCustomer" class="hint">Wird geladen …</div>
      <div class="field" style="margin-top:14px"><label for="collabLink">Link für Team und Kunde</label><div class="collab-row"><input id="collabLink" readonly value="${esc(link)}"><button class="btn ghost" data-act="collabCopy">${icon('copy', 's')} Kopieren</button></div></div></div>
      <div class="df"><a class="btn ghost" href="/intern/konfigurationen/${encodeURIComponent(id)}">${icon('shield', 's')} Im Mitarbeiterbereich</a><button class="btn primary" data-act="close">Fertig</button></div>`;
    openModal(); paintPeople();
    await loadTeam(id);
  }
  async function loadTeam(id, data = null) {
    try {
      const r = data || await API.call(`/api/intern/konfigurationen/${encodeURIComponent(id)}/mitglieder`);
      const it = (await API.call(`/api/intern/konfigurationen/${encodeURIComponent(id)}`)).item;
      if (!$('#collabTeam')) return;
      $('#collabTeam').innerHTML = (it.betreuung ? `<li><span class="av">${esc(initials(it.betreuung.name))}</span><span>${esc(it.betreuung.name)} – betreut</span></li>` : '<li class="hint">Noch niemand betreut diese Konfiguration (Eingang).</li>')
        + r.mitglieder.map(m => `<li><span class="av">${esc(initials(m.name))}</span><span>${esc(m.name)}${m.von ? ` <small>· geteilt von ${esc(m.von)}</small>` : ''}</span><button class="xbtn sm" data-act="collabRemove" data-arg="${esc(m.id)}" aria-label="${esc(m.name)} entfernen" title="Freigabe beenden">${icon('x', 's')}</button></li>`).join('');
      $('#collabAdd').innerHTML = `<option value="">${r.team.length ? 'Teammitglied auswählen …' : 'Alle aktiven Teammitglieder haben Zugriff'}</option>${r.team.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
      $('#collabCustomer').innerHTML = !it.kunde ? 'Noch kein Kunde zugeordnet. Kunde im Mitarbeiterbereich zuordnen – dann kann er mitarbeiten.'
        : it.shared ? `<span class="pill ok">${icon('check', 's')} ${esc(it.kunde.firma)} sieht und bearbeitet mit</span> <button class="lnk" data-act="collabUnshare">Freigabe aufheben</button>`
          : `${esc(it.kunde.firma)} sieht diese Konfiguration noch nicht. <button class="btn sm primary" data-act="collabShareCustomer">${icon('send', 's')} Für den Kunden freigeben</button>`;
    } catch (e) { if ($('#collabTeam')) $('#collabTeam').innerHTML = `<li class="hint" style="color:var(--err)">${esc(errText(e))}</li>`; }
  }
  const memberCall = async (fn, msg) => { try { const r = await fn(); await loadTeam(App.saved.id, r); if (msg) toast(msg); } catch (e) { toast(errText(e), { kind: 'err', ms: 8000 }); } };
  Object.assign(ACTIONS_EXTRA, {
    collab: () => openDialog(),
    collabAdd: () => { const v = $('#collabAdd') && $('#collabAdd').value; if (!v) { toast('Bitte zuerst ein Teammitglied auswählen.'); return; } const name = $('#collabAdd').selectedOptions[0].textContent; return memberCall(() => API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}/mitglieder`, { method: 'POST', body: { profil: v } }), `Mit ${name} geteilt – die Konfiguration erscheint dort jetzt im Mitarbeiterbereich.`); },
    collabRemove: pid => memberCall(() => API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}/mitglieder/${encodeURIComponent(pid)}`, { method: 'DELETE' }), 'Freigabe beendet.'),
    collabShareCustomer: async () => { try { const r = await API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}/teilen`, { method: 'POST', body: { teilen: true } }); if (r.hinweis) toast(r.hinweis, { ms: 9000 }); else toast('Für den Kunden freigegeben – er sieht Ihre Änderungen sofort.'); if (r.link && r.zweck === 'einladung') { $('#collabLink').value = r.link; toast('Der Kunde hat noch kein Passwort: Der Link oben ist seine Einladung (14 Tage gültig).', { ms: 12000 }); } await loadTeam(App.saved.id); } catch (e) { toast(errText(e), { kind: 'err', ms: 8000 }); } },
    collabUnshare: async () => { try { await API.call(`/api/intern/konfigurationen/${encodeURIComponent(App.saved.id)}/teilen`, { method: 'POST', body: { teilen: false } }); toast('Freigabe aufgehoben – der Kunde sieht die Konfiguration nicht mehr.'); await loadTeam(App.saved.id); } catch (e) { toast(errText(e), { kind: 'err', ms: 8000 }); } },
    collabCopy: async () => { const i = $('#collabLink'); try { await navigator.clipboard.writeText(i.value); toast('Link kopiert.'); } catch { i.select(); toast('Bitte den markierten Link mit ⌘C / Strg+C kopieren.'); } },
    liveReload: () => { S.base && accept({ revision: S.rev, status: S.status, editierbar: S.editable, werte: S.base, menge: S.qty, titel: S.title }, { applyValues: true }); },
    liveCopy: async () => { App.saved = null; stop(); const it = await saveNow({ asCopy: true }); if (it) toast(`Als neue Konfiguration gespeichert (${it.id}).`); },
  });

  /* ---------- 7. Tab schließen ---------- */
  function leave() {
    if (!S.id) return;
    try { fetch(`/api/live/vorgang/${encodeURIComponent(S.id)}/verlassen`, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'X-SKP': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ sitzung: S.session }) }).catch(() => {}); } catch { /* egal */ }
  }
  addEventListener('pagehide', () => { if (active() && hasLocal() && S.editable) flush(); leave(); });

  /* ---------- Meine Konfigurationen: Liste und Zähler aktualisieren sich selbst ---------- */
  watchChanges({ every: 5000, fetchMarker: async () => (P.user ? (await API.call('/api/live/stand', { timeoutMs: 15000 })).marke : ''),
    onChange: () => { refreshProjCount(); if (App.view === 'projects') renderProjects(); } });

  return { start, stop, queue, flush, render, active, get editable() { return S.editable; }, get offline() { return S.offline; }, get applying() { return !!S.applying; }, hasLocal };
})();
