/* Kunden: Liste, Anlegen (mit Zugangscode), Detail mit Konfigurationen, Zugang zurücksetzen */
import { app, go, pageHead, helpBox, $, $$, esc, icon, api, toast } from './app.js';
import { fmtEUR, fmtDate, relTime, statusBadge, openDialog, confirmDialog, debounce } from '../ui.js';

export async function render(el) {
  el.innerHTML = `${pageHead({ title: 'Kunden', lead: 'Kunden mit Zugang zum Kundenportal. Kunden melden sich mit ihrer Kundennummer an und sehen ihre Konfigurationen und Ihre Nachrichten.', acts: `<a class="btn primary" href="/intern/kunden/neu">${icon('plus', 's')} Neuen Kunden anlegen</a>` })}
    <div class="toolbar"><div class="search">${icon('search')}<input class="input" id="s" placeholder="Kundennummer, Firma, Ansprechpartner, Ort …"></div></div><div id="list"></div>`;
  const load = async (s = '') => {
    const r = await api('/api/intern/kunden?suche=' + encodeURIComponent(s));
    $('#list').innerHTML = r.items.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Kundennummer</th><th>Firma</th><th>Ansprechpartner</th><th>Ort</th><th class="r">Rabatt</th><th class="r">Konfigurationen</th><th>Letzte Aktivität</th><th>Zugang</th></tr></thead><tbody>
      ${r.items.map(k => `<tr class="click" data-id="${k.id}"><td class="mono"><b>${esc(k.kundennummer)}</b></td><td>${esc(k.firma)}</td><td>${esc(k.ansprechpartner || '–')}</td><td>${esc([k.plz, k.ort].filter(Boolean).join(' ') || '–')}</td><td class="r">${esc(k.rabatt)} %</td><td class="r">${k.anzahl || 0}</td><td class="small">${esc(k.lastLogin ? 'Anmeldung ' + relTime(k.lastLogin) : k.letzte ? relTime(k.letzte) : '–')}</td><td>${k.active ? (k.mustChange ? '<span class="badge gelb">Zugangscode noch nicht benutzt</span>' : '<span class="badge gruen">aktiv</span>') : '<span class="badge grau">gesperrt</span>'}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="card empty-state">${icon('users', 'xl')}<h3>Keine Kunden gefunden</h3><p>Legen Sie einen Kunden an oder ändern Sie die Suche.</p></div>`;
    $$('#list tr[data-id]').forEach(tr => tr.onclick = () => go('/intern/kunden/' + tr.dataset.id));
  };
  $('#s').oninput = debounce(e => load(e.target.value), 250);
  await load();
}

const FIELDS = [
  ['kundennummer', 'Kundennummer (aus SAP) *', 'text', 'z. B. 100234'], ['firma', 'Firma *', 'text', ''], ['ansprechpartner', 'Ansprechpartner', 'text', ''],
  ['email', 'E-Mail', 'email', ''], ['telefon', 'Telefon', 'tel', ''], ['strasse', 'Straße', 'text', ''], ['plz', 'PLZ', 'text', ''], ['ort', 'Ort', 'text', ''],
  ['rabatt', 'Rabatt in % (wird im Konfigurator eingerechnet)', 'number', '0'], ['preisgruppe', 'Preisgruppe (SAP, zur Information)', 'text', ''], ['notiz', 'Interne Notiz', 'textarea', ''],
];
function form(k = {}, { create = false } = {}) {
  return `<div class="grid2">${FIELDS.map(([f, l, t, ph]) => (f === 'kundennummer' && !create) ? '' : `<div class="field" ${t === 'textarea' ? 'style="grid-column:1/-1"' : ''}><label for="f_${f}">${l}</label>${t === 'textarea' ? `<textarea id="f_${f}">${esc(k[f] || '')}</textarea>` : `<input id="f_${f}" type="${t}" value="${esc(k[f] ?? '')}" placeholder="${esc(ph)}" ${t === 'number' ? 'min="0" max="60" step="0.5"' : ''}>`}</div>`).join('')}</div>`;
}
const readForm = el => Object.fromEntries(FIELDS.map(([f]) => [f, $('#f_' + f, el) ? $('#f_' + f, el).value.trim() : undefined]).filter(([, v]) => v !== undefined));

export async function create(el) {
  const aus = app.params.query.get('ausVorgang');
  let pre = {};
  if (aus) { try { const v = (await api('/api/intern/konfigurationen/' + encodeURIComponent(aus))).item; const k = v.kontakt || {}; pre = { firma: k.unternehmen || k.name || '', ansprechpartner: k.name || '', email: k.email || '', telefon: k.telefon || '', plz: k.plz || '', ort: k.ort || '' }; } catch { /* egal */ } }
  el.innerHTML = `${pageHead({ crumbs: '<a href="/intern/kunden">Kunden</a> / Neu', title: 'Neuen Kunden anlegen', lead: 'Tragen Sie die Kundennummer aus SAP ein. Nach dem Speichern erhalten Sie einen Zugangscode, den Sie dem Kunden mitteilen (Telefon oder E-Mail).' })}
    ${aus ? helpBox('Aus Anfrage ' + esc(aus), 'Die Kontaktdaten der Gastanfrage sind bereits eingetragen. Die Anfrage wird dem neuen Kunden automatisch zugeordnet.') : ''}
    <div class="card box" style="max-width:900px">${form(pre, { create: true })}
      <div class="note err" id="err" hidden>${icon('warn')}<span></span></div>
      <div style="display:flex;gap:10px;margin-top:8px"><a class="btn ghost" href="/intern/kunden">Abbrechen</a><button class="btn primary lg" id="save">${icon('save', 's')} Kunden anlegen</button></div></div>`;
  $('#save').onclick = async () => {
    const err = $('#err'); err.hidden = true;
    try {
      const r = await api('/api/intern/kunden', { method: 'POST', body: { ...readForm(el), ausVorgang: aus || undefined } });
      showCode(r.item, r.zugangscode, true);
    } catch (e) { err.hidden = false; $('span', err).textContent = e.message; }
  };
}
function showCode(k, code, isNew) {
  const text = `Ihr Zugang zum SCHÄFER Konfigurator\n\nAdresse: ${location.origin}/portal\nKundennummer: ${k.kundennummer}\nZugangscode: ${code}\n\nBei der ersten Anmeldung legen Sie ein eigenes Passwort fest.`;
  const d = openDialog({ title: isNew ? 'Kunde angelegt' : 'Neuer Zugangscode', dismissable: false, body: `<p>Teilen Sie dem Kunden diese Angaben mit. <b>Der Zugangscode wird nur jetzt angezeigt.</b></p>
      <dl class="kv" style="margin:16px 0"><dt>Adresse</dt><dd>${esc(location.origin)}/portal</dd><dt>Kundennummer</dt><dd class="mono"><b>${esc(k.kundennummer)}</b></dd></dl>
      <div class="codebox">${esc(code)}</div><p class="small muted" style="margin-top:10px">Bei der ersten Anmeldung muss der Kunde ein eigenes Passwort festlegen.</p>`,
    foot: `<button class="btn ghost" id="cp">${icon('copy', 's')} Text kopieren</button>${k.email ? `<a class="btn ghost" href="mailto:${esc(k.email)}?subject=${encodeURIComponent('Ihr Zugang zum SCHÄFER Konfigurator')}&body=${encodeURIComponent(text)}">${icon('mail', 's')} E-Mail vorbereiten</a>` : ''}<button class="btn primary" id="ok">Fertig</button>` });
  d.$('#cp').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('In die Zwischenablage kopiert.', { kind: 'ok' }); } catch { toast('Kopieren nicht möglich – bitte abschreiben.', { kind: 'err' }); } };
  d.$('#ok').onclick = () => { d.close(); go('/intern/kunden/' + k.id, { replace: true }); };
}

export async function detail(el, { id }) {
  const d = await api('/api/intern/kunden/' + id);
  const k = d.item;
  el.innerHTML = `${pageHead({ crumbs: '<a href="/intern/kunden">Kunden</a> / ' + esc(k.kundennummer), title: esc(k.firma), lead: `Kundennummer <b class="mono">${esc(k.kundennummer)}</b> · ${k.active ? (k.mustChange ? 'Zugangscode noch nicht benutzt' : 'Zugang aktiv') : 'Zugang gesperrt'}${k.lastLogin ? ' · zuletzt angemeldet ' + esc(relTime(k.lastLogin)) : ''}`,
    acts: `<button class="btn ghost" id="code">${icon('key', 's')} Neuen Zugangscode erzeugen</button><button class="btn ghost" id="lock">${icon('lock', 's')} ${k.active ? 'Zugang sperren' : 'Zugang entsperren'}</button>` })}
    <div class="detail"><div>
      <div class="card box"><h2>Konfigurationen des Kunden</h2>${d.konfigurationen.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Vorgang</th><th>Status</th><th>Produkt / Titel</th><th>Endproduktnummer</th><th class="r">Netto</th><th>Geändert</th></tr></thead><tbody>${d.konfigurationen.map(x => `<tr class="click" data-v="${esc(x.id)}"><td class="mono">${esc(x.id)}</td><td>${statusBadge(x.status, x.statusName)}</td><td>${esc(x.productName)}<div class="tiny muted">${esc(x.title || '')}</div></td><td class="mono small">${esc(x.nummer || '–')}</td><td class="r">${esc(fmtEUR(x.net))}</td><td class="small">${esc(relTime(x.updated_at))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Noch keine Konfigurationen.</p>'}</div>
    </div><aside><div class="card box"><h2>Stammdaten</h2>${form(k)}
      <div class="field"><label for="f_betreuer">Betreuer bei SCHÄFER</label><select id="f_betreuer" class="input"><option value="">–</option>${d.users.map(u => `<option value="${u.id}" ${k.betreuerId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>
      <button class="btn primary" id="save">${icon('save', 's')} Änderungen speichern</button></div></aside></div>`;
  $$('tr[data-v]').forEach(tr => tr.onclick = () => go('/intern/vorgaenge/' + tr.dataset.v));
  $('#save').onclick = async () => { try { await api('/api/intern/kunden/' + id, { method: 'PUT', body: { ...readForm(el), betreuerId: Number($('#f_betreuer').value) || null } }); toast('Gespeichert.', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'err' }); } };
  $('#code').onclick = async () => { if (!(await confirmDialog({ title: 'Neuen Zugangscode erzeugen?', text: 'Das bisherige Passwort des Kunden wird ungültig und alle Anmeldungen werden beendet. Der Kunde muss danach ein neues Passwort festlegen.', ok: 'Neuen Code erzeugen' }))) return; const r = await api(`/api/intern/kunden/${id}/zugangscode`, { method: 'POST' }); showCode(k, r.zugangscode, false); };
  $('#lock').onclick = async () => { await api('/api/intern/kunden/' + id, { method: 'PUT', body: { active: !k.active } }); toast(k.active ? 'Zugang gesperrt.' : 'Zugang entsperrt.', { kind: 'ok' }); detail(el, { id }); };
}
