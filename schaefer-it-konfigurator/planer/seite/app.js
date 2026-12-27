/* =====================================================================
   IT-Planer: Start und Hülle (Kopf, Modulleiste, Modul, Assistent, Fuß)
   ---------------------------------------------------------------------
   Ablauf: Produkte und CAD-Körper laden → Adresse lesen (#/<Projekt>/<Modul>) → Projekt oder Startseite zeigen.
   Die Module stehen in module.js. /planer/ansicht/<schlüssel> zeigt die Kundenansicht (zeigen/kunde.js).
   ===================================================================== */
import { dialog, melden, meldungZu, projektOeffnen, rueck, setzen, useZ, vor, z, beiAenderung } from './zustand.js';
import { html, klassen, Knopf, Lader, Leer, MenueFlaeche, render, Schutz, Symbol, useEffect, useState, useTasten } from './ui.js';
import { MODULE, modulVon } from './module.js';
import { Kopf } from './kopf.js';
import { Fuss } from './fuss.js';
import { Suche } from './suche.js';
import { TastenDialog } from './tasten.js';
import * as speicher from './projekt/speicher.js';
import { produkteSetzen } from '../kern/produkte.js';
import '../kern/regeln.js';
import { koerperLaden } from '../../werkzeug/bau/koerper.js';
import { api, schluessel } from './api.js';

/* ---------- Darstellung ---------- */
const dunkelImSystem = matchMedia('(prefers-color-scheme: dark)');
function themaSetzen() {
  const t = z.ansicht.allgemein?.thema || 'auto';
  document.documentElement.dataset.thema = t === 'dunkel' || (t === 'auto' && dunkelImSystem.matches) ? 'dunkel' : 'hell';
}

/* ---------- Module ---------- */
const geladen = new Map();
/** Modul laden und merken; Rückgabe null, solange es lädt */
function useModul(id, laden) {
  const [, neu] = useState(0), m = geladen.get(id);
  useEffect(() => {
    if (geladen.has(id)) return;
    laden().then(x => geladen.set(id, x.default), e => { console.error(e); geladen.set(id, { fehler: e }); }).then(() => neu(n => n + 1));
  }, [id]);
  return m;
}
function Modul() {
  const id = useZ(s => s.modul), def = modulVon(id), m = useModul(def.id, def.laden);
  if (!m) return html`<main class="mitte"><span /><div class="flaeche"><${Lader} text="${def.name} wird geladen" /></div></main>`;
  if (m.fehler) return html`<main class="mitte"><span /><div class="flaeche"><${Leer} symbol="fehler" titel="Das Modul ließ sich nicht laden" text=${m.fehler.message}><${Knopf} onKlick=${() => location.reload()}>Seite neu laden</${Knopf}></${Leer}></div></main>`;
  const { Links, Flaeche, Rechts } = m;
  return html`<main class="mitte" key=${def.id} data-modul=${def.id}>${Links ? html`<${Schutz} name=${def.id}><${Links} /></${Schutz}>` : html`<span />`}<div class="flaeche"><${Schutz} name=${def.id}><${Flaeche} /></${Schutz}></div>${Rechts && html`<${Schutz} name=${def.id}><${Rechts} /></${Schutz}>`}</main>`;
}
function Assistent() {
  const m = useModul('assistent', () => import('./assistent/modul.js'));
  return html`<aside class="assistent" aria-label="Assistent">${!m ? html`<${Lader} />` : m.fehler ? html`<${Leer} symbol="fehler" titel="Nicht verfügbar" />` : html`<${Schutz} name="assistent"><${m.Leiste} /></${Schutz}>`}</aside>`;
}
function Leiste() {
  const modul = useZ(s => s.modul);
  return html`<nav class="leiste" aria-label="Module">${MODULE.map((m, i) => html`<button type="button" class="leiste-knopf" aria-current=${m.id === modul ? 'page' : undefined} data-tipp=${`${m.text}  ${i + 1}`} data-tipp-lage="rechts" onClick=${() => setzen({ modul: m.id })}><${Symbol} name=${m.symbol} />${m.name}</button>`)}</nav>`;
}
const Meldungen = () => html`<div class="meldungen" role="status" aria-live="polite">${useZ(s => s.meldungen).map(m => html`<div key=${m.id} class=${klassen('meldung', m.art)}><span>${m.text}</span>${m.knopf && html`<${Knopf} art="still" klein onKlick=${() => { meldungZu(m.id); m.knopf.tun(); }}>${m.knopf.text}</${Knopf}>`}<${Knopf} art="still" klein symbol="zu" tipp="Schließen" tippLage="oben" onKlick=${() => meldungZu(m.id)} /></div>`)}</div>`;
const Dialoge = () => useZ(s => s.dialoge).map(d => html`<${Schutz} key=${d.id} name="dialog"><${d.Komponente} ...${d.props} /></${Schutz}>`);

function App() {
  const { offen, assistent } = useZ(s => ({ offen: !!s.projekt, assistent: s.assistent }));
  const start = useModul('projekt', modulVon('projekt').laden);
  useTasten({
    'mod+z': () => { if (z.dialoge.length) return false; rueck(); return true; }, 'mod+shift+z': vor, 'mod+y': vor, '?': () => { dialog(TastenDialog); }, 'shift+?': () => { dialog(TastenDialog); },
    ...Object.fromEntries(MODULE.map((m, i) => [String(i + 1), () => { if (z.projekt) setzen({ modul: m.id }); }])),
  });
  useTasten({ 'mod+k': () => setzen({ suche: !z.suche }), 'mod+s': () => { speicher.jetztSichern().then(() => melden('Gespeichert')); } }, { immer: true });
  return html`<div class=${klassen('huelle', !offen && 'start')}><${Kopf} />
    ${offen ? html`<${Leiste} /><div class="arbeit"><${Modul} />${assistent && html`<${Assistent} />`}</div><${Fuss} />` : html`<div class="startflaeche">${start?.Start ? html`<${Schutz} name="start"><${start.Start} /></${Schutz}>` : html`<${Lader} />`}</div>`}
  </div><${Dialoge} /><${Suche} /><${MenueFlaeche} /><${Meldungen} />`;
}

/* ---------- Adresse: #/<Projekt>/<Modul>/<Raum> ---------- */
const adresse = () => { const [, p, m, r] = location.hash.match(/^#\/([\w-]+)(?:\/(\w+))?(?:\/([\w-]+))?/) || []; return { p, m, r }; };
let ausAdresse = false;
async function adresseLesen() {
  const { p, m, r } = adresse();
  ausAdresse = true;
  try {
    if (!p) { if (z.projekt) projektOeffnen(null); return; }
    if (z.projekt?.id !== p) {
      const projekt = await speicher.holen(p).catch(() => null);
      if (!projekt) { melden('Dieses Projekt liegt nicht in diesem Browser.', { art: 'fehler' }); if (z.projekt) projektOeffnen(null); history.replaceState(null, '', '#/'); return; }
      projektOeffnen(projekt, { raumId: r, modul: m && modulVon(m).id });
    } else setzen({ ...(m ? { modul: modulVon(m).id } : {}), ...(r ? { raumId: r } : {}) });
  } finally { ausAdresse = false; }
}
function adresseSchreiben() {
  if (ausAdresse) return;
  const neu = z.projekt ? `#/${z.projekt.id}/${z.modul}${z.raumId ? `/${z.raumId}` : ''}` : '#/';
  if (location.hash === neu || (!location.hash && neu === '#/')) return;
  const alt = adresse(), jetzt = z.projekt?.id;
  history[alt.p !== jetzt || alt.m !== z.modul ? 'pushState' : 'replaceState'](null, '', neu);
}

/* ---------- Start ---------- */
async function start() {
  themaSetzen(); dunkelImSystem.addEventListener('change', themaSetzen);
  const [produkte] = await Promise.all([
    fetch('/api/planer/produkte').then(r => { if (!r.ok) throw new Error('Die Produktdaten fehlen.'); return r.json(); }),
    koerperLaden(name => fetch(`/werkzeug/bau/koerper/${name}`).then(r => r.json())),
  ]);
  produkteSetzen(produkte.produkte || produkte);
  if (schluessel()) api('/planer/ich').then(konto => setzen({ konto }), () => {});
  const kunde = location.pathname.match(/^\/planer\/ansicht\/([\w-]+)/);
  const el = document.getElementById('app');
  if (kunde) { const { kundenansicht } = await import('./zeigen/kunde.js'); el.replaceChildren(); kundenansicht(el, kunde[1]); return; }
  await adresseLesen();
  setzen({ bereit: true });
  speicher.automatik();
  beiAenderung(() => { themaSetzen(); adresseSchreiben(); document.title = z.projekt ? `${z.projekt.name} – IT-Planer` : 'IT-Planer – SCHÄFER Werke'; });
  addEventListener('popstate', adresseLesen);
  el.replaceChildren();
  render(html`<${App} />`, el);
}
start().catch(e => {
  console.error(e);
  const el = document.getElementById('app');
  el.replaceChildren();
  render(html`<${Leer} symbol="fehler" titel="Der IT-Planer konnte nicht starten" text=${e.message}><${Knopf} art="haupt" onKlick=${() => location.reload()}>Noch einmal versuchen</${Knopf}></${Leer}>`, el);
});
