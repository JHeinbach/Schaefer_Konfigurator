/* =====================================================================
   Projekt teilen: nur ich oder das Team, Besitzer übergeben
   ---------------------------------------------------------------------
   teilen(id)   meldet bei Bedarf erst an, legt das Projekt auf dem Server ab und ändert die Freigabe sofort
   ===================================================================== */
import { Auswahl, Dialog, fragen, html, Knopf, Lader, Symbol, useEffect, useState } from '../ui.js';
import { dialog, melden, projektOeffnen, z } from '../zustand.js';
import { api } from '../api.js';
import * as ablage from './ablage.js';
import * as speicher from './speicher.js';
import { freigeben, phaseVon } from './team.js';
import { anmelden } from './konto.js';

const FREIGABEN = [
  { wert: 'ich', symbol: 'schloss', titel: 'Nur ich', text: 'Andere sehen das Projekt nicht.' },
  { wert: 'team', symbol: 'teilen', titel: 'Team', text: 'Alle mit Zugang zum IT-Planer können es öffnen und bearbeiten.' },
];

function TeilenDialog({ id, name, kopf, zu }) {
  const [team, setzeTeam] = useState(kopf?.team || null);
  const [personen, setzePersonen] = useState(null);
  const [laedt, setzeLaedt] = useState(false);
  const verwalten = !team || team.verwalten;
  const wert = team?.zugriff || 'ich';
  useEffect(() => {
    if (verwalten) api('/planer/personen').then(r => setzePersonen(r.personen), () => setzePersonen([]));
  }, []);

  async function tun(patch) {
    setzeLaedt(true);
    try {
      if (z.projekt?.id === id) await speicher.jetztSichern();
      const k = await freigeben(id, patch);
      if (k) setzeTeam(k.team);
      return k;
    } catch (e) {
      melden([e.message, e.hinweis].filter(Boolean).join(' '), { art: 'fehler' });
      return undefined;
    } finally {
      setzeLaedt(false);
    }
  }
  async function uebergeben(besitzer) {
    const person = personen.find(p => p.id === besitzer);
    if (!person || !(await fragen({ titel: 'Projekt übergeben?', text: wert === 'team' ? `„${name}“ gehört danach ${person.name}. Sie können es weiter bearbeiten.` : `„${name}“ gehört danach ${person.name}. Weil es nicht mit dem Team geteilt ist, sehen Sie es dann nicht mehr.`, ja: 'Übergeben' }))) return;
    const k = await tun({ besitzer });
    if (k === undefined) return;
    zu(true);
    melden(`„${name}“ gehört jetzt ${person.name}`);
    if (k === null && z.projekt?.id === id) projektOeffnen(null);
  }
  const link = `${location.origin}/planer#/${id}`;
  return html`<${Dialog} titel="Teilen" zu=${zu} fuss=${html`${wert === 'team' && html`<${Knopf} art="still" symbol="verbindung" onKlick=${() => navigator.clipboard.writeText(link).then(() => melden('Link kopiert'), () => melden(link))}>Link kopieren</${Knopf}>`}<${Knopf} art="haupt" onKlick=${() => zu(true)}>Fertig</${Knopf}>`}>
    <div class="stapel weit"><p class="kuerzen"><b>${name}</b></p>
      <div class="wege" role="radiogroup" aria-label="Wer das Projekt sieht">${FREIGABEN.map(f => html`<button type="button" key=${f.wert} role="radio" aria-checked=${String(wert === f.wert)} class="weg" disabled=${laedt || !verwalten} onClick=${() => f.wert !== wert && tun({ zugriff: f.wert })}>
        <${Symbol} name=${f.symbol} /><span><b>${f.titel}</b><span>${f.text}</span></span>${wert === f.wert && html`<${Symbol} name="haken" />`}</button>`)}</div>
      ${!verwalten ? html`<p class="leise">Besitzer: ${team.besitzer || 'niemand'}. Nur der Besitzer ändert die Freigabe.</p>`
        : personen === null ? html`<${Lader} />`
          : team && personen.some(p => p.id !== z.konto?.id) && html`<${Auswahl} name="Besitzer" quer wert=${team.meins ? z.konto.id : personen.find(p => p.name === team.besitzer)?.id || ''} aus=${laedt}
            optionen=${[...(team.meins || personen.some(p => p.name === team.besitzer) ? [] : [['', team.besitzer || 'niemand']]), ...personen.map(p => [p.id, p.id === z.konto?.id ? `${p.name} (ich)` : p.name])]} onWert=${uebergeben} />`}
    </div></${Dialog}>`;
}

export async function teilen(id) {
  if (!(await anmelden({ grund: 'Zum Teilen bitte anmelden.' }))) return;
  if (z.projekt?.id === id) await speicher.jetztSichern();
  let kopf = await ablage.kopf(id);
  if (!kopf) {
    try {
      await speicher.holen(id);
      kopf = await ablage.kopf(id);
    } catch { /* unten */ }
  }
  if (!kopf || phaseVon(id).phase === 'getrennt') {
    melden('Dieses Projekt ist für Sie nicht freigegeben. Bitte als Kopie weiterarbeiten.', { art: 'fehler' });
    return;
  }
  await dialog(TeilenDialog, { id, name: kopf.name, kopf });
}
