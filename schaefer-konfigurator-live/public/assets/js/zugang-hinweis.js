/* =====================================================================
   SCHÄFER Konfigurator Live – Restzeit eines Einmal-Zugangs
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand des eigenen Zugangs abfragen (GET /api/zugang/status)
     2. Nur bei Zugang über Einmal-Code: kleine Anzeige „Vorschau · noch 42 Min.“
     3. Nach Ablauf neu laden → die Zugangsseite erklärt, dass die Zeit um ist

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
