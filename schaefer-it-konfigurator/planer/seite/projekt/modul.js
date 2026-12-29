/* Startseite: neues Projekt aus einer Vorlage oder ein gespeichertes öffnen. Bilder der Vorlagen: planer/bilder/vorlage-<id>.webp (werkzeug/vorlagenbilder.mjs) */
import { eingeben, fragen, html, Knopf, Leer, useEffect, useState } from '../ui.js';
import { melden, menue, projektOeffnen } from '../zustand.js';
import { neuesProjekt } from '../../kern/modell.js';
import { ausfuehren } from '../../kern/befehle.js';
import { RAUM_VORLAGEN } from '../../kern/vorlagen.js';
import { planSvg } from '../plan/planbild.js';
import * as speicher from './speicher.js';
import { mehrzahl, vorZeit } from '../format.js';

const neu = vorlage => { const r = ausfuehren(neuesProjekt(), 'raum.neu', { vorlage }); projektOeffnen(r.projekt, { modul: 'raum' }); };
/** Kleiner Grundriss des ersten Raums, ohne Maße und Schriftfeld */
function Vorschau({ id }) {
  const [bild, setze] = useState(null);
  useEffect(() => {
    let da = true;
    speicher.holen(id).then(p => {
      const raum = p?.raeume[0];
      if (!da || !raum) return;
      const svg = planSvg(p, raum, { breite: 160, hoehe: 100, schriftfeld: false, legende: false, ebenen: { masse: false, tueren: false, namen: false, raster: false } });
      setze(`data:image/svg+xml,${encodeURIComponent(svg)}`);
    }).catch(() => {});
    return () => { da = false; };
  }, [id]);
  return html`<span class="start-plan">${bild && html`<img src=${bild} alt="" />`}</span>`;
}
function Start() {
  const [l, setze] = useState(null);
  const laden = () => speicher.liste().then(setze, () => setze([]));
  useEffect(() => { laden(); }, []);
  const eintraege = p => [
    { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => { const name = await eingeben({ titel: 'Projekt umbenennen', wert: p.name }); if (!name) return; await speicher.sichern({ ...(await speicher.holen(p.id)), name }); laden(); } },
    { titel: 'Löschen', symbol: 'papierkorb', gefahr: true, tun: async () => { if (!await fragen({ titel: 'Projekt löschen?', text: `„${p.name}“ wird aus diesem Browser gelöscht. Das lässt sich nicht rückgängig machen.`, ja: 'Löschen', gefahr: true })) return; await speicher.loeschen(p.id); laden(); melden(`„${p.name}“ ist gelöscht`); } },
  ];
  return html`<div class="startseite"><header class="start-kopf"><h1>IT-Planer</h1><p>Serverräume planen, bestücken und simulieren.</p></header>
    <section><h2>Neues Projekt</h2><div class="start-vorlagen">${RAUM_VORLAGEN.map(([id, name, text]) => html`<button type="button" key=${id} class="start-karte" onClick=${() => neu(id)}>
      <span class="start-bild"><img src=${`/planer/bilder/vorlage-${id}.webp`} alt="" loading="lazy" onError=${e => { e.currentTarget.hidden = true; }} /></span><span class="start-text"><b>${name}</b><span>${text}</span></span></button>`)}</div></section>
    ${l && html`<section><h2>Projekte</h2>${l.length ? html`<div class="start-projekte">${l.map(p => html`<div class="start-projekt" key=${p.id}><button type="button" onClick=${async () => projektOeffnen(await speicher.holen(p.id))}><${Vorschau} id=${p.id} /><span class="start-text"><b>${p.name}</b><span>${mehrzahl(p.raeume, 'Raum', 'Räume')}, ${vorZeit(p.geaendert)}</span></span></button>
      <${Knopf} art="still" klein symbol="mehr" tipp="Umbenennen oder löschen" tippLage="links" onKlick=${e => menue(e, eintraege(p))} /></div>`)}</div>` : html`<${Leer} symbol="projekt" titel="Noch kein Projekt" text="Wählen Sie oben eine Vorlage." />`}</section>`}</div>`;
}
const Flaeche = () => html`<${Leer} titel="Im Aufbau" />`;
export default { Flaeche, Start };
