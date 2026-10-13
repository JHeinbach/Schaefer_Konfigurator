/* =====================================================================
   Mitarbeiterbereich – Rahmen, Navigation, Anmeldung
   Seiten: Übersicht · Vorgänge · Kunden · Produkte (No-Code-Editor) · SAP-Import ·
           Medien · Benutzer · Protokoll · Einstellungen · Hilfe
   ===================================================================== */
import { $, $$, esc, icon, api, toast, session, loadSession, changePassword, logout } from '../ui.js';

export const app = { el: null, path: '', params: {}, user: null, counts: {} };
const ROUTES = [
  { re: /^\/intern\/planung\/?$/, mod: './planning.js', nav: 'planung' },
  { re: /^\/intern\/?$/, mod: './dashboard.js', nav: 'uebersicht' },
  { re: /^\/intern\/vorgaenge\/?$/, mod: './vorgaenge.js', nav: 'vorgaenge' },
  { re: /^\/intern\/vorgaenge\/([^/]+)$/, mod: './vorgaenge.js', nav: 'vorgaenge', fn: 'detail' },
  { re: /^\/intern\/kunden\/?$/, mod: './kunden.js', nav: 'kunden', perm: 'kunden' },
  { re: /^\/intern\/kunden\/neu$/, mod: './kunden.js', nav: 'kunden', fn: 'create', perm: 'kunden' },
  { re: /^\/intern\/kunden\/(\d+)$/, mod: './kunden.js', nav: 'kunden', fn: 'detail', perm: 'kunden' },
  { re: /^\/intern\/produkte\/?$/, mod: './product-library.js', nav: 'produkte' },
  { re: /^\/intern\/produkte\/neu$/, mod: './produkte.js', nav: 'produkte', fn: 'create', perm: 'produkte' },
  { re: /^\/intern\/produkte\/([^/]+)$/, mod: './editor.js', nav: 'produkte', fn: 'render' },
  { re: /^\/intern\/import\/?$/, mod: './import.js', nav: 'import', perm: 'import' },
  { re: /^\/intern\/medien\/?$/, mod: './misc.js', nav: 'medien', fn: 'medien' },
  { re: /^\/intern\/benutzer\/?$/, mod: './misc.js', nav: 'benutzer', fn: 'benutzer', perm: 'benutzer' },
  { re: /^\/intern\/protokoll\/?$/, mod: './misc.js', nav: 'protokoll', fn: 'protokoll', perm: 'protokoll' },
  { re: /^\/intern\/einstellungen\/?$/, mod: './misc.js', nav: 'einstellungen', fn: 'einstellungen' },
  { re: /^\/intern\/hilfe\/?$/, mod: './hilfe.js', nav: 'hilfe' },
];
const NAV = [
  { sec: 'Tagesgeschäft' },
  { id: 'uebersicht', href: '/intern', icon: 'home', name: 'Übersicht' },
  { id: 'vorgaenge', href: '/intern/vorgaenge', icon: 'inbox', name: 'Anfragen & Vorgänge', perm: 'konfigurationen', count: 'offen' },
  { id: 'kunden', href: '/intern/kunden', icon: 'users', name: 'Kunden', perm: 'kunden' },
  { sec: 'Produkte' },
  { id: 'produkte', href: '/intern/produkte', icon: 'box', name: 'Produkte pflegen' },
  { id: 'planung', href: '/intern/planung', icon: 'flag', name: 'Veröffentlichungen' },
  { id: 'import', href: '/intern/import', icon: 'sap', name: 'SAP-Liste importieren', perm: 'import' },
  { id: 'medien', href: '/intern/medien', icon: 'image', name: 'Bilder & 3D-Modelle' },
  { sec: 'Verwaltung' },
  { id: 'benutzer', href: '/intern/benutzer', icon: 'shield', name: 'Benutzer & Rechte', perm: 'benutzer' },
  { id: 'protokoll', href: '/intern/protokoll', icon: 'log', name: 'Protokoll', perm: 'protokoll' },
  { id: 'einstellungen', href: '/intern/einstellungen', icon: 'settings', name: 'Einstellungen' },
  { id: 'hilfe', href: '/intern/hilfe', icon: 'help', name: 'Hilfe & Anleitung' },
];
export const can = p => !!(app.user && app.user.perms && app.user.perms.includes(p));

start();
async function start() {
  await loadSession();
  app.user = session.user;
  if (!app.user || app.user.kind !== 'mitarbeiter') { renderLogin(); return; }
  applyPrefs();
  if (app.user.mustChange) await changePassword({ first: true });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/intern"]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault(); go(a.getAttribute('href'));
  });
  window.addEventListener('popstate', async () => { if (app.leaveGuard && !(await app.leaveGuard())) { history.pushState(null, '', app.currentHref || app.path); return; } app.leaveGuard = null; route(); });
  route();
}
function applyPrefs() {
  const p = app.user.prefs || {};
  document.documentElement.classList.toggle('large-text', !!p.grosseSchrift);
  if (p.theme) document.documentElement.dataset.theme = p.theme;
}
export async function savePref(k, v) { app.user.prefs = { ...(app.user.prefs || {}), [k]: v }; applyPrefs(); try { await api('/api/intern/ich/einstellungen', { method: 'PUT', body: { [k]: v } }); } catch { /* lokal reicht */ } }

/** Navigation ohne Neuladen. Ungespeicherte Änderungen fragt die jeweilige Seite über app.leaveGuard ab */
export async function go(href, { replace = false } = {}) {
  if (app.leaveGuard && !(await app.leaveGuard())) return;
  app.leaveGuard = null;
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  route();
}
let routeGeneration = 0;
async function route() {
  const generation = ++routeGeneration;
  if (app.cleanup) { try { app.cleanup(); } catch { /* egal */ } app.cleanup = null; }
  const path = location.pathname.replace(/\/$/, '') || '/intern';
  const r = ROUTES.find(x => x.re.test(path)) || ROUTES[0];
  const m = path.match(r.re);
  app.currentHref = location.pathname + location.search;
  app.path = path; app.params = { id: m && m[1] ? decodeURIComponent(m[1]) : null, query: new URLSearchParams(location.search) };
  renderShell(r.nav);
  const previous = $('#content'), el = previous.cloneNode(false); previous.replaceWith(el);
  const params = app.params;
  if (r.perm && !can(r.perm)) { el.innerHTML = `<div class="helpbox">${icon('lock')}<div><b>Keine Berechtigung</b>Ihre Rolle „${esc(app.user.roleName)}“ darf diesen Bereich nicht öffnen. Bitte wenden Sie sich an die Verwaltung.</div></div>`; return; }
  try {
    const mod = await import(r.mod);
    if (generation !== routeGeneration) return;
    await mod[r.fn || 'render'](el, params);
    if (generation !== routeGeneration) return;
    el.focus({ preventScroll: true });
  } catch (e) {
    if (generation !== routeGeneration) return;
    console.error(e);
    el.innerHTML = `<div class="note err">${icon('warn')}<div><b>Diese Seite konnte nicht geladen werden.</b><br>${esc(e.message)}</div></div>`;
  }
  refreshCounts();
}
async function refreshCounts() {
  try { const r = await api('/api/intern/uebersicht'); const offen = (r.counts.uebermittelt || 0) + (r.counts.rueckfrage || 0); const n = $('[data-count="offen"]'); if (n) { n.textContent = offen; n.hidden = !offen; } } catch { /* egal */ }
}
function renderShell(active) {
  if (!$('.shell')) {
    $('#app').innerHTML = `<div class="shell"><aside class="side"><div class="brand"><span class="logo-mark">SCHÄFER<small style="display:block;font-size:8.5px;letter-spacing:.14em;color:var(--ink-2);margin-top:3px">WERKE GRUPPE</small></span><small>Mitarbeiterbereich</small></div><button class="btn ghost cms-nav-toggle" id="cmsNavToggle" aria-controls="nav" aria-expanded="false">Menü</button><nav class="nav" id="nav" aria-label="Mitarbeiterbereiche"></nav>
      <div class="me"><b>${esc(app.user.name)}</b><span class="muted small">${esc(app.user.roleName)}</span>
        <label class="check small" style="padding:2px 0"><input type="checkbox" id="prefBig" ${app.user.prefs && app.user.prefs.grosseSchrift ? 'checked' : ''}> Große Schrift</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn quiet sm" id="bPw">${icon('key', 's')} Passwort</button><button class="btn quiet sm" id="bOut">${icon('logout', 's')} Abmelden</button></div>
        <a class="small" href="/" target="_blank">Produktwelt öffnen ↗</a></div></aside>
      <main class="content" id="content" tabindex="-1"></main></div>`;
    $('#cmsNavToggle').onclick = e => { const open = $('.side').classList.toggle('menu-open'); e.currentTarget.setAttribute('aria-expanded',String(open)); };
    $('#bOut').onclick = () => logout('/intern'); $('#bPw').onclick = () => changePassword();
    $('#prefBig').onchange = e => savePref('grosseSchrift', e.target.checked);
  }
  $('.side').classList.remove('menu-open'); $('#cmsNavToggle').setAttribute('aria-expanded','false');
  $('#nav').innerHTML = NAV.filter(n => !n.perm || can(n.perm)).map(n => n.sec ? `<div class="sec">${esc(n.sec)}</div>` : `<a href="${n.href}" ${n.id === active ? 'aria-current="page"' : ''}>${icon(n.icon)}<span>${esc(n.name)}</span>${n.count ? `<span class="cnt" data-count="${n.count}" hidden></span>` : ''}</a>`).join('');
  $('#content').innerHTML = '<div style="padding:60px;display:grid;place-items:center"><span class="spinner"></span></div>';
  window.scrollTo(0, 0);
}
function renderLogin() {
  $('#app').innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg-2)">
    <form class="card" id="lf" style="width:min(460px,100%);padding:36px" novalidate>
      <span class="logo-mark" style="font-size:24px">SCHÄFER</span>
      <h1 style="font-size:1.6rem;margin:18px 0 6px">Mitarbeiterbereich</h1>
      <p class="muted" style="margin-bottom:22px">Anfragen bearbeiten, Kunden anlegen und Produkte pflegen.</p>
      <div class="field"><label for="u">Benutzername</label><input id="u" autocomplete="username" required autofocus></div>
      <div class="field"><label for="p">Passwort</label><input id="p" type="password" autocomplete="current-password" required></div>
      <div class="note err" id="e" hidden>${icon('warn')}<span></span></div>
      <button class="btn primary lg block" style="margin-top:8px">Anmelden</button>
      <p class="small muted" style="margin-top:18px">Kein Zugang oder Passwort vergessen? Die Verwaltung legt Konten an und setzt Passwörter zurück.</p>
      <p class="small" style="margin-top:8px"><a href="/">Zur Produktwelt</a> · <a href="/portal">Kundenportal</a></p>
    </form></main>`;
  $('#lf').onsubmit = async ev => {
    ev.preventDefault(); const err = $('#e'); err.hidden = true;
    try { await api('/api/auth/mitarbeiter', { method: 'POST', body: { benutzer: $('#u').value, passwort: $('#p').value } }); location.reload(); }
    catch (x) { err.hidden = false; $('span', err).textContent = x.message; }
  };
}

/* Gemeinsame Bausteine für die Seiten */
export function pageHead({ title, lead = '', crumbs = '', acts = '' }) {
  return `${crumbs ? `<div class="crumbs">${crumbs}</div>` : ''}<div class="page-h"><div><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
}
export function helpBox(title, text) { return `<div class="helpbox">${icon('info')}<div><b>${title}</b>${text}</div></div>`; }
export { $, $$, esc, icon, api, toast };
