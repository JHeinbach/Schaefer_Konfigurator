/* =====================================================================
   Einwilligung „Cookies und Speicher“ (Produktauswahl und Konfigurator)
   ---------------------------------------------------------------------
   Kleines Fenster unten links: akzeptieren, nur notwendige, einstellen. Kein Werbetracking; einzige freiwillige
   Kategorie ist „Komfort“ (Darstellung auf diesem Gerät merken, localStorage-Schlüssel mit „ks-“). Ohne Zustimmung
   werden Komfort-Werte nicht gespeichert und vorhandene entfernt; Warenkorb, Merkliste und Zugang bleiben unberührt.
   Klassisches Skript (defer), steht vor den Modulen der Seite: die Sperre greift, bevor dort etwas gespeichert wird.
   Inhalt
     1. Wahl lesen und Komfort-Werte sperren  2. Wahl speichern  3. Fenster (Shadow DOM, eigene Gestaltung)
     4. Erneut öffnen über [data-einwilligung]
   ===================================================================== */
(() => {
  /* Eingebunden in app/start.html und app/konfigurator.html (<script defer>). KEY: Speicherort der Wahl (gilt, bis der Browser sie löscht;
     kein Ablaufdatum). KOMFORT: alle localStorage-Schlüssel, die mit „ks-“ beginnen (Raum, Qualität, Beispielbestückung in app.js). */
  const KEY = 'skp:einwilligung', DATENSCHUTZ = 'https://www.schaefer-werke.de/de/datenschutz/';
  const KOMFORT = /^ks-/;
  /* 1. Wahl lesen und Komfort-Werte sperren */
  const lesen = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  let wahl = lesen();
  // Komfort-Werte nur mit Zustimmung schreiben (zentral, gilt für alle Seiten)
  try {
    // Ersetzt setItem für die ganze Seite: „ks-…“ wird ohne Zustimmung stillschweigend nicht geschrieben
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (this === window.localStorage && KOMFORT.test(String(k)) && !(wahl && wahl.komfort)) return; return original.call(this, k, v); };
  } catch { /* Speicher gesperrt */ }
  /* 2. Wahl speichern; „einwilligung“-Ereignis für Seiten, die darauf reagieren wollen */
  function speichern(komfort) {
    wahl = { v: 1, komfort, am: new Date().toISOString() };
    try {
      localStorage.setItem(KEY, JSON.stringify(wahl));
      if (!komfort) for (const k of Object.keys(localStorage)) if (KOMFORT.test(k)) localStorage.removeItem(k);
    } catch { /* privat */ }
    window.dispatchEvent(new CustomEvent('einwilligung', { detail: wahl }));
  }
  /* 3. Fenster */
  let host = null;
  // Fenster ausblenden und entfernen (ohne Animation bei „weniger Bewegung“)
  function schliessen() { if (!host) return; const h = host; host = null; const k = h.shadowRoot.querySelector('.k'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { h.remove(); return; } k.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], { duration: 180, easing: 'ease-in' }).onfinish = () => h.remove(); }
  // Fenster zeigen; einstellen = gleich die Einstellungen (Komfort an/aus) statt der Kurzfassung
  function oeffnen(einstellen = false) {
    if (host) host.remove();
    host = document.createElement('div');
    // Ecke des Fensters: 'left' oder 'right'; Breite höchstens 372 px, Abstand 16 px zum Rand
    const seite = 'left';   // Ecke des Fensters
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
        : `<p>Notwendige Daten halten Warenkorb und Merkliste bereit. Mit Ihrer Zustimmung merken wir uns auch Ihre Darstellung. Kein Werbetracking. <a href="${DATENSCHUTZ}" target="_blank" rel="noopener">Datenschutz</a></p>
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
    if (einstellen) k.querySelector('h2').focus();
  }
  /* 4. Erneut öffnen (z. B. „Cookie-Einstellungen“ in der Fußzeile); beim ersten Besuch von selbst */
  document.addEventListener('click', e => { if (e.target.closest('[data-einwilligung]')) oeffnen(true); });
  if (!wahl) oeffnen();
})();
