/* =====================================================================
   Was man mit Projekten und Räumen tun kann: Menüs für Kopfzeile, Projektübersicht und Befehlssuche
   ---------------------------------------------------------------------
   raumEintraege(id)      Umbenennen, Variante, Kopie, sortieren, Angebot, Löschen für einen Raum
   raumNeu()              Dialog mit den Vorlagen
   projektEintraege()     Menü des offenen Projekts
   ===================================================================== */
import { Dialog, eingeben, fragen, html } from '../ui.js';
import { dialog, melden, projektOeffnen, setzen, tun, z } from '../zustand.js';
import { raumVon } from '../../kern/modell.js';
import { raumGruppen } from '../../kern/projekt/gruppen.js';
import { RAUM_VORLAGEN } from '../../kern/vorlagen.js';
import { FERTIG } from '../module.js';
import { alsDatei } from './datei.js';
import * as speicher from './speicher.js';
import { standMerken } from './verlauf.js';
import { teilen } from './teilen.js';
import { uebernehmenDialog } from './uebernehmen.js';

/* ---------- Räume ---------- */
export const vorlagenBild = id => `/planer/bilder/vorlage-${id}.webp`;
export function VorlagenKarten({ onWahl }) {
  return html`<div class="start-vorlagen">${RAUM_VORLAGEN.map(([id, name, text]) => html`<button type="button" key=${id} class="start-karte" onClick=${() => onWahl(id)}>
    <span class="start-bild"><img src=${vorlagenBild(id)} alt="" loading="lazy" onError=${e => { e.currentTarget.hidden = true; }} /></span><span class="start-text"><b>${name}</b><span>${text}</span></span></button>`)}</div>`;
}
const RaumDialog = ({ zu }) => html`<${Dialog} titel="Neuer Raum" groesse="breit" zu=${zu}><${VorlagenKarten} onWahl=${zu} /></${Dialog}>`;

export async function raumNeu() {
  const vorlage = await dialog(RaumDialog);
  if (!vorlage) return;
  const id = tun('raum.neu', { vorlage });
  if (id) setzen({ raumId: id, modul: 'raum', auswahl: [] });
}
export const raumOeffnen = (id, modul = 'raum') => setzen({ raumId: id, modul, auswahl: [] });

export async function raumUmbenennen(id) {
  const r = raumVon(z.projekt, id);
  const name = await eingeben({ titel: 'Raum umbenennen', wert: r.name });
  if (name) tun('raum.aendern', { raum: id, name });
}
export function raumVariante(id) {
  const neu = tun('raum.kopieren', { raum: id, variante: true });
  if (neu) {
    setzen({ raumId: neu, auswahl: [] });
    melden('Variante angelegt. Änderungen betreffen nur sie.');
  }
}
export async function raumLoeschen(id) {
  const r = raumVon(z.projekt, id);
  if (await fragen({ titel: 'Raum löschen?', text: `„${r.name}“ wird mit allen Reihen gelöscht. Das lässt sich rückgängig machen.`, ja: 'Löschen', gefahr: true })) tun('raum.loeschen', { raum: id });
}

export function raumEintraege(id) {
  const p = z.projekt;
  const gruppen = raumGruppen(p);
  const g = gruppen.findIndex(x => x.raeume.some(r => r.id === id));
  if (g < 0) return [];
  const { raeume, gewaehlt } = gruppen[g];
  const i = raeume.findIndex(r => r.id === id);
  const r = raeume[i];
  const varianten = raeume.length > 1;
  const erster = i ? i === 1 : g === 0;
  const letzter = i ? i === raeume.length - 1 : g === gruppen.length - 1;
  return [
    { titel: 'Umbenennen', symbol: 'bearbeiten', tun: () => raumUmbenennen(id) },
    { titel: 'Als Variante kopieren', symbol: 'vergleich', tun: () => raumVariante(id) },
    { titel: 'Als eigenen Raum kopieren', symbol: 'kopieren', tun: () => { const n = tun('raum.kopieren', { raum: id }); if (n) setzen({ raumId: n, auswahl: [] }); } },
    varianten
      ? { titel: 'Ins Angebot nehmen', symbol: 'angebot', aus: gewaehlt?.id === id, tun: () => tun('raum.varianteWaehlen', { raum: id }) }
      : { titel: 'Im Angebot', symbol: 'angebot', an: r.imAngebot, tun: () => tun('raum.aendern', { raum: id, imAngebot: !r.imAngebot }) },
    'linie',
    { titel: 'Nach vorn', symbol: 'pfeillinks', aus: erster, tun: () => tun('raum.verschieben', { raum: id, richtung: 'hoch' }) },
    { titel: 'Nach hinten', symbol: 'pfeilrechts', aus: letzter, tun: () => tun('raum.verschieben', { raum: id, richtung: 'runter' }) },
    'linie',
    { titel: 'Löschen', symbol: 'papierkorb', gefahr: true, aus: p.raeume.length < 2, tun: () => raumLoeschen(id) },
  ];
}
/** Raumwahl in der Kopfzeile: alle Räume mit ihren Varianten, darunter was man mit dem offenen Raum tun kann */
export function raumwahlEintraege() {
  const p = z.projekt;
  const offen = raumVon(p, z.raumId);
  const einer = g => g.raeume.length === 1;
  return [
    ...raumGruppen(p).flatMap(g => g.raeume.map((r, i) => ({
      titel: r.name,
      text: einer(g) ? (r.imAngebot ? undefined : 'nicht im Angebot') : [i ? 'Variante' : '', r === g.gewaehlt ? 'im Angebot' : ''].filter(Boolean).join(', ') || undefined,
      symbol: i ? 'vergleich' : 'raum',
      an: r.id === z.raumId || undefined,
      tun: () => setzen({ raumId: r.id, auswahl: [] }),
    }))),
    p.raeume.length ? 'linie' : null,
    { titel: 'Neuer Raum', symbol: 'plus', tun: raumNeu },
    ...(offen ? ['linie', { gruppe: offen.name }, ...raumEintraege(offen.id)] : []),
  ];
}

/* ---------- Projekt ---------- */
export async function projektUmbenennen() {
  const name = await eingeben({ titel: 'Projekt umbenennen', wert: z.projekt.name });
  if (name) tun('projekt.aendern', { name });
}
export async function projektKopieren() {
  try {
    await speicher.jetztSichern({ still: true });
    const neu = speicher.alsNeues(z.projekt);
    projektOeffnen(neu, { raumId: z.raumId, modul: z.modul });
    melden(`Sie arbeiten jetzt an „${neu.name}“`);
  } catch (e) {
    melden(e.message, { art: 'fehler' });
  }
}
const uebersicht = () => FERTIG.some(m => m.id === 'projekt');
export const projektEintraege = () => [
  uebersicht() && z.modul !== 'projekt' && { titel: 'Übersicht', symbol: 'projekt', tun: () => setzen({ modul: 'projekt' }) },
  { titel: 'Umbenennen', symbol: 'bearbeiten', tun: projektUmbenennen },
  { titel: 'Teilen', symbol: 'teilen', tun: () => teilen(z.projekt.id) },
  { titel: 'Als Datei sichern', symbol: 'herunterladen', tun: () => alsDatei(z.projekt) },
  'linie',
  { titel: 'Räume und Schränke übernehmen', symbol: 'hochladen', tun: () => uebernehmenDialog() },
  { titel: 'Stand merken', symbol: 'stern', tun: standMerken },
  { titel: 'Als neues Projekt kopieren', symbol: 'kopieren', tun: projektKopieren },
  'linie',
  { titel: 'Alle Projekte', symbol: 'kacheln', tun: () => projektOeffnen(null) },
];
