/* Modul Angebot, rechts: Summe zuerst, dann Konditionen, Kopfdaten und Textbausteine */
import { GRUPPEN } from '../../kern/stueckliste.js';
import { projektKennzahlen } from '../../kern/kennzahlen.js';
import { TEXTE, textVon } from '../../kern/moduldaten/angebot.js';
import { datum, kwText, mehrzahl, prozent, zahl } from '../format.js';
import { Abschnitt, Knopf, Spalte, Symbol, TextFeld, ZahlFeld, html, useMemo } from '../ui.js';
import { tun } from '../zustand.js';
import { anmelden, preiseLaden, useAngebot } from './daten.js';
import { betrag, offenText } from './kalkulation.js';

const aendern = patch => tun('angebot.aendern', patch);

function Summen({ p, k }) {
  const s = k.summen;
  const a = p.angebot;
  const reihe = (name, wert, klasse = '') => html`<div class=${klasse}><dt>${name}</dt><dd class="zahl">${wert}</dd></div>`;
  return html`<div class="angebot-summen">
    <span class="angebot-klein">Netto</span><strong class="zahl">${s.mitPreis ? betrag(s.netto) : 'auf Anfrage'}</strong>
    ${s.offen > 0 && html`<p class="angebot-offen">${s.mitPreis ? offenText(s.offen) : `${zahl(s.offen)} Artikel ohne Preis`}</p>`}
    ${s.mitPreis && html`<dl>
      ${(s.aufschlag > 0 || s.rabatt > 0) && reihe('Positionen', betrag(s.zeilen))}
      ${s.aufschlag > 0 && reihe(`${a.aufschlagName} ${zahl(a.aufschlag, null)} %`, `+ ${betrag(s.aufschlag)}`)}
      ${s.rabatt > 0 && reihe(`Rabatt ${zahl(a.rabatt, null)} %`, `− ${betrag(s.rabatt)}`)}
      ${reihe(`Mehrwertsteuer ${zahl(a.mwst, null)} %`, betrag(s.mwst))}
      ${reihe('Brutto', betrag(s.brutto), 'fett')}
      ${s.optionalArtikel > 0 && reihe('Optional, nicht enthalten', s.optionalOffen === s.optionalArtikel ? 'auf Anfrage' : betrag(s.optional))}
    </dl>`}</div>`;
}
/** Nur für das eigene Haus */
function Intern({ s }) {
  if (s.kosten === null) return html`<${Abschnitt} id="angebot-intern" titel="Intern" offen=${false}><p class="leise">Die Marge erscheint, sobald Kosten hinterlegt sind, in der Preisliste oder an der Position.</p></${Abschnitt}>`;
  return html`<${Abschnitt} id="angebot-intern" titel="Intern" offen=${false}><dl class="angebot-liste"><div><dt>Kosten</dt><dd class="zahl">${betrag(s.kosten)}</dd></div><div><dt>Marge</dt><dd class="zahl">${betrag(s.marge)}</dd></div><div><dt>Anteil</dt><dd class="zahl">${s.margeProzent === null ? '–' : prozent(s.margeProzent, 1)}</dd></div></dl>
    <p class="leise">${s.kostenOffen ? `${zahl(s.kostenOffen)} Artikel ohne Kosten sind nicht eingerechnet. ` : ''}Steht in keiner Ausgabe.</p></${Abschnitt}>`;
}
/** Ohne Anmeldung: Umfang statt Preis */
function Umfang({ p, k, preise }) {
  const z = useMemo(() => projektKennzahlen(p), [p]);
  return html`<div class="angebot-summen"><span class="angebot-klein">Umfang</span><strong class="zahl">${zahl(k.summen.artikel)}<small>Artikel</small></strong>
    <dl><div><dt>${mehrzahl(k.raeume.length, 'Raum', 'Räume').replace(/^\d+ /, '')}</dt><dd class="zahl">${zahl(k.raeume.length)}</dd></div><div><dt>Schränke</dt><dd class="zahl">${zahl(z.racks)}</dd></div><div><dt>IT-Leistung</dt><dd class="zahl">${kwText(z.kw)}</dd></div></dl>
    <div class="angebot-anmelden">${preise.stand === 'laedt' ? html`<p>Preise werden geladen.</p>` : preise.stand === 'fehler' ? html`<p>${preise.text || 'Die Preise ließen sich nicht laden.'}</p><${Knopf} klein onKlick=${preiseLaden}>Noch einmal</${Knopf}>` : preise.stand === 'recht' ? html`<p>${preise.text || 'Ihr Konto darf keine Preise sehen.'}</p>` : html`<p><${Symbol} name="info" />Preise sehen nur angemeldete Mitarbeiter. Stückliste, Excel und Druck gehen auch so.</p><${Knopf} klein onKlick=${anmelden}>Anmelden</${Knopf}>`}</div></div>`;
}

export function Rechts() {
  const { p, k, preise, mitPreis } = useAngebot();
  if (!p) return null;
  const a = p.angebot;
  const da = new Set(k.gruppen.flatMap(g => g.zeilen.map(z => z.gruppe)));
  const bis = new Date(a.datum || Date.now());
  bis.setDate(bis.getDate() + a.gueltig);
  return html`<${Spalte} seite="rechts" titel=${mitPreis ? 'Summen' : 'Übersicht'}>
    ${mitPreis ? html`<${Summen} p=${p} k=${k} />` : html`<${Umfang} p=${p} k=${k} preise=${preise} />`}
    ${mitPreis && html`<${Abschnitt} id="angebot-konditionen" titel="Konditionen">
      <${ZahlFeld} name="Rabatt auf alles" einheit="%" stellen=${1} min=${0} max=${100} wert=${a.rabatt} onWert=${rabatt => aendern({ rabatt })} />
      <${ZahlFeld} name=${a.aufschlagName} tipp="Zum Beispiel ein Materialzuschlag. Er steht als eigene Zeile im Angebot." einheit="%" stellen=${1} min=${0} max=${200} wert=${a.aufschlag} onWert=${aufschlag => aendern({ aufschlag })} />
      ${a.aufschlag > 0 && html`<${TextFeld} quer name="Bezeichnung" wert=${a.aufschlagName} max=${60} onWert=${aufschlagName => aendern({ aufschlagName })} />`}
      <${ZahlFeld} name="Mehrwertsteuer" einheit="%" stellen=${1} min=${0} max=${50} wert=${a.mwst} onWert=${mwst => aendern({ mwst })} /></${Abschnitt}>
    <${Abschnitt} id="angebot-gruppen" titel="Rabatt je Produktgruppe" offen=${false}>${GRUPPEN.filter(([id]) => da.has(id) || a.gruppen[id]).map(([id, name]) => html`<${ZahlFeld} key=${id} name=${name} einheit="%" stellen=${1} min=${0} max=${100} wert=${a.gruppen[id] || 0} onWert=${rabatt => tun('angebot.gruppe', { gruppe: id, rabatt })} />`)}
      <p class="leise">Ein Rabatt an der Position geht vor.</p></${Abschnitt}>
    <${Intern} s=${k.summen} />`}
    <${Abschnitt} id="angebot-daten" titel="Kopfdaten">
      <${TextFeld} name="Angebotsnummer" wert=${a.nummer} max=${40} onWert=${nummer => aendern({ nummer: nummer.trim() })} />
      <div class="spalten-2"><${TextFeld} name="Datum" typ="date" wert=${a.datum || new Date().toISOString().slice(0, 10)} onWert=${d => aendern({ datum: d })} />
        <${ZahlFeld} quer=${false} name="Gültig" tipp=${`Bis ${datum(bis)}`} einheit="Tage" min=${1} max=${365} wert=${a.gueltig} onWert=${gueltig => aendern({ gueltig })} /></div>
      <${TextFeld} name="Ansprechpartner" wert=${a.ansprechpartner} max=${80} onWert=${ansprechpartner => aendern({ ansprechpartner: ansprechpartner.trim() })} />
      <div class="spalten-2"><${TextFeld} name="Telefon" wert=${a.telefon} max=${40} onWert=${telefon => aendern({ telefon: telefon.trim() })} /><${TextFeld} name="E-Mail" wert=${a.email} max=${160} onWert=${email => aendern({ email: email.trim() })} /></div></${Abschnitt}>
    <${Abschnitt} id="angebot-texte" titel="Texte" offen=${false}>${Object.entries(TEXTE).map(([id, [name, vorgabe]]) => html`<div key=${id} class="angebot-baustein"><${TextFeld} name=${name} mehrzeilig rows=${id === 'zahlung' ? 2 : 4} max=${4000} wert=${textVon(a, id)} onWert=${text => tun('angebot.text', { baustein: id, text })} />
      ${a.texte[id] !== undefined && a.texte[id] !== vorgabe && html`<${Knopf} klein art="still" symbol="rueck" onKlick=${() => tun('angebot.text', { baustein: id })}>Vorgabe</${Knopf}>`}</div>`)}</${Abschnitt}>
  </${Spalte}>`;
}
