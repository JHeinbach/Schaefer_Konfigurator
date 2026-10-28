/* =====================================================================
   Produktwelt – Seiteneinblendung „Unsere Produkte“ für beide Konfiguratoren
   ---------------------------------------------------------------------
   Inhalt
     1. Fotos: echte SCHÄFER-Aufnahmen je Produkt (Freisteller, geschlossen/offen) – productPhotos()
     2. createProductDrawer(): Aufbau, Öffnen/Schließen (von links, Karten gestaffelt), Fokus, Esc
     3. Karten: Foto, beim Überfahren zweite Perspektive (offen bzw. 3D-Ansicht), Name, Preis
   Ersetzt das alte Hauptmenü und die ganzseitige Produktübersicht: Ein Ort, um das Produkt zu wechseln.
   Konto-Funktionen stehen nur im Kontomenü rechts, Rechtliches unten in der Einblendung und in der Fußzeile.
   ===================================================================== */

/* ---------- 1. Fotos ----------
   Studioaufnahmen von schaefer-betriebseinrichtungen.com bzw. schaefer-it-systems.de, als WebP freigestellt
   (public/assets/img/fotos). Zuordnung über Grundmodell (Racks) bzw. Name und Kategorie. */
const F = n => `/assets/img/fotos/${n}.webp`;
const RACK_PHOTOS = { is1server: 'rack-server', is1network: 'rack-netzwerk', is1colo: 'rack-colocation', is1ip54: 'rack-ip54', px: 'rack-px', nt: 'rack-nt' };
// Je Familie mehrere Motive: gleiche Familien zeigen abwechselnd verschiedene Fotos (Paar = geschlossen, offen).
// Ohne passendes Foto (Registratur, Container, Lochblech …) bleibt das 3D-Titelbild – lieber das echte Produkt als ein ähnliches.
const FAMILIES = [
  [/spind|garderobe/, [['spind-sockel', 'spind-sitzbank-offen'], ['spind-sitzbank', 'spind-sitzbank-offen'], ['spind-fuesse', 'spind-sockel-4'], ['spind-2-abteile', 'spind-sockel']]],
  [/umwelt|gefahrstoff/, [['umweltschrank', 'umweltschrank-t30'], ['umweltschrank-t30', 'umweltschrank']]],
  [/registratur|container|lochblech|regal/, null],
  [/werkstattschrank|materialschrank|magazinschrank|stahlschrank|werkstatt-/, [['materialschrank', 'materialschrank-offen'], ['fluegeltuerschrank', 'fluegeltuerschrank-offen']]],
  [/büroschrank|bueroschrank|aktenschrank|flügeltür|fluegeltuer/, [['fluegeltuerschrank', 'fluegeltuerschrank-offen']]],
];
/** @param {{ id?: string, name?: string, category?: string, rackModel?: string, external?: string }} item @param {Record<string, number>} [seen] Zähler je Familie (abwechselnde Motive) */
export function productPhotos(item, seen = {}) {
  if (item.rackModel && RACK_PHOTOS[item.rackModel]) { const n = RACK_PHOTOS[item.rackModel]; return item.rackModel === 'nt' ? [F(n)] : [F(n), F(n + '-offen')]; }
  if (item.external === '/rack') return [F('rack-server'), F('rack-server-offen')];
  if (item.external === '/') return [F('spind-sitzbank'), F('materialschrank-offen')];
  const t = `${item.name || ''} ${item.category || ''}`.toLowerCase();
  for (const [re, pairs] of FAMILIES) {
    if (!re.test(t)) continue;
    if (!pairs) return [];
    const k = String(re), i = seen[k] || 0; seen[k] = i + 1;
    return pairs[i % pairs.length].map(F);
  }
  return [];
}

/* ---------- 2. Einblendung ---------- */
const ESC = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SVG = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  x: SVG('<path d="M6 6l12 12M18 6 6 18"/>'), right: SVG('<path d="m9.5 5 7 7-7 7"/>'), ext: SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  phone: SVG('<path d="M6.5 3.5h3l1.5 4-2 1.5a10 10 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>'),
  mail: SVG('<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="m4 6.5 8 6.5 8-6.5"/>'),
};

/**
 * @param {{ eyebrow: string, title: string, lead?: string, hero?: { src: string, title: string, text: string },
 *   items: () => Array<{ id: string, name: string, category?: string, price?: string, photos?: string[], image?: string, href?: string, external?: boolean, current?: boolean, draft?: boolean }>,
 *   note?: string, phone?: string, onPick: (item: any) => void, onRequest?: () => void, legal?: Array<{ label: string, href: string }> }} opts
 */
export function createProductDrawer(opts) {
  const root = document.createElement('div');
  root.className = 'pdw'; root.id = 'productDrawer'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'pdwTitle');
  document.body.append(root);
  let filter = '', lastFocus = null, closeTimer = 0, isOpen = false;

  /* ---------- 3. Karten ---------- */
  const card = (it, i) => {
    const [a, b] = it.photos && it.photos.length ? it.photos : [it.image].filter(Boolean);
    const alt = b || (it.photos && it.photos.length && it.image ? it.image : '');
    const img = a ? `<img class="pa${it.photos && it.photos.length ? ' photo' : ''}" src="${ESC(a)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">${alt ? `<img class="pb${alt === it.image ? ' render' : ' photo'}" src="${ESC(alt)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}` : '<span class="pdw-ph"></span>';
    const tag = it.current ? 'button type="button"' : `a href="${ESC(it.href || '#')}"`;
    return `<${tag} class="pdw-card${it.current ? ' cur' : ''}${alt ? ' has-b' : ''}" data-pid="${ESC(it.id)}" style="--i:${Math.min(i, 10)}">
      <span class="pdw-img">${img}${it.current ? '<span class="pdw-badge">Geöffnet</span>' : it.draft ? '<span class="pdw-badge draft">Entwurf</span>' : ''}</span>
      <span class="pdw-b">${it.category ? `<span class="pdw-cat">${ESC(it.category)}</span>` : ''}<span class="pdw-t">${ESC(it.name)}</span>
        <span class="pdw-f"><span class="pdw-pr">${ESC(it.price || '')}</span><span class="pdw-go" aria-hidden="true">${it.external ? IC.ext : IC.right}</span></span></span>
    </${tag.split(' ')[0]}>`;
  };
  function render() {
    const list = opts.items();
    const cats = [...new Set(list.map(p => p.category).filter(Boolean))];
    if (filter && !cats.includes(filter)) filter = '';
    const shown = list.filter(p => !filter || p.category === filter);
    const h = opts.hero;
    root.innerHTML = `<div class="pdw-scrim" data-pdw-close></div>
      <aside class="pdw-panel">
        <header class="pdw-h"><div><span class="pdw-eye">${ESC(opts.eyebrow)}</span><h2 id="pdwTitle">${ESC(opts.title)}</h2></div><button class="xbtn pdw-x" type="button" data-pdw-close aria-label="Schließen">${IC.x}</button></header>
        <div class="pdw-scroll">
          ${h ? `<figure class="pdw-hero"><img src="${ESC(h.src)}" alt="" decoding="async"><figcaption><b>${ESC(h.title)}</b><span>${ESC(h.text)}</span></figcaption></figure>` : ''}
          ${opts.lead ? `<p class="pdw-lead">${ESC(opts.lead)}</p>` : ''}
          ${cats.length > 1 ? `<nav class="pdw-cats" aria-label="Kategorien"><button type="button" data-pdw-cat="" aria-pressed="${!filter}">Alle<span>${list.length}</span></button>${cats.map(c => `<button type="button" data-pdw-cat="${ESC(c)}" aria-pressed="${filter === c}">${ESC(c)}</button>`).join('')}</nav>` : ''}
          <div class="pdw-grid">${shown.map(card).join('') || '<p class="pdw-empty">Derzeit sind keine Produkte verfügbar.</p>'}</div>
          ${opts.note ? `<p class="pdw-note">${ESC(opts.note)}</p>` : ''}
          <section class="pdw-help"><div><b>Persönliche Beratung</b><span>Unser Vertrieb plant mit Ihnen – auch vor Ort.</span></div>
            <div class="pdw-help-acts">${opts.phone ? `<a class="btn ghost sm" href="tel:${ESC(opts.phone.replace(/[^+\d]/g, ''))}">${IC.phone}${ESC(opts.phone)}</a>` : ''}${opts.onRequest ? `<button class="btn ghost sm" type="button" data-pdw-request>${IC.mail}Beratung anfragen</button>` : ''}</div></section>
          ${opts.legal && opts.legal.length ? `<footer class="pdw-legal">${opts.legal.map(l => `<a href="${ESC(l.href)}" target="_top" rel="noopener">${ESC(l.label)}</a>`).join('')}</footer>` : ''}
        </div>
      </aside>`;
  }
  const focusables = () => [...root.querySelectorAll('button, [href]')].filter(x => !x.disabled && x.offsetParent !== null);
  function open() {
    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    render(); root.hidden = false; isOpen = true;
    document.documentElement.classList.add('pdw-lock');
    // Startzustand erst berechnen lassen, dann einblenden – ohne auf Animations-Frames zu warten (die bleiben in
    // verdeckten Fenstern aus, die Einblendung wäre sonst unsichtbar)
    void root.offsetWidth; root.classList.add('on');
    setTimeout(() => { const c = root.querySelector('.pdw-card.cur') || root.querySelector('.pdw-x'); c && c.focus({ preventScroll: true }); }, 60);
  }
  function close() {
    if (!isOpen) return; isOpen = false;
    root.classList.remove('on'); root.classList.add('off');
    document.documentElement.classList.remove('pdw-lock');
    closeTimer = setTimeout(() => { root.hidden = true; root.classList.remove('off'); }, 460);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-pdw-close]')) { close(); return; }
    if (t.closest('[data-pdw-request]')) { close(); opts.onRequest && opts.onRequest(); return; }
    const c = t.closest('[data-pdw-cat]');
    if (c) { filter = c.dataset.pdwCat; const top = root.querySelector('.pdw-scroll').scrollTop; render(); root.querySelector('.pdw-scroll').scrollTop = top; root.classList.add('refilter'); setTimeout(() => root.classList.remove('refilter'), 700); return; }
    const k = t.closest('.pdw-card');
    if (k) {
      const it = opts.items().find(x => x.id === k.dataset.pid); if (!it) return;
      if (it.current) { e.preventDefault(); close(); return; }
      if (!it.external) { e.preventDefault(); close(); opts.onPick(it); }
    }
  });
  document.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { const f = focusables(); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  return { open, close, render, get isOpen() { return isOpen; } };
}
