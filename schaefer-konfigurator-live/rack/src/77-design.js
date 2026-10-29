/* =====================================================================
   DESIGNSPRACHE – „Werkstattlicht“ (Standard) oder „SCHÄFER Linie“ (wie schaefer-it-systems.de)
   Die SCHÄFER Linie ist eine zweite Gestaltungsebene über derselben Oberfläche (Stil: 01-schaefer-linie.css):
   Open Sans, klare Linien statt Schatten, die Abschnitte als Schritte oben statt einer langen Liste.
   Es gibt keine zweite Logik: Abschnitte, Auswahl, Kameraführung und Zusammenfassung bleiben dieselben,
   im Schrittmodus ist nur jeweils ein Abschnitt sichtbar (App.step).
   Umschalten unten in der Konfigurationsspalte und in der Fußzeile; die Wahl bleibt auf diesem Gerät
   (localStorage 'rk-design'), ?design=schaefer bzw. ?design=klassisch in der Adresse setzt sie ebenfalls
   (die Startprüfung in 00-head.html wendet sie vor dem ersten Zeichnen an).
   ===================================================================== */
const Design = (() => {
  const root = document.documentElement;
  const NAMES = { klassisch: 'Werkstattlicht', schaefer: 'SCHÄFER Linie' };
  let ready = false, opening = false;
  const stepsOn = () => root.dataset.design === 'schaefer';
  const cats = () => $$('#pbody > .cat');
  const title = id => SEC_TITLE[id] || id;
  const two = n => String(n).padStart(2, '0');
  // lange, feine Pfeile wie in der Schrittführung der SCHÄFER-Website
  const ARROW = { prev: '<svg viewBox="0 0 32 12" aria-hidden="true"><path d="M31 6H1m5-5L1 6l5 5"/></svg>', next: '<svg viewBox="0 0 32 12" aria-hidden="true"><path d="M1 6h30m-5-5 5 5-5 5"/></svg>' };

  /* ---------- Gerüst: Schrittleiste über den Abschnitten, Blättern darunter, Umschalter ganz unten ---------- */
  function build() {
    const body = $('#pbody'); if (!body || $('#dsNav')) return;
    // direkt unter dem Titel: Vorlagen und Suche gehören zum ersten Schritt und stehen darunter
    ($('#panel .reco') || body).insertAdjacentHTML('beforebegin', `<div class="ds-anchor" id="dsAnchor"></div><nav class="ds-nav" id="dsNav" aria-label="Konfigurationsschritte">
      <div class="ds-row"><button class="ds-arr" data-ds="prev" aria-label="Vorheriger Schritt">${ARROW.prev}</button><div class="ds-tabs" id="dsTabs" role="tablist" aria-label="Schritte"></div><button class="ds-arr" data-ds="next" aria-label="Nächster Schritt">${ARROW.next}</button></div>
      <div class="ds-prog" aria-hidden="true"><i id="dsProg"></i></div></nav>`);
    body.insertAdjacentHTML('afterend', '<div class="ds-pager" id="dsPager"></div>');
    $('#panel').insertAdjacentHTML('beforeend', '<div class="ds-switch-wrap"><button class="ds-switch" data-ds="toggle" id="dsSwitch"></button></div>');
    const nav = $('.lfoot nav'); if (nav) nav.insertAdjacentHTML('beforeend', '<button class="ds-foot" data-ds="toggle" id="dsFoot"></button>');
    document.addEventListener('click', onClick);
    $('#dsTabs').addEventListener('keydown', onKey);
    // Suche liegt im ersten Schritt: der Such-Knopf der Leiste führt dorthin, bevor er das Feld ansteuert
    $('#cbSearch')?.addEventListener('click', () => { if (stepsOn() && App.step !== 0) go(0, { scroll: false }); }, true);
  }
  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null; if (!t) return;
    const b = t.closest('[data-ds], [data-ds-go]'); if (!b) return;
    if (b.dataset.dsGo) { go(ACC.findIndex(a => a.id === b.dataset.dsGo)); return; }
    const a = b.dataset.ds;
    if (a === 'prev') go(App.step - 1);
    else if (a === 'next') go(App.step + 1);
    else if (a === 'sum') $('#sumBtn')?.click();
    else if (a === 'toggle') set(stepsOn() ? 'klassisch' : 'schaefer', { remember: true });
  }
  function onKey(e) {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); go(App.step + d);
    requestAnimationFrame(() => $('#dsTabs [aria-selected="true"]')?.focus());
  }

  /* ---------- Schritt wechseln: dieselbe Ansteuerung wie in der Liste (Ansicht, Speichern), danach nach oben ---------- */
  function go(i, { scroll = true } = {}) {
    if (i < 0 || i >= ACC.length || !stepsOn()) return;
    goStep(i, { scroll: false });
    if (!scroll) return;
    const a = $('#dsAnchor'); if (!a) return;
    const y = a.getBoundingClientRect().top + scrollY - ($('#cbar')?.offsetHeight || 0);
    if (scrollY > y + 1) { Shell.spy.hold(900); window.scrollTo({ top: y, behavior: Motion.reduce ? 'auto' : 'smooth' }); }
  }

  /* ---------- Sichtbarkeit und Beschriftung folgen App.step (nach jedem Zeichnen der Abschnitte) ---------- */
  function sync() {
    if (!ready) return;
    const on = stepsOn(), list = cats(), n = list.length;
    if (!n) return;
    const i = Math.max(0, Math.min(n - 1, App.step || 0));
    list.forEach((el, k) => { el.hidden = on && k !== i; });
    if (!on) return;
    if (App.step !== i) App.step = i;
    root.classList.toggle('ds-first', i === 0);
    const id = ACC[i]?.id;
    // Standardmäßig eingeklappte Abschnitte (Bestückung, Zubehör) sind als Schritt immer offen
    if (id && catClosed(id) && !opening) { opening = true; (App.ui.catClosed ||= {})[id] = false; try { renderAcc(); } finally { opening = false; } return; }
    const h = list[i].querySelector('.cat-h'); if (h) h.dataset.dsStep = `Schritt ${i + 1} von ${n}`;
    const flags = stepFlags();
    const tabs = $('#dsTabs'), key = ACC.map(a => a.id).join('|');
    if (tabs.dataset.k !== key) {
      tabs.dataset.k = key;
      tabs.innerHTML = ACC.map((a, k) => `<button class="ds-tab" role="tab" data-ds-go="${esc(a.id)}" aria-controls="sec-${esc(a.id)}"><span class="n">${two(k + 1)}</span><span class="t">${esc(title(a.id))}</span><i class="flag" hidden></i></button>`).join('');
    }
    $$('.ds-tab', tabs).forEach((b, k) => {
      const sel = k === i, a = ACC[k];
      b.setAttribute('aria-selected', sel); b.tabIndex = sel ? 0 : -1;
      b.classList.toggle('past', k < i);
      b.title = secSummary(a.id) || title(a.id);
      const fl = b.querySelector('.flag'); fl.hidden = !flags[a.id]; fl.className = 'flag ' + (flags[a.id] || '');
    });
    $('#dsProg').style.transform = `scaleX(${(i + 1) / n})`;
    $('[data-ds="prev"]', $('#dsNav')).disabled = i === 0;
    $('[data-ds="next"]', $('#dsNav')).disabled = i === n - 1;
    const prev = ACC[i - 1], next = ACC[i + 1];
    const pager = `${prev ? `<button class="btn ghost ds-back" data-ds="prev">${icon('left', 's')}<span>${esc(title(prev.id))}</span></button>` : '<span></span>'}`
      + (next ? `<button class="btn primary ds-next" data-ds="next"><span><small>Weiter</small>${esc(title(next.id))}</span>${icon('right', 's')}</button>`
        : `<button class="btn primary ds-next" data-ds="sum"><span><small>Fertig</small>Zusammenfassung</span>${icon('right', 's')}</button>`);
    const pg = $('#dsPager'); if (pg.dataset.k !== pager) { pg.dataset.k = pager; pg.innerHTML = pager; }
    // aktiven Reiter in die Leiste holen, ohne die Seite zu bewegen
    const act = tabs.children[i];
    if (act) { const l = act.offsetLeft - 12, r = act.offsetLeft + act.offsetWidth + 12; if (l < tabs.scrollLeft) tabs.scrollTo({ left: l, behavior: 'smooth' }); else if (r > tabs.scrollLeft + tabs.clientWidth) tabs.scrollTo({ left: r - tabs.clientWidth, behavior: 'smooth' }); }
  }
  function label() {
    const other = stepsOn() ? 'klassisch' : 'schaefer';
    const s = $('#dsSwitch'); if (s) s.innerHTML = `${icon('sliders', 's')}<span>Designsprache: <b>${NAMES[stepsOn() ? 'schaefer' : 'klassisch']}</b></span><span class="ds-sw-to">Zu ${NAMES[other]} wechseln</span>`;
    const f = $('#dsFoot'); if (f) f.textContent = `Designsprache: ${NAMES[other]}`;
    $('meta[name="theme-color"]')?.setAttribute('content', stepsOn() ? '#FFFFFF' : '#F5F7F9');
  }

  /* ---------- Umschalten ---------- */
  function set(mode, { remember = false } = {}) {
    if (!NAMES[mode]) return;
    if (remember) try { localStorage.setItem('rk-design', mode); } catch (e) {}
    if ((root.dataset.design || 'klassisch') === mode) return;
    if (mode === 'schaefer') root.dataset.design = mode; else delete root.dataset.design;
    label(); sync();
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Bühne hat eine andere Fläche: Leinwand und Bildausschnitt neu einpassen
    requestAnimationFrame(() => { try { Stage.resize(); } catch (e) {} Shell.spy.reset(); });
    toast(`Designsprache „${NAMES[mode]}“`, { ms: 2200 });
  }
  function init() { build(); ready = true; label(); sync(); }
  return { init, sync, set, get steps() { return stepsOn(); } };
})();
