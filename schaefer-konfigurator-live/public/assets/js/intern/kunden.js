/* =====================================================================
   Mitarbeiterbereich – Kunden
   ---------------------------------------------------------------------
   Inhalt
     1. Liste: Meine Kunden · Eingang (ohne Betreuung) · Alle (Verwaltung), Suche
     2. Neuer Kunde (Formular mit Erklärungen)
     3. Kunde im Detail: Daten ändern, Kundenkonto (Einladung/Passwort-Link, sperren, löschen durch die Verwaltung),
        Betreuung übernehmen bzw. zuordnen (Verwaltung), Konfigurationen des Kunden
     Liste und Detail aktualisieren sich selbst, wenn jemand anderes etwas ändert (app.liveRefresh)
   ===================================================================== */
import { app, can, go, pageHead, helpBox, noteBox, fail, showLink, esc, icon, api, toast, $, $$ } from './app.js';
import { statusBadge, relTime, fmtEUR, fmtDateTime, errHtml, confirmDialog } from '../ui.js';

const LOGIN = { ohne: ['grau', 'kein Konto'], eingeladen: ['gelb', 'eingeladen'], aktiv: ['gruen', 'Konto aktiv'], gesperrt: ['rot', 'gesperrt'] };
const loginBadge = s => `<span class="badge ${LOGIN[s] ? LOGIN[s][0] : 'grau'}">${LOGIN[s] ? LOGIN[s][1] : esc(s)}</span>`;

/* ---------- 1. Liste ---------- */
export async function render(el, { query }) {
  let filter = query.get('filter') || 'meine', suche = query.get('suche') || '';
  const tabs = [['meine', can('kunden_alle') ? 'Mit Betreuung' : 'Meine Kunden'], ['eingang', 'Eingang (ohne Betreuung)'], ...(can('kunden_alle') ? [['alle', 'Alle']] : [])];
  el.innerHTML = pageHead({ title: 'Kunden', lead: 'Firmen und Ansprechpersonen.', acts: `<a class="btn primary" href="/intern/kunden/neu">${icon('plus', 's')} Neuer Kunde</a>` })
    + helpBox('Kundenkonto', 'Ein Kundenkonto ist optional: Mit Konto sieht der Kunde freigegebene Konfigurationen und kann mitarbeiten. Ohne Konto bleibt alles intern.')
    + `<div class="toolbar"><div class="chipsel" id="tabs">${tabs.map(([k, n]) => `<button data-f="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div><div class="search">${icon('search')}<input class="input" id="q" placeholder="Firma, Name, E-Mail, Ort, Kundennummer" value="${esc(suche)}"></div></div>
    <div class="card" id="list"></div>`;
  const load = async () => {
    const r = await api(`/api/intern/kunden?filter=${filter}&suche=${encodeURIComponent(suche)}`);
    $('#list').innerHTML = r.items.length ? `<table class="vtable" style="margin:0"><thead><tr><th style="padding-left:18px">Firma</th><th>Ansprechperson</th><th>Kundenkonto</th><th>Betreuung</th><th>Konfigurationen</th></tr></thead><tbody>${r.items.map(k => `<tr style="cursor:pointer" data-id="${k.id}"><td style="padding-left:18px"><b>${esc(k.firma)}</b><br><span class="small muted">${esc([k.kundennummer, k.ort].filter(Boolean).join(' · '))}</span></td><td>${esc(k.ansprechpartner)}<br><span class="small muted">${esc(k.email)}</span></td><td>${loginBadge(k.loginStatus)}</td><td>${esc(k.owner || '–')}</td><td>${k.anzahl}</td></tr>`).join('')}</tbody></table>`
      : `<div class="empty-state">${icon('users', 'xl')}<h3>${filter === 'eingang' ? 'Der Eingang ist leer' : 'Noch keine Kunden'}</h3><p>${filter === 'eingang' ? 'Hier erscheinen Kunden, die sich selbst registriert haben und noch niemandem zugeordnet sind.' : 'Legen Sie den ersten Kunden an.'}</p></div>`;
    $$('#list tr[data-id]').forEach(tr => tr.onclick = () => go(`/intern/kunden/${tr.dataset.id}`));
  };
  $$('#tabs button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); history.replaceState(null, '', `?filter=${filter}`); load().catch(fail); });
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { suche = e.target.value.trim(); load().catch(fail); }, 250); };
  await load();
  app.liveRefresh = load;   // neue Kunden/Zuordnungen anderer erscheinen ohne Neuladen
}

/* ---------- 2. Neuer Kunde ---------- */
const FIELDS = [['firma', 'Firma *', 'organization'], ['kundennummer', 'Kundennummer (SAP-Debitor, optional)', 'off', 'Falls schon vorhanden; 3–20 Zeichen, Buchstaben/Ziffern/Bindestrich. Wird für die Übergabe an SAP gebraucht.'],
  ['vorname', 'Vorname der Ansprechperson', 'given-name'], ['nachname', 'Nachname der Ansprechperson', 'family-name'],
  ['email', 'E-Mail der Ansprechperson', 'email', 'Für Einladung und Anmeldung des Kunden. Jede Adresse kann nur zu einem Kunden gehören.'], ['telefon', 'Telefon', 'tel'],
  ['strasse', 'Straße', 'street-address'], ['plz', 'PLZ', 'postal-code'], ['ort', 'Ort', 'address-level2'], ['land', 'Land (ISO-Code, z. B. DE)', 'country', 'Zwei Buchstaben: DE, AT, CH …'],
  ['rabatt', 'Rabatt in % (0–60)', 'off', 'Wird beim Kunden in alle Preise eingerechnet.']];
const formHtml = (k = {}) => `<div class="grid2">${FIELDS.map(([f, l, ac, help]) => `<div class="field"><label for="f_${f}">${l}</label><input id="f_${f}" name="${f}" autocomplete="${ac}" ${f === 'email' ? 'type="email"' : ''} ${f === 'rabatt' ? 'inputmode="decimal"' : ''}${f === 'land' ? ' maxlength="2"' : ''} value="${esc(k[f] ?? (f === 'land' ? 'DE' : ''))}">${help ? `<div class="help">${help}</div>` : ''}</div>`).join('')}</div>
  <div class="field"><label for="f_notiz">Interne Notiz (nur Mitarbeiter)</label><textarea id="f_notiz" name="notiz">${esc(k.notiz || '')}</textarea></div>`;
const readForm = el => Object.fromEntries([...FIELDS.map(f => f[0]), 'notiz'].map(f => [f, $(`#f_${f}`, el).value.trim()]));

export async function create(el) {
  el.innerHTML = pageHead({ title: 'Neuer Kunde', crumbs: '<a href="/intern/kunden">Kunden</a> ›' })
    + `<form class="card pad" id="f" style="max-width:900px">${formHtml()}<div class="note err" id="e" hidden>${icon('warn')}<span></span></div><div class="ed-foot"><a class="btn ghost" href="/intern/kunden">Abbrechen</a><button class="btn primary">Kunde anlegen</button></div></form>`;
  $('#f').onsubmit = async e => {
    e.preventDefault(); const err = $('#e'); err.hidden = true;
    try { const r = await api('/api/intern/kunden', { method: 'POST', body: readForm(el) }); toast(`${r.item.firma} angelegt.`, { kind: 'ok' }); go(`/intern/kunden/${r.item.id}`, { replace: true }); }
    catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); }
  };
}

/* ---------- 3. Detail ---------- */
export async function detail(el, { id }) {
  const r = await api(`/api/intern/kunden/${id}`), k = r.item;
  const mine = can('kunden_alle') || k.ownerId === app.user.id;
  el.innerHTML = pageHead({ title: esc(k.firma), crumbs: '<a href="/intern/kunden">Kunden</a> ›', lead: `${loginBadge(k.loginStatus)} ${k.source === 'selbst' ? '<span class="badge plain grau">selbst registriert</span>' : ''}${k.zugangscode ? ' <a class="badge plain gelb" href="/intern/zugangscodes" title="Während eines Einmal-Code-Zugangs registriert">über Zugangscode</a>' : ''} · angelegt ${fmtDateTime(k.createdAt)}${k.lastLogin ? ` · zuletzt angemeldet ${relTime(k.lastLogin)}` : ''}`,
    acts: mine ? `<a class="btn primary" href="/?kunde=${k.id}" target="_blank" rel="noopener">${icon('plus', 's')} Konfiguration für diesen Kunden</a>` : `<button class="btn primary" id="take">${icon('check', 's')} Betreuung übernehmen</button>` })
    + (mine ? '' : noteBox('users', 'Noch niemandem zugeordnet', 'Dieser Kunde hat sich selbst registriert oder wurde ohne Betreuung angelegt. Mit „Betreuung übernehmen“ wird er Ihr Kunde – dann können Sie ihn bearbeiten und Konfigurationen teilen.'))
    + `<div class="detail"><div>
        <form class="card pad" id="f"><h2 style="margin-bottom:14px">Daten</h2>${formHtml(k)}<div class="note err" id="e" hidden>${icon('warn')}<span></span></div>${mine ? '<div class="ed-foot"><span></span><button class="btn primary">Speichern</button></div>' : ''}</form>
        <section class="card box" style="margin-top:20px"><h2>Konfigurationen (${r.konfigurationen.length})</h2>${r.konfigurationen.map(c => `<a class="row-item" href="/intern/konfigurationen/${encodeURIComponent(c.id)}"><span class="mini-thumb">${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : icon('cube')}</span><span><span class="t">${esc(c.title)}</span><br><span class="s">${esc(c.id)} · ${c.shared ? 'für den Kunden freigegeben' : 'nur intern'} · ${relTime(c.updatedAt)}</span></span><span style="display:grid;gap:4px;justify-items:end">${statusBadge(c.status, c.statusName)}<span class="small muted">${c.net != null ? fmtEUR(c.net) : ''}</span></span></a>`).join('') || '<p class="muted">Noch keine Konfigurationen.</p>'}</section>
      </div><aside>
        <section class="card box"><h2>Kundenkonto</h2>
          <p class="small muted" style="margin-bottom:12px">${{ ohne: 'Der Kunde hat noch kein Konto. Mit einer Einladung legt er sein Passwort selbst fest.', eingeladen: 'Eine Einladung wurde erstellt, aber noch nicht angenommen.', aktiv: 'Der Kunde kann sich mit seiner E-Mail-Adresse anmelden.', gesperrt: 'Das Konto ist gesperrt; der Kunde kann sich nicht anmelden.' }[k.loginStatus] || ''}</p>
          ${mine ? `<div style="display:grid;gap:8px">${k.loginStatus !== 'gesperrt' ? `<button class="btn ghost block" id="inv">${icon('mail', 's')} ${k.loginStatus === 'aktiv' ? 'Link zum Passwort-Neusetzen' : 'Einladungslink erstellen'}</button>` : ''}${k.loginStatus !== 'ohne' ? `<button class="btn ${k.loginStatus === 'gesperrt' ? 'ghost' : 'danger'} block" id="lock">${icon('lock', 's')} ${k.loginStatus === 'gesperrt' ? 'Entsperren' : 'Konto sperren'}</button>` : ''}</div>` : ''}
        </section>
        ${can('kunden_alle') ? `<section class="card box" style="margin-top:20px"><h2>Kunde löschen</h2><p class="small muted" style="margin-bottom:12px">Entfernt den Kunden aus allen Listen; er landet im Papierkorb und kann von der Verwaltung wiederhergestellt werden. Nur möglich, solange es keine Konfigurationen gibt (sonst „Konto sperren“).</p><button class="btn danger block" id="del">${icon('trash', 's')} Kunde löschen</button></section>` : ''}
        <section class="card box" style="margin-top:20px"><h2>Betreuung</h2>${r.team ? `<div class="field"><label for="own">Betreut von</label><select id="own"><option value="">– niemand (Eingang) –</option>${r.team.map(u => `<option value="${u.id}" ${u.id === k.ownerId ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select><div class="help">Nur die Verwaltung kann neu zuordnen. Die betreuende Person sieht Kunde und Konfigurationen.</div></div>` : `<p>${esc(k.owner || 'noch niemand')}</p>`}</section>
      </aside></div>`;
  if (!mine) $$('#f input, #f textarea').forEach(i => i.disabled = true);
  $('#take') && ($('#take').onclick = async () => { try { await api(`/api/intern/kunden/${k.id}/uebernehmen`, { method: 'POST' }); toast('Betreuung übernommen.', { kind: 'ok' }); detail(el, { id }); } catch (e) { fail(e); } });
  // Änderungen anderer erscheinen ohne Neuladen – aber nie, solange hier ungespeicherte Eingaben im Formular stehen
  const formStart = JSON.stringify(readForm(el));
  app.liveRefresh = async () => { if ($('#f') && JSON.stringify(readForm(el)) !== formStart) return; await detail(el, { id }); };
  $('#f').onsubmit = async e => {
    e.preventDefault(); const err = $('#e'); err.hidden = true;
    try { await api(`/api/intern/kunden/${k.id}`, { method: 'PUT', body: readForm(el) }); toast('Gespeichert.', { kind: 'ok' }); detail(el, { id }); }
    catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); }
  };
  $('#inv') && ($('#inv').onclick = async () => {
    try {
      const x = await api(`/api/intern/kunden/${k.id}/einladen`, { method: 'POST' });
      showLink({ title: x.zweck === 'einladung' ? 'Einladung für den Kunden' : 'Link zum Passwort-Neusetzen', link: x.link, email: k.email, days: x.gueltigTage,
        text: x.zweck === 'einladung' ? `Guten Tag ${k.ansprechpartner || ''}, für ${k.firma} ist ein Kundenkonto im SCHÄFER Konfigurator eingerichtet. Über diesen Link legen Sie Ihr Passwort fest:` : 'Über diesen Link können Sie ein neues Passwort für den SCHÄFER Konfigurator festlegen:' });
      if (x.zweck === 'einladung' && k.loginStatus === 'ohne') detail(el, { id });
    } catch (e) { fail(e); }
  });
  $('#lock') && ($('#lock').onclick = async () => {
    const lock = k.loginStatus !== 'gesperrt';
    if (lock && !(await confirmDialog({ title: 'Kundenkonto sperren?', text: 'Der Kunde wird sofort abgemeldet und kann sich nicht mehr anmelden. Seine Konfigurationen bleiben erhalten.', ok: 'Sperren', danger: true }))) return;
    try { await api(`/api/intern/kunden/${k.id}/sperren`, { method: 'POST', body: { gesperrt: lock } }); toast(lock ? 'Konto gesperrt.' : 'Konto entsperrt.', { kind: 'ok' }); detail(el, { id }); } catch (e) { fail(e); }
  });
  $('#del') && ($('#del').onclick = async () => {
    if (!(await confirmDialog({ title: 'Kunde löschen?', text: `${esc(k.firma)}${k.email ? ` (${esc(k.email)})` : ''} wird mit Kundenkonto entfernt und sofort abgemeldet. Er landet im Papierkorb – die Verwaltung kann ihn dort vollständig wiederherstellen. Zum vorübergehenden Ausschließen besser „Konto sperren“.`, ok: 'In den Papierkorb', danger: true }))) return;
    try { await api(`/api/intern/kunden/${k.id}`, { method: 'DELETE' }); toast('Kunde gelöscht – liegt im Papierkorb.', { kind: 'ok' }); go('/intern/kunden', { replace: true }); } catch (e) { fail(e); }
  });
  $('#own') && ($('#own').onchange = async e => { try { await api(`/api/intern/kunden/${k.id}`, { method: 'PUT', body: { ownerId: e.target.value || null } }); toast('Betreuung geändert.', { kind: 'ok' }); } catch (x) { fail(x); } });
}
