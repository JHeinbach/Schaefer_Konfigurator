/* =====================================================================
   DESIGNSPRACHE – „Werkstattlicht“ (Standard) oder „SCHÄFER Linie“ (wie schaefer-it-systems.de)
   Die SCHÄFER Linie ist eine zweite Gestaltungsebene über derselben Oberfläche (Stil: 01-schaefer-linie.css):
   Open Sans, weiche 9-px-Rundungen, feine graue Rahmen, blaue Pillen-Knöpfe und die Schrittführung des
   Edge-Konfigurators der Website („02 / 09 Maße & Farbe ⌄“ zwischen langen Pfeilen, darunter die Fortschrittslinie).
   Es gibt keine zweite Logik: Abschnitte, Auswahl, Kameraführung und Zusammenfassung bleiben dieselben,
   im Schrittmodus ist nur jeweils ein Abschnitt sichtbar (App.step).
   Umschalten unten in der Konfigurationsspalte und in der Fußzeile; die Wahl bleibt auf diesem Gerät
   (localStorage 'rk-design'), ?design=schaefer bzw. ?design=klassisch in der Adresse setzt sie ebenfalls
   (die Startprüfung in 00-head.html wendet sie vor dem ersten Zeichnen an).
   Inhalt
     1. Texte und Zeichen  2. Gerüst  3. Bedienung  4. Schritt wechseln  5. Abgleich mit App.step  6. Umschalten
   ===================================================================== */
const Design = (() => {
  const root = document.documentElement;
  const NAMES = { klassisch: 'Werkstattlicht', schaefer: 'SCHÄFER Linie' };
  let ready = false, opening = false;
  const stepsOn = () => root.dataset.design === 'schaefer';
  const cats = () => $$('#pbody > .cat');
  const title = id => SEC_TITLE[id] || id;
  const two = n => String(n).padStart(2, '0');

  /* ---------- 1. Texte und Zeichen ---------- */
  // Einleitung je Schritt, wie auf der Website: was hier entschieden wird – ohne Kennwerte
  const LEAD = {
    model: 'Wählen Sie das Grundmodell Ihres Racks. Alle weiteren Schritte passen sich dem gewählten Modell an.',
    size: 'Legen Sie Breite, Höhe, Tiefe und Farbe fest. Die Höhe in Höheneinheiten (HE) bestimmt, wie viel Platz Ihre Geräte haben.',
    doors: 'Türen und Dach bestimmen Zugang, Belüftung und Kabeleinführung – passend zu Ihrem Aufstellort.',
    setup: 'Unterbau, Seitenwände und Anordnung: So steht Ihr Rack sicher und passend im Raum.',
    climate: 'Die passende Klimatisierung hält Ihre Geräte zuverlässig auf Temperatur – von der passiven Belüftung bis zur aktiven Kühlung.',
    power: 'Wählen Sie, wie Ihre Geräte im Rack mit Strom versorgt werden.',
    security: 'Schließsystem, Überwachung und Brandschutz schützen Ihre Technik vor unbefugtem Zugriff und Schäden.',
    fit: 'Planen Sie die Bestückung mit Beispielgeräten. So sehen Sie, wie viel Platz im Rack frei bleibt.',
    acc: 'Zubehör, das zu Ihrer Konfiguration passt – bereits auf Ihr Rack abgestimmt.',
  };
  const LEAD_ECHT = {
    model: 'Das Produkt mit allen Ausführungen, die es laut Artikelstamm gibt.',
    size: 'Legen Sie Breite, Höhe, Tiefe und Farbe fest. Wählbar sind nur Maße, die es als Artikel gibt.',
    setup: 'Aufstellung und Seitenwände – angeboten wird, was es für diesen Schrank als Artikel gibt.',
    doors: 'Türen und Dach – angeboten wird, was es für diesen Schrank als Artikel gibt.',
    climate: 'Klimatisierung – angeboten wird, was es für diesen Schrank als Artikel gibt.',
    acc: 'Zubehör, das zu diesem Schrank gehört.',
  };
  // lange, feine Pfeile wie in der Schrittführung der SCHÄFER-Website
  const ARROW = {
    prev: '<svg class="ds-long" viewBox="0 0 32 12" aria-hidden="true"><path d="M31 6H1m5-5L1 6l5 5"/></svg>',
    next: '<svg class="ds-long" viewBox="0 0 32 12" aria-hidden="true"><path d="M1 6h30m-5-5 5 5-5 5"/></svg>',
  };

  /* ---------- 2. Gerüst: Schrittführung unter dem Titel, Blättern unter dem Abschnitt, Umschalter ganz unten ---------- */
  function build() {
    const body = $('#pbody'); if (!body || $('#dsNav')) return;
    // direkt unter dem Titel: Vorlagen und Suche gehören zum ersten Schritt und stehen darunter
    ($('#panel .reco') || body).insertAdjacentHTML('beforebegin', `<div class="ds-anchor" id="dsAnchor"></div><nav class="ds-nav" id="dsNav" aria-label="Konfigurationsschritte">
      <div class="ds-row"><button class="ds-arr" data-ds="prev" aria-label="Vorheriger Schritt">${ARROW.prev}</button>
        <button class="ds-cur" data-ds="menu" id="dsCur" aria-haspopup="true" aria-expanded="false" aria-controls="dsMenu"><span class="n num" id="dsNum"></span><span class="t" id="dsName"></span>${icon('down', 's')}</button>
        <button class="ds-arr" data-ds="next" aria-label="Nächster Schritt">${ARROW.next}</button></div>
      <div class="ds-segs" id="dsSegs"></div>
      <div class="ds-menu" id="dsMenu" role="menu" aria-label="Alle Schritte" hidden></div></nav>`);
    body.insertAdjacentHTML('afterend', '<div class="ds-pager" id="dsPager"></div>');
    $('#panel').insertAdjacentHTML('beforeend', '<div class="ds-switch-wrap"><button class="ds-switch" data-ds="toggle" id="dsSwitch"></button></div>');
    const nav = $('.lfoot nav'); if (nav) nav.insertAdjacentHTML('beforeend', '<button class="ds-foot" data-ds="toggle" id="dsFoot"></button>');
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen()) { menu(false); $('#dsCur').focus(); } });
    // Suche liegt im ersten Schritt: der Such-Knopf der Leiste führt dorthin, bevor er das Feld ansteuert
    $('#cbSearch')?.addEventListener('click', () => { if (stepsOn() && App.step !== 0) go(0, { scroll: false }); }, true);
  }

  /* ---------- 3. Bedienung ---------- */
  const menuOpen = () => !$('#dsMenu').hidden;
  function menu(open) {
    const m = $('#dsMenu'); if (!m) return;
    if (open) renderMenu();
    m.hidden = !open; $('#dsCur').setAttribute('aria-expanded', open);
    if (open) requestAnimationFrame(() => m.querySelector('[aria-current="step"]')?.focus({ preventScroll: true }));
  }
  function renderMenu() {
    const flags = stepFlags(), i = App.step;
    $('#dsMenu').innerHTML = ACC.map((a, k) => `<button class="ds-mi${k < i ? ' past' : ''}" role="menuitem" data-ds-go="${esc(a.id)}"${k === i ? ' aria-current="step"' : ''}><span class="n num">${two(k + 1)}</span><span class="t">${esc(title(a.id))}<small>${esc(secSummary(a.id) || '')}</small></span>${flags[a.id] ? `<i class="flag ${flags[a.id]}" title="${flags[a.id] === 'err' ? 'Fehler in diesem Schritt' : 'Hinweis in diesem Schritt'}"></i>` : ''}</button>`).join('');
  }
  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null; if (!t) return;
    if (menuOpen() && !t.closest('#dsMenu, #dsCur')) menu(false);
    const b = t.closest('[data-ds], [data-ds-go]'); if (!b) return;
    if (b.dataset.dsGo) { menu(false); go(ACC.findIndex(a => a.id === b.dataset.dsGo)); return; }
    const a = b.dataset.ds;
    if (a === 'prev') go(App.step - 1);
    else if (a === 'next') go(App.step + 1);
    else if (a === 'menu') menu(!menuOpen());
    else if (a === 'sum') $('#sumBtn')?.click();
    else if (a === 'toggle') set(stepsOn() ? 'klassisch' : 'schaefer', { remember: true });
  }

  /* ---------- 4. Schritt wechseln: dieselbe Ansteuerung wie in der Liste (Ansicht, Speichern), danach nach oben ---------- */
  function go(i, { scroll = true } = {}) {
    if (i < 0 || i >= ACC.length || !stepsOn()) return;
    goStep(i, { scroll: false });
    if (!scroll) return;
    const a = $('#dsAnchor'); if (!a) return;
    $('#panel').scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- 5. Sichtbarkeit und Beschriftung folgen App.step (nach jedem Zeichnen der Abschnitte) ---------- */
  function sync() {
    if (!ready) return;
    const on = stepsOn(), list = cats(), n = list.length;
    if (!n) return;
    const i = Math.max(0, Math.min(n - 1, App.step || 0));
    list.forEach((el, k) => { el.hidden = on && k !== i; });
    if (!on) return;
    if (App.step !== i) App.step = i;
    root.classList.toggle('ds-first', i === 0);
    const id = ACC[i]?.id, el = list[i];
    // Standardmäßig eingeklappte Abschnitte (Bestückung, Zubehör) sind als Schritt immer offen
    if (id && catClosed(id) && !opening) { opening = true; (App.ui.catClosed ||= {})[id] = false; try { renderAcc(); } finally { opening = false; } return; }
    // Einleitung unter der Überschrift; die Kurzfassung darunter heißt „Ihre Auswahl“
    let lead = el.querySelector('.ds-lead');
    if (!lead) { lead = document.createElement('p'); lead.className = 'ds-lead'; el.querySelector('.cat-h')?.after(lead); }
    // Echte Daten (ANTEROS): eigene Einleitung, wo der Schritt nur Importiertes zeigt
    const text = (nurAnteros(App.state) && LEAD_ECHT[id]) || LEAD[id] || '';
    lead.textContent = text; lead.hidden = !text;
    // Schrittführung
    $('#dsNum').textContent = `${two(i + 1)} / ${two(n)}`;
    $('#dsName').textContent = title(id);
    const segs = $('#dsSegs'), key = ACC.map(a => a.id).join('|'), flags = stepFlags();
    if (segs.dataset.k !== key) {
      segs.dataset.k = key;
      segs.innerHTML = ACC.map((a, k) => `<button class="ds-seg" data-ds-go="${esc(a.id)}" aria-label="Schritt ${k + 1}: ${esc(title(a.id))}" title="${two(k + 1)} ${esc(title(a.id))}"><i></i></button>`).join('');
    }
    $$('.ds-seg', segs).forEach((b, k) => {
      b.classList.toggle('past', k < i); b.classList.toggle('on', k === i);
      b.classList.toggle('err', flags[ACC[k].id] === 'err'); b.classList.toggle('warn', flags[ACC[k].id] === 'warn');
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $('[data-ds="prev"]', $('#dsNav')).disabled = i === 0;
    $('[data-ds="next"]', $('#dsNav')).disabled = i === n - 1;
    if (menuOpen()) renderMenu();
    // Blättern: „Zurück“ als Textverweis, „Weiter“ als blaue Pille wie auf der Website
    const prev = ACC[i - 1], next = ACC[i + 1];
    const pager = (prev ? `<button class="ds-back" data-ds="prev">${ARROW.prev}<span>${esc(title(prev.id))}</span></button>` : '<span></span>')
      + (next ? `<button class="btn primary ds-next" data-ds="next"><span>Weiter: ${esc(title(next.id))}</span>${ARROW.next}</button>`
        : `<button class="btn primary ds-next" data-ds="sum"><span>Zur Zusammenfassung</span>${ARROW.next}</button>`);
    const pg = $('#dsPager'); if (pg.dataset.k !== pager) { pg.dataset.k = pager; pg.innerHTML = pager; }
  }
  function label() {
    const other = stepsOn() ? 'klassisch' : 'schaefer';
    const s = $('#dsSwitch'); if (s) s.innerHTML = `${icon('sliders', 's')}<span>Designsprache: <b>${NAMES[stepsOn() ? 'schaefer' : 'klassisch']}</b></span><span class="ds-sw-to">Zu ${NAMES[other]} wechseln</span>`;
    const f = $('#dsFoot'); if (f) f.textContent = `Designsprache: ${NAMES[other]}`;
    $('meta[name="theme-color"]')?.setAttribute('content', stepsOn() ? '#FFFFFF' : '#F5F7F9');
  }

  /* ---------- 6. Umschalten ---------- */
  function set(mode, { remember = false } = {}) {
    if (!NAMES[mode]) return;
    if (remember) try { localStorage.setItem('rk-design', mode); } catch (e) {}
    if ((root.dataset.design || 'klassisch') === mode) return;
    if (mode === 'schaefer') root.dataset.design = mode; else delete root.dataset.design;
    App.step = 0;
    Shell.summary.close();
    $('#panel').scrollTop = 0;
    menu(false); label(); sync(); Shell.progress.update();
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Bühne hat eine andere Fläche: Leinwand und Bildausschnitt neu einpassen
    requestAnimationFrame(() => { try { Stage.resize(); } catch (e) {} Shell.spy.reset(); });
    toast(`Designsprache „${NAMES[mode]}“`, { ms: 2200 });
  }
  function init() { build(); ready = true; if (stepsOn()) App.step = 0; label(); sync(); }
  return { init, sync, set, get steps() { return stepsOn(); } };
})();
