/* =====================================================================
   Mitarbeiterbereich – Rahmen, Navigation, Anmeldung
   ---------------------------------------------------------------------
   Inhalt
     1. Seiten (Router-Tabelle) und Navigation – nur, was die Rolle darf
     2. Start: Sitzung prüfen; ohne Anmeldung → Anmelden / Konto beantragen;
        Suche über das Feld in der Seitenleiste, zuletzt geöffnete Seiten (palette.js) – bewusst ohne Tastenkürzel
     3. Navigation ohne Neuladen (go), Schutz vor ungespeicherten Änderungen
     4. Rahmen: linke Leiste mit Suche, Navigation und Konto-Menü (Passwort, Zwei-Faktor,
        Darstellung, Konfigurator, Bereichswechsel, Produktwelt, Abmelden, Version des laufenden Stands)
     5. Anmelden (mit Zwei-Faktor: Code-Schritt bzw. Pflicht-Einrichtung), Konto beantragen (Passwort zweimal,
        dann 6-stelligen Code aus der E-Mail eingeben), Passwort vergessen (?vergessen=1), Code aus E-Mail eingeben
        (?code=1); früher versendete Links (?bestaetigen=…, ?link=…) funktionieren weiter
     6. Gemeinsame Bausteine für die Seiten (Kopf, Hilfekasten, Fehlerkasten, Bereichskarten, Reiter, Schalter,
        leerer Zustand, Aufleuchten nach dem Speichern, Code-Dialog für Einladungen, Link-Dialog)
     7. Bereiche: /intern = Betriebseinrichtung, /rack/intern = IT-Racks (data-bereich="rack"). Wer nur einen Bereich
        hat (Team & Freischaltung), wird in diesen umgeleitet; die Verwaltung sieht beide. Gleiche Anwendung und
        Konten; Listen zeigen nur Produkte und Konfigurationen des Bereichs (Kopfzeile X-Bereich, request.js)
   ===================================================================== */
import { $, $$, esc, icon, api, toast, openDialog, session, loadSession, changePassword, logout, errHtml, errText, pwPairHtml, bindPwPair, forgotPassword, mailSentHtml, enterCode, codeForm, codeDone, logoImg } from '../ui.js';
import { codeField, runSetup, codesBlock, wireCodes, openTwoFactorDialog } from './zwei-faktor.js';
import { initPalette, openPalette, rememberPage } from './palette.js';
import '../auswahl.js';   // einheitliche Auswahlmenüs statt der eingebauten von macOS/Windows

export const app = { user: null, path: '', params: {}, leaveGuard: null, cleanup: null };

/* 7. Bereiche – intern rechnet die Anwendung immer mit /intern/…, im Rack-Bereich steht davor /rack */
export const BEREICH = document.documentElement.dataset.bereich === 'rack' ? 'rack' : 'betrieb';
export const BASE = BEREICH === 'rack' ? '/rack/intern' : '/intern';
export const KONFIGURATOR = BEREICH === 'rack' ? '/rack' : '/';
/** Adresse für die Adresszeile (/intern/kunden → /rack/intern/kunden im Rack-Bereich) */
export const outer = href => (BEREICH === 'rack' && /^\/intern(\/|\?|$)/.test(href) ? '/rack' + href : href);
const inner = href => (BEREICH === 'rack' && /^\/rack\/intern(\/|\?|$)/.test(href) ? href.slice(5) : href);
/** Konfigurator eines Vorgangs: Rack-Vorgänge im Rack-Konfigurator, alle übrigen im Konfigurator Betriebseinrichtung */
export const configuratorUrl = (item, extra = '') => (item.bereich === 'rack' ? `/rack?vorgang=${encodeURIComponent(item.id)}${extra}` : `/konfigurator?p=${encodeURIComponent(item.productId)}&vorgang=${encodeURIComponent(item.id)}${extra}`);
if (BEREICH === 'rack') {
  // Links der Seiten zeigen auf /intern/… – im Rack-Bereich auf /rack/intern/… umschreiben (auch für „in neuem Tab öffnen“)
  new MutationObserver(() => { for (const a of document.querySelectorAll('a[href^="/intern"]:not([data-bereich-fest])')) a.setAttribute('href', outer(a.getAttribute('href'))); })
    .observe(document.documentElement, { childList: true, subtree: true });
}

/* ---------------------------------------------------------------------
   1. Seiten und Navigation
   --------------------------------------------------------------------- */
const ROUTES = [
  { re: /^\/intern$/, mod: './uebersicht.js', nav: 'uebersicht' },
  { re: /^\/intern\/konfigurationen$/, mod: './konfigurationen.js', nav: 'konfigurationen', perm: 'konfigurationen' },
  { re: /^\/intern\/konfigurationen\/([^/]+)$/, mod: './konfigurationen.js', fn: 'detail', nav: 'konfigurationen', perm: 'konfigurationen' },
  { re: /^\/intern\/kunden$/, mod: './kunden.js', nav: 'kunden', perm: 'kunden' },
  { re: /^\/intern\/kunden\/neu$/, mod: './kunden.js', fn: 'create', nav: 'kunden', perm: 'kunden' },
  { re: /^\/intern\/kunden\/([0-9a-f-]{36})$/, mod: './kunden.js', fn: 'detail', nav: 'kunden', perm: 'kunden' },
  { re: /^\/intern\/produkte$/, mod: './produkte.js', nav: 'produkte' },
  { re: /^\/intern\/produkte\/ki-import$/, mod: './ki-import.js', nav: 'produkte', perm: 'produkte' },
  { re: /^\/intern\/produkte\/([^/]+)$/, mod: './assistent.js', nav: 'produkte' },
  { re: /^\/intern\/pim$/, mod: './pim-import.js', nav: 'pim', perm: 'freigabe' },
  { re: /^\/intern\/oberflaechen$/, mod: './oberflaechen.js', nav: 'oberflaechen', perm: 'team' },
  { re: /^\/intern\/team$/, mod: './team.js', nav: 'team', perm: 'team' },
  { re: /^\/intern\/zugangscodes$/, mod: './zugang.js', nav: 'zugang', perm: 'zugang' },
  { re: /^\/intern\/protokoll$/, mod: './protokoll.js', nav: 'protokoll', perm: 'protokoll' },
  { re: /^\/intern\/papierkorb$/, mod: './papierkorb.js', nav: 'papierkorb', perm: 'protokoll' },
];
const NAV = [
  { id: 'uebersicht', href: '/intern', icon: 'home', name: 'Übersicht' },
  { sec: 'Vertrieb', perm: 'konfigurationen' },
  { id: 'konfigurationen', href: '/intern/konfigurationen', icon: 'inbox', name: 'Konfigurationen', perm: 'konfigurationen', count: 'offen' },
  { id: 'kunden', href: '/intern/kunden', icon: 'users', name: 'Kunden', perm: 'kunden' },
  { sec: 'Produkte' },
  { id: 'produkte', href: '/intern/produkte', icon: 'box', name: 'Produkte' },
  { id: 'pim', href: '/intern/pim', icon: 'upload', name: 'ANTEROS-Daten', perm: 'freigabe', area: 'rack' },
  { sec: 'Verwaltung', perm: 'team' },
  { id: 'oberflaechen', href: '/intern/oberflaechen', icon: 'layers', name: 'Farben & Texturen', perm: 'team' },
  { id: 'team', href: '/intern/team', icon: 'shield', name: 'Team & Freischaltung', perm: 'team', count: 'wartend' },
  { id: 'zugang', href: '/intern/zugangscodes', icon: 'key', name: 'Zugangscodes', perm: 'zugang' },
  { id: 'protokoll', href: '/intern/protokoll', icon: 'log', name: 'Protokoll', perm: 'protokoll' },
  { id: 'papierkorb', href: '/intern/papierkorb', icon: 'trash', name: 'Papierkorb', perm: 'protokoll' },
];
/* Rack-Bereich: eigene Produktpflege (rack-produkt.js), keine Oberflächen-Bibliothek und kein KI-Import (beides Betriebseinrichtung) */
const routes = () => ROUTES.filter(r => BEREICH !== 'rack' || !/ki-import|oberflaechen/.test(r.mod));
const navItems = () => NAV.filter(n => (!n.perm || can(n.perm)) && !(BEREICH === 'rack' && n.id === 'oberflaechen') && (!n.area || n.area === BEREICH));
export const can = p => !!(app.user && app.user.perms && app.user.perms.includes(p));
/** Darf die Person diesen Bereich (betrieb = Betriebseinrichtungen, rack = IT Systems)? Verwaltung immer beide. */
export const hasArea = b => !!(app.user && (app.user.bereiche || ['betrieb', 'rack']).includes(b));
/** Ziel nach der Anmeldung: /intern oder – nur diese festen Ziele – zurück zum Rack-Konfigurator (?weiter=/rack) bzw. Raumplaner (?weiter=/raum) */
const afterLogin = () => { const w = new URLSearchParams(location.search).get('weiter'); return w === '/rack' || w === '/raum' ? w : BASE; };

/* ---------------------------------------------------------------------
   2. Start
   --------------------------------------------------------------------- */
start();
async function start() {
  const qs = new URLSearchParams(location.search);
  if (qs.get('bestaetigen')) { renderConfirm(qs.get('bestaetigen')); return; }
  if (qs.get('link')) { renderPasswordLink(qs.get('link')); return; }
  await loadSession();
  app.user = session.user;
  if (!app.user || app.user.kind !== 'staff') {
    renderLogin(qs.get('registrieren') === '1' ? 'neu' : 'login');
    if (qs.get('vergessen') === '1') { history.replaceState(null, '', '/intern'); forgotPassword({ bereich: 'mitarbeiter' }); }
    else if (qs.get('code') !== null) { history.replaceState(null, '', '/intern'); enterCode({ bereich: 'mitarbeiter', email: qs.get('email') || '' }); }
    return;
  }
  // Bereich der Person: wer nur den anderen Konfigurator betreut, landet direkt in dessen Mitarbeiterbereich
  if (!hasArea(BEREICH)) { location.replace(BEREICH === 'rack' ? '/intern' : '/rack/intern'); return; }
  // Nach Anmeldung mit Wiederherstellungscode: auf verbleibende Codes hinweisen
  const rest = sessionStorage.getItem('skl_2fa_rest');
  if (rest !== null) { sessionStorage.removeItem('skl_2fa_rest'); toast(`Mit Wiederherstellungscode angemeldet – noch ${rest} übrig. Unter „Zwei-Faktor“ neue Codes erzeugen oder das Handy neu einrichten.`, { kind: Number(rest) <= 3 ? 'err' : '', ms: 12000 }); }
  document.addEventListener('click', e => {
    if (e.target.closest('a[href="#zwei-faktor"]')) { e.preventDefault(); openTwoFactorDialog(); return; }
    const a = e.target.closest('a[href^="/intern"]:not([data-bereich-fest]), a[href^="/rack/intern"]:not([data-bereich-fest])');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault(); go(inner(a.getAttribute('href')));
  });
  window.addEventListener('popstate', async () => { if (app.leaveGuard && !(await app.leaveGuard())) { history.pushState(null, '', app.currentHref); return; } app.leaveGuard = null; route(); });
  window.addEventListener('beforeunload', e => { if (app.leaveGuard) { e.preventDefault(); e.returnValue = ''; } });
  initPalette({ go, items: paletteItems });
  route();
}
/** Einträge der Befehlsleiste ohne Suche: Aktionen und Seiten – nur, was die Rolle darf */
function paletteItems() {
  const acts = [
    can('konfigurationen') && { icon: 'plus', title: 'Neue Konfiguration', sub: BEREICH === 'rack' ? 'Rack-Konfigurator in neuem Tab' : 'Konfigurator in neuem Tab', href: KONFIGURATOR, words: 'neu anlegen erstellen angebot' },
    can('kunden') && { icon: 'users', title: 'Neuer Kunde', sub: 'Firma und Ansprechperson anlegen', href: '/intern/kunden/neu', words: 'neu anlegen erstellen' },
    can('produkte') && { icon: 'box', title: 'Neues Produkt', sub: 'Produkt-Assistent starten', href: '/intern/produkte?neu=1', words: 'neu anlegen erstellen' },
    can('produkte') && BEREICH !== 'rack' && { icon: 'wand', title: 'Produkt mit KI importieren', href: '/intern/produkte/ki-import', words: 'ki import' },
    can('zugang') && { icon: 'key', title: 'Zugangscode erstellen', sub: 'Einmal-Zugang zur Vorschau', href: '/intern/zugangscodes?neu=1', words: 'neu code einladung' },
    can('konfigurationen') && { icon: 'inbox', title: 'Eingang öffnen', sub: 'Neue Anfragen ohne Betreuung', href: '/intern/konfigurationen?filter=eingang', words: 'anfragen neu' },
    can('konfigurationen') && { icon: 'sap', title: 'SAP-Export herunterladen', sub: 'Bestellte, noch nicht übertragene Vorgänge (.csv)', run: () => import('../ui.js').then(u => u.download('/api/intern/sap-export')).catch(fail), words: 'sap csv export' },
    { icon: 'shield', title: 'Zwei-Faktor-Anmeldung', sub: 'Einrichten oder verwalten', run: () => openTwoFactorDialog(), words: '2fa sicherheit authenticator' },
    { icon: 'key', title: 'Passwort ändern', run: () => changePassword(), words: 'kennwort' },
    { icon: 'logout', title: 'Abmelden', run: () => leaveAndLogout(), words: 'logout' },
  ].filter(Boolean).map(x => ({ group: 'Aktionen', ...x }));
  const pages = navItems().filter(n => !n.sec).map(n => ({ group: 'Seiten', icon: n.icon, title: n.name, href: n.href, words: 'seite gehe' }));
  return [...acts, ...pages];
}

/* ---------------------------------------------------------------------
   3. Navigation
   --------------------------------------------------------------------- */
export async function go(href, { replace = false } = {}) {
  if (app.leaveGuard && !(await app.leaveGuard())) return;
  app.leaveGuard = null;
  href = outer(inner(href));
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  route();
}
async function leaveAndLogout() {
  if (app.leaveGuard && !(await app.leaveGuard())) return;
  app.leaveGuard = null;
  await logout(BASE);
}
let generation = 0;
/* Breite Tabellen scrollen auf schmalen Bildschirmen in sich selbst – die Seite läuft nie seitlich über */
function wrapWideTables(root) {
  for (const t of root.querySelectorAll('table')) {
    if (t.parentElement && t.parentElement.classList.contains('tscroll')) continue;
    const w = document.createElement('div'); w.className = 'tscroll'; t.replaceWith(w); w.append(t);
  }
}
/**
 * Verlauf am Rand waagerecht wischbarer Leisten (Reiter, Schrittleiste) nur zeigen, wenn dort wirklich mehr liegt.
 * Setzt .ueberlauf-l / .ueberlauf-r und hält sie bei Größenänderung und Wischen aktuell.
 * @param {HTMLElement} el
 */
export function randVerlauf(el) {
  if (!el || el.dataset.randVerlauf) return;
  el.dataset.randVerlauf = '1';
  const pruefen = () => {
    const mehr = el.scrollWidth - el.clientWidth > 2;
    el.classList.toggle('ueberlauf-l', mehr && el.scrollLeft > 2);
    el.classList.toggle('ueberlauf-r', mehr && el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  };
  el.addEventListener('scroll', pruefen, { passive: true });
  const ro = new ResizeObserver(() => { if (!el.isConnected) { ro.disconnect(); return; } pruefen(); });
  ro.observe(el); for (const k of el.children) ro.observe(k);
  pruefen();
}
let tableWatch = null;
function watchTables() {
  const el = document.getElementById('content'); if (!el || tableWatch) return;
  const scan = () => { wrapWideTables(el); for (const x of el.querySelectorAll('.tabs, .steps')) randVerlauf(x); };
  tableWatch = new MutationObserver(scan); tableWatch.observe(el, { childList: true, subtree: true });
  scan();
}
async function route() {
  const gen = ++generation;
  if (app.cleanup) { try { app.cleanup(); } catch { /* egal */ } app.cleanup = null; }
  const path = inner(location.pathname.replace(/\/$/, '')) || '/intern';
  const r = routes().find(x => x.re.test(path)) || ROUTES[0];
  const m = path.match(r.re);
  app.currentHref = location.pathname + location.search;
  app.params = { id: m && m[1] ? decodeURIComponent(m[1]) : null, query: new URLSearchParams(location.search) };
  renderShell(r.nav);
  const el = $('#content'); if (tableWatch) tableWatch.disconnect(); tableWatch = null; watchTables();
  if (r.perm && !can(r.perm)) { el.innerHTML = noteBox('lock', 'Keine Berechtigung', `Ihre Rolle „${esc(app.user.roleName)}“ darf diesen Bereich nicht öffnen. Wenn Sie ihn brauchen, bitten Sie die Verwaltung, Ihre Rolle anzupassen.`); return; }
  try {
    const mod = await import(r.mod);
    if (gen !== generation) return;
    await mod[r.fn || 'render'](el, app.params);
    if (gen === generation) {
      el.classList.remove('page-in'); void el.offsetWidth; el.classList.add('page-in');   // ruhiger Seitenwechsel
      const h1 = el.querySelector('h1'); if (h1) { document.title = `${h1.textContent.trim()} – SCHÄFER Mitarbeiterbereich`; rememberPage(app.currentHref, h1.textContent.trim()); }
    }
  } catch (e) {
    if (gen !== generation) return;
    console.error(e);
    el.innerHTML = `<div class="note err">${icon('warn')}<div>${errHtml(e.status !== undefined ? e : { message: 'Diese Seite konnte nicht geladen werden.', hint: 'Bitte neu laden. Bleibt der Fehler, dem Entwicklungsteam die Uhrzeit melden.' })}</div></div>`;
  }
  refreshCounts();
}
export async function refreshCounts() {
  try {
    const r = await api('/api/intern/uebersicht?zahlen=1');
    for (const [k, v] of [['offen', r.offen], ['wartend', r.wartend]]) { const n = $(`[data-count="${k}"]`); if (n) { n.textContent = v || ''; n.hidden = !v; } }
  } catch { /* Zähler sind nicht kritisch */ }
}

/* ---------------------------------------------------------------------
   4. Rahmen
   --------------------------------------------------------------------- */
function renderShell(active) {
  if (!$('.shell')) {
    const initials = String(app.user.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    $('#app').innerHTML = `<div class="shell"><aside class="side"><div class="brand"><a href="${BASE}" aria-label="Mitarbeiterbereich – Start">${logoImg(BEREICH === 'rack' ? 'it' : 'betrieb')}</a><small>${BEREICH === 'rack' ? 'IT-Racks · Mitarbeiterbereich' : 'Mitarbeiterbereich'}</small></div>
      <button class="btn quiet sm cms-nav-toggle" id="navToggle" aria-expanded="false">${icon('menu', 's')} Menü</button>
      <button class="side-search" id="bSearch" type="button" title="Suchen, springen, Aktionen">${icon('search', 's')}<span>Suchen …</span></button>
      <nav class="nav" id="nav" aria-label="Hauptnavigation"></nav>
      <div class="me"><button class="me-btn" id="bMe" type="button" aria-haspopup="menu" aria-expanded="false"><span class="av">${esc(initials)}</span><span class="nm"><b>${esc(app.user.name)}</b><span>${esc(app.user.roleName)} · ${esc(app.user.email)}</span></span>${icon('menu', 's')}</button></div></aside>
      <main class="content" id="content" tabindex="-1"></main></div>`;
    $('#navToggle').onclick = e => { const open = $('.side').classList.toggle('menu-open'); e.currentTarget.setAttribute('aria-expanded', String(open)); };
    $('#bSearch').onclick = () => openPalette();
    $('#bMe').onclick = e => { e.stopPropagation(); toggleMeMenu(); };
  }
  $('.side').classList.remove('menu-open');
  closeMeMenu();
  const items = navItems();
  $('#nav').innerHTML = items.map(n => n.sec ? `<div class="sec">${esc(n.sec)}</div>` : `<a href="${n.href}" ${n.id === active ? 'aria-current="page"' : ''}>${icon(n.icon)}<span>${esc(n.name)}</span>${n.count ? `<span class="cnt" data-count="${n.count}" hidden></span>` : ''}</a>`).join('');
  $('#content').innerHTML = '<div style="padding:60px;display:grid;place-items:center"><span class="spinner"></span></div>';
  window.scrollTo(0, 0);
}

/* Darstellung: hell (Standard), dunkel oder wie das Gerät – je Gerät gemerkt */
const THEME_KEY = 'skl_intern_darstellung';
function themeChoice() { try { const t = localStorage.getItem(THEME_KEY); return ['light', 'dark', 'system'].includes(t) ? t : 'light'; } catch { return 'light'; } }
function applyTheme() { const t = themeChoice(); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t; }
function setTheme(t) { try { localStorage.setItem(THEME_KEY, t); } catch { /* ohne Speicher gilt die Wahl bis zum Neuladen */ } applyTheme(); }
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* Konto-Menü: Passwort, Zwei-Faktor, Darstellung, Konfiguratoren, Bereichswechsel, Produktwelt, Abmelden, laufender Stand */
let versionText = '';
function closeMeMenu() { const m = $('.me-menu'); if (m) m.remove(); const b = $('#bMe'); if (b) b.setAttribute('aria-expanded', 'false'); }
function toggleMeMenu() {
  if ($('.me-menu')) { closeMeMenu(); return; }
  const m = document.createElement('div');
  m.className = 'me-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button role="menuitem" data-m="pw">${icon('key', 's')} Passwort ändern</button><button role="menuitem" data-m="2fa">${icon('shield', 's')} Zwei-Faktor-Anmeldung</button>
    <span class="lbl">Darstellung</span><div class="seg-mini" role="group" aria-label="Darstellung">${[['light', 'Hell'], ['dark', 'Dunkel'], ['system', 'System']].map(([k, n]) => `<button type="button" data-theme-set="${k}" aria-pressed="${themeChoice() === k}">${n}</button>`).join('')}</div>${BEREICH === 'rack'
      ? `<a role="menuitem" href="/rack" target="_blank" rel="noopener">${icon('cube', 's')} Rack-Konfigurator öffnen ↗</a>${hasArea('betrieb') ? `<a role="menuitem" href="/intern" data-bereich-fest>${icon('layers', 's')} Zum Bereich Betriebseinrichtung</a>` : ''}`
      : `<a role="menuitem" href="/konfigurator" target="_blank" rel="noopener">${icon('cube', 's')} Konfigurator öffnen ↗</a>${hasArea('rack') ? `<a role="menuitem" href="/rack/intern" data-bereich-fest title="Mitarbeiterbereich IT-Racks: Rack-Produkte und Rack-Konfigurationen">${icon('layers', 's')} Zum Bereich IT-Racks</a><a role="menuitem" href="/rack" target="_blank" rel="noopener" title="Interne Vorschau: Rack-Konfigurator von SCHÄFER IT-Systems">${icon('cube', 's')} Rack-Konfigurator (intern) ↗</a>` : ''}`}
    <a role="menuitem" href="/welt">${icon('globe', 's')} Produktwelt ansehen</a><hr>
    <button role="menuitem" data-m="out">${icon('logout', 's')} Abmelden</button><span class="ver" id="ver" title="Laufender Stand (Git-Commit, Build-Zeit)">${esc(versionText)}</span>`;
  $('.me').append(m); $('#bMe').setAttribute('aria-expanded', 'true');
  const act = { pw: () => changePassword(), '2fa': () => openTwoFactorDialog(), out: () => leaveAndLogout() };
  m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { closeMeMenu(); act[b.dataset.m](); });
  m.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = e => { e.stopPropagation(); setTheme(b.dataset.themeSet); m.querySelectorAll('[data-theme-set]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  m.querySelector('[role=menuitem]').focus();
  if (!versionText) fetch('/version.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => { if (!v) return; versionText = `Stand ${v.commit || 'lokal'} · ${new Date(v.gebaut).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}${v.umgebung ? ' · ' + v.umgebung : ''}${v.lokalGeaendert ? ' · lokale Änderungen' : ''}`; const el = $('#ver'); if (el) el.textContent = versionText; }).catch(() => {});
}
document.addEventListener('click', e => { if (!e.target.closest('.me')) closeMeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.me-menu')) { closeMeMenu(); $('#bMe').focus(); } });

/* ---------------------------------------------------------------------
   5. Anmelden, Konto beantragen, Code aus E-Mail, früher versendete Links
   --------------------------------------------------------------------- */
function loginFrame(inner) {
  $('#app').innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg-2)"><div class="card" style="width:min(480px,100%);padding:36px"><span class="logo-mark" style="margin-bottom:6px">${logoImg(BEREICH === 'rack' ? 'it' : 'betrieb', 'logo-img logo-lg')}</span>${inner}</div></main>`;
}
function renderLogin(tab = 'login') {
  const reg = tab === 'neu';
  loginFrame(`<h1 style="font-size:1.6rem;margin:18px 0 6px">Mitarbeiterbereich${BEREICH === 'rack' ? ' IT-Racks' : ''}</h1>
    <p class="muted" style="margin-bottom:18px">${reg ? 'Konto beantragen: Sie bestätigen zuerst Ihre E-Mail-Adresse, danach schaltet die Verwaltung Ihr Konto frei.' : 'Kunden betreuen, Konfigurationen teilen und Produkte pflegen.'}</p>
    <div class="chipsel" style="margin-bottom:18px"><button type="button" data-tab="login" aria-pressed="${!reg}">Anmelden</button><button type="button" data-tab="neu" aria-pressed="${reg}">Konto beantragen</button></div>
    <form id="lf" novalidate>
      ${reg ? '<div class="field"><label for="n">Vor- und Nachname</label><input id="n" autocomplete="name" required></div>' : ''}
      <div class="field"><label for="u">Dienstliche E-Mail-Adresse</label><input id="u" type="email" autocomplete="username" required autofocus></div>
      ${reg ? '<div class="field"><label for="t">Telefon (für Kunden sichtbar, optional)</label><input id="t" type="tel" autocomplete="tel"></div>' : ''}
      ${reg ? pwPairHtml({ id: 'p', help: 'Mindestens 10 Zeichen, nicht nur Ziffern, nicht Ihr Name.' }) : `<div class="field"><label for="p">Passwort</label><input id="p" type="password" autocomplete="current-password" required><div class="help"><button type="button" class="lnk" id="forgot">Passwort vergessen?</button></div></div>`}
      <div class="note err" id="e" hidden>${icon('warn')}<span></span></div>
      <button class="btn primary lg block" style="margin-top:8px">${reg ? 'Konto beantragen' : 'Anmelden'}</button>
      <p class="small muted" style="margin-top:18px">${reg ? 'Nach dem Absenden erhalten Sie einen 6-stelligen Code per E-Mail. Die Verwaltung sieht Ihre Anfrage danach unter „Team & Freischaltung“.' : 'Noch kein Konto? Oben „Konto beantragen“ wählen.'}</p>
      <p class="small" style="margin-top:8px">Code per E-Mail erhalten? <button type="button" class="lnk" id="codeIn">Code aus E-Mail eingeben</button></p>
      <p class="small" style="margin-top:8px"><a href="/konfigurator">Zum Konfigurator</a> · <a href="/portal">Kundenportal</a></p>
    </form>`);
  $$('[data-tab]').forEach(b => b.onclick = () => renderLogin(b.dataset.tab));
  if (!reg) $('#forgot').onclick = () => forgotPassword({ bereich: 'mitarbeiter', email: $('#u').value.trim() });
  $('#codeIn').onclick = () => enterCode({ bereich: 'mitarbeiter', email: $('#u').value.trim() });
  const pair = reg ? bindPwPair($('#lf'), 'p') : null;
  $('#lf').onsubmit = async ev => {
    ev.preventDefault(); const err = $('#e'); err.hidden = true;
    if (reg && !pair.check()) return;
    const btn = $('#lf button.primary'); btn.disabled = true;
    try {
      if (reg) {
        const body = { name: $('#n').value, email: $('#u').value, telefon: $('#t').value, passwort: pair.value(), passwortWiederholung: pair.repeat() };
        const r = await api('/api/auth/mitarbeiter/registrieren', { method: 'POST', body });
        loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 14px">Bitte E-Mail bestätigen</h1>${mailSentHtml(r.meldung)}<div id="sgCode" style="margin-top:18px"></div>
          <p class="small muted" style="margin:14px 0 0">Nicht angekommen? <button type="button" class="lnk" id="again">Erneut senden</button> · <a href="/intern">Zur Anmeldung</a></p>`);
        codeForm($('#sgCode'), { bereich: 'mitarbeiter', email: r.email || body.email, fixedEmail: true, submit: 'E-Mail-Adresse bestätigen', onDone: res => {
          if (res.art !== 'staff') { codeDone(res); return; }
          loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 10px">${res.schonBestaetigt ? 'Bereits bestätigt' : 'E-Mail-Adresse bestätigt'}</h1>
            <div class="note ok" style="margin-bottom:18px">${icon('check')}<span>${esc(res.schonBestaetigt ? 'Ihre E-Mail-Adresse ist schon bestätigt. Sobald Ihr Konto freigeschaltet ist, können Sie sich anmelden.' : res.meldung)}</span></div>
            <a class="btn primary lg block" href="/intern">Zur Anmeldung</a>`);
        } });
        $('#again').onclick = async () => { try { await api('/api/auth/mitarbeiter/registrieren', { method: 'POST', body }); toast('Die E-Mail wurde erneut gesendet. Es gilt nur der neueste Code.', { kind: 'ok' }); } catch (x) { toast(errText(x), { kind: 'err', ms: 8000 }); } };
        return;
      } else {
        const r = await api('/api/auth/mitarbeiter', { method: 'POST', body: { email: $('#u').value, passwort: $('#p').value } });
        if (r.zweiterSchritt === 'code') renderCodeStep();
        else if (r.zweiterSchritt === 'einrichten') renderSetupStep();
        else location.href = afterLogin();
      }
    } catch (x) { btn.disabled = false; err.hidden = false; $('span', err).innerHTML = errHtml(x); }
  };
}
/* E-Mail-Adresse bestätigen (Link aus der Registrierungs-E-Mail) */
async function renderConfirm(token) {
  loginFrame('<h1 style="font-size:1.5rem;margin:18px 0 6px">E-Mail-Adresse wird bestätigt …</h1><p class="muted">Einen Moment bitte.</p>');
  history.replaceState(null, '', '/intern');
  try {
    const r = await api(`/api/auth/bestaetigen/${encodeURIComponent(token)}`, { method: 'POST' });
    if (r.art === 'kunde') { location.href = r.weiter || '/portal'; return; }
    loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 10px">${r.schonBestaetigt ? 'Bereits bestätigt' : 'E-Mail-Adresse bestätigt'}</h1>
      <div class="note ok" style="margin-bottom:18px">${icon('check')}<span>${esc(r.schonBestaetigt ? 'Ihre E-Mail-Adresse ist schon bestätigt. Sobald Ihr Konto freigeschaltet ist, können Sie sich anmelden.' : r.meldung)}</span></div>
      <a class="btn primary lg block" href="/intern">Zur Anmeldung</a>`);
  } catch (e) {
    loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 12px">Bestätigung nicht möglich</h1><div class="note err">${icon('warn')}<span>${errHtml(e)}</span></div>
      <p style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn primary" href="/intern?registrieren=1">Erneut beantragen</a><a class="btn ghost" href="/intern">Zur Anmeldung</a></p>`);
  }
}
/* Zweiter Schritt: Code aus der App oder Wiederherstellungscode */
function renderCodeStep(recovery = false) {
  loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 6px">Bestätigungscode</h1>
    <p class="muted" style="margin-bottom:18px">${recovery ? 'Geben Sie einen Ihrer Wiederherstellungscodes ein (Form „abcde-fghjk“). Jeder Code gilt nur einmal.' : 'Öffnen Sie Ihre Authenticator-App und geben Sie den 6-stelligen Code für „SCHÄFER Konfigurator“ ein.'}</p>
    <form id="cf" novalidate>${recovery
      ? '<div class="field"><label for="c">Wiederherstellungscode</label><input id="c" class="input mono" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="16" required></div>'
      : codeField('c')}
      <div class="note err" id="e" hidden>${icon('warn')}<span></span></div>
      <button class="btn primary lg block" style="margin-top:8px">Anmelden</button>
      <p class="small" style="margin-top:18px"><a href="#" id="alt">${recovery ? 'Doch den Code aus der App verwenden' : 'Kein Zugriff auf die App? Wiederherstellungscode verwenden'}</a></p>
      <p class="small muted" style="margin-top:8px">Handy und Codes verloren? Die Verwaltung kann Ihre Zwei-Faktor-Anmeldung zurücksetzen. · <a href="/intern">Abbrechen</a></p></form>`);
  $('#c').focus();
  $('#alt').onclick = e => { e.preventDefault(); renderCodeStep(!recovery); };
  $('#cf').onsubmit = async ev => {
    ev.preventDefault(); const err = $('#e'); err.hidden = true;
    try {
      const r = await api('/api/auth/mitarbeiter/code', { method: 'POST', body: { code: $('#c').value } });
      if (r.art === 'wiederherstellung') sessionStorage.setItem('skl_2fa_rest', String(r.restCodes));
      location.href = afterLogin();
    } catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); if (x.code === 'zwei_faktor_abgelaufen') setTimeout(() => renderLogin(), 2500); }
  };
}
/* Zwei-Faktor ist für die Rolle Pflicht: vor der ersten Sitzung einrichten */
function renderSetupStep() {
  loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 6px">Zwei-Faktor einrichten</h1>
    <p class="muted" style="margin-bottom:18px">Für Ihre Rolle ist eine zweite Bestätigung per Authenticator-App Pflicht. Das dauert etwa eine Minute.</p><div id="su"></div>`);
  $('.card').style.width = 'min(640px,100%)';
  runSetup($('#su'), { start: '/api/auth/mitarbeiter/einrichten', confirm: '/api/auth/mitarbeiter/einrichten/bestaetigen', onCodes: codes => {
    $('#su').innerHTML = `${codesBlock(codes)}<button class="btn primary lg block" style="margin-top:16px" id="go">Weiter zum Mitarbeiterbereich</button>`;
    wireCodes($('#su'), codes, $('#go')); $('#go').onclick = () => { location.href = afterLogin(); };
  } });
}
async function renderPasswordLink(token) {
  let info;
  try { info = await api(`/api/link/${encodeURIComponent(token)}`); }
  catch (e) { loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 12px">Link nicht mehr gültig</h1><div class="note err">${icon('warn')}<span>${errHtml(e)}</span></div><p style="margin-top:18px"><a class="btn primary" href="/intern">Zur Anmeldung</a></p>`); return; }
  loginFrame(`<h1 style="font-size:1.5rem;margin:18px 0 6px">Neues Passwort festlegen</h1><p class="muted" style="margin-bottom:18px">Für ${esc(info.email)}.</p>
    <form id="lf" novalidate><input type="hidden" autocomplete="username" value="${esc(info.email)}">${pwPairHtml({ id: 'p1', label: 'Neues Passwort', help: 'Mindestens 10 Zeichen, nicht nur Ziffern, nicht Ihr Name.', autofocus: true })}
    <div class="note err" id="e" hidden>${icon('warn')}<span></span></div><button class="btn primary lg block">Speichern</button></form>`);
  const pair = bindPwPair($('#lf'), 'p1');
  $('#lf').onsubmit = async ev => {
    ev.preventDefault(); const err = $('#e'); err.hidden = true;
    if (!pair.check()) return;
    try { await api(`/api/link/${encodeURIComponent(token)}`, { method: 'POST', body: { passwort: pair.value(), passwortWiederholung: pair.repeat() } }); toast('Passwort gespeichert – bitte jetzt anmelden.', { kind: 'ok' }); history.replaceState(null, '', '/intern'); renderLogin(); }
    catch (x) { err.hidden = false; $('span', err).innerHTML = errHtml(x); }
  };
}

/* ---------------------------------------------------------------------
   6. Gemeinsame Bausteine
   --------------------------------------------------------------------- */
export function pageHead({ title, lead = '', crumbs = '', acts = '' }) {
  return `${crumbs ? `<div class="crumbs">${crumbs}</div>` : ''}<div class="page-h"><div><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
}
/** Erklärung: zugeklappt (Titel sichtbar, Text auf Klick) – hält die Seiten ruhig, ohne Inhalt zu verlieren */
export const helpBox = (title, text) => `<details class="hint"><summary>${icon('info')}${title}</summary><div>${text}</div></details>`;
/** Wichtiger Hinweis zum aktuellen Zustand: immer sichtbar */
export const noteBox = (ic, title, text) => `<div class="helpbox">${icon(ic)}<div><b>${title}</b>${text}</div></div>`;
/** Kopf einer Bereichskarte (.area): Symbol, Titel, kurzer Text, rechts Kennzeichen oder Knöpfe */
export const areaHead = (ic, title, text = '', acts = '') => `<div class="area-h">${ic ? `<span class="ic">${icon(ic)}</span>` : ''}<div><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
/** Ganze Bereichskarte: Kopf und Inhalt; flach = Inhalt ohne Innenabstand (Tabellen, Listen) */
export const area = (ic, title, text, body, { acts = '', flat = false, attr = '' } = {}) => `<section class="card area" ${attr}>${areaHead(ic, title, text, acts)}<div class="${flat ? 'area-flat' : 'area-b'}">${body}</div></section>`;
/** Schalter Ein/Aus (.sw) */
export const switchHtml = (attr, text) => `<label class="sw"><input type="checkbox" ${attr}><span>${text}</span></label>`;
/** Leerer Zustand in einer Karte */
export const emptyState = (ic, title, text = '') => `<div class="empty-state">${icon(ic)}<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}</div>`;
/** Fläche kurz aufleuchten lassen (gespeichert, abgelegt) */
export const flash = el => { if (!el) return; el.classList.remove('saved'); void el.offsetWidth; el.classList.add('saved'); };
/** Reiterleiste (.tabs): reiter = [[id, Name, Symbol], …]; die Inhalte tragen data-panel="id" */
export const tabsHtml = (reiter, label = 'Bereiche') => `<div class="tabs" role="tablist" aria-label="${esc(label)}">${reiter.map(([id, name, ic]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="false">${ic ? icon(ic) : ''}<span>${name}</span><span class="cnt" data-cnt="${id}" hidden></span></button>`).join('')}<span class="thumb" aria-hidden="true"></span></div>`;
/**
 * Reiter anschließen: zeigt den Reiter aus der Adresse (?bereich=) oder den ersten und merkt die Wahl in der Adresse.
 * @returns {{ show: (id: string, merken?: boolean) => void, count: (id: string, n: number) => void, marker: () => void, current: () => string }}
 */
export function initTabs(el, reiter, { param = 'bereich', onShow = null } = {}) {
  const tabs = el.querySelector('.tabs'), thumb = tabs.querySelector('.thumb');
  let aktiv = '';
  const marker = () => { const b = tabs.querySelector('[aria-selected="true"]'); if (!b) return; thumb.style.width = `${b.offsetWidth}px`; thumb.style.transform = `translateX(${b.offsetLeft}px)`; };
  const show = (id, merken = true) => {
    if (!reiter.some(r => r[0] === id)) id = reiter[0][0];
    aktiv = id;
    for (const b of tabs.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    for (const p of el.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== id;
    marker();
    tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (merken) { const u = new URL(location.href); u.searchParams.set(param, id); history.replaceState(history.state, '', u); app.currentHref = u.pathname + u.search; }
    if (onShow) onShow(id);
  };
  for (const b of tabs.querySelectorAll('[data-tab]')) b.onclick = () => show(b.dataset.tab);
  const count = (id, n) => { const c = tabs.querySelector(`[data-cnt="${id}"]`); if (!c) return; c.textContent = n || ''; c.hidden = !n; requestAnimationFrame(marker); };
  // Marker folgt der Breite; der Beobachter endet von selbst, sobald die Seite ersetzt wurde
  const watch = new ResizeObserver(() => { if (tabs.isConnected) marker(); else watch.disconnect(); }); watch.observe(tabs);
  document.fonts?.ready.then(marker);
  // Erster Stand ohne Bewegung: der Marker sitzt sofort am gewählten Reiter
  thumb.style.transition = 'none';
  show(new URL(location.href).searchParams.get(param) || reiter[0][0], false);
  requestAnimationFrame(() => requestAnimationFrame(() => { thumb.style.transition = ''; }));
  return { show, count, marker, current: () => aktiv };
}
/** Fehler als Hinweis unten rechts – immer mit Lösungsweg */
export const fail = e => toast(errText(e), { kind: 'err', ms: 9000 });
/**
 * Code für Einladung oder Passwort-Neusetzen anzeigen. gesendet = der Server hat ihn schon per E-Mail geschickt;
 * sonst am Telefon weitergeben, kopieren oder über das eigene E-Mail-Programm senden (die E-Mail enthält keinen Link).
 * @param {{ title: string, code: string, seite: string, email?: string, text?: string, subject?: string, days: number, gesendet?: boolean }} o
 */
export function showCode({ title, code, seite, email = '', text = '', subject = 'Ihr Zugang zum SCHÄFER Konfigurator', days, gesendet = false }) {
  const steps = [`${seite} öffnen`, '„Code aus E-Mail eingeben“ wählen', `E-Mail-Adresse${email ? ` ${email}` : ''} und Code ${code} eingeben, dann das Passwort wählen`];
  const body = `${text}\n\nIhr Code: ${code}\n\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nDer Code ist ${days} Tage gültig und gilt nur einmal.`;
  const d = openDialog({ title, cls: 'narrow', body: `${gesendet ? `<div class="note ok" style="margin-bottom:14px">${icon('mail')}<span>Eine E-Mail mit dem Code wurde an <b>${esc(email)}</b> gesendet. Den Code unten nur weitergeben (z. B. am Telefon), falls sie nicht ankommt.</span></div>` : `<p>${esc(text)}</p>`}
      <div class="field" style="margin-top:14px"><label for="cd">Persönlicher Code (${days} Tage gültig, nur einmal nutzbar)</label><input id="cd" class="input mono" value="${esc(code)}" readonly style="font-size:1.5rem;letter-spacing:.25em"></div>
      <ol class="small" style="margin:0 0 14px;padding-left:20px;display:grid;gap:4px">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="note warn">${icon('warn')}<span>Nur an die richtige Person geben: Wer E-Mail-Adresse und Code kennt, kann das Passwort festlegen.</span></div>`,
    foot: `<button class="btn ghost" id="cp">${icon('copy', 's')} Code kopieren</button>${gesendet ? '<button class="btn primary" data-close>Fertig</button>' : email ? `<a class="btn primary" href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">${icon('mail', 's')} E-Mail öffnen</a>` : ''}` });
  d.$('#cp').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Code kopiert.', { kind: 'ok' }); } catch { d.$('#cd').select(); toast('Kopieren nicht möglich – der Code ist markiert, bitte kopieren.'); } };
  return d;
}
/** Link zu einer geteilten Konfiguration anzeigen (Kunde hat schon ein Konto; Anmeldung nötig) */
export function showLink({ title, link, email = '', text = '', subject = 'Ihr Zugang zum SCHÄFER Konfigurator', days = null, gesendet = false }) {
  const once = days !== null;
  const body = `${text}\n\n${link}${once ? `\n\nDer Link ist ${days} Tage gültig und kann nur einmal verwendet werden.` : ''}`;
  const d = openDialog({ title, cls: 'narrow', body: `${gesendet ? `<div class="note ok" style="margin-bottom:14px">${icon('mail')}<span>Eine E-Mail mit dem Link wurde an <b>${esc(email)}</b> gesendet. Den Link unten nur verwenden, falls sie nicht ankommt.</span></div>` : `<p>${esc(text)}</p>`}<div class="field" style="margin-top:14px"><label for="lnk">${once ? `Persönlicher Link (${days} Tage gültig, nur einmal nutzbar)` : 'Link zur Konfiguration (Anmeldung nötig)'}</label><input id="lnk" value="${esc(link)}" readonly></div>
      ${once ? `<div class="note warn">${icon('warn')}<span>Nur an die richtige Person geben: Wer den Link hat, kann das Passwort festlegen.</span></div>` : ''}`,
    foot: `<button class="btn ghost" id="cp">${icon('copy', 's')} Kopieren</button>${gesendet ? '<button class="btn primary" data-close>Fertig</button>' : email ? `<a class="btn primary" href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">${icon('mail', 's')} E-Mail öffnen</a>` : ''}` });
  d.$('#cp').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link kopiert.', { kind: 'ok' }); } catch { d.$('#lnk').select(); toast('Kopieren nicht möglich – der Link ist markiert, bitte kopieren.'); } };
  return d;
}
export { $, $$, esc, icon, api, toast };
