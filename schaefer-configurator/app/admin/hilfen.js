/* Admin – gemeinsame Hilfen. Inhalt: esc, $, api(), toast(), dialog(), frage(), datum(), befundeHtml(), arbeitet() */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const datum = d => new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
/** Aufruf der Schnittstelle; Fehler tragen hinweis, code, details */
export async function api(pfad, { methode = 'GET', daten, roh } = {}) {
  const r = await fetch('/api/admin' + pfad, { method: methode, headers: { ...(methode !== 'GET' ? { 'X-SKP': '1' } : {}), ...(daten ? { 'Content-Type': 'application/json' } : {}) }, body: roh ?? (daten ? JSON.stringify(daten) : undefined) });
  const d = await r.json().catch(() => ({}));
  if (d.code === 'zugang') location.reload();
  if (!r.ok) { const e = Object.assign(new Error(d.fehler || 'Das hat nicht geklappt.'), { hinweis: d.hinweis || '', code: d.code || '', details: d.details, status: r.status }); if (d.code === 'anmelden') dispatchEvent(new Event('abgemeldet')); throw e; }
  return d;
}
export function toast(text, fehler = false) { const t = document.createElement('div'); t.className = 'toast' + (fehler ? ' fehler' : ''); t.textContent = text; $('#toasts').append(t); setTimeout(() => t.remove(), fehler ? 8000 : 3500); }
export const meldeFehler = e => toast([e.message, e.hinweis].filter(Boolean).join(' '), true);
/** @returns {HTMLDialogElement} */
export function dialog(html, klasse = '') { const d = document.createElement('dialog'); d.className = klasse; d.innerHTML = html; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) d.close(); }); d.showModal(); return d; }
export const frage = (titel, text, knopf, gefahr = false) => new Promise(ok => { const d = dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="knoepfe"><button class="btn" type="button" data-zu>Abbrechen</button><button class="btn voll${gefahr ? ' gefahr' : ''}" type="button" data-ja>${esc(knopf)}</button></div>`); let ja = false; $('[data-ja]', d).onclick = () => { ja = true; d.close(); }; d.addEventListener('close', () => ok(ja)); });
/** Knopf während einer Aktion sperren */
export async function arbeitet(knopf, fn) { if (knopf.disabled) return; knopf.disabled = true; try { return await fn(); } catch (e) { meldeFehler(e); } finally { knopf.disabled = false; } }
export const befundeHtml = l => l.length ? `<ul class="befunde">${l.map(b => `<li class="${b.art}"><b>${b.art === 'fehler' ? 'Fehler' : 'Hinweis'}</b><span>${b.datei ? `<code>${esc(b.datei)}</code> ` : ''}${esc(b.text)}</span></li>`).join('')}</ul>` : '';
