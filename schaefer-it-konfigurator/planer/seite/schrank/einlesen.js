/* Geräteliste einlesen: aus Excel kopieren und einfügen oder CSV wählen, Spalten prüfen, Schränke anlegen (Regeln: kern/einfuhr.js) */
import { listeDeuten, SPALTEN, tabelleLesen } from '../../kern/einfuhr.js';
import { GRUPPEN } from '../../../werkzeug/bau/technik.js';
import { mehrzahl, zahl } from '../format.js';
import { Auswahl, dateiWaehlen, Dialog, html, Knopf, useMemo, useState } from '../ui.js';
import { melden, setzen, tun, z } from '../zustand.js';

const BEISPIEL = 'Schrank\tPosition\tHöhe\tBezeichnung\tTyp\tLeistung\nR01\t42\t1\tSW-CORE-1\tSwitch\t180\nR01\t20\t2\tESX-01\tServer\t550';
/** CSV aus Excel ist oft nicht UTF-8: dann als Windows-1252 lesen */
async function textAus(datei) {
  const b = await datei.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
export function EinleseDialog({ zu }) {
  const [text, setzeText] = useState('');
  const [spalten, setzeSpalten] = useState(null);
  const zeilen = useMemo(() => tabelleLesen(text), [text]);
  const e = useMemo(() => (zeilen.length ? listeDeuten(zeilen, { spalten }) : null), [zeilen, spalten]);
  const neu = t => { setzeSpalten(null); setzeText(t); };
  const waehlen = async () => {
    const f = await dateiWaehlen('.csv,.tsv,.txt,text/csv');
    if (!f) return;
    if (f.size > 2e6) { melden('Die Datei ist größer als 2 MB.', { art: 'fehler' }); return; }
    neu(await textAus(f));
  };
  const anzahl = e?.schraenke.reduce((a, s) => a + s.einbauten.length, 0) || 0;
  const los = () => {
    if (!anzahl) return;
    const einbauten = l => l.map(({ he, hoehe, geraet, name, gruppe, watt, kg, tiefe }) => ({ he, hoehe, geraet, name, gruppe, watt, kg, tiefe }));
    const vorher = z.projekt.schraenke.length;
    const ids = tun('schrank.einlesen', { schraenke: e.schraenke.map(s => ({ name: s.name, einbauten: einbauten(s.einbauten) })) });
    if (!ids) return;
    setzen({ schrankId: ids[0], auswahl: [] });
    melden(`${mehrzahl(z.projekt.schraenke.length - vorher, 'Schrank', 'Schränke')} angelegt.`, { art: 'ok' });
    zu(true);
  };
  const kopf = e?.kopf.map((k, i) => [i, k || `Spalte ${i + 1}`]) || [];
  return html`<${Dialog} titel="Geräteliste einlesen" groesse="breit" klasse="schrank-dialog" zu=${zu} onSenden=${los}
    fuss=${html`${e && html`<span class="leise schrank-dialog-summe">${mehrzahl(anzahl, 'Gerät', 'Geräte')} in ${mehrzahl(e.schraenke.length, 'Schrank', 'Schränken')}</span>`}<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!anzahl}>Schränke anlegen</${Knopf}>`}>
    ${!e ? html`<p>Kopieren Sie die Tabelle in Excel mit den Überschriften und fügen Sie sie hier ein.</p>
      <textarea class="schrank-einfuegen rollen" value=${text} placeholder=${BEISPIEL} aria-label="Tabelle einfügen" spellcheck="false" onInput=${q => neu(q.currentTarget.value)} />
      <div class="reihe"><${Knopf} symbol="hochladen" onKlick=${waehlen}>CSV-Datei wählen</${Knopf}><span class="leise schrank-klein">Die Liste bleibt in Ihrem Browser und im Projekt.</span></div>`
    : html`<div class="schrank-spalten">${Object.entries(SPALTEN).map(([k, s]) => html`<${Auswahl} key=${k} name=${s.name} wert=${e.spalten[k]} optionen=${[[-1, 'nicht vorhanden'], ...kopf]} onWert=${v => setzeSpalten({ ...e.spalten, [k]: v })} />`)}</div>
      ${e.hinweise.map(t => html`<p class="schrank-dialog-hinweis" key=${t}>${t}</p>`)}
      <div class="schrank-tabelle rollen"><table class="tabelle"><thead><tr><th scope="col">Schrank</th><th scope="col" class="r">HE</th><th scope="col">Bezeichnung</th><th scope="col">Wird gezeichnet als</th><th scope="col" class="r">Leistung</th></tr></thead>
        <tbody>${e.schraenke.flatMap(s => s.einbauten.map((g, i) => html`<tr key=${`${s.name}-${g.zeile}`}><td>${i ? '' : html`<b>${s.name}</b>`}</td><td class="r">${g.he == null ? 'frei' : g.hoehe > 1 ? `${g.he} bis ${g.he + g.hoehe - 1}` : g.he}</td><td>${g.name}</td><td>${g.geraet ? `${GRUPPEN[g.gruppe]}, ${g.hoehe} HE` : `Eigenes Gerät, ${g.hoehe} HE`}</td><td class="r">${g.watt == null ? 'Richtwert' : `${zahl(g.watt)} W`}</td></tr>`)).slice(0, 400)}</tbody></table></div>
      <div class="reihe"><${Knopf} klein symbol="rueck" onKlick=${() => neu('')}>Andere Liste</${Knopf}></div>`}
  </${Dialog}>`;
}
