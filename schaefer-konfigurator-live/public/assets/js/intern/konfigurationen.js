/* =====================================================================
   Mitarbeiterbereich – Konfigurationen
   ---------------------------------------------------------------------
   Inhalt
     1. Liste: Meine · Eingang (neue Anfragen ohne Betreuung) · Alle (Verwaltung),
        Statusfilter, Suche, Excel-Export der Liste
     2. Detail: Zusammenfassung, Stückliste, Kunde zuordnen, an Kunden senden (teilen),
        übernehmen, Status, Verlauf mit Nachrichten (für Kunden) und Notizen (intern; angefangener Text bleibt beim Seitenwechsel erhalten),
        im Konfigurator bearbeiten, Kopie, Export; Vorgänge aus Raumanfragen verweisen auf den Raumplan
   ===================================================================== */
import { app, can, go, pageHead, helpBox, noteBox, fail, showLink, showCode, esc, icon, api, toast, $, $$, BEREICH, KONFIGURATOR, configuratorUrl } from './app.js';
import { statusBadge, relTime, fmtEUR, fmtDateTime, download, openDialog, errHtml } from '../ui.js';

/* ---------- 1. Liste ---------- */
export async function render(el, { query }) {
  let filter = query.get('filter') || 'meine', status = query.get('status') || '', suche = '';
  const tabs = [['meine', 'Meine'], ['eingang', 'Eingang'], ...(can('kunden_alle') ? [['alle', 'Alle']] : [])];
  el.innerHTML = pageHead({ title: 'Konfigurationen', lead: BEREICH === 'rack' ? 'Alle Rack-Vorgänge von der Anfrage bis zur Bestellung.' : 'Alle Vorgänge von der Anfrage bis zur Bestellung.', acts: `<a class="btn primary" href="${KONFIGURATOR}" target="_blank" rel="noopener">${icon('plus', 's')} Neue Konfiguration</a><button class="btn ghost" id="xl">${icon('table', 's')} Excel</button><button class="btn ghost" id="sapx" title="Alle bestellten, noch nicht an SAP übertragenen Vorgänge als CSV (Belegpositionen mit Debitor und Material)">${icon('sap', 's')} SAP-Export</button>` })
    + helpBox('Was bedeuten „Meine“, „Eingang“ und „Alle“?', '„Meine“ = Ihre eigenen und die Ihrer Kunden. „Eingang“ = neue Anfragen und Konfigurationen ohne Betreuung – mit „Übernehmen“ werden sie Ihre.' + (can('kunden_alle') ? ' „Alle“ zeigt jeden Vorgang (Verwaltung, Technik).' : ''))
    + `<div class="toolbar"><div class="chipsel" id="tabs">${tabs.map(([k, n]) => `<button data-f="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div>
      <select class="input" id="st"><option value="">Alle Status (ohne Archiv)</option><option value="offen" ${status === 'offen' ? 'selected' : ''}>Offen (angefragt, in Prüfung, Rückfrage)</option></select>
      <div class="search">${icon('search')}<input class="input" id="q" placeholder="Nummer, Titel, Firma, Kontakt"></div></div><div class="card" id="list"></div>`;
  const url = (fmt = '') => `/api/intern/konfigurationen?filter=${filter}&status=${encodeURIComponent(status)}&suche=${encodeURIComponent(suche)}${fmt}`;
  const load = async () => {
    const r = await api(url());
    if ($('#st').options.length <= 2) for (const [k, s] of Object.entries(r.statuses)) $('#st').insertAdjacentHTML('beforeend', `<option value="${k}" ${status === k ? 'selected' : ''}>${esc(s.name)}</option>`);
    $('#list').innerHTML = r.items.length ? `<table class="vtable" style="margin:0"><thead><tr><th style="padding-left:18px">Konfiguration</th><th>Kunde</th><th>Status</th><th>Betreuung</th><th style="text-align:right;padding-right:18px">Netto</th></tr></thead><tbody>${r.items.map(c => `<tr style="cursor:pointer" data-id="${esc(c.id)}"><td style="padding-left:18px"><div style="display:flex;gap:12px;align-items:center"><span class="mini-thumb">${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : icon('cube')}</span><span><b>${esc(c.title)}</b><br><span class="small muted">${esc(c.id)} · ${relTime(c.updatedAt)}${c.updatedBy ? ' von ' + esc(c.updatedBy) : ''}</span></span></div></td><td>${esc(c.firma || '–')}${c.shared ? `<br><span class="small" style="color:var(--brand-ink)">${icon('users', 's')} freigegeben</span>` : ''}</td><td>${statusBadge(c.status, c.statusName)}</td><td>${esc(c.owner || '–')}</td><td style="text-align:right;padding-right:18px">${c.net != null ? fmtEUR(c.net) : 'auf Anfrage'}</td></tr>`).join('')}</tbody></table>`
      : `<div class="empty-state">${icon('inbox', 'xl')}<h3>${filter === 'eingang' ? 'Der Eingang ist leer' : 'Keine Konfigurationen'}</h3><p>${filter === 'eingang' ? 'Neue Anfragen aus dem Konfigurator erscheinen hier.' : 'Öffnen Sie den Konfigurator und speichern Sie eine Konfiguration für einen Kunden.'}</p></div>`;
    $$('#list tr[data-id]').forEach(tr => tr.onclick = () => go(`/intern/konfigurationen/${encodeURIComponent(tr.dataset.id)}`));
  };
  $$('#tabs button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); load().catch(fail); });
  $('#st').onchange = e => { status = e.target.value; load().catch(fail); };
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { suche = e.target.value.trim(); load().catch(fail); }, 250); };
  $('#xl').onclick = () => download(url('&format=xlsx')).catch(fail);
  $('#sapx').onclick = () => download('/api/intern/sap-export').catch(fail);
  await load();
}

/* ---------- 2. Detail ---------- */
export async function detail(el, { id }) {
  const r = await api(`/api/intern/konfigurationen/${encodeURIComponent(id)}`);
  const c = r.item, s = c.summary || {}, bom = s.bom || { lines: [] };
  const own = c.ownerId === app.user.id || (c.kunde && c.kunde.ownerId === app.user.id) || can('kunden_alle');
  const unassigned = !c.ownerId && !(c.kunde && c.kunde.ownerId);
  const editHref = configuratorUrl(c);
  const kontakt = c.kontakt ? `${esc(c.kontakt.name)}${c.kontakt.unternehmen ? ', ' + esc(c.kontakt.unternehmen) : ''}<br><a href="mailto:${esc(c.kontakt.email)}">${esc(c.kontakt.email)}</a>${c.kontakt.telefon ? ' · ' + esc(c.kontakt.telefon) : ''}${c.kontakt.plz || c.kontakt.ort ? '<br>' + esc([c.kontakt.plz, c.kontakt.ort].join(' ')) : ''}` : '';
  el.innerHTML = pageHead({ title: esc(c.title), crumbs: '<a href="/intern/konfigurationen">Konfigurationen</a> ›', lead: `${statusBadge(c.status, c.statusName)} <span class="mono">${esc(c.id)}</span> · ${esc(s.productName || c.productId)}${c.productVersion ? ` (Version ${c.productVersion})` : ''} · geändert ${relTime(c.updatedAt)}${c.updatedBy ? ' von ' + esc(c.updatedBy) : ''}`,
    acts: `${unassigned ? `<button class="btn primary" id="take">${icon('check', 's')} Übernehmen</button>` : ''}${c.staffEdit && own ? `<a class="btn ${unassigned ? 'ghost' : 'primary'}" href="${editHref}">${icon('edit', 's')} Im Konfigurator bearbeiten</a>` : `<a class="btn ghost" href="${editHref}">${icon('eye', 's')} Im Konfigurator ansehen</a>`}${c.bereich === 'rack' ? `<a class="btn ghost" href="/api/intern/konfigurationen/${encodeURIComponent(c.id)}/produktblatt?ansehen=1" target="_blank" rel="noopener" data-bereich-fest title="Druckfertiges Blatt für die Fertigung: Maßzeichnung, SAP-Merkmale, Materialnummern">${icon('file', 's')} Produktblatt</a>` : ''}<button class="btn ghost" id="copy">${icon('copy', 's')} Kopie</button><button class="btn ghost" id="exp">${icon('download', 's')} Export</button>` })
    + (unassigned ? noteBox('inbox', 'Im Eingang', 'Diese Konfiguration hat noch keine betreuende Person. „Übernehmen“ macht Sie zur Ansprechperson; der Kunde sieht dann Ihren Namen.') : '')
    + (!c.staffEdit ? noteBox('lock', 'Abgeschlossen', `Status „${esc(c.statusName)}“: Die Konfiguration bleibt so, damit das Angebot nachvollziehbar ist. Für Änderungen eine Kopie anlegen.`) : '')
    + `<div class="detail"><div>
        <section class="card box"><div class="cfg-head">${c.thumb ? `<img src="${esc(c.thumb)}" alt="" style="width:100%;border-radius:12px;background:var(--bg-stage)">` : `<div class="mini-thumb" style="width:220px;height:140px">${icon('cube', 'xl')}</div>`}
          <dl class="kv"><dt>Endproduktnummer</dt><dd class="mono">${esc(c.nummer)}</dd><dt>Typenschlüssel</dt><dd class="mono">${esc(s.numbers?.typeKey || '')}</dd><dt>Menge</dt><dd>${c.quantity} Stück</dd><dt>Netto gesamt</dt><dd><b>${c.summen && c.summen.vollstaendig ? fmtEUR(c.summen.netto, true) : 'auf Anfrage'}</b>${c.summen && c.summen.rabattProzent ? ` <span class="small muted">(inkl. ${String(c.summen.rabattProzent).replace('.', ',')} % Kundenrabatt)</span>` : ''}</dd><dt>SAP</dt><dd>${esc(({ NOT_SYNCED: 'noch nicht übertragen', READY_FOR_SAP: 'bereit für SAP', SYNCED: 'übertragen', SYNC_ERROR: 'Übertragungsfehler' })[c.sap?.status] || '')}${c.sap?.beleg ? ` · Beleg <span class="mono">${esc(c.sap.beleg)}</span>` : ''}</dd>${(s.rows || []).map(x => `<dt>${esc(x.n)}</dt><dd>${esc(x.v)}</dd>`).join('')}</dl></div>
          ${(s.problems || []).length ? `<div class="note err" style="margin-top:14px">${icon('warn')}<span>${s.problems.map(p => esc(p.message)).join('<br>')}</span></div>` : ''}</section>
        <section class="card box"><h2><span class="h-ic">${icon('table')}</span>Stückliste${c.quantity > 1 ? ` für ${c.quantity} Stück` : ''} <span class="small muted">(gespeicherte Belegpositionen)</span></h2><div class="tscroll"><table class="vtable"><thead><tr><th>Pos.</th><th>Artikel</th><th>Bezeichnung</th><th style="text-align:right">Menge</th><th style="text-align:right">Liste</th><th style="text-align:right">Einzel netto</th><th style="text-align:right">Gesamt netto</th></tr></thead><tbody>${(c.positionen || []).map(l => `<tr ${l.ohneArtikel ? 'class="missing"' : ''}><td class="mono">${l.position}</td><td class="mono">${esc(l.artikel || '–')}${l.sapMaterial && l.shopArtikel ? `<br><span class="small muted">Shop ${esc(l.shopArtikel)}</span>` : ''}</td><td>${esc(l.bezeichnung)}${l.ohneArtikel ? '<br><span class="small">Kein Artikel hinterlegt</span>' : ''}${c.quantity > 1 && l.mengeJeStueck !== 1 ? `<br><span class="small muted">${l.mengeJeStueck} je Stück</span>` : ''}</td><td style="text-align:right">${l.menge}</td><td style="text-align:right">${l.listenpreis != null ? fmtEUR(l.listenpreis, true) : 'auf Anfrage'}</td><td style="text-align:right">${l.einzelpreis != null ? fmtEUR(l.einzelpreis, true) : 'auf Anfrage'}</td><td style="text-align:right">${l.gesamtpreis != null ? fmtEUR(l.gesamtpreis, true) : '–'}</td></tr>`).join('')}</tbody>${c.summen && c.summen.vollstaendig ? `<tfoot><tr><td colspan="6">Listenpreise netto</td><td style="text-align:right">${fmtEUR(c.summen.listenpreis, true)}</td></tr>${c.summen.rabatt ? `<tr><td colspan="6">Kundenrabatt ${String(c.summen.rabattProzent).replace('.', ',')} %</td><td style="text-align:right">– ${fmtEUR(c.summen.rabatt, true)}</td></tr>` : ''}<tr><td colspan="6"><b>Summe netto</b></td><td style="text-align:right"><b>${fmtEUR(c.summen.netto, true)}</b></td></tr><tr><td colspan="6">Gesamt brutto</td><td style="text-align:right">${fmtEUR(c.summen.brutto, true)}</td></tr></tfoot>` : ''}</table></div></section>
        <section class="card box"><h2><span class="h-ic">${icon('chat')}</span>Verlauf</h2><div class="timeline" id="tl"></div>
          <div class="field" style="margin-top:16px"><label for="msg">Neue Nachricht</label><textarea id="msg" placeholder="${c.shared ? 'Nachricht an den Kunden – oder als interne Notiz speichern' : 'Interne Notiz (der Kunde sieht diese Konfiguration noch nicht)'}"></textarea></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="note">${icon('lock', 's')} Interne Notiz</button>${c.shared || !c.customerId ? `<button class="btn primary" id="send" ${c.shared ? '' : 'disabled title="Erst an den Kunden senden"'}>${icon('send', 's')} An Kunden senden</button><button class="btn ghost" id="ask" ${c.shared ? '' : 'disabled'}>${icon('chat', 's')} Als Rückfrage senden</button>` : ''}</div></section>
      </div><aside>
        <section class="card box"><h2><span class="h-ic">${icon('users')}</span>Kunde</h2>
          ${c.kunde ? `<p><a href="/intern/kunden/${c.kunde.id}"><b>${esc(c.kunde.firma)}</b></a><br><span class="small muted">${esc(c.kunde.ansprechpartner || '')} · ${esc(c.kunde.email || 'ohne E-Mail')}</span></p>` : kontakt ? `<p class="small">${kontakt}</p><p class="small muted">Anfrage ohne Kundenkonto. Legen Sie einen Kunden an und ordnen Sie ihn zu, um die Konfiguration teilen zu können.</p>` : '<p class="muted">Noch kein Kunde zugeordnet.</p>'}
          ${own && c.staffEdit ? `<div class="field" style="margin-top:12px"><label for="kd">${c.kunde ? 'Anderen Kunden zuordnen' : 'Kunde zuordnen'}</label><select id="kd"><option value="">– wird geladen –</option></select></div>` : ''}
        </section>
        <section class="card box"><h2><span class="h-ic">${icon('eye')}</span>Für den Kunden</h2>
          ${c.shared ? `<p class="small"><span class="badge gruen">freigegeben</span><br>Der Kunde sieht diese Konfiguration im Kundenportal, kann sie ändern (solange der Status es erlaubt) und Nachrichten schreiben.</p>` : `<p class="small muted">Noch nicht freigegeben – der Kunde sieht nichts.</p>`}
          ${own && c.customerId ? `<div style="display:grid;gap:8px;margin-top:10px">${c.shared ? `<button class="btn ghost block" id="unshare">${icon('eyeOff', 's')} Freigabe aufheben</button><button class="btn ghost block" id="share">${icon('link', 's')} Erneut senden / anzeigen</button>` : `<button class="btn primary block" id="share">${icon('send', 's')} An Kunden senden</button>`}</div>` : ''}
        </section>
        <section class="card box"><h2><span class="h-ic">${icon('flag')}</span>Status</h2><div class="status-pick" id="sp">${Object.entries(r.statuses).map(([k, st]) => `<button data-s="${k}" aria-pressed="${k === c.status}" ${own ? '' : 'disabled'}><span>${esc(st.name)}<br><small>${esc(st.hint)}</small></span></button>`).join('')}</div></section>
        <section class="card box"><h2><span class="h-ic">${icon('user')}</span>Betreuung</h2><p>${esc(c.betreuung ? c.betreuung.name : 'noch niemand')}</p></section>
      </aside></div>`;
  paintEvents(r.events);
  // Vorgang aus einer Raumanfrage: Sprung in den Raumplan (Aufstellung, Varianten, Maße)
  if (c.productId === 'spind') api(`/api/raum/zu-vorgang/${encodeURIComponent(c.id)}`).then(x => {
    if (!x.item) return;
    const box = document.createElement('section'); box.className = 'card box'; box.style.marginBottom = '20px';
    box.innerHTML = `<h2>Raumplanung</h2><p class="small">Dieser Vorgang gehört zur Raumplanung <b>„${esc(x.item.name)}“</b> – je Spindart ein Vorgang.</p><a class="btn primary block" href="/raum?projekt=${encodeURIComponent(x.item.id)}">${icon('cube', 's')} Raumplan öffnen</a>`;
    el.querySelector('.detail aside')?.prepend(box);
  }).catch(() => { /* ohne Raumplanung */ });
  // Angefangene Nachricht bleibt erhalten, auch beim Seitenwechsel (nur in diesem Browser-Tab)
  const draftKey = `skl_nachricht_${id}`;
  try { const d = sessionStorage.getItem(draftKey); if (d) $('#msg').value = d; } catch { /* ohne Speicher */ }
  $('#msg').addEventListener('input', () => { try { $('#msg').value ? sessionStorage.setItem(draftKey, $('#msg').value) : sessionStorage.removeItem(draftKey); } catch { /* ohne Speicher */ } });
  const reload = () => detail(el, { id });
  const call = async (fn, msg) => { try { await fn(); if (msg) toast(msg, { kind: 'ok' }); reload(); } catch (e) { fail(e); } };
  $('#take') && ($('#take').onclick = () => call(() => api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/uebernehmen`, { method: 'POST' }), 'Übernommen – Sie sind jetzt die Ansprechperson.'));
  $('#copy').onclick = () => call(async () => { const x = await api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/kopieren`, { method: 'POST' }); go(`/intern/konfigurationen/${encodeURIComponent(x.item.id)}`); }, 'Kopie angelegt.');
  $('#exp').onclick = () => {
    const d = openDialog({ title: 'Exportieren', cls: 'narrow', body: `<div style="display:grid;gap:8px">${[['xlsx', 'table', 'Excel-Stückliste (.xlsx)'], ['csv', 'sap', 'SAP-Upload (.csv)'], ['json', 'file', 'Vollständige Daten (.json)'], ['idoc', 'sap', 'SAP-IDoc ORDERS05 (.xml, Vorlage)']].map(([f, i, n]) => `<button class="btn ghost block" data-fmt="${f}">${icon(i, 's')} ${n}</button>`).join('')}</div><p class="small muted" style="margin-top:12px">Maßgeblich sind die beim Speichern berechneten Preise.</p>` });
    $$('[data-fmt]', d.el).forEach(b => b.onclick = () => download(`/api/konfigurationen/${encodeURIComponent(id)}/export?format=${b.dataset.fmt}`).then(() => d.close()).catch(fail));
  };
  $$('#sp button').forEach(b => b.onclick = () => b.dataset.s !== c.status && call(() => api(`/api/intern/konfigurationen/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: b.dataset.s } }), 'Status geändert.'));
  const post = async (intern, rueckfrage) => {
    const text = $('#msg').value.trim(); if (!text) { toast('Bitte zuerst einen Text eingeben.'); $('#msg').focus(); return; }
    try { const x = await api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/nachricht`, { method: 'POST', body: { text, intern, rueckfrage } }); $('#msg').value = ''; try { sessionStorage.removeItem(draftKey); } catch { /* ohne Speicher */ } paintEvents(x.events); if (rueckfrage) reload(); toast(intern ? 'Notiz gespeichert.' : 'Nachricht gesendet.', { kind: 'ok' }); } catch (e) { fail(e); }
  };
  $('#note').onclick = () => post(true, false);
  $('#send') && ($('#send').onclick = () => post(false, false));
  $('#ask') && ($('#ask').onclick = () => post(false, true));
  $('#unshare') && ($('#unshare').onclick = () => call(() => api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/teilen`, { method: 'POST', body: { teilen: false } }), 'Freigabe aufgehoben – der Kunde sieht die Konfiguration nicht mehr.'));
  $('#share') && ($('#share').onclick = async () => {
    try {
      const x = await api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/teilen`, { method: 'POST', body: { teilen: true } });
      if (x.hinweis) toast(x.hinweis, { ms: 9000 });
      if (x.code) showCode({ gesendet: x.gesendet, title: 'Konfiguration teilen – Einladung', code: x.code, seite: x.seite, email: x.email, days: x.gueltigTage || 14, subject: `Ihre Konfiguration: ${c.title}`,
        text: `Guten Tag, ich habe Ihnen die Konfiguration „${c.title}“ im SCHÄFER Konfigurator freigegeben. Mit diesem Code legen Sie Ihr Passwort fest und sehen die Konfiguration sofort. Sie können sie ändern und mir zurücksenden.` });
      else if (x.link) showLink({ gesendet: x.gesendet, title: 'Konfiguration teilen', link: x.link, email: x.email, days: null, subject: `Ihre Konfiguration: ${c.title}`,
        text: `Guten Tag, ich habe Ihnen die Konfiguration „${c.title}“ freigegeben. Sie finden sie hier (Anmeldung mit Ihrem Kundenkonto):` });
      reload();
    } catch (e) { fail(e); }
  });
  if ($('#kd')) {
    api('/api/intern/kunden?filter=meine').then(k => {
      $('#kd').innerHTML = `<option value="">– bitte wählen –</option>${k.items.map(x => `<option value="${x.id}" ${x.id === c.customerId ? 'selected' : ''}>${esc(x.firma)}${x.ansprechpartner ? ' · ' + esc(x.ansprechpartner) : ''}</option>`).join('')}`;
      $('#kd').onchange = e => e.target.value && call(() => api(`/api/intern/konfigurationen/${encodeURIComponent(id)}`, { method: 'PUT', body: { customerId: e.target.value } }), 'Kunde zugeordnet.');
    }).catch(fail);
  }
}
function paintEvents(events) {
  const kind = e => e.intern ? 'intern' : e.actorKind === 'kunde' ? 'kunde' : '';
  $('#tl').innerHTML = events.slice().reverse().map(e => `<div class="tl ${kind(e)}"><div class="who"><span>${esc(e.actorName)}${e.intern ? ' · <b>intern</b>' : e.actorKind === 'kunde' ? ' · Kunde' : ''}</span><span>${fmtDateTime(e.at)}</span></div>${e.type === 'status' ? `<b>Status:</b> ${esc(e.text)}` : esc(e.text)}</div>`).join('') || '<p class="muted">Noch keine Einträge.</p>';
}
