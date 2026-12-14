/* =====================================================================
   Admin – gemeinsame Hilfen für admin.js und paket.js
   Inhalt
     1. DOM und Text: $, $$, esc, datum
     2. api(): Aufruf von /api/admin/…; Fehler tragen hinweis, code, details
     3. Rückmeldung: toast, meldeFehler, dialog, frage (Ja/Nein), arbeitet (Knopf sperren)
     4. befundeHtml: Prüfergebnis eines Produktpakets als Liste
   ===================================================================== */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const datum = d => new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
/** Aufruf der Schnittstelle; Fehler tragen hinweis, code, details.
 *  X-SKP bei schreibenden Aufrufen: der Server lehnt sie ohne diesen Kopf ab (Schutz gegen fremde Formulare).
 *  code 'zugang': Zugangsseite verlangt erneut das Entwicklerpasswort → neu laden. code 'anmelden': Sitzung abgelaufen. */
export async function api(pfad, { methode = 'GET', daten, roh } = {}) {
  const r = await fetch('/api/admin' + pfad, { method: methode, headers: { ...(methode !== 'GET' ? { 'X-SKP': '1' } : {}), ...(daten ? { 'Content-Type': 'application/json' } : {}) }, body: roh ?? (daten ? JSON.stringify(daten) : undefined) });
  const d = await r.json().catch(() => ({}));
  if (d.code === 'zugang') location.reload();
  if (!r.ok) { const e = Object.assign(new Error(d.fehler || 'Das hat nicht geklappt.'), { hinweis: d.hinweis || '', code: d.code || '', details: d.details, status: r.status }); if (d.code === 'anmelden') dispatchEvent(new Event('abgemeldet')); throw e; }
  return d;
}
export function toast(text, fehler = false) { const t = document.createElement('div'); t.className = 'toast' + (fehler ? ' fehler' : ''); t.textContent = text; const offen = $$('dialog[open]').at(-1);
  let ziel = offen?.querySelector('.dialogmeldungen');
  if (offen && !ziel) { ziel = document.createElement('div'); ziel.className = 'dialogmeldungen'; ziel.setAttribute('role','status'); offen.prepend(ziel); }
  (ziel || $('#toasts')).append(t); setTimeout(() => t.remove(), fehler ? 8000 : 3500); }
export const meldeFehler = e => toast([e.message, e.hinweis].filter(Boolean).join(' '), true);
/** @returns {HTMLDialogElement} */
export function dialog(html, klasse = '') { const d = document.createElement('dialog'); d.className = klasse; d.innerHTML = html; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) d.close(); }); d.showModal(); return d; }
export const frage = (titel, text, knopf, gefahr = false) => new Promise(ok => { const d = dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="knoepfe"><button class="btn" type="button" data-zu>Abbrechen</button><button class="btn voll${gefahr ? ' gefahr' : ''}" type="button" data-ja>${esc(knopf)}</button></div>`); let ja = false; $('[data-ja]', d).onclick = () => { ja = true; d.close(); }; d.addEventListener('close', () => ok(ja)); });
/** Knopf während einer Aktion sperren */
export async function arbeitet(knopf, fn) { if (knopf.disabled) return; knopf.disabled = true; try { return await fn(); } catch (e) { meldeFehler(e); } finally { knopf.disabled = false; } }
export const befundeHtml = l => l.length ? `<ul class="befunde">${l.map(b => `<li class="${b.art}"><b>${b.art === 'fehler' ? 'Fehler' : 'Hinweis'}</b><span>${b.datei ? `<code>${esc(b.datei)}</code> ` : ''}${esc(b.text)}</span></li>`).join('')}</ul>` : '';
