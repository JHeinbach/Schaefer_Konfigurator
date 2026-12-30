/* =====================================================================
   Neues Projekt anlegen
   ---------------------------------------------------------------------
   neuesProjektAnlegen()     der Assistent (assistent/dialog.js: export function NeuesProjekt({ zu })), sobald es ihn gibt, sonst Name, Kunde
                             und Vorlage. Der Assistent gibt ein fertiges Projekt zurück oder öffnet es selbst
   ausVorlage(id, kopf)      ein Raum aus einer Vorlage, gleich geöffnet
   beispielOeffnen(b)        Beispiel aus kern/projekt/beispiele.js; ein unverändertes wird wieder geöffnet statt neu angelegt
   ===================================================================== */
import { Dialog, html, klassen, Knopf, TextFeld, useState } from '../ui.js';
import { dialog, projektOeffnen } from '../zustand.js';
import { neuesProjekt } from '../../kern/modell.js';
import { ausfuehren } from '../../kern/befehle.js';
import { RAUM_VORLAGEN } from '../../kern/vorlagen.js';
import { vorlagenBild } from './menues.js';
import * as speicher from './speicher.js';

const ASSISTENT = './assistent/dialog.js';

export function ausVorlage(vorlage, kopf = {}) {
  const p = neuesProjekt(Object.fromEntries(Object.entries(kopf).filter(([, v]) => v)));
  projektOeffnen(ausfuehren(p, 'raum.neu', { vorlage }).projekt, { modul: 'raum' });
}

function Einfach({ zu }) {
  const [k, setze] = useState({ name: '', kunde: '', ort: '' });
  const [vorlage, setzeVorlage] = useState('kaltgang');
  const feld = n => w => setze({ ...k, [n]: w });
  return html`<${Dialog} titel="Neues Projekt" groesse="breit" zu=${zu} onSenden=${() => zu({ vorlage, kopf: k })} fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit">Anlegen</${Knopf}>`}>
    <div class="stapel weit"><div class="neu-felder"><${TextFeld} name="Projekt" platzhalter="z. B. Technikraum Halle 3" sofort autofokus max=${120} wert=${k.name} onWert=${feld('name')} /><${TextFeld} name="Kunde" sofort max=${120} wert=${k.kunde} onWert=${feld('kunde')} /><${TextFeld} name="Ort" sofort max=${120} wert=${k.ort} onWert=${feld('ort')} /></div>
      <div class="neu-vorlagen" role="radiogroup" aria-label="Erster Raum">${RAUM_VORLAGEN.map(([id, name, text]) => html`<button type="button" key=${id} role="radio" aria-checked=${String(id === vorlage)} class=${klassen('neu-vorlage', id === vorlage && 'an')} onClick=${() => setzeVorlage(id)} onDblClick=${() => zu({ vorlage: id, kopf: k })}>
        <span class="start-bild"><img src=${vorlagenBild(id)} alt="" /></span><span class="zeile-text"><b>${name}</b><span>${text}</span></span></button>`)}</div></div></${Dialog}>`;
}

export async function neuesProjektAnlegen() {
  let Assistent = null;
  try {
    ({ NeuesProjekt: Assistent } = await import(new URL(ASSISTENT, import.meta.url).href));
  } catch { /* noch nicht gebaut */ }
  const r = await dialog(Assistent || Einfach);
  if (r?.vorlage) ausVorlage(r.vorlage, r.kopf);
  else if (Array.isArray(r?.raeume)) projektOeffnen(r, { modul: 'raum' });
}

export async function beispielOeffnen(b) {
  const da = (await speicher.lokaleEintraege()).find(e => e.beispiel === b.id);
  let p = da && (await speicher.holen(da.id));
  if (!p) p = await speicher.sichern(b.bauen(), { beispiel: b.id });
  projektOeffnen(p, { modul: 'projekt' });
}
