/* =====================================================================
   Admin – gemeinsame Hilfen für admin.js und paket.js
   Inhalt
     1. DOM und Text: $, $$, esc, datum
     2. api(): Aufruf von /api/admin/…; Fehler tragen hinweis, code, details
     3. Rückmeldung: toast, meldeFehler, dialog, frage (Ja/Nein), arbeitet (Knopf sperren)
     4. befundeHtml: Prüfergebnis eines Produktpakets als Liste
   ===================================================================== */
// Aufgerufen von: app/admin/admin.js, paket.js, konfiguration.js, teile.js, vorschau.js.
import { esc } from '/gemeinsam/html.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export { esc };
// Datum und Uhrzeit kurz, deutsch (z. B. „17.12.2026, 08:15“)
export const datum = d => new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
/* Admin-Schlüssel dieses Tabs (Antwort der Anmeldung). Nur im sessionStorage: Er gilt für diesen Tab und geht beim Schließen verloren.
   Code aus Produktpaketen läuft unter derselben Adresse, aber in anderen Tabs – dort fehlt der Schlüssel, Admin-Aufrufe scheitern. */
const SCHLUESSEL = 'admin-schluessel';
// Admin-Schlüssel dieses Tabs lesen bzw. setzen ('' = entfernen)
export const schluessel = () => { try { return sessionStorage.getItem(SCHLUESSEL) || ''; } catch { return ''; } };
export const schluesselSetzen = wert => { try { if (wert) sessionStorage.setItem(SCHLUESSEL, wert); else sessionStorage.removeItem(SCHLUESSEL); } catch { /* privates Fenster */ } };
/** Neues Fenster, das zuerst leer ist und später eine Seite (z. B. einen Entwurf mit Produktcode) zeigt. Browser kopieren beim Öffnen den
    sessionStorage – den Schlüssel deshalb kurz herausnehmen; und das neue Fenster bekommt keinen Zugriff zurück auf diesen Tab. */
export function neuesFenster() {
  const s = schluessel(); schluesselSetzen('');
  let f = null; try { f = window.open('', '_blank'); if (f) f.opener = null; } finally { schluesselSetzen(s); }
  return f;
}
/** Aufruf der Schnittstelle; Fehler tragen hinweis, code, details.
 *  X-SKP bei schreibenden Aufrufen: der Server lehnt sie ohne diesen Kopf ab (Schutz gegen fremde Formulare). X-Admin: Schlüssel des Tabs.
 *  code 'zugang': Zugangsseite verlangt erneut das Entwicklerpasswort → neu laden. code 'anmelden': Sitzung abgelaufen.
 *  code 'zweifaktor_noetig': Zwei-Faktor zuerst einrichten. */
export async function api(pfad, { methode = 'GET', daten, roh, antwort = false } = {}) {
  const r = await fetch('/api/admin' + pfad, { method: methode, headers: { ...(methode !== 'GET' ? { 'X-SKP': '1' } : {}), ...(schluessel() ? { 'X-Admin': schluessel() } : {}), ...(daten ? { 'Content-Type': 'application/json' } : {}) }, body: roh ?? (daten ? JSON.stringify(daten) : undefined) });
  if (antwort && r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (d.code === 'zugang') location.reload();
  if (!r.ok) {
    const e = Object.assign(new Error(d.fehler || 'Das hat nicht geklappt.'), { hinweis: d.hinweis || '', code: d.code || '', details: d.details, status: r.status });
    if (d.code === 'anmelden') { schluesselSetzen(''); dispatchEvent(new Event('abgemeldet')); }
    if (d.code === 'zweifaktor_noetig') dispatchEvent(new Event('zweifaktor'));
    throw e;
  }
  return d;
}
// Download-Adresse 60 s gültig halten, dann freigeben
/** Datei von /api/admin/… herunterladen (mit Schlüssel; ein einfacher Link schickt ihn nicht mit) */
export async function herunterladen(pfad) {
  const r = await api(pfad, { antwort: true }), name = /filename\*=UTF-8''([^;]+)/.exec(r.headers.get('content-disposition') || '')?.[1];
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name ? decodeURIComponent(name) : 'download';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
// Meldung 3500 ms, Fehler 8000 ms; bei offenem Dialog im Dialog statt dahinter
export function toast(text, fehler = false) { const t = document.createElement('div'); t.className = 'toast' + (fehler ? ' fehler' : ''); t.textContent = text; const offen = $$('dialog[open]').at(-1);
  let ziel = offen?.querySelector('.dialogmeldungen');
  if (offen && !ziel) { ziel = document.createElement('div'); ziel.className = 'dialogmeldungen'; ziel.setAttribute('role','status'); offen.prepend(ziel); }
  (ziel || $('#toasts')).append(t); setTimeout(() => t.remove(), fehler ? 8000 : 3500); }
// Fehler eines api()-Aufrufs als Meldung (Text und Hinweis)
export const meldeFehler = e => toast([e.message, e.hinweis].filter(Boolean).join(' '), true);
// Modaler Dialog aus HTML; wird beim Schließen entfernt
/** @returns {HTMLDialogElement} */
export function dialog(html, klasse = '') { const d = document.createElement('dialog'); d.className = klasse; d.innerHTML = html; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) d.close(); }); d.showModal(); return d; }
// Ja/Nein-Abfrage als Promise<boolean>; gefahr = roter Knopf
export const frage = (titel, text, knopf, gefahr = false) => new Promise(ok => { const d = dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="knoepfe"><button class="btn" type="button" data-zu>Abbrechen</button><button class="btn voll${gefahr ? ' gefahr' : ''}" type="button" data-ja>${esc(knopf)}</button></div>`); let ja = false; $('[data-ja]', d).onclick = () => { ja = true; d.close(); }; d.addEventListener('close', () => ok(ja)); });
/** Knopf während einer Aktion sperren */
export async function arbeitet(knopf, fn) { if (knopf.disabled) return; knopf.disabled = true; try { return await fn(); } catch (e) { meldeFehler(e); } finally { knopf.disabled = false; } }
// Liste der Befunde einer Paketprüfung (gemeinsam/paket.js) als HTML
export const befundeHtml = l => l.length ? `<ul class="befunde">${l.map(b => `<li class="${b.art}"><b>${b.art === 'fehler' ? 'Fehler' : 'Hinweis'}</b><span>${b.datei ? `<code>${esc(b.datei)}</code> ` : ''}${esc(b.text)}</span></li>`).join('')}</ul>` : '';
