/* =====================================================================
   Verlauf: ältere Stände des Projekts ansehen, benennen und zurückholen
   ---------------------------------------------------------------------
   <Verlauf />        Liste in der rechten Spalte der Projektübersicht. Liegt das Projekt auf dem Server, kommen die Stände von dort,
                      dazu benannte Stände aus diesem Browser (z. B. „Eigener Stand vor dem Neuladen“)
   standMerken()      dem jetzigen Stand einen Namen geben; benannte Stände bleiben immer erhalten
   Zurückholen ist eine normale Änderung und lässt sich rückgängig machen.
   ===================================================================== */
import { eingeben, html, Knopf, Lader, useEffect, useState } from '../ui.js';
import { melden, menue, projektErsetzen, useZ, z } from '../zustand.js';
import { laden } from '../../kern/modell.js';
import { api } from '../api.js';
import { kwText, mehrzahl, vorZeit } from '../format.js';
import * as ablage from './ablage.js';
import * as speicher from './speicher.js';

const ERSTE = 6;
const amServer = async id => Boolean(z.konto && (await ablage.kopf(id))?.team);

async function staendeVon(id) {
  const hier = (await ablage.staende(id)).map(s => ({ ...s, wo: 'hier', key: `h${s.nr}` }));
  if (!(await amServer(id))) return hier;
  try {
    const { staende } = await api(`/planer/projekte/${id}/versionen`);
    const dort = staende.map(s => ({ ...s, wo: 'team', key: `t${s.nr}` }));
    return [...dort, ...hier.filter(s => s.name)].sort((a, b) => new Date(b.am) - new Date(a.am));
  } catch {
    return hier;
  }
}
const inhalt = async (id, s) => (s.wo === 'team' ? laden((await api(`/planer/projekte/${id}/versionen/${s.nr}`)).projekt) : ablage.standLesen(id, s.nr));

export async function standMerken() {
  const name = await eingeben({ titel: 'Stand merken', name: 'Name', platzhalter: 'z. B. Angebot vom Montag', ja: 'Merken' });
  if (!name) return;
  const { id } = z.projekt;
  try {
    await speicher.jetztSichern();
    if (await amServer(id)) {
      const { staende } = await api(`/planer/projekte/${id}/versionen`);
      await api(`/planer/projekte/${id}/versionen/${staende[0].nr}`, { methode: 'PUT', daten: { name } });
    } else await ablage.standSichern(z.projekt, name);
    melden(`Stand „${name}“ gemerkt`);
    for (const f of hoerer) f();
  } catch (e) {
    melden([e.message, e.hinweis].filter(Boolean).join(' '), { art: 'fehler' });
  }
}
const hoerer = new Set();

export function Verlauf() {
  const { id, zeit, konto } = useZ(s => ({ id: s.projekt?.id, zeit: s.speicher.zeit, konto: s.konto, phase: s.speicher.phase }));
  const [l, setze] = useState(null);
  const [alle, setzeAlle] = useState(false);
  const [holt, setzeHolt] = useState('');
  const lesen = () => {
    if (id) staendeVon(id).then(x => z.projekt?.id === id && setze(x), () => setze([]));
  };
  useEffect(() => {
    lesen();
    hoerer.add(lesen);
    return () => hoerer.delete(lesen);
  }, [id, zeit, konto]);

  async function zurueckholen(s) {
    setzeHolt(s.key);
    try {
      const p = await inhalt(id, s);
      projektErsetzen({ ...p, id, geaendert: new Date().toISOString() }, 'Stand zurückgeholt');
      melden(`Stand ${s.name ? `„${s.name}“` : vorZeit(s.am)} ist wieder da`);
    } catch (e) {
      melden(e.message, { art: 'fehler' });
    } finally {
      setzeHolt('');
    }
  }
  async function kopie(s) {
    try {
      const p = speicher.alsNeues(await inhalt(id, s), `${z.projekt.name.slice(0, 80)}, ${s.name || vorZeit(s.am)}`.slice(0, 120));
      await speicher.sichern(p);
      melden(`„${p.name}“ liegt bei Ihren Projekten`);
    } catch (e) {
      melden(e.message, { art: 'fehler' });
    }
  }
  async function benennen(s) {
    const name = await eingeben({ titel: 'Stand benennen', wert: s.name, ja: 'Benennen' });
    if (!name) return;
    try {
      if (s.wo === 'team') await api(`/planer/projekte/${id}/versionen/${s.nr}`, { methode: 'PUT', daten: { name } });
      else await ablage.standBenennen(id, s.nr, name);
      lesen();
    } catch (e) {
      melden([e.message, e.hinweis].filter(Boolean).join(' '), { art: 'fehler' });
    }
  }
  if (!l) return html`<${Lader} text="Stände werden geladen" />`;
  const zeigen = alle ? l : l.slice(0, ERSTE);
  return html`<div class="stapel eng">
    <${Knopf} klein symbol="stern" onKlick=${standMerken}>Diesen Stand merken</${Knopf}>
    ${l.length < 2 ? html`<p class="leise">Ältere Stände erscheinen hier von selbst.</p>` : html`<ul class="verlauf">${zeigen.map((s, i) => html`<li key=${s.key} class=${s.name ? 'benannt' : ''}>
      <span class="verlauf-text"><b>${s.name || (i ? vorZeit(s.am) : 'Jetzt')}</b><span>${[s.name || !i ? vorZeit(s.am) : '', s.von && !s.vonMir ? s.von : '', s.wo === 'hier' && konto ? 'nur in diesem Browser' : '', s.racks ? `${mehrzahl(s.racks, 'Schrank', 'Schränke')}, ${kwText(s.kw)}` : ''].filter(Boolean).join(', ')}</span></span>
      ${holt === s.key ? html`<span class="dreher" />` : html`<${Knopf} art="still" klein symbol="mehr" tipp="Stand benennen oder zurückholen" tippLage="links" onKlick=${e => menue(e, [
        i > 0 && { titel: 'Zurückholen', symbol: 'rueck', tun: () => zurueckholen(s) },
        { titel: 'Als neues Projekt sichern', symbol: 'kopieren', tun: () => kopie(s) },
        { titel: s.name ? 'Umbenennen' : 'Benennen', symbol: 'bearbeiten', tun: () => benennen(s) },
      ])} />`}</li>`)}</ul>
    ${l.length > ERSTE && html`<${Knopf} art="still" klein onKlick=${() => setzeAlle(!alle)}>${alle ? 'Weniger zeigen' : `Alle ${l.length} zeigen`}</${Knopf}>`}`}
  </div>`;
}
