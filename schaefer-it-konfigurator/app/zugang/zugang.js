/* =====================================================================
   Zugangsseite (zugang.html): Entwicklerpasswort an /api/zugang senden
   ---------------------------------------------------------------------
   Nach dem Anmelden lädt die aufgerufene Adresse neu (samt #…); bei falschem Passwort wackelt das Feld.
   Inhalt: Passwort anzeigen · Anmelden
   ===================================================================== */
// Geladen von app/zugang.html. Fehlversuche drosselt der Server (20 je 15 Minuten und IP, server/zugang.js).
const $ = id => document.getElementById(id), f = $('f'), pw = $('pw'), los = f.querySelector('[type=submit]'), fehler = $('fehler');
$('zeigen').addEventListener('click', e => { const an = pw.type === 'password'; pw.type = an ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(an)); pw.focus(); });
pw.addEventListener('input', () => { fehler.textContent = ''; f.classList.remove('falsch'); });
f.addEventListener('submit', async e => {
  e.preventDefault(); los.disabled = true; fehler.textContent = '';
  try {
    const r = await fetch('/api/zugang', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SKP': '1' }, body: JSON.stringify({ passwort: pw.value }) }), d = await r.json().catch(() => ({}));
    if (r.ok) { location.reload(); return; }
    fehler.textContent = [d.fehler || 'Das hat nicht geklappt.', d.hinweis].filter(Boolean).join(' ');
  } catch { fehler.textContent = 'Keine Verbindung. Bitte gleich noch einmal versuchen.'; }
  f.classList.remove('falsch'); void f.offsetWidth; f.classList.add('falsch'); los.disabled = false; pw.select();
});
