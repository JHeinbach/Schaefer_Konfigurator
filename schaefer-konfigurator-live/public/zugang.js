/* =====================================================================
   SCHÄFER Konfigurator Live – Zugangsseite (Entwicklerpasswort / Einmal-Code)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript: Die Middleware zeigt die Zugangsseite unter der
   aufgerufenen Adresse an (z. B. „/“). Dort gilt die strenge CSP der Spind-Seite, die
   Inline-Skripte nur per Prüfsumme der Importmap erlaubt – ein Inline-Skript würde
   blockiert und das Passwort nie abgeschickt. 'self' erlauben beide Richtlinien.
   ---------------------------------------------------------------------
   Inhalt
     1. Hilfen und Umschalten zwischen Entwicklerpasswort und Einmal-Code (setMode)
     2. Abgelaufenen oder beendeten Einmal-Zugang erklären
     3. Anmeldung: Bei Erfolg wird die ursprünglich aufgerufene Adresse neu geladen (ohne ?code=)
   ===================================================================== */
// 3. Anmeldung: Bei Erfolg wird die ursprünglich aufgerufene Adresse neu geladen (ohne ?code=)
const $ = id => document.getElementById(id);
const f = $('f'), e = $('e'), b = $('b'), pw = $('pw'), info = $('i');
const params = new URLSearchParams(location.search);
let codeMode = false;
const hhmm = s => new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function setMode(code) {
  codeMode = code;
  $('h').textContent = code ? 'Einmaliger Vorschauzugang' : 'Interne Vorschau';
  $('lead').textContent = code ? 'Mit diesem Code können Sie sich den Konfigurator einmal ansehen. Die Zeit läuft ab dem Klick auf „Vorschau starten“.' : 'Diese Umgebung ist noch nicht öffentlich. Bitte das Entwicklerpasswort oder Ihren Einmal-Code eingeben.';
  $('lbl').textContent = code ? 'Einmal-Code' : 'Entwicklerpasswort';
  pw.type = code ? 'text' : 'password';
  pw.autocomplete = code ? 'off' : 'current-password';
  pw.placeholder = code ? 'ABCD-EFGH-JK23' : '';
  pw.spellcheck = false; pw.autocapitalize = code ? 'characters' : 'off';
  pw.classList.toggle('code', code);
  b.textContent = code ? 'Vorschau starten' : 'Weiter';
  $('sw').textContent = code ? 'Ich habe ein Entwicklerpasswort' : 'Ich habe einen Einmal-Code';
  $('foot').textContent = code ? 'Jeder Code lässt sich nur einmal verwenden. Danach gilt der Zugang auf diesem Gerät für die vereinbarte Zeit (meist 1 Stunde).' : 'Der Zugang mit Passwort gilt auf diesem Gerät 3 Tage, danach wird das Passwort erneut abgefragt. Kein Passwort? Bitte beim Entwicklungsteam melden.';
}
$('sw').onclick = () => { setMode(!codeMode); pw.value = ''; e.style.display = 'none'; pw.focus(); };
if (params.get('code')) { setMode(true); pw.value = params.get('code'); b.focus(); }

// Abgelaufenen oder beendeten Einmal-Zugang erklären
const beendet = /(?:^|;\s*)skl_zugang_info=beendet/.test(document.cookie);
fetch('/api/zugang/status', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(st => {
  if (beendet && (!st || !st.aktiv)) st = { art: 'code', aktiv: false, widerrufen: true };
  if (!st || st.art !== 'code' || st.aktiv) return;
  info.textContent = st.widerrufen ? 'Ihr Vorschauzugang wurde vom Entwicklungsteam beendet.' : `Ihr Vorschauzugang ist um ${hhmm(st.bis)} Uhr abgelaufen. Danke fürs Anschauen! Für einen weiteren Zugang bitte beim Entwicklungsteam melden.`;
  info.style.display = 'block';
}).catch(() => {});

f.addEventListener('submit', async ev => {
  ev.preventDefault(); e.style.display = 'none'; b.disabled = true;
  try {
    const body = codeMode ? { code: pw.value } : { passwort: pw.value };
    const r = await fetch('/api/zugang', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SKP': '1' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw d;
    const u = new URL(location.href); u.searchParams.delete('code');
    location.replace(u.pathname === '/zugang' || u.pathname === '/zugang.html' ? '/' : u.pathname + u.search + u.hash);
  } catch (x) {
    e.innerHTML = ''; const t = document.createElement('b'); t.textContent = x.fehler || 'Keine Verbindung zum Server.'; e.append(t);
    if (x.hinweis) e.append(document.createTextNode(x.hinweis));
    e.style.display = 'block'; b.disabled = false;
  }
});
