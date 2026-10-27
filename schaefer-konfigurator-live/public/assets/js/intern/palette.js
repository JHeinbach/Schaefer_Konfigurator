/* =====================================================================
   Mitarbeiterbereich – Befehlsleiste (⌘K / Strg+K) und Tastenkürzel
   ---------------------------------------------------------------------
   Inhalt
     1. Befehlsleiste: Seiten, Aktionen und zuletzt Geöffnetes sofort; ab 2 Zeichen zusätzlich
        Treffer in Kunden, Konfigurationen, Produkten und Team (GET /api/intern/suche) –
        nur, was die eigene Rolle sehen darf (prüft der Server)
     2. Bedienung: Pfeiltasten, Enter, Esc; Maus
     3. Tastenkürzel: ⌘K oder / öffnet die Leiste, ? zeigt alle Kürzel, „g“ + Buchstabe springt
        zu einer Seite, „n“ legt einen neuen Kunden an
     4. Zuletzt geöffnet: die letzten 8 Seiten (nur in diesem Browser gespeichert)
   ===================================================================== */
import { esc, icon, api, openDialog } from '../ui.js';

const RECENT_KEY = 'skl_intern_zuletzt';
let ctx = null;       // { go, items: () => Item[], jumps: Record<string, string> }
let openEl = null;

/** @typedef {{ group: string, icon: string, title: string, sub?: string, href?: string, run?: () => void, words?: string }} Item */

/* ---------------------------------------------------------------------
   4. Zuletzt geöffnet
   --------------------------------------------------------------------- */
export function rememberPage(href, title) {
  if (!title || href === '/intern') return;
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(x => x.href !== href);
    list.unshift({ href, title: String(title).slice(0, 120) });
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch { /* privater Modus: ohne Verlauf */ }
}
function recent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; } }

/* ---------------------------------------------------------------------
   1./2. Befehlsleiste
   --------------------------------------------------------------------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function openPalette(initial = '') {
  if (!ctx || openEl) return;
  const ov = document.createElement('div');
  ov.className = 'palette-ov';
  ov.innerHTML = `<div class="palette" role="dialog" aria-modal="true" aria-label="Befehlsleiste">
    <div class="pin">${icon('search')}<input id="palQ" placeholder="Suchen oder Befehl … (Kunde, Nummer, Produkt, „neu“)" autocomplete="off" spellcheck="false" aria-controls="palR" aria-autocomplete="list"></div>
    <div class="res" id="palR" role="listbox"></div>
    <div class="pfoot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> auswählen</span><span><span class="kbd">Enter</span> öffnen</span><span><span class="kbd">Esc</span> schließen</span><span><span class="kbd">?</span> alle Tastenkürzel</span></div></div>`;
  document.body.append(ov);
  openEl = ov;
  const prevFocus = document.activeElement;
  const input = ov.querySelector('#palQ'), res = ov.querySelector('#palR');
  let items = [], sel = 0, seq = 0;
  const close = () => { ov.remove(); openEl = null; document.removeEventListener('keydown', onKey, true); if (prevFocus && prevFocus.focus) prevFocus.focus(); };
  const choose = it => { close(); if (!it) return; if (it.run) it.run(); else if (it.href) { if (/^https?:|^\/(?!intern|rack\/intern)/.test(it.href)) window.open(it.href, '_blank', 'noopener'); else ctx.go(it.href); } };
  const paint = () => {
    if (!items.length) { res.innerHTML = '<div class="none">Nichts gefunden. Tipp: Firmenname, Konfigurationsnummer (z. B. K26-…) oder Produktname eingeben.</div>'; return; }
    let last = '';
    res.innerHTML = items.map((it, i) => {
      const head = it.group !== last ? `<div class="grp">${esc(it.group)}</div>` : '';
      last = it.group;
      return `${head}<button type="button" class="it" role="option" data-i="${i}" aria-selected="${i === sel}"><span class="ii">${icon(it.icon)}</span><span class="tx"><b>${esc(it.title)}</b>${it.sub ? `<span>${esc(it.sub)}</span>` : ''}</span>${it.keys ? `<span class="kbd">${esc(it.keys)}</span>` : ''}</button>`;
    }).join('');
    res.querySelectorAll('.it').forEach(b => {
      b.onmouseenter = () => { sel = Number(b.dataset.i); mark(); };
      b.onclick = () => choose(items[Number(b.dataset.i)]);
    });
    mark();
  };
  const mark = () => res.querySelectorAll('.it').forEach(b => { const on = Number(b.dataset.i) === sel; b.setAttribute('aria-selected', String(on)); if (on) b.scrollIntoView({ block: 'nearest' }); });
  const local = text => {
    const t = norm(text);
    const base = ctx.items();
    const rec = recent().map(r => ({ group: 'Zuletzt geöffnet', icon: 'clock', title: r.title, sub: r.href.replace('/intern', '') || '/', href: r.href }));
    if (!t) return [...rec.slice(0, 5), ...base];
    return [...base, ...rec].filter(it => norm(`${it.title} ${it.sub || ''} ${it.words || ''}`).includes(t));
  };
  const update = async () => {
    const text = input.value.trim(), my = ++seq;
    items = local(text); sel = 0; paint();
    if (text.length < 2) return;
    try {
      const r = await api('/api/intern/suche?q=' + encodeURIComponent(text));
      if (my !== seq || !openEl) return;
      const found = [
        ...r.konfigurationen.map(c => ({ group: 'Konfigurationen', icon: 'inbox', title: `${c.id} · ${c.title}`, sub: c.firma || 'ohne Kunde', href: `/intern/konfigurationen/${encodeURIComponent(c.id)}` })),
        ...r.kunden.map(k => ({ group: 'Kunden', icon: 'users', title: k.firma, sub: [k.name, k.email, k.kundennummer].filter(Boolean).join(' · '), href: `/intern/kunden/${k.id}` })),
        ...r.produkte.map(p => ({ group: 'Produkte', icon: 'box', title: p.name, sub: p.id, href: `/intern/produkte/${encodeURIComponent(p.id)}` })),
        ...r.team.map(u => ({ group: 'Team', icon: 'user', title: u.name, sub: u.email, href: '/intern/team' })),
      ];
      items = [...found, ...items]; sel = 0; paint();
    } catch { /* Suche ist Komfort – lokale Treffer bleiben */ }
  };
  let t;
  input.oninput = () => { clearTimeout(t); t = setTimeout(update, 140); };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(items[sel]); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  input.value = initial;
  input.focus();
  update();
}

/* ---------------------------------------------------------------------
   3. Tastenkürzel
   --------------------------------------------------------------------- */
export function showShortcuts() {
  const jumps = Object.entries(ctx ? ctx.jumps : {});
  openDialog({ title: 'Tastenkürzel', cls: 'narrow', body: `<div class="keys">
    <span class="kbd">⌘ K</span><span>Befehlsleiste: suchen, springen, Aktionen (Windows: Strg + K)</span>
    <span class="kbd">/</span><span>Befehlsleiste öffnen</span>
    <span class="kbd">n</span><span>Neuer Kunde</span>
    ${jumps.map(([k, x]) => `<span class="kbd">g ${esc(k)}</span><span>Zu „${esc(x.name)}“</span>`).join('')}
    <span class="kbd">?</span><span>Diese Übersicht</span>
    <span class="kbd">Esc</span><span>Dialog oder Leiste schließen</span></div>
    <p class="small muted" style="margin-top:14px">Kürzel wirken nicht, während Sie in ein Eingabefeld schreiben.</p>` });
}
const typing = el => el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName));
/**
 * @param {{ go: (href: string) => void, items: () => Item[], jumps: Record<string, { name: string, href: string }>, onNew?: () => void }} c
 */
export function initPalette(c) {
  ctx = c;
  let gAt = 0;
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (openEl) return; openPalette(); return; }
    if (openEl || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || document.querySelector('.overlay')) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); return; }
    if (e.key === '?') { e.preventDefault(); showShortcuts(); return; }
    if (e.key === 'g') { gAt = Date.now(); return; }
    if (Date.now() - gAt < 1200 && ctx.jumps[e.key]) { e.preventDefault(); gAt = 0; ctx.go(ctx.jumps[e.key].href); return; }
    if (e.key === 'n' && ctx.onNew) { e.preventDefault(); ctx.onNew(); }
  });
}
