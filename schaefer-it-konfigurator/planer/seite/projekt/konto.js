/* =====================================================================
   Anmelden im Planer mit den Konten des Admin-Bereichs, ohne die Seite zu verlassen
   ---------------------------------------------------------------------
   anmelden({ grund })   Dialog: E-Mail und Passwort, dann der Code der Authenticator-App. Ohne eingerichtete Zwei-Faktor-Anmeldung wird
                         sie hier eingerichtet. Rückgabe: true, wenn danach jemand angemeldet ist
   abmelden()            Sitzung beenden; Team-Projekte verlassen diesen Browser, außer sie sind noch nicht übertragen
   Der Schlüssel des Tabs liegt nur im sessionStorage (api.js), die Sitzung im Cookie des Servers.
   ===================================================================== */
import { Dialog, fragen, html, Knopf, TextFeld, useState } from '../ui.js';
import { dialog, melden, projektOeffnen, setzen, z } from '../zustand.js';
import { api, schluesselSetzen } from '../api.js';
import * as speicher from './speicher.js';
import { gehoert } from './team.js';
import * as ablage from './ablage.js';

function Fehler({ e }) {
  return e && html`<p class="konto-fehler" role="alert">${[e.message, e.hinweis].filter(Boolean).join(' ')}</p>`;
}

function AnmeldeDialog({ grund, zu }) {
  const [email, setzeEmail] = useState('');
  const [passwort, setzePasswort] = useState('');
  const [code, setzeCode] = useState('');
  const [schritt, setzeSchritt] = useState('passwort'); // passwort | code | einrichten
  const [einrichten, setzeEinrichten] = useState(null);
  const [fehler, setzeFehler] = useState(null);
  const [laedt, setzeLaedt] = useState(false);

  const fertig = konto => {
    setzen({ konto });
    zu(true);
    melden(`Angemeldet als ${konto.name}`);
  };
  async function senden() {
    setzeLaedt(true);
    setzeFehler(null);
    try {
      if (schritt === 'einrichten') {
        await api('/admin/zweifaktor', { methode: 'PUT', daten: { code } });
        fertig({ ...einrichten.konto, zweiFaktor: true });
        return;
      }
      const r = await api('/admin/anmelden', { methode: 'POST', daten: { email: email.trim(), passwort, ...(schritt === 'code' ? { code } : {}) } });
      if (r.zweiterSchritt) {
        setzeSchritt('code');
        return;
      }
      schluesselSetzen(r.schluessel);
      if (r.konto.zweiFaktor) {
        fertig(r.konto);
        return;
      }
      setzeEinrichten({ konto: r.konto, ...(await api('/admin/zweifaktor', { methode: 'POST' })) });
      setzeCode('');
      setzeSchritt('einrichten');
    } catch (e) {
      if (schritt !== 'passwort') setzeCode('');
      setzeFehler(e);
    } finally {
      setzeLaedt(false);
    }
  }
  // Abbrechen vor der Einrichtung: ohne Zwei-Faktor bleibt niemand angemeldet
  const schliessen = wert => {
    if (schritt === 'einrichten' && !wert) {
      api('/admin/abmelden', { methode: 'POST' }).catch(() => {});
      schluesselSetzen('');
    }
    zu(wert);
  };
  const bereit = schritt === 'passwort' ? email.trim() && passwort : code.trim().length >= 6;
  const codeFeld = html`<${TextFeld} key=${schritt} name="Code aus der Authenticator-App" wert=${code} sofort autofokus max=${8} inputmode="numeric" autocomplete="one-time-code" onWert=${setzeCode} />`;
  return html`<${Dialog} titel=${schritt === 'einrichten' ? 'Zwei-Faktor einrichten' : 'Anmelden'} zu=${schliessen} onSenden=${() => bereit && !laedt && senden()}
    fuss=${html`${schritt === 'code' && html`<${Knopf} art="still" onKlick=${() => { setzeSchritt('passwort'); setzeCode(''); setzeFehler(null); }}>Zurück</${Knopf}>`}<${Knopf} art="haupt" typ="submit" aus=${!bereit} laedt=${laedt}>${schritt === 'einrichten' ? 'Einschalten' : schritt === 'code' ? 'Anmelden' : 'Weiter'}</${Knopf}>`}>
    <div class="stapel konto-felder">
      ${schritt === 'passwort' && html`<p class="leise">${grund || 'Mit Ihrem SCHÄFER Konto liegen Projekte auch auf dem Server und lassen sich mit dem Team teilen.'}</p>
        <${TextFeld} name="E-Mail" typ="email" wert=${email} sofort autofokus autocomplete="username" onWert=${setzeEmail} />
        <${TextFeld} name="Passwort" typ="password" wert=${passwort} sofort autocomplete="current-password" onWert=${setzePasswort} />`}
      ${schritt === 'code' && codeFeld}
      ${schritt === 'einrichten' && html`<p>Den QR-Code mit einer Authenticator-App scannen und den angezeigten Code eingeben.</p>
        <div class="konto-qr" dangerouslySetInnerHTML=${{ __html: einrichten.qr }} />
        <p class="leise">Ohne Kamera: <code>${einrichten.geheimnis}</code></p>${codeFeld}`}
      <${Fehler} e=${fehler} />
    </div></${Dialog}>`;
}

let laufend = null;
/** Zwei Stellen fragen gleichzeitig: es bleibt bei einem Dialog */
export function anmelden({ grund } = {}) {
  if (z.konto) return Promise.resolve(true);
  laufend ||= dialog(AnmeldeDialog, { grund }).then(Boolean).finally(() => {
    laufend = null;
  });
  return laufend;
}

export async function abmelden() {
  await speicher.jetztSichern({ still: true });
  const offen = (await ablage.koepfe()).filter(k => k.team && k.offen && gehoert(k));
  if (offen.length && !(await fragen({
    titel: 'Trotzdem abmelden?',
    text: `Noch nicht auf dem Server: ${offen.map(k => `„${k.name}“`).join(', ')}. Diese Änderungen bleiben in diesem Browser und gehen nach dem nächsten Anmelden hinüber.`,
    ja: 'Abmelden',
  }))) return;
  const aktuell = z.projekt && (await ablage.kopf(z.projekt.id));
  await api('/admin/abmelden', { methode: 'POST' }).catch(() => {});
  schluesselSetzen('');
  if (aktuell?.team && !aktuell.offen) projektOeffnen(null);
  await speicher.teamAusBrowser();
  setzen({ konto: null });
  melden('Abgemeldet');
}

export const initialen = name => (name || '').split(/\s+/).filter(Boolean).map(t => t[0]).filter((_, i, l) => i === 0 || i === l.length - 1).join('').toUpperCase() || '?';
export const ROLLEN = { admin: 'Alle Rechte', produkte: 'Produkte und Anfragen', anfragen: 'Anfragen', planung: 'IT-Planer' };
