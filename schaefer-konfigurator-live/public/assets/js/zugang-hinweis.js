/* =====================================================================
   SCHÄFER Konfigurator Live – Restzeit eines Einmal-Zugangs
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand des eigenen Zugangs abfragen (GET /api/zugang/status)
     2. Nur bei Zugang über Einmal-Code: kleine Anzeige „Vorschau · noch 42 Min.“
     3. Nach Ablauf neu laden → die Zugangsseite erklärt, dass die Zeit um ist
     4. Einwilligung „Cookies und Speicher“: akzeptieren, nur notwendige, einstellen; erneut über [data-einwilligung]

   Eigenständig (keine Abhängigkeiten), damit Konfigurator, Kundenportal und
   Mitarbeiterbereich sie gleich einbinden können. Beim Entwicklerpasswort
   oder ohne Zugangsschutz wird nichts angezeigt.
   ===================================================================== */
(async () => {
  let st;
  try { const r = await fetch('/api/zugang/status', { cache: 'no-store' }); if (!r.ok) return; st = await r.json(); } catch { return; }
  if (!st || st.art !== 'code' || !st.aktiv || !st.bis) return;
  const end = new Date(st.bis).getTime();
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.title = 'Ihr einmaliger Vorschauzugang endet um ' + new Date(end).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr.';
  el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;'
    + 'padding:7px 11px;border-radius:999px;background:rgba(29,29,27,.88);color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.18);pointer-events:none;letter-spacing:.01em';
  const tick = () => {
    const left = end - Date.now();
    if (left <= 0) { location.reload(); return; }
    const min = Math.ceil(left / 60000);
    el.textContent = 'Vorschauzugang · noch ' + (min > 90 ? Math.floor(min / 60) + ' Std. ' + (min % 60) + ' Min.' : min + ' Min.');
    el.style.background = min <= 5 ? 'rgba(198,40,40,.92)' : 'rgba(29,29,27,.88)';
  };
  tick();
  (document.body || document.documentElement).append(el);
  setInterval(tick, 15000);
})();

/* Einwilligung „Cookies & Speicher“: kleines Fenster in der Ecke, gleiche Wahl wie überall – akzeptieren, nur notwendige,
   einstellen. Kein Werbetracking; einzige freiwillige Kategorie ist „Komfort“ (Darstellung auf diesem Gerät merken).
   Ohne Zustimmung werden Komfort-Werte nicht gespeichert und vorhandene entfernt; Planungen und Anmeldung bleiben unberührt. */
(() => {
  if (new URLSearchParams(location.search).get('editorVorschau') === '1') return;
  const KEY = 'skp:einwilligung', DATENSCHUTZ = 'https://www.schaefer-betriebseinrichtungen.com/de/datenschutz/';
  const KOMFORT = /^(ks-|rk-(design|scene|quality2|hot|gross|beispiel)$|rp-hilfe-gesehen$|eb-gesehen$)/;
  const lesen = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  let wahl = lesen();
  // Komfort-Werte nur mit Zustimmung schreiben (zentral, gilt für alle Seiten)
  try {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (this === window.localStorage && KOMFORT.test(String(k)) && !(wahl && wahl.komfort)) return; return original.call(this, k, v); };
  } catch { /* Speicher gesperrt */ }
  function speichern(komfort) {
    wahl = { v: 1, komfort, am: new Date().toISOString() };
    try {
      localStorage.setItem(KEY, JSON.stringify(wahl));
      if (!komfort) for (const k of Object.keys(localStorage)) if (KOMFORT.test(k)) localStorage.removeItem(k);
    } catch { /* privat */ }
    window.dispatchEvent(new CustomEvent('einwilligung', { detail: wahl }));
  }
  let host = null;
  function schliessen() { if (!host) return; const h = host; host = null; document.documentElement.classList.remove('mit-speicher-hinweis'); const k = h.shadowRoot.querySelector('.k'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { h.remove(); return; } k.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], { duration: 180, easing: 'ease-in' }).onfinish = () => h.remove(); }
  function oeffnen(einstellen = false) {
    if (host) host.remove();
    host = document.createElement('div');
    // Im Mitarbeiterbereich liegt unten links das Konto-Menü der Seitenleiste – dort rechts unten
    const seite = /(^|\/)intern(\/|$)/.test(location.pathname) ? 'right' : 'left';
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      :host { all: initial; }
      * { box-sizing: border-box; }
      .k { position: fixed; ${seite}: max(16px, env(safe-area-inset-${seite})); bottom: max(16px, env(safe-area-inset-bottom)); z-index: 2147482000; width: min(372px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto; padding: 22px; border-radius: 20px; background: #fff; color: #1A1A1A; font: 400 14px/1.55 'Open Sans', 'Segoe UI', system-ui, -apple-system, sans-serif; letter-spacing: .01em; box-shadow: 0 0 0 1px rgba(15,23,32,.06), 0 10px 24px -8px rgba(15,23,32,.16), 0 40px 80px -30px rgba(15,23,32,.4); animation: rein .38s cubic-bezier(.22,.8,.24,1) both; }
      @keyframes rein { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
      .o { display: flex; align-items: center; gap: 12px; }
      .i { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #EAF6FD; color: #0077B3; }
      .i svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      h2 { margin: 0; font-size: 16px; font-weight: 600; outline: none; }
      p { margin: 12px 0 0; color: #4D4D4D; text-wrap: pretty; }
      a { color: #0077B3; text-underline-offset: 3px; }
      .g { display: grid; gap: 4px; margin-top: 16px; }
      .z { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 14px; align-items: center; padding: 14px 0; border-top: 1px solid #ECECEC; }
      .z b { font-weight: 600; } .z small { grid-column: 1 / -1; color: #6B6B6B; font-size: 12.5px; line-height: 1.5; }
      .fest { color: #6B6B6B; font-size: 12.5px; }
      .s { position: relative; width: 44px; height: 26px; padding: 0; border: 0; border-radius: 13px; background: #D6D6D6; cursor: pointer; transition: background-color .2s; }
      .s::after { content: ''; position: absolute; left: 3px; top: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .24s cubic-bezier(.22,.8,.24,1); }
      .s[aria-checked="true"] { background: #009FE3; } .s[aria-checked="true"]::after { transform: translateX(18px); }
      .b { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
      .b button { height: 44px; padding: 0 10px; border: 0; border-radius: 999px; font: inherit; font-size: 14px; letter-spacing: inherit; cursor: pointer; transition: background-color .14s, box-shadow .14s; }
      .voll { background: #009FE3; color: #fff; } .voll:hover { background: #0077B3; }
      .rand { background: #fff; color: #1A1A1A; box-shadow: inset 0 0 0 1px #009FE3; } .rand:hover { background: #EAF6FD; }
      .b .leise { grid-column: 1 / -1; height: 36px; background: none; color: #4D4D4D; } .b .leise:hover { color: #0077B3; }
      h2:focus-visible { outline: none !important; }
      :focus-visible { outline: 2px solid #009FE3; outline-offset: 2px; }
      @media (prefers-reduced-motion: reduce) { .k { animation: none; } }
    </style><section class="k" role="dialog" aria-labelledby="t"></section>`;
    const k = sh.querySelector('.k');
    const kopf = `<div class="o"><span class="i"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12.5A8.5 8.5 0 1 1 11.5 3.5a3.2 3.2 0 0 0 3.8 3.8 3.2 3.2 0 0 0 5.2 5.2Z"/><path d="M8.5 10h.01M9.5 15h.01M14.5 15.5h.01M12 12h.01" stroke-width="2.2"/></svg></span><h2 id="t" tabindex="-1">Cookies und Speicher</h2></div>`;
    const zeichnen = detail => {
      k.innerHTML = kopf + (detail
        ? `<div class="g">
            <div class="z"><b>Notwendig</b><span class="fest">Immer aktiv</span><small>Zugang, Anmeldung und begonnene Planungen. In der Entwicklungsphase protokollieren wir Zugänge mit Zeitpunkt, Netzwerkadresse und Browser; eine Kontoanmeldung ordnet den Zugang Ihrem Konto zu, ein gemeinsames Entwicklerpasswort keiner Person.</small></div>
            <div class="z"><b id="kf">Komfort</b><button class="s" type="button" role="switch" aria-labelledby="kf" aria-checked="${!!(wahl && wahl.komfort)}"></button><small>Merkt sich auf diesem Gerät Ansicht, Hintergrund und Darstellungsqualität.</small></div>
            <div class="z"><b>Werbung und Analyse</b><span class="fest">Nicht vorhanden</span><small>Wir setzen kein Werbetracking und keine Analysedienste ein.</small></div>
          </div><div class="b"><button class="rand" type="button" data-w="zurueck">Zurück</button><button class="voll" type="button" data-w="auswahl">Auswahl speichern</button></div>`
        : `<p>Notwendige Cookies halten Zugang, Anmeldung und Ihre Planung offen. Mit Ihrer Zustimmung merken wir uns auch Ihre Darstellung. Kein Werbetracking. <a href="${DATENSCHUTZ}" target="_blank" rel="noopener">Datenschutz</a></p>
          <div class="b"><button class="rand" type="button" data-w="nur">Nur notwendige</button><button class="voll" type="button" data-w="alle">Akzeptieren</button><button class="leise" type="button" data-w="mehr">Einstellungen</button></div>`);
    };
    zeichnen(einstellen);
    k.addEventListener('click', e => {
      const s = e.target.closest('.s'); if (s) { s.setAttribute('aria-checked', String(s.getAttribute('aria-checked') !== 'true')); return; }
      const w = e.target.closest('[data-w]')?.dataset.w; if (!w) return;
      if (w === 'mehr' || w === 'zurueck') { zeichnen(w === 'mehr'); k.querySelector('h2').focus(); return; }
      speichern(w === 'alle' || (w === 'auswahl' && k.querySelector('.s').getAttribute('aria-checked') === 'true')); schliessen();
    });
    document.body.append(host);
    // Seiten mit Bedienelementen unten links machen Platz, solange das Fenster steht (z. B. raum.css)
    document.documentElement.classList.add('mit-speicher-hinweis');
    if (einstellen) k.querySelector('h2').focus();
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-einwilligung]')) oeffnen(true); });
  window.SKPEinwilligung = { oeffnen, get komfort() { return !!(wahl && wahl.komfort); } };
  if (!wahl) oeffnen();
})();
