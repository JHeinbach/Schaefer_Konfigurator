/* Anfragen & Vorgänge: Liste mit Filtern, Detail mit Status, Nachrichten, Stückliste und Export */
import { app, can, go, pageHead, helpBox, $, $$, esc, icon, api, toast } from './app.js';
import { fmtEUR, fmtDateTime, relTime, statusBadge, openDialog, download, debounce } from '../ui.js';

export async function render(el) {
  const q = app.params.query;
  const state = { status: q.get('status') || 'offen', produkt: q.get('produkt') || '', suche: q.get('suche') || '', meine: q.get('meine') === '1', page: 0 };
  el.innerHTML = `${pageHead({ title: 'Anfragen & Vorgänge', lead: 'Alle Konfigurationen, die Kunden übermittelt haben oder die Sie für Kunden angelegt haben. Klicken Sie auf eine Zeile, um sie zu öffnen.',
    acts: `<button class="btn ghost" id="xl">${icon('table', 's')} Liste als Excel</button><a class="btn primary" href="/">${icon('plus', 's')} Für Kunden konfigurieren</a>` })}
    <div class="toolbar">
      <div class="search">${icon('search')}<input class="input" id="s" placeholder="Suchen: Vorgang, Kunde, Endproduktnummer …" value="${esc(state.suche)}"></div>
      <select class="input" id="st"><option value="offen">Offen (neu, in Bearbeitung, Rückfrage)</option><option value="alle">Alle</option><option value="uebermittelt">Übermittelt (neu)</option><option value="in_bearbeitung">In Bearbeitung</option><option value="rueckfrage">Rückfrage</option><option value="angebot">Angebot erstellt</option><option value="bestellt">Bestellt</option><option value="abgelehnt">Nicht realisierbar</option><option value="archiviert">Archiviert</option><option value="entwurf">Entwürfe der Kunden</option></select>
      <select class="input" id="pr"><option value="">Alle Produkte</option></select>
      <label class="check"><input type="checkbox" id="me" ${state.meine ? 'checked' : ''}> nur meine</label>
    </div>
    <div id="list"><div style="padding:40px;text-align:center"><span class="spinner"></span></div></div>`;
  $('#st').value = state.status;
  const load = async () => {
    const p = new URLSearchParams({ status: state.status, suche: state.suche, ...(state.produkt ? { produkt: state.produkt } : {}), ...(state.meine ? { meine: '1' } : {}), ...(state.status === 'entwurf' ? { entwuerfe: '1' } : {}) });
    history.replaceState(null, '', '/intern/vorgaenge?' + p);
    const r = await api('/api/intern/konfigurationen?' + p);
    const sel = $('#pr'); if (sel.options.length === 1) { sel.innerHTML += r.products.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join(''); sel.value = state.produkt; }
    const items = r.items;
    $('#list').innerHTML = items.length ? `<div class="table-wrap"><table class="table"><thead><tr><th></th><th>Vorgang</th><th>Status</th><th>Kunde</th><th>Produkt / Titel</th><th>Endproduktnummer</th><th class="r">Menge</th><th class="r">Netto</th><th>Eingang</th><th>Bearbeiter</th></tr></thead><tbody>
      ${items.map(x => `<tr class="click" data-id="${esc(x.id)}"><td><span class="mini-thumb">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : icon('cube')}</span></td><td class="mono"><b>${esc(x.id)}</b></td><td>${statusBadge(x.status, x.statusName)}</td><td>${esc(x.firma || '–')}${x.kundennummer ? `<div class="tiny muted">${esc(x.kundennummer)}</div>` : x.gast ? '<div class="tiny muted">Gastanfrage</div>' : ''}</td><td>${esc(x.productName)}<div class="tiny muted">${esc((x.title || '').slice(0, 70))}</div></td><td class="mono small">${esc(x.nummer || '–')}</td><td class="r">${x.quantity}</td><td class="r num">${esc(fmtEUR(x.net))}</td><td class="small">${esc(relTime(x.submitted_at || x.updated_at))}</td><td class="small">${esc(x.bearbeiter || '–')}</td></tr>`).join('')}
      </tbody></table></div><p class="small muted" style="margin-top:10px">${items.length} Vorgänge</p>` : `<div class="card empty-state">${icon('inbox', 'xl')}<h3>Keine Vorgänge gefunden</h3><p>Ändern Sie die Filter oder die Suche.</p></div>`;
    $$('#list tr[data-id]').forEach(tr => tr.onclick = () => go('/intern/vorgaenge/' + tr.dataset.id));
  };
  $('#s').oninput = debounce(e => { state.suche = e.target.value; load(); }, 300);
  $('#st').onchange = e => { state.status = e.target.value; load(); };
  $('#pr').onchange = e => { state.produkt = e.target.value; load(); };
  $('#me').onchange = e => { state.meine = e.target.checked; load(); };
  $('#xl').onclick = async () => { const p = new URLSearchParams({ status: state.status, suche: state.suche, format: 'xlsx', ...(state.produkt ? { produkt: state.produkt } : {}), ...(state.meine ? { meine: '1' } : {}) }); try { await download('/api/intern/konfigurationen?' + p); } catch (e) { toast(e.message, { kind: 'err' }); } };
  await load();
}

export async function detail(el, { id }) {
  let d = await api('/api/intern/konfigurationen/' + encodeURIComponent(id));
  const paint = () => {
    const c = d.item, s = c.summary || {}, b = s.bom || { lines: [] }, n = s.numbers || {};
    const contact = c.kunde ? `<dl class="kv"><dt>Kundennummer</dt><dd><a href="/intern/kunden/${c.kunde.id}"><b>${esc(c.kunde.kundennummer)}</b></a></dd><dt>Firma</dt><dd>${esc(c.kunde.firma)}</dd><dt>Ansprechpartner</dt><dd>${esc(c.kunde.ansprechpartner || '–')}</dd><dt>E-Mail</dt><dd>${c.kunde.email ? `<a href="mailto:${esc(c.kunde.email)}">${esc(c.kunde.email)}</a>` : '–'}</dd><dt>Telefon</dt><dd>${esc(c.kunde.telefon || '–')}</dd><dt>Rabatt</dt><dd>${esc(c.kunde.rabatt)} %</dd></dl>`
      : c.kontakt ? `<div class="note warn" style="margin-bottom:12px">${icon('user')}<span>Gastanfrage ohne Kundennummer. Legen Sie einen Kunden an oder ordnen Sie einen bestehenden zu.</span></div><dl class="kv"><dt>Name</dt><dd>${esc(c.kontakt.name || '–')}</dd><dt>Unternehmen</dt><dd>${esc(c.kontakt.unternehmen || '–')}</dd><dt>E-Mail</dt><dd>${c.kontakt.email ? `<a href="mailto:${esc(c.kontakt.email)}">${esc(c.kontakt.email)}</a>` : '–'}</dd><dt>Telefon</dt><dd>${esc(c.kontakt.telefon || '–')}</dd><dt>Ort</dt><dd>${esc([c.kontakt.plz, c.kontakt.ort].filter(Boolean).join(' ') || '–')}</dd></dl>
         <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${can('kunden') ? `<button class="btn dark sm" id="mkCust">${icon('plus', 's')} Kunden daraus anlegen</button>` : ''}<button class="btn ghost sm" id="asCust">${icon('link', 's')} Bestehendem Kunden zuordnen</button></div>` : '<p class="muted">Kein Kunde zugeordnet.</p>';
    const events = d.events.map(e => `<div class="tl ${e.public ? (e.actor_kind === 'kunde' || e.actor_kind === 'gast' ? 'kunde' : '') : 'intern'}"><div class="who"><span>${esc(e.actor_name || 'System')}${e.public ? '' : ' · <b>intern</b>'}</span><span>${esc(fmtDateTime(e.at))}</span></div>${e.type === 'status' ? `Status → <b>${esc((d.statuses[e.to_status] || {}).name || e.to_status)}</b>${e.text ? ': ' + esc(e.text) : ''}` : e.type === 'erstellt' ? `Angelegt${e.text ? ': ' + esc(e.text) : ''}` : e.type === 'geaendert' ? 'Konfiguration geändert' : esc(e.text || '')}</div>`).join('');
    el.innerHTML = `${pageHead({ crumbs: '<a href="/intern/vorgaenge">Anfragen &amp; Vorgänge</a> / ' + esc(c.id), title: `${esc(c.title || s.productName)}`, lead: `${esc(s.productName || c.productId)} · Vorgang <b>${esc(c.id)}</b> · ${statusBadge(c.status, c.statusName)}`,
      acts: `${c.productId !== 'it-rack' ? `<a class="btn ghost" href="/konfigurator?p=${encodeURIComponent(c.productId)}&vorgang=${encodeURIComponent(c.id)}" target="_blank">${icon('edit', 's')} Im Konfigurator öffnen</a>` : `<a class="btn ghost" href="/it-racks/" target="_blank">${icon('cube', 's')} Rack-Konfigurator</a>`}<button class="btn dark" id="exp">${icon('download', 's')} Exportieren</button>` })}
      <div class="detail"><div>
        <div class="card box"><h2>Konfiguration</h2>
          <div style="display:grid;grid-template-columns:${c.thumb ? '260px 1fr' : '1fr'};gap:18px;align-items:start">${c.thumb ? `<img src="${esc(c.thumb)}" alt="" style="border-radius:12px;background:var(--bg-stage)">` : ''}
          <dl class="kv"><dt>Endproduktnummer</dt><dd class="mono"><b>${esc(c.nummer || n.endNumber || '–')}</b>${n.isCatalogItem ? ' <span class="badge gruen">Katalogartikel</span>' : ''}</dd><dt>Grundartikel</dt><dd class="mono">${esc(n.base || '–')}</dd><dt>Typenschlüssel</dt><dd class="mono small">${esc(n.typeKey || '–')}</dd><dt>Stückzahl</dt><dd>${c.quantity}</dd><dt>Netto gesamt</dt><dd><b>${esc(b.complete ? fmtEUR(b.net * c.quantity) : 'auf Anfrage (unvollständig)')}</b></dd><dt>Quelle</dt><dd>${esc({ konfigurator: 'Kundenportal', gast: 'Anfrage ohne Konto', mitarbeiter: 'Mitarbeiter', 'it-rack': 'Rack-Konfigurator' }[c.source] || c.source)}</dd><dt>Produktversion</dt><dd>${esc(c.productVersion || '–')}</dd></dl></div>
          ${c.kommentar ? `<div class="note" style="margin-top:16px">${icon('chat')}<span><b>Kommentar des Kunden:</b> ${esc(c.kommentar)}</span></div>` : ''}
          <h3 style="margin:22px 0 10px">Auswahl</h3><table class="table">${(s.rows || []).map(r => `<tr><td class="muted" style="width:40%">${esc(r.n)}</td><td><b>${esc(r.v)}</b></td></tr>`).join('')}</table>
          <h3 style="margin:22px 0 10px">Stückliste</h3><div class="table-wrap"><table class="table"><thead><tr><th>Pos.</th><th>Artikel</th><th>Bezeichnung</th><th class="r">Menge je Stk.</th><th class="r">Einzel</th><th class="r">Gesamt je Stk.</th></tr></thead><tbody>${b.lines.map((l, i) => `<tr><td>${(i + 1) * 10}</td><td class="mono small">${esc(l.sap || l.shop || '–')}${l.sap && l.shop ? `<div class="tiny muted">Shop ${esc(l.shop)}</div>` : ''}</td><td>${esc(l.text)}</td><td class="r">${l.qty}</td><td class="r">${esc(fmtEUR(l.unit))}</td><td class="r">${esc(fmtEUR(l.total))}</td></tr>`).join('')}</tbody></table></div>
        </div>
        <div class="card box" style="margin-top:18px"><h2>Verlauf &amp; Nachrichten</h2><div class="timeline">${events}</div>
          <div class="field" style="margin-top:16px"><label for="msg">Nachricht oder Notiz</label><textarea id="msg" placeholder="Nachricht an den Kunden oder interne Notiz …"></textarea></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${c.customerId ? `<button class="btn primary" id="sendC">${icon('send', 's')} An Kunden senden</button><button class="btn ghost" id="sendQ">${icon('help', 's')} Als Rückfrage senden</button>` : ''}<button class="btn ghost" id="sendI">${icon('lock', 's')} Interne Notiz</button></div>
          ${!c.customerId && c.kontakt && c.kontakt.email ? `<p class="small muted" style="margin-top:8px">Ohne Kundenkonto sieht der Kunde keine Nachrichten. Antworten Sie per E-Mail an <a href="mailto:${esc(c.kontakt.email)}?subject=${encodeURIComponent('Ihre Anfrage ' + c.id)}">${esc(c.kontakt.email)}</a>.</p>` : ''}</div>
      </div>
      <aside style="display:grid;gap:18px;align-content:start">
        <div class="card box"><h2>Status</h2><div class="status-pick">${Object.entries(d.statuses).map(([k, st]) => `<button data-status="${k}" aria-pressed="${c.status === k}"><span>${esc(st.name)}<br><small>${esc(st.hint)}</small></span>${c.status === k ? icon('check', 's') : ''}</button>`).join('')}</div></div>
        <div class="card box"><h2>Zuständig</h2><select class="input" id="assign"><option value="">– niemand –</option>${d.users.map(u => `<option value="${u.id}" ${c.bearbeiterId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
          <button class="btn quiet sm" id="takeMe" style="margin-top:8px">${icon('user', 's')} Mir zuweisen</button></div>
        <div class="card box"><h2>Kunde</h2>${contact}</div>
        <div class="card box"><h2>Interne Notiz</h2><textarea class="input" id="note" placeholder="Nur für Mitarbeiter sichtbar">${esc(c.internNotiz || '')}</textarea><button class="btn quiet sm" id="saveNote" style="margin-top:8px">${icon('save', 's')} Notiz speichern</button></div>
      </aside></div>`;
    bind();
  };
  const update = async body => { d = { ...d, ...(await api('/api/intern/konfigurationen/' + encodeURIComponent(id), { method: 'PUT', body })) }; paint(); };
  const bind = () => {
    $$('[data-status]').forEach(b => b.onclick = async () => {
      const to = b.dataset.status; if (to === d.item.status) return;
      const dl = openDialog({ title: `Status „${esc(d.statuses[to].name)}“ setzen`, cls: 'narrow', body: `<p class="muted">${esc(d.statuses[to].hint)}</p><div class="field" style="margin-top:12px"><label for="stt">Hinweis für den Kunden (optional)</label><textarea id="stt" class="input" placeholder="z. B. Angebotsnummer, Liefertermin"></textarea></div>`, foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ok">Status setzen</button>` });
      dl.$('#ok').onclick = async () => { try { await update({ status: to, statusText: dl.$('#stt').value }); dl.close(); toast('Status geändert.', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'err' }); } };
    });
    $('#assign').onchange = e => update({ bearbeiterId: Number(e.target.value) || null });
    $('#takeMe').onclick = () => update({ bearbeiterId: app.user.id });
    $('#saveNote').onclick = async () => { await update({ internNotiz: $('#note').value }); toast('Notiz gespeichert.', { kind: 'ok' }); };
    const send = async (intern, rueckfrage) => { const t = $('#msg').value.trim(); if (!t) { toast('Bitte zuerst einen Text eingeben.', { kind: 'err' }); return; } d = { ...d, ...(await api(`/api/intern/konfigurationen/${encodeURIComponent(id)}/nachricht`, { method: 'POST', body: { text: t, intern, rueckfrage } })) }; paint(); toast(intern ? 'Notiz gespeichert.' : 'Nachricht gesendet – der Kunde sieht sie im Kundenportal.', { kind: 'ok' }); };
    const sc = $('#sendC'); if (sc) sc.onclick = () => send(false, false);
    const sq = $('#sendQ'); if (sq) sq.onclick = () => send(false, true);
    $('#sendI').onclick = () => send(true, false);
    $('#exp').onclick = () => {
      const dl = openDialog({ title: 'Exportieren', cls: 'narrow', sub: 'Für Angebot, SAP-Auftrag oder Ablage', body: `<div style="display:grid;gap:8px">${[['xlsx', 'table', 'Excel-Stückliste (.xlsx)', 'Übersicht, Stückliste und Merkmale – zum Weiterbearbeiten'], ['csv', 'sap', 'SAP-Upload (.csv)', 'Positionen und Merkmalsbewertung, Semikolon-getrennt'], ['idoc', 'sap', 'SAP IDoc ORDERS05 (.xml)', 'Auftrag/Anfrage mit Variantenkonfiguration (E1CUCFG)'], ['json', 'file', 'Vollständige Daten (.json)', 'Für Schnittstellen und Archiv']].map(([f, i, n, h]) => `<button class="btn ghost" data-fmt="${f}" style="justify-content:flex-start;height:auto;padding:12px 16px;text-align:left">${icon(i, 's')}<span><b>${n}</b><br><span class="small muted" style="font-weight:400">${h}</span></span></button>`).join('')}</div>` });
      $$('[data-fmt]', dl.el).forEach(b => b.onclick = async () => { try { await download(`/api/konfigurationen/${encodeURIComponent(id)}/export?format=${b.dataset.fmt}`); dl.close(); } catch (e) { toast(e.message, { kind: 'err' }); } });
    };
    const mk = $('#mkCust'); if (mk) mk.onclick = () => go(`/intern/kunden/neu?ausVorgang=${encodeURIComponent(id)}`);
    const as = $('#asCust'); if (as) as.onclick = async () => {
      const k = (await api('/api/intern/kunden')).items;
      const dl = openDialog({ title: 'Kunden zuordnen', cls: 'narrow', body: `<div class="field"><label for="ks">Kunde</label><select id="ks" class="input">${k.map(x => `<option value="${x.id}">${esc(x.kundennummer)} · ${esc(x.firma)}</option>`).join('')}</select></div>`, foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ok">Zuordnen</button>` });
      dl.$('#ok').onclick = async () => { await update({ customerId: Number(dl.$('#ks').value) }); dl.close(); toast('Kunde zugeordnet.', { kind: 'ok' }); };
    };
  };
  paint();
}
