/* Modul Projekt: Platzhalter mit einfacher Startseite, wird vom zuständigen Auftrag ausgebaut */
import { html, Karte, Knopf, Leer, useEffect, useState, Zeile } from '../ui.js';
import { projektOeffnen } from '../zustand.js';
import { neuesProjekt } from '../../kern/modell.js';
import { ausfuehren } from '../../kern/befehle.js';
import { RAUM_VORLAGEN } from '../../kern/vorlagen.js';
import * as speicher from './speicher.js';
import { vorZeit } from '../format.js';
const neu = vorlage => { const r = ausfuehren(neuesProjekt(), 'raum.neu', { vorlage }); projektOeffnen(r.projekt, { modul: 'raum' }); };
function Start() {
  const [l, setze] = useState([]);
  useEffect(() => { speicher.liste().then(setze); }, []);
  return html`<div class="seite"><div class="seite-breite stapel weit"><h1 class="seite-titel">IT-Planer</h1>
    <${Karte} titel="Neues Projekt"><div class="reihe" style="flex-wrap:wrap">${RAUM_VORLAGEN.map(([id, name]) => html`<${Knopf} onKlick=${() => neu(id)}>${name}</${Knopf}>`)}</div></${Karte}>
    <${Karte} titel="Projekte">${l.map(p => html`<${Zeile} key=${p.id} titel=${p.name} text=${`${p.raeume} Räume, ${vorZeit(p.geaendert)}`} onKlick=${async () => projektOeffnen(await speicher.holen(p.id))} />`)}</${Karte}></div></div>`;
}
const Flaeche = () => html`<${Leer} titel="Im Aufbau" />`;
export default { Flaeche, Start };
