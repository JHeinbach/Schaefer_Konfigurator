/* =====================================================================
   SCHÄFER Konfigurator Live – Restzeit eines Einmal-Zugangs
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand des eigenen Zugangs abfragen (GET /api/zugang/status)
     2. Nur bei Zugang über Einmal-Code: kleine Anzeige „Vorschau · noch 42 Min.“
     3. Nach Ablauf neu laden → die Zugangsseite erklärt, dass die Zeit um ist
     4. Hinweis „Speicherung & Datenschutz“ – nach „Verstanden“ auf diesem Gerät nicht mehr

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

/* Dezenter, schließbarer Hinweis; Details bleiben jederzeit erreichbar. Kein Consent für Werbung. */
(() => {
  if (new URLSearchParams(location.search).get('editorVorschau') === '1') return;
  // Einmal bestätigt, verdeckt der Hinweis keine Bedienelemente mehr (Datenschutz bleibt über Fußzeile/Konto erreichbar)
  try { if (localStorage.getItem('skp:speicher-hinweis') === '1') return; } catch {}
  const box = document.createElement('details');
  // Im Mitarbeiterbereich unten links liegt das Konto-Menü der Seitenleiste – dort rechts unten anzeigen
  const seite = /(^|\/)intern(\/|$)/.test(location.pathname) ? 'right' : 'left';
  box.style.cssText = `position:fixed;${seite}:8px;bottom:8px;z-index:200;font:11px/1.45 system-ui;max-width:min(340px,calc(100vw - 16px));background:#fff;color:#3c4854;border:1px solid #dbe1e6;border-radius:9px;box-shadow:0 2px 10px #0001;padding:6px 10px;`;
  box.innerHTML = '<summary style="cursor:pointer">Speicherung &amp; Datenschutz</summary><p>Technische Cookies halten Zugang und Anmeldung offen. Begonnene Planungen werden automatisch auf diesem Gerät gesichert. Bei Anmeldung können sie zusätzlich im Konto liegen.</p><p>In der Entwicklungsphase protokollieren wir Zugänge mit Zeitpunkt, Netzwerkadresse und Browser. Eine Kontoanmeldung ordnet den Zugang Ihrem Konto zu. Ein gemeinsames Entwicklerpasswort identifiziert keine Person. Kein Werbetracking.</p><button type="button" style="border:0;background:#eef2f5;border-radius:6px;padding:6px 10px;cursor:pointer">Verstanden</button>';
  box.querySelector('button').onclick = () => { box.remove(); document.documentElement.classList.remove('mit-speicher-hinweis'); try { localStorage.setItem('skp:speicher-hinweis', '1'); } catch {} };
  // Seiten mit festem Platz dafür (z. B. Fußzeile des Kleiderspinds): dort einfügen statt über Bedienelementen schweben
  const ort = document.querySelector('[data-speicher-hinweis]');
  if (ort) { box.style.cssText = 'font:inherit;text-align:left;max-width:460px;'; ort.append(box); return; }
  document.body.append(box);
  // Seiten mit Bedienelementen unten links machen Platz, solange der Hinweis steht (z. B. raum.css)
  document.documentElement.classList.add('mit-speicher-hinweis');
})();
