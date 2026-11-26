/* =====================================================================
   Einheitliches Auswahlmenü – ersetzt die eingebauten Menüs von macOS und Windows
   ---------------------------------------------------------------------
   Inhalt
     1. Aufrüsten: jedes <select> (außer mehrfach/Listenform/data-nativ) bekommt einen
        Knopf im SCHÄFER-Stil; das echte <select> bleibt unsichtbar im Dokument und trägt
        weiter Wert, Formular und Ereignisse (change/input) – bestehender Code muss nichts ändern
     2. Abgleich: Wert, Optionen, gesperrt/ausgeblendet werden laufend übernommen
        (Beobachter, value/selectedIndex am Element, change-Ereignisse)
     3. Liste: öffnet unter dem Knopf (oder darüber, wenn unten kein Platz ist), Gruppen,
        gesperrte Einträge, Suchfeld ab 12 Einträgen, Bedienung mit Maus, Touch und Pfeiltasten;
        <option data-farbe="#RRGGBB"> zeigt einen Farbpunkt in Liste und Knopf (Farbwahl)
     4. Start: alle vorhandenen und künftig eingefügten <select> automatisch

   Eingebunden im Mitarbeiterbereich, Kundenportal, Raumplaner und beiden Konfiguratoren.
   Gestaltung in /assets/css/auswahl.css (Farben über die Grundwerte der jeweiligen Seite).
   ===================================================================== */

const CSS_HREF = '/assets/css/auswahl.css';
const SUCHE_AB = 12;
const fertig = new WeakMap();   // select → Steuerung
let offen = null;               // { sel, liste, knopf, ... } der geöffneten Liste
let zaehler = 0;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PFEIL = '<svg class="aw-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
const HAKEN = '<svg class="aw-haken" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const LUPE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
// Farbpunkt nur für echte Farbangaben (#RGB … #RRGGBBAA) – nie beliebiger Text im Stil
const farbeVon = o => { const f = o?.dataset?.farbe || ''; return /^#[0-9a-f]{3,8}$/i.test(f) ? f : ''; };

function ladeCss() {
  if (document.querySelector(`link[href="${CSS_HREF}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS_HREF;
  document.head.appendChild(l);
}

/* ---------------------------------------------------------------------
   1. Aufrüsten
   --------------------------------------------------------------------- */
const passend = s => s instanceof HTMLSelectElement && !s.multiple && !(s.size > 1) && !s.hasAttribute('data-nativ') && !fertig.has(s);

function aufruesten(sel) {
  if (!passend(sel)) return;
  const id = `aw${++zaehler}`;
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'aw-knopf';
  knopf.id = `${id}-k`;
  knopf.setAttribute('aria-haspopup', 'listbox');
  knopf.setAttribute('aria-expanded', 'false');
  knopf.innerHTML = `<i class="aw-farbe" hidden></i><span class="aw-text"></span>${PFEIL}`;
  // Beschriftung übernehmen: <label for>, aria-label oder title
  const lab = sel.id ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) : null;
  if (lab) { if (!lab.id) lab.id = `${id}-l`; knopf.setAttribute('aria-labelledby', `${lab.id} ${knopf.id}`); }
  else if (sel.getAttribute('aria-label')) knopf.setAttribute('aria-label', sel.getAttribute('aria-label'));
  if (sel.title) knopf.title = sel.title;
  sel.classList.add('aw-nativ');
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');
  sel.after(knopf);

  const ctl = { sel, knopf, aktualisieren: () => abgleichen(ctl) };
  fertig.set(sel, ctl);

  // Wert im Code gesetzt (sel.value = …) → Knopf sofort mitführen
  for (const prop of ['value', 'selectedIndex']) {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    Object.defineProperty(sel, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); abgleichen(ctl); } });
  }
  sel.addEventListener('change', () => abgleichen(ctl));
  sel.addEventListener('input', () => abgleichen(ctl));
  sel.addEventListener('focus', () => knopf.focus());
  sel.form?.addEventListener('reset', () => setTimeout(() => abgleichen(ctl)));
  if (lab) lab.addEventListener('click', e => { if (e.target === lab) { e.preventDefault(); knopf.focus(); } });
  new MutationObserver(() => abgleichen(ctl)).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ['disabled', 'hidden', 'style', 'class', 'label', 'selected', 'required', 'aria-invalid'] });

  knopf.addEventListener('click', () => (offen && offen.sel === sel ? schliessen(true) : oeffnen(ctl)));
  knopf.addEventListener('keydown', e => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); oeffnen(ctl); }
  });
  abgleichen(ctl);
}

/* ---------------------------------------------------------------------
   2. Abgleich
   --------------------------------------------------------------------- */
function abgleichen(ctl) {
  const { sel, knopf } = ctl;
  if (!sel.isConnected) { knopf.remove(); fertig.delete(sel); return; }
  if (knopf.previousElementSibling !== sel) sel.after(knopf);   // Element wurde verschoben
  const o = sel.options[sel.selectedIndex];
  const leer = !o || o.value === '';
  knopf.querySelector('.aw-text').textContent = o ? (o.label || o.textContent).trim() : '';
  const punkt = knopf.querySelector('.aw-farbe'), farbe = farbeVon(o);
  punkt.hidden = !farbe; punkt.style.background = farbe;
  knopf.classList.toggle('aw-leer', leer && !!o);
  knopf.disabled = sel.disabled;
  // Größe, Ränder und Sichtbarkeit wie das ursprüngliche Feld (Klassen und Inline-Stil)
  const extra = [...sel.classList].filter(c => c !== 'aw-nativ').join(' ');
  knopf.className = `aw-knopf${extra ? ' ' + extra : ''}${leer && o ? ' aw-leer' : ''}`;
  const stil = sel.getAttribute('style') || '';
  if (knopf.dataset.stil !== stil) { knopf.dataset.stil = stil; knopf.setAttribute('style', stil); }
  knopf.hidden = sel.hidden;
  if (sel.getAttribute('aria-invalid')) knopf.setAttribute('aria-invalid', sel.getAttribute('aria-invalid')); else knopf.removeAttribute('aria-invalid');
  if (offen && offen.sel === sel) zeichneListe();
}

/* ---------------------------------------------------------------------
   3. Liste
   --------------------------------------------------------------------- */
function eintraege(sel) {
  const out = [];
  for (const kind of sel.children) {
    if (kind.tagName === 'OPTGROUP') {
      if (kind.hidden) continue;
      out.push({ gruppe: kind.label });
      for (const o of kind.children) if (o.tagName === 'OPTION' && !o.hidden) out.push({ o, aus: o.disabled || kind.disabled });
    } else if (kind.tagName === 'OPTION' && !kind.hidden) out.push({ o: kind, aus: kind.disabled });
  }
  return out;
}

function oeffnen(ctl) {
  if (ctl.sel.disabled) return;
  schliessen(false);
  const liste = document.createElement('div');
  liste.className = 'aw-liste';
  liste.setAttribute('role', 'listbox');
  liste.id = `${ctl.knopf.id}-liste`;
  liste.tabIndex = -1;
  const lbl = ctl.knopf.getAttribute('aria-labelledby'); if (lbl) liste.setAttribute('aria-labelledby', lbl);
  // dunkle Darstellung der Seite übernehmen (Mitarbeiterbereich)
  const theme = ctl.knopf.closest('[data-theme]')?.getAttribute('data-theme') || document.documentElement.dataset.theme;
  if (theme) liste.dataset.theme = theme;
  const mitSuche = ctl.sel.options.length >= SUCHE_AB;
  liste.innerHTML = `${mitSuche ? `<label class="aw-suche">${LUPE}<input type="search" placeholder="Suchen …" aria-label="Einträge durchsuchen" autocomplete="off" spellcheck="false"></label>` : ''}<div class="aw-eintraege"></div>`;
  document.body.appendChild(liste);
  offen = { ...ctl, liste, filter: '', aktiv: -1 };
  ctl.knopf.setAttribute('aria-expanded', 'true');
  ctl.knopf.setAttribute('aria-controls', liste.id);
  ctl.knopf.classList.add('aw-offen');
  zeichneListe();
  offen.aktiv = Math.max(0, offen.sichtbar.findIndex(x => x.o === ctl.sel.options[ctl.sel.selectedIndex]));
  markiere(true);
  platzieren();
  const such = liste.querySelector('input');
  (such || liste).focus({ preventScroll: true });
  if (such) such.addEventListener('input', () => { offen.filter = such.value.trim().toLowerCase(); offen.aktiv = 0; zeichneListe(); markiere(true); });
  liste.addEventListener('keydown', tasten);
  liste.addEventListener('mousedown', e => { if (!e.target.closest('input')) e.preventDefault(); });
  liste.addEventListener('click', e => {
    const b = e.target.closest('.aw-eintrag');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    waehle(Number(b.dataset.i));
  });
  liste.addEventListener('pointermove', e => {
    const b = e.target.closest('.aw-eintrag'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    const i = Number(b.dataset.i); if (i !== offen.aktiv) { offen.aktiv = i; markiere(false); }
  });
}

function zeichneListe() {
  if (!offen) return;
  const alle = eintraege(offen.sel);
  const f = offen.filter;
  const sichtbar = [];
  let html = '', gruppe = null;
  for (const x of alle) {
    if (x.gruppe !== undefined) { gruppe = x.gruppe; continue; }
    const text = (x.o.label || x.o.textContent).trim();
    if (f && !text.toLowerCase().includes(f)) continue;
    if (gruppe !== null) { html += `<div class="aw-gruppe" role="presentation">${esc(gruppe)}</div>`; gruppe = null; }
    const i = sichtbar.length;
    const gewaehlt = x.o.selected;
    sichtbar.push(x);
    html += `<div class="aw-eintrag${gewaehlt ? ' aw-gewaehlt' : ''}${x.o.value === '' ? ' aw-leer' : ''}" role="option" id="${offen.liste.id}-${i}" data-i="${i}" aria-selected="${gewaehlt}"${x.aus ? ' aria-disabled="true"' : ''}>${farbeVon(x.o) ? `<i class="aw-farbe" style="background:${farbeVon(x.o)}"></i>` : ''}<span>${esc(text)}</span>${HAKEN}</div>`;
  }
  offen.sichtbar = sichtbar;
  offen.liste.querySelector('.aw-eintraege').innerHTML = html || '<div class="aw-nichts">Keine Treffer</div>';
}

function markiere(scroll) {
  if (!offen) return;
  for (const b of offen.liste.querySelectorAll('.aw-eintrag')) b.classList.toggle('aw-aktiv', Number(b.dataset.i) === offen.aktiv);
  const b = offen.liste.querySelector(`[data-i="${offen.aktiv}"]`);
  if (b) { offen.knopf.setAttribute('aria-activedescendant', b.id); offen.liste.setAttribute('aria-activedescendant', b.id); if (scroll) b.scrollIntoView({ block: 'nearest' }); }
}

function platzieren() {
  if (!offen) return;
  const r = offen.knopf.getBoundingClientRect();
  const l = offen.liste;
  if (!offen.knopf.isConnected || (r.width === 0 && r.height === 0)) { schliessen(false); return; }
  const rand = 8, abstand = 6;
  const vh = window.innerHeight, vw = document.documentElement.clientWidth;
  const breite = Math.max(r.width, Math.min(320, vw - 2 * rand));
  l.style.minWidth = `${Math.round(Math.min(breite, vw - 2 * rand))}px`;
  l.style.maxWidth = `${Math.round(Math.max(r.width, Math.min(480, vw - 2 * rand)))}px`;
  const unten = vh - r.bottom - rand - abstand, oben = r.top - rand - abstand;
  const hoch = Math.min(l.scrollHeight, 360);
  const nachOben = unten < Math.min(hoch, 220) && oben > unten;
  const maxH = Math.max(120, Math.min(360, nachOben ? oben : unten));
  l.style.maxHeight = `${Math.round(maxH)}px`;
  l.classList.toggle('aw-oben', nachOben);
  const w = l.offsetWidth;
  const x = Math.min(Math.max(rand, r.left), vw - w - rand);
  l.style.left = `${Math.round(x)}px`;
  l.style.top = nachOben ? `${Math.round(r.top - abstand - Math.min(l.offsetHeight, maxH))}px` : `${Math.round(r.bottom + abstand)}px`;
}

function waehle(i) {
  if (!offen) return;
  const x = offen.sichtbar[i]; if (!x || x.aus) return;
  const { sel } = offen;
  const vorher = sel.value;
  schliessen(true);
  if (x.o.value === vorher && x.o.selected) return;
  x.o.selected = true;
  abgleichen(fertig.get(sel));
  sel.dispatchEvent(new Event('input', { bubbles: true }));
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}

let tippen = '', tippZeit = 0;
function tasten(e) {
  if (!offen) return;
  const n = offen.sichtbar.length;
  const naechste = (start, dir) => { let i = start; for (let k = 0; k < n; k++) { i = (i + dir + n) % n; if (!offen.sichtbar[i].aus) return i; } return start; };
  if (e.key === 'ArrowDown') { e.preventDefault(); offen.aktiv = naechste(offen.aktiv, 1); markiere(true); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); offen.aktiv = naechste(offen.aktiv < 0 ? 0 : offen.aktiv, -1); markiere(true); }
  else if (e.key === 'Home') { e.preventDefault(); offen.aktiv = naechste(-1, 1); markiere(true); }
  else if (e.key === 'End') { e.preventDefault(); offen.aktiv = naechste(n, -1); markiere(true); }
  else if (e.key === 'Enter' || (e.key === ' ' && e.target.tagName !== 'INPUT')) { e.preventDefault(); waehle(offen.aktiv); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(true); }
  else if (e.key === 'Tab') { schliessen(false); }
  else if (e.key.length === 1 && e.target.tagName !== 'INPUT' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    // Anfangsbuchstaben tippen springt zum passenden Eintrag
    const jetzt = Date.now(); tippen = jetzt - tippZeit > 700 ? e.key.toLowerCase() : tippen + e.key.toLowerCase(); tippZeit = jetzt;
    const i = offen.sichtbar.findIndex(x => !x.aus && (x.o.label || x.o.textContent).trim().toLowerCase().startsWith(tippen));
    if (i >= 0) { offen.aktiv = i; markiere(true); }
  }
}

function schliessen(fokus) {
  if (!offen) return;
  const { knopf, liste } = offen;
  offen = null;
  liste.remove();
  knopf.setAttribute('aria-expanded', 'false');
  knopf.removeAttribute('aria-activedescendant');
  knopf.classList.remove('aw-offen');
  if (fokus && knopf.isConnected) knopf.focus({ preventScroll: true });
}

/* ---------------------------------------------------------------------
   4. Start
   --------------------------------------------------------------------- */
function alleAufruesten(wurzel) {
  if (wurzel instanceof HTMLSelectElement) aufruesten(wurzel);
  else if (wurzel.querySelectorAll) for (const s of wurzel.querySelectorAll('select')) aufruesten(s);
}

export function starteAuswahl() {
  if (window.__auswahlAktiv) return; window.__auswahlAktiv = true;
  ladeCss();
  alleAufruesten(document);
  new MutationObserver(liste => {
    for (const m of liste) for (const n of m.addedNodes) if (n.nodeType === 1) alleAufruesten(n);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('pointerdown', e => { if (offen && !offen.liste.contains(e.target) && !offen.knopf.contains(e.target)) schliessen(false); }, true);
  window.addEventListener('resize', () => schliessen(false));
  document.addEventListener('scroll', e => { if (offen && !offen.liste.contains(e.target)) platzieren(); }, true);
}
/** Einzelnes Feld sofort aufrüsten (z. B. in einem gerade geöffneten Dialog) */
export const auswahlAufruesten = alleAufruesten;

starteAuswahl();
