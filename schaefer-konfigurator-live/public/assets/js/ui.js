/* =====================================================================
   Gemeinsame Oberflächen-Bausteine (Kundenportal, Mitarbeiterbereich)
   ---------------------------------------------------------------------
   Inhalt
     1. Kurzbefehle und Formatierung ($, esc, fmtEUR, relTime …)
     2. Symbole (Linien-Icons)
     3. Schnittstelle: api(), ApiError mit Lösungshinweis, errText/errHtml, download()
     4. Meldungen (toast) und Dialoge (openDialog, confirmDialog, promptDialog, openSheet)
     5. Sitzung, Kopf- und Fußzeile
     6. Kundenanmeldung (E-Mail), Passwort ändern, Abmelden
     7. Code aus der E-Mail eingeben (Registrierung, Einladung, Passwort vergessen) – E-Mails enthalten keine Links
   ===================================================================== */

import { RequestError, requestJson } from './request.js';
export { RequestError as ApiError } from './request.js';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const fmtDate = s => s ? new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–';
export const fmtDateTime = s => s ? new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';
export const fmtEUR = (v, cents) => (v === null || v === undefined || !isFinite(v)) ? 'auf Anfrage' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents === false ? 0 : (Math.abs(v - Math.round(v)) < 0.005 && cents !== true ? 0 : 2), maximumFractionDigits: 2 });
export const fmtNum = (v, d = 0) => (v === null || v === undefined || !isFinite(v)) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const relTime = s => {
  if (!s) return '–'; const d = (Date.now() - new Date(s).getTime()) / 1000;
  if (d < 60) return 'gerade eben'; if (d < 3600) return `vor ${Math.round(d / 60)} Min.`; if (d < 86400) return `vor ${Math.round(d / 3600)} Std.`;
  if (d < 86400 * 7) return `vor ${Math.round(d / 86400)} Tag${Math.round(d / 86400) === 1 ? '' : 'en'}`; return fmtDate(s);
};

/* ---------- Symbole (Linien-Icons, 24er Raster) ---------- */
const P = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2"/>', users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c1.1-3.1 3.4-4.6 6-4.6s4.9 1.5 6 4.6"/><path d="M15.5 5.5a3 3 0 010 6M18 14.8c1.5.6 2.6 1.9 3.2 3.9"/>',
  arrowL: '<path d="M15 5l-7 7 7 7"/>', arrowR: '<path d="M9 5l7 7-7 7"/>', chevD: '<path d="M6 9l6 6 6-6"/>', chevU: '<path d="M6 15l6-6 6 6"/>', back: '<path d="M10 6l-6 6 6 6M4 12h16"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', send: '<path d="M4 12l16-8-6 16-3-7z"/><path d="M11 13l9-9"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12"/>', redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.5v.5"/>', err: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>', link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.2-1.2"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', eyeOff: '<path d="M3 3l18 18M10.5 6c.5-.1 1-.1 1.5-.1 6 0 9.5 6.5 9.5 6.5a17 17 0 01-3 3.7M6.6 6.7C3.9 8.5 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.2"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', door: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M15 12h.5"/>',
  ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>', inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>', table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  log: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 .3c0 1.7-2.5 2-2.5 3.7M12 17v.5"/>', logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>', rotate: '<path d="M20 12a8 8 0 11-2.3-5.6M20 4v4h-4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  wand: '<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.6 1.4 1.4.6-1.4.6L19 15l-.6-1.4L17 13l1.4-.6z"/>', rules: '<path d="M4 6h10M4 12h7M4 18h10"/><path d="M16 10l2 2 4-4"/><path d="M16 16l5 5M21 16l-5 5"/>',
  euro: '<path d="M17 6.5A7 7 0 107 17.5M17.5 17.5A7 7 0 017 6.5"/><path d="M4 10h9M4 14h9"/>', flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2 2M15 8l2 2"/>',
  sap: '<path d="M3 6h18v12H3z"/><path d="M7 14c.5.6 1.3 1 2 1 1 0 1.7-.5 1.7-1.3 0-1.8-3.4-1.1-3.4-2.9 0-.7.7-1.3 1.6-1.3.7 0 1.3.3 1.7.8M13 15l1.5-6 1.5 6M13.6 13h2.8M18 15V9h1.2a1.6 1.6 0 010 3.2H18"/>',
};
export const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.info}</svg>`;

/* ---------- Schnittstelle ---------- */
const ApiError = RequestError;
/** Meldung + Lösungshinweis in einem Text (für Hinweise und Fehlerkästen) */
export const errText = e => !e ? '' : (e.message || String(e)) + (e.hint ? ' ' + e.hint : '');
/** Fehlerkasten-Inhalt: fett die Meldung, darunter der Lösungsweg */
export const errHtml = e => `<b>${esc(e && e.message || 'Unbekannter Fehler')}</b>${e && e.hint ? `<br>${esc(e.hint)}` : ''}${e?.code ? `<br><small>Fehlercode: ${esc(e.code)}</small>` : ''}`;
export async function api(path, opts = {}) {
  try { return await requestJson(path, opts); }
  catch (e) { if (e.status === 401 && e.code === 'zugang') location.reload(); throw e; }
}
/** data:-URL → Blob ohne fetch() (fetch auf data:-URLs verbietet die Sicherheitsrichtlinie CSP connect-src) */
export function dataUrlToBlob(url) {
  const [head, b64] = String(url).split(',');
  const type = (/data:([^;]+)/.exec(head) || [])[1] || 'application/octet-stream';
  const bin = atob(b64); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type });
}
export async function download(url, fallbackName) {
  const r = await fetch(url, { credentials: 'same-origin' });
  if (!r.ok) { let d = {}; try { d = await r.json(); } catch { /* kein JSON */ } throw new ApiError(r.status, d.fehler || 'Download fehlgeschlagen.', { hint: d.hinweis }); }
  const blob = await r.blob();
  const cd = r.headers.get('content-disposition') || '';
  const name = decodeURIComponent((/filename\*=UTF-8''([^;]+)/.exec(cd) || [])[1] || (/filename="([^"]+)"/.exec(cd) || [])[1] || fallbackName || 'download');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- Meldungen ---------- */
export function toast(msg, { kind = '', ms = 4200, action, onAction } = {}) {
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const el = document.createElement('div'); el.className = 'toast ' + kind;
  el.innerHTML = `${icon(kind === 'err' ? 'warn' : kind === 'ok' ? 'ok' : 'info')}<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { onAction && onAction(); el.remove(); };
  box.append(el); setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, ms);
}

/* ---------- Dialoge ---------- */
let dialogStack = [];
export function openDialog({ title, sub = '', body = '', foot = '', cls = '', onClose, dismissable = true } = {}) {
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="dialog ${cls}" role="dialog" aria-modal="true" aria-labelledby="dlgT${dialogStack.length}"><div class="dialog-h"><div><h2 id="dlgT${dialogStack.length}">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${dismissable ? `<button class="xbtn" data-close aria-label="Schließen">${icon('x')}</button>` : ''}</div><div class="dialog-b">${body}</div>${foot ? `<div class="dialog-f">${foot}</div>` : ''}</div>`;
  const prevFocus = document.activeElement;
  const close = (result) => { ov.remove(); dialogStack = dialogStack.filter(d => d !== api2); document.removeEventListener('keydown', onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); onClose && onClose(result); };
  const onKey = e => {
    if (dialogStack[dialogStack.length - 1] !== api2) return;
    if (e.key === 'Escape' && dismissable) close();
    if (e.key === 'Tab') { const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', ov).filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  };
  ov.addEventListener('mousedown', e => { if (e.target === ov && dismissable) close(); });
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
  const api2 = { el: ov, close, $: s => $(s, ov) };
  dialogStack.push(api2);
  setTimeout(() => { const f = $('[autofocus], input:not([type=hidden]), select, textarea, .dialog-f .btn.primary', ov); (f || $('.xbtn', ov) || ov).focus(); }, 30);
  return api2;
}
export function confirmDialog({ title, text, ok = 'OK', cancel = 'Abbrechen', danger = false }) {
  return new Promise(resolve => {
    const d = openDialog({ title, body: `<p>${text}</p>`, cls: 'narrow', foot: `<button class="btn ghost" data-no>${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button>`, onClose: r => resolve(!!r) });
    d.$('[data-no]').onclick = () => d.close(false); d.$('[data-yes]').onclick = () => d.close(true);
  });
}
export function promptDialog({ title, label, value = '', ok = 'Übernehmen', help = '', type = 'text', multiline = false }) {
  return new Promise(resolve => {
    const d = openDialog({ title, cls: 'narrow', body: `<div class="field"><label for="pdIn">${esc(label)}</label>${multiline ? `<textarea id="pdIn" class="input">${esc(value)}</textarea>` : `<input id="pdIn" type="${type}" value="${esc(value)}">`}${help ? `<div class="help">${help}</div>` : ''}</div>`,
      foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" data-ok>${esc(ok)}</button>`, onClose: r => resolve(r === undefined ? null : r) });
    const go = () => d.close(d.$('#pdIn').value);
    d.$('[data-ok]').onclick = go; if (!multiline) d.$('#pdIn').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
}
export function openSheet({ title, sub = '', body = '', foot = '', onClose } = {}) {
  const ov = document.createElement('div'); ov.className = 'overlay'; ov.style.background = 'rgba(15,17,20,.28)'; ov.style.placeItems = 'stretch';
  ov.innerHTML = `<aside class="sheet" role="dialog" aria-modal="true"><div class="sheet-h"><div><h2>${title}</h2>${sub ? `<p class="muted small" style="margin-top:4px">${sub}</p>` : ''}</div><button class="xbtn" data-close aria-label="Schließen">${icon('x')}</button></div><div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</aside>`;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey); document.body.append(ov);
  return { el: ov, close, $: s => $(s, ov) };
}

/* ---------- Kopfzeile mit Anmeldestatus ---------- */
export const session = { user: null, loaded: false };
export async function loadSession() { try { const r = await api('/api/auth/ich'); session.user = r.user; } catch { session.user = null; } session.loaded = true; return session.user; }

/** Offizielle SCHÄFER-Logos (Wortmarke, Bereich darunter, Schleife über beide Zeilen) – je eine Fassung für helle
    und dunkle Flächen; base.css blendet passend zum Farbschema eine davon aus.
    @param {'betrieb' | 'it'} bereich Betriebseinrichtungen bzw. IT-Systems (Racks) */
const LOGOS = { betrieb: ['schaefer-betriebseinrichtungen-logo', 'SCHÄFER Betriebseinrichtungen'], it: ['schaefer-it-systems-logo', 'SCHÄFER IT-Systems'] };
export const logoImg = (bereich = 'betrieb', cls = 'logo-img') => {
  const [file, alt] = LOGOS[bereich] || LOGOS.betrieb;
  return `<img class="${cls} logo-hell" src="/assets/img/${file}.png" alt="${alt}" width="983" height="195" decoding="async">`
    + `<img class="${cls} logo-dunkel" src="/assets/img/${file}-dunkel.png" alt="" aria-hidden="true" width="983" height="195" decoding="async">`;
};
export function logoHtml(sub = 'Konfigurator') {
  return `<a class="logo" href="/" aria-label="SCHÄFER Betriebseinrichtungen – ${esc(sub)}"><span class="logo-mark">${logoImg()}</span><span class="logo-sub">${esc(sub)}</span></a>`;
}
export function headerHtml({ sub = 'Konfigurator', left = '', rightLinks = '' } = {}) {
  const u = session.user;
  const right = u ? (u.kind === 'kunde'
      ? `<a class="hbtn" href="/portal">${icon('user')}<span class="hide-sm">${esc(u.firma || u.name)}</span></a>`
      : `<a class="hbtn" href="/intern">${icon('shield')}<span class="hide-sm">Mitarbeiterbereich</span></a>`)
    : `<button class="hbtn" data-login>${icon('user')}<span class="hide-sm">Anmelden</span></button>`;
  return `<header class="hdr"><div class="hdr-l">${left || `<a class="hbtn" href="/konfigurator">${icon('grid')}<span class="hide-sm">Konfigurator</span></a>`}</div>${logoHtml(sub)}<div class="hdr-r">${rightLinks}${right}</div></header>`;
}
export function footerHtml(links = '') {
  return `<footer class="ftr"><div>© ${new Date().getFullYear()} SCHÄFER WERKE Gruppe · SCHÄFER Ausstattungssysteme GmbH, Industriestr. 41, 57518 Betzdorf</div><nav style="display:flex;gap:20px;flex-wrap:wrap">${links}<a href="/portal">Kundenportal</a><a href="/intern">Mitarbeiterbereich</a><a href="https://www.schaefer-betriebseinrichtungen.com/de/impressum/" target="_blank" rel="noopener">Impressum</a><a href="https://www.schaefer-betriebseinrichtungen.com/de/datenschutz/" target="_blank" rel="noopener">Datenschutz</a><a href="https://www.schaefer-betriebseinrichtungen.com/de/kontakt/" target="_blank" rel="noopener">Kontakt</a></nav></footer>`;
}
export function bindHeader(root = document) {
  const hdr = $('.hdr', root);
  if (hdr) { const f = () => hdr.classList.toggle('stuck', window.scrollY > 4); window.addEventListener('scroll', f, { passive: true }); f(); }
  $$('[data-login]', root).forEach(b => b.onclick = () => customerLogin());
}

/** Kundenanmeldung mit E-Mail und Passwort (auch aus anderen Seiten heraus, ohne Seitenwechsel) */
export function customerLogin({ reason = '', onSuccess } = {}) {
  return new Promise(resolve => {
    const d = openDialog({
      title: 'Anmelden', cls: 'narrow', sub: reason || 'Mit Ihrem Kundenkonto speichern Sie Konfigurationen und bearbeiten sie gemeinsam mit Ihrer Ansprechperson bei SCHÄFER.',
      body: `<form id="lgForm" novalidate>
        <div class="field"><label for="lgMail">E-Mail-Adresse</label><input id="lgMail" type="email" autocomplete="username" required></div>
        <div class="field"><label for="lgPw">Passwort</label><input id="lgPw" type="password" autocomplete="current-password" required><div class="help"><button type="button" class="lnk" id="lgForgot">Passwort vergessen?</button></div></div>
        <div class="note err" id="lgErr" hidden>${icon('warn')}<span></span></div>
      </form>
      <p class="small muted" style="margin-top:14px">Noch kein Konto? Im <a href="/portal?neu=1">Kundenportal</a> in einer Minute anlegen – oder ohne Konto unverbindlich anfragen.<br>Code per E-Mail erhalten? <button type="button" class="lnk" id="lgCode">Code aus E-Mail eingeben</button></p>`,
      foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" form="lgForm" type="submit">${icon('user', 's')} Anmelden</button>`,
      onClose: r => resolve(r || null),
    });
    d.$('#lgForgot').onclick = () => { const email = d.$('#lgMail').value; d.close(null); forgotPassword({ bereich: 'kunde', email }); };
    d.$('#lgCode').onclick = () => { const email = d.$('#lgMail').value; d.close(null); enterCode({ bereich: 'kunde', email }); };
    d.$('#lgForm').onsubmit = async e => {
      e.preventDefault();
      const err = d.$('#lgErr'); err.hidden = true;
      try {
        await api('/api/auth/kunde', { method: 'POST', body: { email: d.$('#lgMail').value, passwort: d.$('#lgPw').value } });
        await loadSession();
        d.close(session.user); onSuccess && onSuccess(session.user);
        toast(`Willkommen, ${session.user.name}!`, { kind: 'ok' });
      } catch (ex) { err.hidden = false; $('span', err).innerHTML = errHtml(ex); }
    };
  });
}
export function changePassword({ first = false } = {}) {
  return new Promise(resolve => {
    const d = openDialog({
      title: 'Passwort ändern', cls: 'narrow', dismissable: !first,
      sub: 'Mindestens 10 Zeichen. Andere Geräte werden danach abgemeldet.',
      body: `<form id="pwForm"><div class="field"><label for="pwOld">Bisheriges Passwort</label><input id="pwOld" type="password" autocomplete="current-password" required></div>
        ${pwPairHtml({ id: 'pwNew', label: 'Neues Passwort', help: 'Mindestens 10 Zeichen. Tipp: ein kurzer Satz, z. B. „Werkbank-im-Lager-2026“.' })}
        <div class="note err" id="pwErr" hidden>${icon('warn')}<span></span></div></form>`,
      foot: `${first ? '' : '<button class="btn ghost" data-close>Abbrechen</button>'}<button class="btn primary" type="submit" form="pwForm">Passwort speichern</button>`,
      onClose: r => resolve(!!r),
    });
    const pair = bindPwPair(d.$('#pwForm'), 'pwNew');
    d.$('#pwForm').onsubmit = async e => {
      e.preventDefault(); const err = d.$('#pwErr'); err.hidden = true;
      if (!pair.check()) return;
      try { await api('/api/auth/passwort', { method: 'POST', body: { alt: d.$('#pwOld').value, neu: pair.value(), wiederholung: pair.repeat() } }); toast('Passwort gespeichert. Sie erhalten zur Sicherheit eine Bestätigung per E-Mail.', { kind: 'ok' }); d.close(true); }
      catch (ex) { err.hidden = false; $('span', err).innerHTML = errHtml(ex); }
    };
  });
}

/* Passwort zweimal eingeben: zwei Felder mit Live-Hinweis, ob sie übereinstimmen (Kundenportal, Mitarbeiterbereich).
   Der Server prüft die Übereinstimmung zusätzlich (Feld passwortWiederholung bzw. wiederholung). */
export function pwPairHtml({ id = 'pw', label = 'Passwort', help = 'Mindestens 10 Zeichen. Tipp: ein Satz aus mehreren Wörtern.', autofocus = false } = {}) {
  return `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" type="password" autocomplete="new-password" minlength="10" required${autofocus ? ' autofocus' : ''}><div class="help">${esc(help)}</div></div>
    <div class="field"><label for="${id}2">${esc(label)} wiederholen</label><input id="${id}2" type="password" autocomplete="new-password" required aria-describedby="${id}Match"><div class="help" id="${id}Match" aria-live="polite"></div></div>`;
}
/** @returns {{ check: () => boolean, value: () => string, repeat: () => string }} check zeigt den Fehler am Feld und setzt den Fokus */
export function bindPwPair(root, id = 'pw') {
  const a = $('#' + id, root), b = $('#' + id + '2', root), m = $('#' + id + 'Match', root);
  const show = final => {
    const same = a.value === b.value;
    if (!b.value) { m.textContent = ''; m.style.color = ''; b.setCustomValidity(''); return true; }
    if (same) { m.innerHTML = `${icon('check', 's')} Die Passwörter stimmen überein.`; m.style.color = 'var(--ok)'; b.setCustomValidity(''); return true; }
    if (final || b.value.length >= a.value.length) { m.textContent = 'Die Passwörter stimmen noch nicht überein.'; m.style.color = 'var(--err)'; }
    b.setCustomValidity('Die Passwörter stimmen nicht überein.');
    return false;
  };
  a.addEventListener('input', () => show(false)); b.addEventListener('input', () => show(false)); b.addEventListener('blur', () => show(true));
  return {
    value: () => a.value, repeat: () => b.value,
    check: () => {
      if (!b.value) { m.textContent = 'Bitte das Passwort zur Sicherheit ein zweites Mal eingeben.'; m.style.color = 'var(--err)'; b.focus(); return false; }
      if (!show(true)) { b.focus(); b.select(); return false; }
      return true;
    },
  };
}

/** „Passwort vergessen“: Code per E-Mail anfordern, danach im selben Fenster Code und neues Passwort eingeben.
    bereich: 'kunde' (Kundenportal) oder 'mitarbeiter'; onDone wie bei codeForm (Standard: codeDone) */
export function forgotPassword({ bereich = 'kunde', email = '', onDone } = {}) {
  const d = openDialog({
    title: 'Passwort vergessen?', cls: 'narrow',
    sub: 'Geben Sie die E-Mail-Adresse Ihres Kontos ein. Sie erhalten einen 6-stelligen Code, mit dem Sie hier ein neues Passwort festlegen.',
    body: `<div id="fgBody"><form id="fgForm" novalidate><div class="field"><label for="fgMail">E-Mail-Adresse</label><input id="fgMail" type="email" autocomplete="username" required value="${esc(email)}"></div>
      <div class="note err" id="fgErr" hidden>${icon('warn')}<span></span></div></form></div>`,
    foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" form="fgForm" type="submit" id="fgBtn">${icon('mail', 's')} Code senden</button>`,
  });
  setTimeout(() => d.$('#fgMail').focus(), 50);
  d.$('#fgForm').onsubmit = async e => {
    e.preventDefault(); const err = d.$('#fgErr'), btn = d.$('#fgBtn'); err.hidden = true;
    const mail = d.$('#fgMail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.hidden = false; $('span', err).textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; d.$('#fgMail').focus(); return; }
    btn.disabled = true;
    try {
      const r = await api('/api/auth/passwort-vergessen', { method: 'POST', body: { email: mail, bereich } });
      d.$('#fgBody').innerHTML = `<p style="margin:0 0 16px">${esc(r.meldung)}</p><div id="fgCode"></div>
        <p class="small muted" style="margin:14px 0 0">Nichts angekommen? Bitte auch im Spam-Ordner nachsehen. Es gilt immer nur der zuletzt gesendete Code.</p>`;
      d.$('.dialog-f').innerHTML = '<button class="btn ghost" data-close>Abbrechen</button>';
      codeForm(d.$('#fgCode'), { bereich, email: mail, fixedEmail: true, withPassword: true, onDone: res => { d.close(res); (onDone || codeDone)(res); } });
    } catch (ex) { btn.disabled = false; err.hidden = false; $('span', err).innerHTML = errHtml(ex); }
  };
  return d;
}
/** Hinweis „E-Mail ist unterwegs“ (nach Registrierung oder „Passwort vergessen“) */
export function mailSentHtml(text, extra = '') {
  return `<div style="display:grid;gap:14px;justify-items:start">
    <div style="width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--brand-soft);color:var(--brand-ink)">${icon('mail', 'l')}</div>
    <p style="margin:0">${esc(text)}</p>
    <ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:4px"><li>Nichts angekommen? Bitte auch im Spam- oder Werbe-Ordner nachsehen.</li><li>Es gilt immer nur der zuletzt gesendete Code.</li></ul>${extra}</div>`;
}

/* ---------- 7. Code aus der E-Mail ----------
   E-Mails enthalten einen 6-stelligen Code statt eines Links. Ein Endpunkt (/api/auth/code) erkennt, wofür er gilt:
   Registrierung → Konto ist bestätigt; Einladung/Passwort → der Server meldet passwortNoetig, dann wird hier das
   neue Passwort abgefragt (Code bleibt stehen). */
/** Eingabefeld für den Code */
export const emailCodeFieldHtml = (id = 'ecCode', value = '', readonly = false) =>
  `<div class="field"><label for="${id}">Code aus der E-Mail (6 Ziffern)</label><input id="${id}" class="input mono" inputmode="numeric" autocomplete="one-time-code" maxlength="9" spellcheck="false" autocapitalize="off" placeholder="000000" required value="${esc(value)}"${readonly ? ' readonly' : ''} style="font-size:1.35rem;letter-spacing:.25em"></div>`;
/**
 * Formular: E-Mail-Adresse + Code (+ neues Passwort, sobald nötig) in einen Container zeichnen
 * @param {HTMLElement} root
 * @param {{ bereich?: 'kunde' | 'mitarbeiter', email?: string, fixedEmail?: boolean, withPassword?: boolean, submit?: string, onDone: (r: any) => void }} o
 */
export function codeForm(root, { bereich = 'kunde', email = '', fixedEmail = false, withPassword = false, submit = 'Bestätigen', onDone }) {
  let needPw = withPassword, info = '', codeVal = '';
  const draw = () => {
    root.innerHTML = `<form novalidate>
      ${info ? `<div class="note ok" style="margin-bottom:14px">${icon('check')}<span>${info}</span></div>` : ''}
      <div class="field"${fixedEmail ? ' hidden' : ''}><label for="ecMail">E-Mail-Adresse</label><input id="ecMail" type="email" autocomplete="username" required value="${esc(email)}"></div>
      ${emailCodeFieldHtml('ecCode', codeVal, !!info)}
      ${needPw ? pwPairHtml({ id: 'ecPw', label: 'Neues Passwort', autofocus: !!info }) : ''}
      <div class="note err" hidden>${icon('warn')}<span></span></div>
      <button class="btn primary lg block" type="submit" style="margin-top:6px">${needPw ? 'Passwort speichern' : esc(submit)}</button></form>`;
    const form = $('form', root), err = $('.note.err', form), btn = $('button[type=submit]', form);
    const pair = needPw ? bindPwPair(form, 'ecPw') : null;
    setTimeout(() => (info ? $('#ecPw', form) : !fixedEmail && !email ? $('#ecMail', form) : $('#ecCode', form)).focus(), 40);
    form.onsubmit = async e => {
      e.preventDefault(); err.hidden = true;
      const show = html => { err.hidden = false; $('span', err).innerHTML = html; };
      const mail = $('#ecMail', form).value.trim(), code = $('#ecCode', form).value.replace(/[\s\-–.]/g, '');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { show('Bitte die E-Mail-Adresse eingeben, an die der Code geschickt wurde.'); $('#ecMail', form).focus(); return; }
      if (!/^\d{6}$/.test(code)) { show('Bitte die 6 Ziffern aus der E-Mail eingeben.'); $('#ecCode', form).focus(); return; }
      if (pair && !pair.check()) return;
      btn.disabled = true;
      try {
        const body = { bereich, email: mail, code, ...(pair ? { passwort: pair.value(), passwortWiederholung: pair.repeat() } : {}) };
        const r = await api('/api/auth/code', { method: 'POST', body });
        if (r.passwortNoetig) {
          needPw = true; email = mail; codeVal = code;
          info = r.zweck === 'einladung' ? `Code bestätigt. Willkommen${r.name ? ', ' + esc(r.name) : ''}! Wählen Sie jetzt Ihr Passwort${r.firma ? ` für ${esc(r.firma)}` : ''}.` : 'Code bestätigt. Wählen Sie jetzt Ihr neues Passwort.';
          draw(); return;
        }
        onDone(r);
      } catch (ex) { btn.disabled = false; show(errHtml(ex)); }
    };
  };
  draw();
}
/** Was nach einem eingelösten Code passiert: Kunden sind angemeldet, Mitarbeiter melden sich an (bzw. warten auf Freischaltung) */
export function codeDone(r) {
  if (r.schonBestaetigt) { toast('Ihre E-Mail-Adresse ist schon bestätigt. Bitte melden Sie sich mit Ihrem Passwort an.', { kind: 'ok', ms: 8000 }); return; }
  if (r.art === 'kunde') {
    toast(r.weiter !== undefined ? 'Ihre E-Mail-Adresse ist bestätigt – Ihr Kundenkonto ist eingerichtet.' : 'Passwort gespeichert – Sie sind angemeldet.', { kind: 'ok', ms: 6000 });
    setTimeout(() => { location.href = r.weiter || (location.pathname.startsWith('/portal') ? location.pathname : '/portal'); }, 600);
    return;
  }
  toast(r.meldung || 'Passwort gespeichert – bitte melden Sie sich jetzt an.', { kind: 'ok', ms: 9000 });
  if (!location.pathname.startsWith('/intern')) setTimeout(() => { location.href = '/intern'; }, 900);
}
/** Dialog „Code aus E-Mail eingeben“ (von den Anmeldeseiten aus) */
export function enterCode({ bereich = 'kunde', email = '', onDone } = {}) {
  const d = openDialog({ title: 'Code aus E-Mail eingeben', cls: 'narrow',
    sub: 'Für Registrierung, Einladung oder neues Passwort: Geben Sie Ihre E-Mail-Adresse und den 6-stelligen Code aus der E-Mail ein.',
    body: '<div id="ecRoot"></div>', foot: '<button class="btn ghost" data-close>Abbrechen</button>' });
  codeForm(d.$('#ecRoot'), { bereich, email, onDone: r => { d.close(r); (onDone || codeDone)(r); } });
  return d;
}
export async function logout(to = '/') { try { await api('/api/auth/abmelden', { method: 'POST' }); } catch { /* egal */ } location.href = to; }

/** Kleine Hilfe: Ausgewählte Werte in URL-sicheren Code umwandeln (Teilen-Link) */
export const encodeValues = v => btoa(unescape(encodeURIComponent(JSON.stringify(v)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decodeValues = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } };
export const statusBadge = (s, name) => { const col = { entwurf: 'grau', uebermittelt: 'blau', in_bearbeitung: 'blau', rueckfrage: 'gelb', geprueft: 'blau', angebot: 'gruen', bestellt: 'gruen', abgelehnt: 'rot', archiviert: 'grau' }[s] || 'grau'; return `<span class="badge ${col}">${esc(name || s)}</span>`; };
