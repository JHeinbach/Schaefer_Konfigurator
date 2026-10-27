/* =====================================================================
   Mitarbeiterbereich – Zwei-Faktor-Anmeldung (TOTP, Authenticator-App)
   ---------------------------------------------------------------------
   Inhalt
     1. Bausteine: Code-Eingabe, QR-Code mit Geheimnis, Wiederherstellungscodes (kopieren, als Datei sichern)
     2. Einrichten: QR-Code anzeigen → ersten Code bestätigen → Wiederherstellungscodes zeigen
        (bei der Anmeldung, wenn Pflicht, und im Mitarbeiterbereich)
     3. Eigenes Konto verwalten (Dialog „Zwei-Faktor“): Zustand, einrichten, neue Codes, abschalten

   Der QR-Code kommt fertig als SVG vom Server (/api/…/einrichten) – kein externer Dienst.
   Wiederherstellungscodes zeigt der Server genau einmal; gespeichert sind dort nur Hashes.
   ===================================================================== */
import { $, esc, icon, api, toast, openDialog, errHtml, errText } from '../ui.js';

/* ---------------------------------------------------------------------
   1. Bausteine
   --------------------------------------------------------------------- */
export const codeField = (id = 'code', label = 'Code aus der Authenticator-App') =>
  `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" class="input mono" inputmode="numeric" autocomplete="one-time-code" maxlength="12" spellcheck="false" autocapitalize="off" required></div>`;
const qrBlock = s => `<div class="tfa-setup"><div class="tfa-qr">${s.qr}</div><div>
    <ol class="tfa-steps"><li>Authenticator-App auf dem Diensthandy öffnen (z. B. Microsoft Authenticator, Google Authenticator, 1Password).</li>
    <li>„Konto hinzufügen“ → QR-Code scannen.</li><li>Den 6-stelligen Code unten eingeben.</li></ol>
    <details class="small"><summary>QR-Code lässt sich nicht scannen?</summary><p class="muted" style="margin:8px 0 4px">Schlüssel von Hand eingeben (zeitbasiert, 6 Ziffern):</p>
      <div class="codebox" style="font-size:1rem">${esc(s.geheimnis)}</div><p class="tiny muted" style="margin-top:6px">Konto: ${esc(s.konto)} · Aussteller: ${esc(s.aussteller)}</p></details></div></div>`;
/** Wiederherstellungscodes anzeigen – mit Kopieren und Datei-Download */
export function codesBlock(codes) {
  return `<div class="note warn">${icon('warn')}<span><b>Jetzt sicher ablegen.</b> Diese ${codes.length} Codes werden nur dieses eine Mal angezeigt. Jeder Code ersetzt einmal die App – z. B. wenn das Handy verloren geht.</span></div>
    <ol class="tfa-codes mono">${codes.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-tfa-copy>${icon('copy', 's')} Kopieren</button><button type="button" class="btn ghost sm" data-tfa-save>${icon('download', 's')} Als Datei sichern</button></div>
    <label class="check" style="margin-top:14px;display:flex;gap:8px;align-items:center"><input type="checkbox" data-tfa-ack> Ich habe die Codes sicher abgelegt (z. B. Passwortmanager).</label>`;
}
/** Kopieren/Sichern verdrahten; „Weiter“-Knopf erst nach Bestätigung freigeben */
export function wireCodes(root, codes, nextBtn) {
  const text = `SCHÄFER Konfigurator – Wiederherstellungscodes (Zwei-Faktor)\nErstellt: ${new Date().toLocaleString('de-DE')}\nJeder Code gilt genau einmal.\n\n${codes.join('\n')}\n`;
  root.querySelector('[data-tfa-copy]').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Codes kopiert.', { kind: 'ok' }); } catch { toast('Bitte die Codes markieren und kopieren.'); } };
  root.querySelector('[data-tfa-save]').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = 'schaefer-wiederherstellungscodes.txt';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  if (nextBtn) { nextBtn.disabled = true; root.querySelector('[data-tfa-ack]').onchange = e => { nextBtn.disabled = !e.target.checked; }; }
}

/* ---------------------------------------------------------------------
   2. Einrichten
   --------------------------------------------------------------------- */
/**
 * Einrichtung in einem Container ablaufen lassen.
 * @param {HTMLElement} el
 * @param {{ start: string, confirm: string, onCodes: (codes: string[], result: object) => void }} urls
 */
export async function runSetup(el, { start, confirm, onCodes }) {
  el.innerHTML = '<div style="padding:30px;display:grid;place-items:center"><span class="spinner"></span></div>';
  let s;
  try { s = await api(start, { method: 'POST' }); }
  catch (e) { el.innerHTML = `<div class="note err">${icon('warn')}<span>${errHtml(e)}</span></div>`; return; }
  el.innerHTML = `${qrBlock(s)}<form id="tfaF" novalidate style="margin-top:16px">${codeField('tfaC', 'Code aus der App (6 Ziffern)')}
    <div class="note err" id="tfaE" hidden>${icon('warn')}<span></span></div>
    <button class="btn primary block">${icon('check', 's')} Bestätigen und einrichten</button></form>`;
  $('#tfaC', el).focus();
  $('#tfaF', el).onsubmit = async ev => {
    ev.preventDefault(); const err = $('#tfaE', el); err.hidden = true;
    const btn = $('#tfaF button', el); btn.disabled = true;
    try { const r = await api(confirm, { method: 'POST', body: { code: $('#tfaC', el).value } }); onCodes(r.codes, r); }
    catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); btn.disabled = false; $('#tfaC', el).select(); }
  };
}

/* ---------------------------------------------------------------------
   3. Eigenes Konto verwalten
   --------------------------------------------------------------------- */
export async function openTwoFactorDialog() {
  let st;
  try { st = await api('/api/auth/zwei-faktor'); } catch (e) { toast(errText(e), { kind: 'err', ms: 9000 }); return; }
  const d = openDialog({ title: 'Zwei-Faktor-Anmeldung', sub: 'Zusätzlich zum Passwort ein Code aus der Authenticator-App.', body: '<div id="tfaBody"></div>' });
  const body = d.$('#tfaBody');
  const showCodes = (codes, msg) => {
    body.innerHTML = `<div class="note ok" style="margin-bottom:12px">${icon('ok')}<span>${esc(msg)}</span></div>${codesBlock(codes)}<button class="btn primary block" style="margin-top:14px" id="tfaDone">Fertig</button>`;
    wireCodes(body, codes, $('#tfaDone', body)); $('#tfaDone', body).onclick = () => d.close();
  };
  if (!st.aktiv) {
    body.innerHTML = `${st.pflicht ? `<div class="note warn" style="margin-bottom:12px">${icon('warn')}<span>Für Ihre Rolle ist die Zwei-Faktor-Anmeldung Pflicht.</span></div>` : ''}
      <p>Schützt Ihr Konto, auch wenn jemand Ihr Passwort kennt. Sie brauchen eine Authenticator-App auf dem Handy.</p>
      ${st.verfuegbar ? `<button class="btn primary block" style="margin-top:14px" id="tfaGo">${icon('shield', 's')} Jetzt einrichten</button>` : `<div class="note err" style="margin-top:12px">${icon('warn')}<span>Auf dem Server ist noch kein Schlüssel hinterlegt (TOTP_SCHLUESSEL). Bitte die Verwaltung informieren.</span></div>`}`;
    const go = $('#tfaGo', body);
    if (go) go.onclick = () => runSetup(body, { start: '/api/auth/zwei-faktor/einrichten', confirm: '/api/auth/zwei-faktor/bestaetigen', onCodes: codes => showCodes(codes, 'Zwei-Faktor ist eingerichtet. Andere Geräte wurden abgemeldet.') });
    return;
  }
  body.innerHTML = `<div class="note ok">${icon('ok')}<span>Eingerichtet seit ${esc(new Date(st.seit).toLocaleDateString('de-DE'))}. Noch <b>${st.restCodes}</b> unbenutzte Wiederherstellungscodes.</span></div>
    ${st.restCodes <= 3 ? `<div class="note warn" style="margin-top:10px">${icon('warn')}<span>Nur noch wenige Wiederherstellungscodes – bitte neue erzeugen.</span></div>` : ''}
    <form id="tfaA" novalidate style="margin-top:16px">${codeField('tfaC2', 'Aktueller Code aus der App')}
      ${st.pflicht ? '' : '<div class="field"><label for="tfaP">Passwort (nur zum Abschalten)</label><input id="tfaP" type="password" autocomplete="current-password"></div>'}
      <div class="note err" id="tfaE2" hidden>${icon('warn')}<span></span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary" id="tfaNew">${icon('rotate', 's')} Neue Wiederherstellungscodes</button>
      ${st.pflicht ? '' : `<button type="button" class="btn danger" id="tfaOff">Abschalten</button>`}</div>
      ${st.pflicht ? '<p class="small muted" style="margin-top:12px">Neues Handy? Die Verwaltung setzt die Zwei-Faktor-Anmeldung zurück; danach richten Sie sie bei der nächsten Anmeldung neu ein.</p>' : ''}</form>`;
  const err = $('#tfaE2', body);
  const call = async (url, payload, after) => {
    err.hidden = true;
    try { const r = await api(url, { method: 'POST', body: payload }); after(r); }
    catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); }
  };
  $('#tfaNew', body).onclick = () => call('/api/auth/zwei-faktor/codes', { code: $('#tfaC2', body).value }, r => showCodes(r.codes, 'Neue Codes erzeugt – die bisherigen gelten nicht mehr.'));
  const off = $('#tfaOff', body);
  if (off) off.onclick = () => call('/api/auth/zwei-faktor/aus', { code: $('#tfaC2', body).value, passwort: $('#tfaP', body).value }, () => { toast('Zwei-Faktor-Anmeldung abgeschaltet.', { kind: 'ok' }); d.close(); });
}
