/* =====================================================================
   Mitarbeiterbereich – Einmal-Zugangscodes (nur Verwaltung)
   ---------------------------------------------------------------------
   Inhalt
     0. Aufbau: Reiter Codes · Konten · Entwicklerpasswort · Verlauf, gemerkt in der Adresse (?bereich=)
     1. Codes anlegen: für wen, Zugangsdauer (Standard 1 Stunde), einlösbar bis, Anzahl
        → Code und Link werden EINMAL angezeigt (gespeichert ist nur ein Hash)
     2. Liste aller Codes mit Status: offen · Zugang läuft · beendet · widerrufen · verfallen
        Aktionen: widerrufen (beendet auch einen laufenden Zugang), löschen, neuer Code für dieselbe Person
     3. Konten aus Zugangscodes: Kunden- und Mitarbeiterkonten, die während eines
        Code-Zugangs angelegt wurden – öffnen, sperren/entsperren, Code zum Passwort-Neusetzen, löschen
     4. Zugänge mit dem Entwicklerpasswort (letzte 30 Tage): wann, Netzadresse, Gerät, gültig bis; Fehlversuche
   ===================================================================== */
import { pageHead, helpBox, fail, showCode, esc, icon, api, toast, $, $$, area, emptyState, tabsHtml, initTabs } from './app.js';
import { relTime, fmtDateTime, confirmDialog, openDialog } from '../ui.js';

const STATUS = {
  offen: ['blau', 'offen'], aktiv: ['gruen', 'Zugang läuft'], beendet: ['grau', 'genutzt'], widerrufen: ['rot', 'widerrufen'], verfallen: ['grau', 'verfallen'],
};
const REITER = [['codes', 'Codes', 'key'], ['konten', 'Konten', 'users'], ['passwort', 'Entwicklerpasswort', 'shield'], ['verlauf', 'Verlauf', 'clock']];
const badge = s => `<span class="badge ${STATUS[s] ? STATUS[s][0] : 'grau'}">${STATUS[s] ? STATUS[s][1] : esc(s)}</span>`;
const dauer = m => m < 60 ? `${m} Min.` : `${m / 60} Std.`;
const uhr = s => new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const KONTO = {
  kunde: { aktiv: ['gruen', 'Konto aktiv'], eingeladen: ['gelb', 'eingeladen'], gesperrt: ['rot', 'gesperrt'], ohne: ['grau', 'kein Konto'] },
  mitarbeiter: { wartet: ['gelb', 'wartet auf Freischaltung'], aktiv: ['gruen', 'aktiv'], gesperrt: ['rot', 'gesperrt'] },
};
const kontoBadge = k => { const x = (KONTO[k.art] || {})[k.status]; return `<span class="badge ${x ? x[0] : 'grau'}">${x ? x[1] : esc(k.status)}</span>`; };

export async function render(el, params = {}) {
  const r = await api('/api/intern/zugangscodes');
  const reload = () => render(el);
  const offen = r.items.filter(c => c.status === 'offen' || c.status === 'aktiv');
  const rest = r.items.filter(c => !(c.status === 'offen' || c.status === 'aktiv'));

  el.innerHTML = pageHead({ title: 'Zugangscodes', lead: 'Einmal-Zugang zur Vorschau – ohne Entwicklerpasswort.',
    acts: `<button class="btn primary" id="neu">${icon('plus', 's')} Code erstellen</button>` })
    + (r.schutzAktiv ? '' : `<div class="note warn" style="margin-bottom:20px">${icon('warn')}<span>Der Zugangsschutz ist in dieser Umgebung ausgeschaltet – die Seite ist ohnehin für alle offen, Codes werden hier nicht benötigt.</span></div>`)
    + tabsHtml(REITER)
    + `<div class="tabpanel" data-panel="codes" role="tabpanel">${helpBox('Wie funktioniert ein Zugangscode?', 'Code erstellen → Code oder Link weitergeben (z. B. per E-Mail oder Messenger) → die Person öffnet den Link und klickt „Vorschau starten“. Ab diesem Moment läuft die Zeit; unten links sieht sie die Restzeit. Danach ist der Code verbraucht. „Widerrufen“ beendet einen laufenden Zugang sofort (Schnittstellen sofort, bereits geöffnete Seiten spätestens nach Ablauf). Der Code selbst wird nur beim Erstellen angezeigt – geht er verloren, einfach einen neuen erstellen.')}${offen.length ? area('key', 'Offen und laufend', 'Codes, die noch eingelöst werden können, und laufende Zugänge.', table(offen), { flat: true, acts: `<span class="badge blau">${offen.length}</span>` })
    : `<section class="card">${emptyState('key', 'Keine offenen Codes', 'Mit „Code erstellen“ legen Sie einen neuen an.')}</section>`}</div>
    <div class="tabpanel" data-panel="konten" role="tabpanel" hidden>${r.konten.length ? area('users', 'Konten aus Zugangscodes', 'Kunden- und Mitarbeiterkonten, die während eines Code-Zugangs angelegt wurden.', accounts(r.konten, r.items), { flat: true })
    : `<section class="card">${emptyState('users', 'Noch keine Konten', 'Registriert sich jemand während eines Code-Zugangs als Kunde oder beantragt ein Mitarbeiterkonto, erscheint es hier.')}</section>`}</div>
    <div class="tabpanel" data-panel="passwort" role="tabpanel" hidden>${passwordSection(r)}</div>
    <div class="tabpanel" data-panel="verlauf" role="tabpanel" hidden>${rest.length ? area('clock', 'Verlauf', 'Genutzte, widerrufene und verfallene Codes.', table(rest), { flat: true })
    : `<section class="card">${emptyState('clock', 'Noch kein Verlauf', 'Genutzte oder beendete Codes erscheinen hier.')}</section>`}</div>`;
  const leiste = initTabs(el, REITER);
  leiste.count('codes', offen.length); leiste.count('konten', r.konten.length);

  $('#neu').onclick = () => createDialog({ minuten: r.minuten, tage: r.tage, onDone: reload });
  // Aus der Befehlsleiste: „Zugangscode erstellen“ öffnet den Dialog direkt
  if (params.query && params.query.get('neu') === '1') { history.replaceState(null, '', location.pathname); $('#neu').click(); }
  $$('[data-revoke]').forEach(b => b.onclick = async () => {
    const c = r.items.find(x => String(x.id) === b.dataset.revoke);
    if (!(await confirmDialog({ title: c.status === 'aktiv' ? 'Laufenden Zugang beenden?' : 'Code widerrufen?', text: c.status === 'aktiv' ? 'Die Person verliert den Zugang sofort und sieht beim nächsten Klick die Zugangsseite.' : 'Der Code kann danach nicht mehr eingelöst werden.', ok: c.status === 'aktiv' ? 'Zugang beenden' : 'Widerrufen', danger: true }))) return;
    try { await api(`/api/intern/zugangscodes/${c.id}/widerrufen`, { method: 'POST' }); toast(c.status === 'aktiv' ? 'Zugang beendet.' : 'Code widerrufen.', { kind: 'ok' }); reload(); } catch (e) { fail(e); }
  });
  $$('[data-del]').forEach(b => b.onclick = async () => {
    if (!(await confirmDialog({ title: 'Code aus der Liste löschen?', text: 'Ein noch offener Code kann danach nicht mehr eingelöst werden; ein laufender Zugang endet. Der Eintrag liegt danach im Papierkorb.', ok: 'Löschen', danger: true }))) return;
    try { await api(`/api/intern/zugangscodes/${b.dataset.del}`, { method: 'DELETE' }); toast('Gelöscht.', { kind: 'ok' }); reload(); } catch (e) { fail(e); }
  });
  $$('[data-again]').forEach(b => b.onclick = () => {
    const c = r.items.find(x => String(x.id) === b.dataset.again);
    createDialog({ minuten: r.minuten, tage: r.tage, onDone: reload, preset: { label: c.label, minuten: c.minuten } });
  });
  bindAccounts(r.konten, reload);
}

/* ---------- 2. Liste ---------- */
function table(items) {
  return `<div class="tscroll"><table class="vtable"><thead><tr><th>Für</th><th>Code</th><th>Status</th><th>Dauer</th><th>Einlösung</th><th>Konten</th><th></th></tr></thead><tbody>${items.map(c => `<tr>
    <td><b>${esc(c.label || 'ohne Bezeichnung')}</b><br><span class="small muted">erstellt ${relTime(c.erstelltAm)}${c.erstelltVon ? ' von ' + esc(c.erstelltVon) : ''}</span>${c.notiz ? `<br><span class="small muted">${esc(c.notiz)}</span>` : ''}</td>
    <td class="mono small" style="white-space:nowrap">…${esc(c.hint)}</td>
    <td>${badge(c.status)}${c.status === 'aktiv' ? `<br><span class="small muted">bis ${uhr(c.zugangBis)} Uhr</span>` : ''}</td>
    <td class="small">${dauer(c.minuten)}</td>
    <td class="small">${c.eingeloestAm ? `${fmtDateTime(c.eingeloestAm)}<br><span class="muted" title="${esc(c.geraet)}">${esc(c.ip || '')} · ${esc(device(c.geraet))}</span>` : c.status === 'offen' ? `einlösbar bis ${fmtDateTime(c.einloesbarBis)}` : c.widerrufenAm ? `widerrufen ${relTime(c.widerrufenAm)}` : 'nie eingelöst'}</td>
    <td class="small">${c.konten.length ? c.konten.map(k => `${esc(k.name)} <span class="muted">(${k.art === 'kunde' ? 'Kunde' : 'Team'})</span>`).join('<br>') : '–'}</td>
    <td style="white-space:nowrap;text-align:right">${['offen', 'aktiv'].includes(c.status) ? `<button class="btn danger sm" data-revoke="${c.id}">${c.status === 'aktiv' ? 'Zugang beenden' : 'Widerrufen'}</button> ` : ''}<button class="btn ghost sm" data-again="${c.id}" title="Neuen Code für dieselbe Person erstellen">${icon('plus', 's')} Neuer Code</button>${c.konten.length ? '' : ` <button class="btn quiet sm" data-del="${c.id}" aria-label="Löschen" title="Aus der Liste löschen">${icon('x', 's')}</button>`}</td>
  </tr>`).join('')}</tbody></table></div>`;
}
/** Grobe Gerätebeschreibung aus dem User-Agent (nur zur Orientierung) */
function device(ua = '') {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' / ') || 'unbekanntes Gerät';
}

/* ---------- 4. Zugänge mit dem Entwicklerpasswort ---------- */
const PW_ART = { erteilt: ['gruen', 'Zugang erteilt'], fehlversuch: ['rot', 'falsches Passwort'], gesperrt: ['rot', 'gesperrt (zu viele Versuche)'] };
function passwordSection(r) {
  const list = r.passwortZugaenge || [];
  const ok = list.filter(x => x.art === 'erteilt').length, bad = list.length - ok;
  const rows = list.map(x => `<tr><td class="small">${fmtDateTime(x.am)}<br><span class="muted">${relTime(x.am)}</span></td>
    <td><span class="badge ${PW_ART[x.art][0]}">${PW_ART[x.art][1]}</span></td>
    <td class="small mono">${esc(x.ip || '–')}</td>
    <td class="small" title="${esc(x.geraet)}">${esc(device(x.geraet))}</td>
    <td class="small">${x.art === 'erteilt' && x.bis ? (new Date(x.bis) > new Date() ? `bis ${fmtDateTime(x.bis)}` : '<span class="muted">abgelaufen</span>') : '–'}</td></tr>`).join('');
  return area('shield', 'Zugänge mit Entwicklerpasswort', `Letzte 30 Tage. Ein Browser bleibt nach Eingabe des Entwicklerpassworts ${r.passwortTage || 3} Tag${r.passwortTage === 1 ? '' : 'e'} drin, danach wird das Passwort erneut abgefragt.`,
    list.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th>Zeitpunkt</th><th>Ergebnis</th><th>Netzadresse</th><th>Gerät</th><th>Gültig</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState('shield', 'Keine Zugänge', 'In den letzten 30 Tagen hat sich niemand mit dem Entwicklerpasswort angemeldet.'),
    { flat: true, acts: `<span class="badge gruen">${ok} Zugänge</span><span class="badge ${bad ? 'rot' : 'grau'}">${bad} Fehlversuche</span>` })
    + `<div style="margin-top:16px">${helpBox('Was tun bei unbekannten Zugängen?', 'Taucht eine Netzadresse oder ein Gerät auf, das niemandem aus dem Team gehört, das Entwicklerpasswort in Vercel (ZUGANG_PASSWORT) ändern und den Schlüssel ZUGANG_SCHLUESSEL neu setzen – damit sind alle bisherigen Zugänge sofort beendet. Für Gäste besser Einmal-Codes verwenden.')}</div>`;
}

/* ---------- 1. Anlegen ---------- */
function createDialog({ minuten, tage, onDone, preset = {} }) {
  const d = openDialog({ title: 'Einmal-Code erstellen', cls: 'narrow', body: `<form id="cf">
      <div class="field"><label for="c_label">Für wen?</label><input id="c_label" maxlength="120" placeholder="z. B. Max Mustermann, Firma Beispiel" value="${esc(preset.label || '')}"><div class="help">Nur für Ihre Übersicht – die Person sieht das nicht.</div></div>
      <div class="grid2">
        <div class="field"><label for="c_min">Zugang ab Einlösung</label><select id="c_min">${minuten.map(m => `<option value="${m}" ${m === (preset.minuten || 60) ? 'selected' : ''}>${dauer(m)}</option>`).join('')}</select></div>
        <div class="field"><label for="c_tage">Einlösbar innerhalb von</label><select id="c_tage">${tage.map(t => `<option value="${t}" ${t === 7 ? 'selected' : ''}>${t} Tag${t === 1 ? '' : 'en'}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="c_n">Anzahl Codes</label><input id="c_n" type="number" min="1" max="20" value="1" inputmode="numeric"><div class="help">Mehrere Codes z. B. für eine Präsentation vor mehreren Personen – jeder gilt einzeln und einmal.</div></div>
      <div class="field"><label for="c_notiz">Interne Notiz (optional)</label><textarea id="c_notiz" maxlength="1000" rows="2"></textarea></div>
      <div class="note err" id="ce" hidden>${icon('warn')}<span></span></div></form>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="cgo">${icon('key', 's')} Erstellen</button>` });
  d.$('#cgo').onclick = async () => {
    const err = d.$('#ce'); err.hidden = true;
    try {
      const x = await api('/api/intern/zugangscodes', { method: 'POST', body: { label: d.$('#c_label').value, minuten: Number(d.$('#c_min').value), tage: Number(d.$('#c_tage').value), anzahl: Number(d.$('#c_n').value), notiz: d.$('#c_notiz').value } });
      d.close(); onDone(); showCodes(x.codes);
    } catch (e) { err.hidden = false; $('span', err).textContent = e.message + (e.hint ? ' ' + e.hint : ''); }
  };
}
/** Neue Codes einmalig anzeigen: einzeln kopieren, alle kopieren, per E-Mail öffnen */
function showCodes(codes) {
  const c0 = codes[0];
  const msg = c => `Hallo${c.label ? ' ' + c.label.split(',')[0] : ''},\n\nhier ist dein Zugang zur Vorschau des SCHÄFER Konfigurators:\n${c.link}\n\nAuf der Seite „Vorschau starten“ klicken (Code: ${c.code}). Der Zugang gilt danach ${dauer(c.minuten)} und lässt sich nur einmal verwenden – bitte bis ${fmtDateTime(c.einloesbarBis)} einlösen.`;
  const all = codes.map(c => `${c.code}  ${c.link}`).join('\n');
  const d = openDialog({ title: codes.length === 1 ? 'Code erstellt' : `${codes.length} Codes erstellt`, cls: 'narrow',
    body: `<div class="note warn" style="margin-bottom:14px">${icon('warn')}<span>Der Code wird nur jetzt angezeigt. Bitte gleich kopieren oder versenden – gespeichert ist nur eine nicht umkehrbare Prüfsumme.</span></div>
      ${codes.map((c, i) => `<div class="field"><label for="k${i}">${codes.length > 1 ? `Code ${i + 1}` : 'Code'} · ${dauer(c.minuten)} ab Einlösung</label>
        <div style="display:flex;gap:8px"><input id="k${i}" class="mono" value="${esc(c.code)}" readonly style="font-size:1.15rem;letter-spacing:.08em"><button class="btn ghost sm" data-cp="${esc(c.code)}">${icon('copy', 's')}</button></div>
        <div style="display:flex;gap:8px;margin-top:6px"><input class="small" value="${esc(c.link)}" readonly aria-label="Direktlink"><button class="btn ghost sm" data-cp="${esc(c.link)}" title="Link kopieren">${icon('copy', 's')} Link</button></div></div>`).join('')}`,
    foot: `${codes.length > 1 ? `<button class="btn ghost" data-cp="${esc(all)}">${icon('copy', 's')} Alle kopieren</button>` : `<button class="btn ghost" data-cp="${esc(msg(c0))}">${icon('copy', 's')} Nachricht kopieren</button><a class="btn ghost" href="mailto:?subject=${encodeURIComponent('Vorschau SCHÄFER Konfigurator')}&body=${encodeURIComponent(msg(c0))}">${icon('mail', 's')} E-Mail</a>`}<button class="btn primary" data-close>Fertig</button>` });
  $$('[data-cp]', d.el).forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.cp); toast('Kopiert.', { kind: 'ok' }); } catch { toast('Kopieren nicht möglich – bitte den Text markieren und kopieren.'); }
  });
}

/* ---------- 3. Konten aus Zugangscodes ---------- */
function accounts(konten, codes) {
  const codeName = id => { const c = codes.find(x => x.id === id); return c ? (c.label || '…' + c.hint) : '#' + id; };
  return `<div class="tscroll"><table class="vtable"><thead><tr><th>Name</th><th>Art</th><th>Status</th><th>Code</th><th>Angelegt</th><th>Zuletzt</th><th></th></tr></thead><tbody>${konten.map(k => `<tr>
    <td><b>${esc(k.name)}</b>${k.firma && k.firma !== k.name ? `<br><span class="small">${esc(k.firma)}</span>` : ''}<br><span class="small muted">${esc(k.email)}</span></td>
    <td class="small">${k.art === 'kunde' ? `Kunde${k.konfigurationen ? ` · ${k.konfigurationen} Konfiguration${k.konfigurationen === 1 ? '' : 'en'}` : ''}` : 'Mitarbeiterkonto'}</td>
    <td>${kontoBadge(k)}</td>
    <td class="small">${esc(codeName(k.codeId))}</td>
    <td class="small">${relTime(k.angelegt)}</td>
    <td class="small">${k.zuletzt ? relTime(k.zuletzt) : 'noch nie'}</td>
    <td style="white-space:nowrap;text-align:right">
      ${k.art === 'kunde' ? `<a class="btn ghost sm" href="/intern/kunden/${k.id}">Öffnen</a>` : ''}
      ${k.art === 'mitarbeiter' && k.status === 'wartet' ? `<a class="btn ghost sm" href="/intern/team">Freischalten …</a>` : ''}
      <button class="btn ghost sm" data-kpw="${k.art}:${k.id}" title="Code zum Passwort-Neusetzen senden">${icon('key', 's')}</button>
      <button class="btn ${['gesperrt'].includes(k.status) ? 'ghost' : 'danger'} sm" data-klock="${k.art}:${k.id}">${k.status === 'gesperrt' ? 'Entsperren' : 'Sperren'}</button>
      <button class="btn quiet sm" data-kdel="${k.art}:${k.id}" title="Konto löschen" aria-label="Konto löschen">${icon('x', 's')}</button>
    </td></tr>`).join('')}</tbody></table></div>`;
}
function bindAccounts(konten, reload) {
  const find = v => { const [art, id] = v.split(':'); return konten.find(k => k.art === art && String(k.id) === id); };
  $$('[data-klock]').forEach(b => b.onclick = async () => {
    const k = find(b.dataset.klock), lock = k.status !== 'gesperrt';
    if (lock && !(await confirmDialog({ title: 'Konto sperren?', text: `${esc(k.name)} wird sofort abgemeldet und kann sich nicht mehr anmelden. Daten bleiben erhalten.`, ok: 'Sperren', danger: true }))) return;
    try {
      if (k.art === 'kunde') await api(`/api/intern/kunden/${k.id}/sperren`, { method: 'POST', body: { gesperrt: lock } });
      else await api(`/api/intern/team/${k.id}`, { method: 'PUT', body: { status: lock ? 'gesperrt' : 'aktiv' } });
      toast(lock ? 'Gesperrt.' : 'Entsperrt.', { kind: 'ok' }); reload();
    } catch (e) { fail(e); }
  });
  $$('[data-kpw]').forEach(b => b.onclick = async () => {
    const k = find(b.dataset.kpw);
    try {
      const x = k.art === 'kunde' ? await api(`/api/intern/kunden/${k.id}/einladen`, { method: 'POST' }) : await api(`/api/intern/team/${k.id}/passwort-link`, { method: 'POST' });
      showCode({ gesendet: x.gesendet, title: 'Code zum Passwort-Neusetzen', code: x.code, seite: x.seite, email: k.email, days: x.gueltigTage, subject: 'SCHÄFER Konfigurator: Passwort neu setzen', text: 'Mit diesem Code legen Sie ein neues Passwort für den SCHÄFER Konfigurator fest:' });
    } catch (e) { fail(e); }
  });
  $$('[data-kdel]').forEach(b => b.onclick = async () => {
    const k = find(b.dataset.kdel);
    const text = k.art === 'kunde' ? `Das Kundenkonto von ${esc(k.name)}${k.firma ? ` (${esc(k.firma)})` : ''} wird mit allen Kundendaten gelöscht. Konfigurationen bleiben ohne Kundenbezug erhalten. Das lässt sich nicht rückgängig machen.` : `Das Mitarbeiterkonto von ${esc(k.name)} wird gelöscht. Das lässt sich nicht rückgängig machen.`;
    if (!(await confirmDialog({ title: 'Konto endgültig löschen?', text, ok: 'Endgültig löschen', danger: true }))) return;
    try { await api(k.art === 'kunde' ? `/api/intern/kunden/${k.id}` : `/api/intern/team/${k.id}`, { method: 'DELETE' }); toast('Konto gelöscht.', { kind: 'ok' }); reload(); } catch (e) { fail(e); }
  });
}
