/* =====================================================================
   Mitarbeiterbereich – Team & Freischaltung (nur Verwaltung)
   ---------------------------------------------------------------------
   Inhalt
     0. Aufbau: Reiter Team · Freischaltung (mit Zahl der wartenden Anfragen) · Rollen & Bereiche, gemerkt in der Adresse (?bereich=)
     1. Wartende Registrierungen: Rolle und Bereich wählen und freischalten oder ablehnen (sperren)
     2. Alle Teammitglieder: Rolle und Bereich (Betriebseinrichtungen / IT Systems / beide) ändern, SAP-Vertriebscode pflegen, sperren/entsperren, Code zum Passwort-Neusetzen, löschen,
        Zwei-Faktor-Zustand sehen und zurücksetzen (Handy verloren; wird protokolliert)
        (Konten, die während eines Einmal-Code-Zugangs beantragt wurden, sind markiert)
     3. Erklärung der Rollen und Bereiche (Verwaltung sieht immer beide Konfiguratoren)
   ===================================================================== */
import { app, pageHead, helpBox, fail, showCode, esc, icon, api, toast, $, $$, area, emptyState, tabsHtml, initTabs, flash } from './app.js';
import { relTime, confirmDialog } from '../ui.js';

export async function render(el) {
  const r = await api('/api/intern/team');
  const waiting = r.items.filter(u => u.status === 'wartet'), rest = r.items.filter(u => u.status !== 'wartet');
  const roleSel = u => `<select class="input" data-role="${u.id}" ${u.id === app.user.id ? 'disabled' : ''}>${Object.entries(r.rollen).map(([k, x]) => `<option value="${k}" ${k === u.role ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  // Bereich: Verwaltung hat immer beide Konfiguratoren – Auswahl dann gesperrt
  const areaSel = u => u.role === 'admin'
    ? `<select class="input" data-area="${u.id}" disabled title="Die Verwaltung sieht immer beide Konfiguratoren"><option>${esc(r.bereiche.beide.name)}</option></select>`
    : `<select class="input" data-area="${u.id}" aria-label="Bereich von ${esc(u.name)}">${Object.entries(r.bereiche).map(([k, x]) => `<option value="${k}" ${k === u.bereich ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  const viaCode = u => u.zugangscode ? ' <a class="badge plain gelb" href="/intern/zugangscodes" title="Während eines Einmal-Code-Zugangs beantragt">über Zugangscode</a>' : '';
  const pending = waiting.map(u => `<div class="row-item req-row"><span><span class="t">${esc(u.name)}</span>${viaCode(u)}<br><span class="s">${esc(u.email)} · beantragt ${relTime(u.createdAt)}</span></span>${roleSel(u)}${areaSel(u)}<span style="display:flex;gap:8px"><button class="btn primary sm" data-ok="${u.id}">${icon('check', 's')} Freischalten</button><button class="btn danger sm" data-no="${u.id}">Ablehnen</button></span></div>`).join('');
  const tfa = u => u.zweiFaktor ? '<span class="badge gruen" title="Zwei-Faktor-Anmeldung eingerichtet">an</span>' : '<span class="badge grau" title="Nur Passwort">aus</span>';
  const actions = u => u.id === app.user.id ? '' : `${u.zweiFaktor ? `<button class="btn icn" data-tfa="${u.id}" title="Zwei-Faktor zurücksetzen (z. B. Handy verloren)" aria-label="Zwei-Faktor von ${esc(u.name)} zurücksetzen">${icon('shield', 's')}</button>` : ''}<button class="btn icn" data-pw="${u.id}" title="Code zum Passwort-Neusetzen senden" aria-label="Passwort-Code für ${esc(u.name)}">${icon('key', 's')}</button><button class="btn icn" data-lock="${u.id}" data-to="${u.status === 'aktiv' ? 'gesperrt' : 'aktiv'}" title="${u.status === 'aktiv' ? 'Konto sperren (sofort abmelden)' : 'Konto entsperren'}" aria-label="${u.status === 'aktiv' ? 'Konto sperren' : 'Konto entsperren'}: ${esc(u.name)}">${icon(u.status === 'aktiv' ? 'lock' : 'ok', 's')}</button><button class="btn icn del" data-del="${u.id}" title="Konto löschen (Papierkorb)" aria-label="Konto von ${esc(u.name)} löschen">${icon('trash', 's')}</button>`;
  const sapField = u => `<input class="input" data-sap="${u.id}" value="${esc(u.sapCode || '')}" maxlength="20" placeholder="z. B. VB-1001" aria-label="SAP-Vertriebscode von ${esc(u.name)}" style="width:120px">`;
  const rows = rest.map(u => `<tr data-user="${u.id}"><td><b>${esc(u.name)}</b>${u.id === app.user.id ? ' <span class="small muted">(Sie)</span>' : ''}${viaCode(u)}<br><span class="small muted">${esc(u.email)}</span></td><td>${roleSel(u)}</td><td>${areaSel(u)}</td><td>${sapField(u)}</td><td>${u.status === 'aktiv' ? '<span class="badge gruen">aktiv</span>' : '<span class="badge rot">gesperrt</span>'}</td><td>${tfa(u)}</td><td class="small">${u.lastLogin ? relTime(u.lastLogin) : 'noch nie'}</td><td><div class="row-acts">${actions(u)}</div></td></tr>`).join('');
  const reiter = [['team', 'Team', 'users'], ['anfragen', 'Freischaltung', 'shield'], ['rollen', 'Rollen & Bereiche', 'info']];
  const erklaert = xs => Object.values(xs).map(x => `<div class="row-item" style="grid-template-columns:1fr"><span><span class="t">${esc(x.name)}</span><br><span class="s">${esc(x.hint)}</span></span></div>`).join('');
  el.innerHTML = pageHead({ title: 'Team & Freischaltung', lead: 'Konten freischalten, Rollen und Zugänge verwalten.' })
    + tabsHtml(reiter)
    + `<div class="tabpanel" data-panel="team" role="tabpanel">${area('users', 'Team', `${rest.length} ${rest.length === 1 ? 'Konto' : 'Konten'} · Änderungen an Rolle, Bereich und SAP-Code werden sofort gespeichert.`,
    `<div class="tscroll"><table class="vtable"><thead><tr><th>Name</th><th>Rolle</th><th title="Für welchen Konfigurator die Person arbeitet">Bereich</th><th title="SAP-Vertriebscode: Vertriebsbeauftragter für die Übergabe von Aufträgen an SAP">SAP-Code</th><th>Status</th><th title="Zwei-Faktor-Anmeldung (Authenticator-App)">2FA</th><th title="Zuletzt angemeldet">Anmeldung</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`, { flat: true })}</div>
    <div class="tabpanel" data-panel="anfragen" role="tabpanel" hidden>${helpBox('Wie kommen neue Personen dazu?', 'Neue Kolleginnen und Kollegen beantragen ihr Konto selbst unter /intern („Konto beantragen“). Hier schalten Sie sie frei und legen Rolle und Bereich fest: Betriebseinrichtungen, IT Systems oder beide Konfiguratoren. Gelöschte Konten liegen im Papierkorb.')}
      ${waiting.length ? area('shield', 'Warten auf Freischaltung', 'Vor dem Freischalten prüfen: Ist die Person wirklich bei SCHÄFER beschäftigt und ist die E-Mail-Adresse ihre dienstliche? Im Zweifel kurz anrufen – freigeschaltete Konten sehen Kundendaten.', pending, { acts: `<span class="badge gelb">${waiting.length} offen</span>` })
    : `<section class="card">${emptyState('ok', 'Keine offenen Anfragen', 'Sobald jemand ein Konto beantragt und die E-Mail-Adresse bestätigt hat, erscheint die Anfrage hier.')}</section>`}</div>
    <div class="tabpanel" data-panel="rollen" role="tabpanel" hidden><div class="pg">${area('shield', 'Rollen', 'Was eine Rolle sehen und ändern darf.', erklaert(r.rollen))}${area('layers', 'Bereiche', 'Für welchen Konfigurator eine Person arbeitet. Die Verwaltung sieht immer beide.', erklaert(r.bereiche))}</div></div>`;
  const leiste = initTabs(el, reiter);
  leiste.count('anfragen', waiting.length);
  // Offene Anfragen zuerst zeigen, solange kein Reiter gewählt wurde
  if (waiting.length && !new URL(location.href).searchParams.get('bereich')) leiste.show('anfragen', false);
  const reload = () => render(el);
  // Nach dem Speichern neu laden und die geänderte Zeile kurz aufleuchten lassen
  const put = async (id, body, msg) => { try { const r = await api(`/api/intern/team/${id}`, { method: 'PUT', body }); toast(r.gesendet ? `${msg} Sie wurde per E-Mail informiert.` : msg, { kind: 'ok' }); await reload(); flash($(`tr[data-user="${CSS.escape(String(id))}"]`, el)); } catch (e) { fail(e); } };
  $$('[data-ok]').forEach(b => b.onclick = () => {
    const area = $(`select[data-area="${b.dataset.ok}"]`);
    put(b.dataset.ok, { status: 'aktiv', role: $(`[data-role="${b.dataset.ok}"]`).value, ...(area && !area.disabled ? { bereich: area.value } : {}) }, 'Freigeschaltet – die Person kann sich jetzt anmelden.');
  });
  $$('[data-no]').forEach(b => b.onclick = async () => { if (await confirmDialog({ title: 'Anfrage ablehnen?', text: 'Das Konto wird gesperrt und kann sich nicht anmelden.', ok: 'Ablehnen', danger: true })) put(b.dataset.no, { status: 'gesperrt' }, 'Abgelehnt.'); });
  $$('[data-lock]').forEach(b => b.onclick = async () => {
    if (b.dataset.to === 'gesperrt' && !(await confirmDialog({ title: 'Konto sperren?', text: 'Die Person wird sofort abgemeldet.', ok: 'Sperren', danger: true }))) return;
    put(b.dataset.lock, { status: b.dataset.to }, b.dataset.to === 'gesperrt' ? 'Gesperrt.' : 'Entsperrt.');
  });
  $$('select[data-role]').forEach(s => { if (rest.some(u => String(u.id) === s.dataset.role)) s.onchange = () => put(s.dataset.role, { role: s.value }, 'Rolle geändert – die Person muss sich neu anmelden.'); });
  $$('select[data-area]').forEach(s => { if (!s.disabled && rest.some(u => String(u.id) === s.dataset.area)) s.onchange = () => put(s.dataset.area, { bereich: s.value }, `Bereich geändert: ${r.bereiche[s.value].name}.`); });
  // Rolle beim Freischalten auf Verwaltung gestellt: Bereich ist dann immer „beide“
  $$('select[data-role]').forEach(s => { if (waiting.some(u => String(u.id) === s.dataset.role)) s.addEventListener('change', () => { const a = $(`select[data-area="${s.dataset.role}"]`); if (a) { a.disabled = s.value === 'admin'; if (a.disabled) a.value = 'beide'; } }); });
  $$('input[data-sap]').forEach(i => i.onchange = () => put(i.dataset.sap, { sapCode: i.value.trim() }, i.value.trim() ? 'SAP-Vertriebscode gespeichert.' : 'SAP-Vertriebscode entfernt.'));
  $$('[data-del]').forEach(b => b.onclick = async () => {
    const u = r.items.find(x => String(x.id) === b.dataset.del);
    if (!(await confirmDialog({ title: 'Konto löschen?', text: `Das Konto von ${esc(u.name)} (${esc(u.email)}) wird entfernt und sofort abgemeldet. Betreute Kunden und Konfigurationen landen im Eingang. Das Konto liegt danach im Papierkorb und lässt sich samt Kundenzuordnung wiederherstellen – zum vorübergehenden Ausschließen besser „Sperren“.`, ok: 'In den Papierkorb', danger: true }))) return;
    try { await api(`/api/intern/team/${u.id}`, { method: 'DELETE' }); toast('Konto gelöscht – liegt im Papierkorb.', { kind: 'ok' }); reload(); } catch (e) { fail(e); }
  });
  $$('[data-tfa]').forEach(b => b.onclick = async () => {
    const u = r.items.find(x => String(x.id) === b.dataset.tfa);
    if (!(await confirmDialog({ title: 'Zwei-Faktor zurücksetzen?', text: `Die Zwei-Faktor-Anmeldung von ${esc(u.name)} wird entfernt, alle Wiederherstellungscodes werden ungültig und die Person wird sofort abgemeldet. Nur tun, wenn Sie sicher sind, dass die Anfrage wirklich von ${esc(u.name)} kommt (z. B. Rückruf). Wird protokolliert.`, ok: 'Zurücksetzen', danger: true }))) return;
    try { await api(`/api/intern/team/${u.id}/zwei-faktor-zuruecksetzen`, { method: 'POST' }); toast('Zurückgesetzt – die Person richtet Zwei-Faktor bei Bedarf neu ein.', { kind: 'ok' }); reload(); } catch (e) { fail(e); }
  });
  $$('[data-pw]').forEach(b => b.onclick = async () => {
    try {
      const u = r.items.find(x => String(x.id) === b.dataset.pw);
      const x = await api(`/api/intern/team/${b.dataset.pw}/passwort-link`, { method: 'POST' });
      showCode({ gesendet: x.gesendet, title: 'Code zum Passwort-Neusetzen', code: x.code, seite: x.seite, email: u.email, days: x.gueltigTage, subject: 'SCHÄFER Konfigurator: Passwort neu setzen', text: 'Mit diesem Code legst du ein neues Passwort für den Mitarbeiterbereich fest:' });
    } catch (e) { fail(e); }
  });
}
