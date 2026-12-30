/* Modul Angebot, Mitte: die Positionen, gegliedert wie im Angebot, mit Preisen, sobald jemand angemeldet ist */
import { GRUPPEN, luecken, ortText } from '../../kern/stueckliste.js';
import { schrankVon } from '../../kern/modell.js';
import { mehrzahl, zahl } from '../format.js';
import { Auswahl, Knopf, Leer, Marke, Symbol, TextFeld, Wahl, ZahlFeld, html, klassen, useMemo, useState } from '../ui.js';
import { ansichtSetzen, menue, setzen, tun } from '../zustand.js';
import { anfrageOeffnen } from './anfrage.js';
import { excelLaden, sapLaden } from './ausgabe.js';
import { hinspringen, passt, useAngebot, zuSchrank } from './daten.js';
import { druckOeffnen } from './druckdialog.js';
import { betrag, offenText } from './kalkulation.js';
import { EINHEITEN, positionNeu } from './position.js';
import { preislisteOeffnen } from './preisliste.js';

const menge = z => `${zahl(z.menge, Number.isInteger(z.menge) ? 0 : 2)} ${z.einheit}`;
const einzelText = z => (z.einzel === null ? 'auf Anfrage' : betrag(z.einzel));

/** Orte als Knöpfe, höchstens ein Knopf je Reihe, Objekt oder Raum */
function Orte({ p, z }) {
  const l = useMemo(() => {
    const je = new Map();
    for (const o of z.orte) {
      const k = o.objekt || o.reihe || o.raum;
      const alt = je.get(k);
      if (alt) { alt.orte.push(o); alt.stueck += o.stueck || 0; } else je.set(k, { k, orte: [o], stueck: o.stueck || 0 });
    }
    return [...je.values()];
  }, [z]);
  const schraenke = [...new Set(z.orte.map(o => o.schrank).filter(Boolean))].map(id => schrankVon(p, id)).filter(Boolean);
  return html`<div class="angebot-orte"><span class="angebot-klein">Verwendet in</span>
    <div>${l.map(x => html`<button type="button" class="angebot-chip" key=${x.k} data-tipp="Im Raum zeigen" onClick=${() => hinspringen(p, x.orte[0])}>${ortText(p, x.orte, 3)}${x.stueck ? html`<small>${zahl(x.stueck)}</small>` : ''}</button>`)}
      ${schraenke.map(s => html`<button type="button" class="angebot-chip" key=${s.id} data-tipp="Schrank öffnen" onClick=${() => zuSchrank(s.id)}><i class="farbpunkt" style=${`background:${s.farbe}`} />${s.name}</button>`)}</div></div>`;
}

function Einzelheiten({ p, z, mitPreis }) {
  const setze = patch => tun('angebot.artikel', { artikel: z.key, ...patch });
  const frei = z.frei ? p.positionen.find(x => x.id === z.frei) : null;
  const position = patch => tun('position.aendern', { position: z.frei, ...patch });
  return html`<div class="angebot-mehr">
    ${frei && html`<div class="angebot-frei"><${TextFeld} name="Bezeichnung" wert=${frei.name} onWert=${name => name.trim() && position({ name })} /><${TextFeld} name="Artikelnummer" wert=${frei.sap} max=${40} onWert=${sap => position({ sap: sap.trim() })} />
      <${ZahlFeld} quer=${false} name="Menge" wert=${frei.menge} min=${0} max=${100000} stellen=${2} onWert=${n => position({ menge: n })} /><${Auswahl} name="Einheit" wert=${frei.einheit} optionen=${[...new Set([frei.einheit, ...EINHEITEN])]} onWert=${einheit => position({ einheit })} />
      <${Auswahl} name="Abschnitt" wert=${z.gruppe} optionen=${GRUPPEN} onWert=${gruppe => position({ gruppe })} /></div>`}
    ${!frei && html`<${Orte} p=${p} z=${z} />`}
    ${z.hinweis && html`<p class="angebot-hinweis"><${Symbol} name="info" />${z.hinweis}</p>`}
    <div class="angebot-felder">
      <${Wahl} name="Im Angebot" wert=${z.status} optionen=${[['dabei', 'Enthalten'], ['optional', 'Optional'], ['bauseits', 'Stellt der Kunde']]} onWert=${status => setze({ status })} />
      ${mitPreis && html`<div class="angebot-preise">
        <${ZahlFeld} quer=${false} name="Einzelpreis" tipp=${frei ? '' : z.quelle === 'liste' ? 'Aus der Preisliste. Ein eigener Preis gilt nur in diesem Projekt.' : 'Ein eigener Preis gilt nur in diesem Projekt. Leer heißt auf Anfrage.'} leer platzhalter="auf Anfrage" einheit="€" stellen=${2} min=${0} max=${1e8} wert=${z.liste === null ? null : z.liste / 100} onWert=${preis => setze({ preis })} />
        <${ZahlFeld} quer=${false} name="Rabatt" leer platzhalter=${z.rabattVon === 'gruppe' ? zahl(z.rabatt, null) : '0'} einheit="%" stellen=${1} min=${0} max=${100} wert=${z.rabattVon === 'zeile' ? z.rabatt : null} onWert=${rabatt => setze({ rabatt })} />
        <${ZahlFeld} quer=${false} name="Kosten" tipp="Eigene Kosten je Stück. Nur intern, erscheint in keiner Ausgabe." leer platzhalter="unbekannt" einheit="€" stellen=${2} min=${0} max=${1e8} wert=${z.kostenJe === null ? null : z.kostenJe / 100} onWert=${kosten => setze({ kosten })} />
      </div>`}
    </div>
    ${frei && html`<div><${Knopf} klein art="still" gefahr symbol="papierkorb" onKlick=${() => tun('position.loeschen', { position: z.frei })}>Position löschen</${Knopf}></div>`}
  </div>`;
}

function Zeile({ p, z, mitPreis, auf, onAuf }) {
  const orte = ortText(p, z.orte, 3);
  return html`<li class=${klassen('angebot-zeile', auf && 'auf', z.status !== 'dabei' && 'neben')}>
    <button type="button" class="angebot-zeile-kopf" aria-expanded=${String(auf)} onClick=${onAuf}>
      <span class="angebot-nr zahl">${z.nr}</span>
      <span class="angebot-text"><b>${z.text}</b><span>${z.sap ? html`<span class="zahl">${z.sap}</span>` : !z.frei && html`<span class="angebot-fehlt">ohne Nummer</span>`}${orte && html`<span class="kuerzen">${orte}</span>`}</span></span>
      ${z.status !== 'dabei' && html`<${Marke} art=${z.status === 'optional' ? 'info' : ''}>${z.status === 'optional' ? 'Optional' : 'Stellt der Kunde'}</${Marke}>`}
      <span class="angebot-menge zahl">${menge(z)}</span>
      ${mitPreis && html`<span class="angebot-einzel zahl">${z.status === 'bauseits' ? '' : einzelText(z)}${z.rabatt > 0 && z.einzel !== null && z.status !== 'bauseits' ? html`<small>− ${zahl(z.rabatt, null)} %</small>` : ''}</span><span class="angebot-summe zahl">${z.status === 'bauseits' ? '' : z.summe === null ? '–' : betrag(z.summe)}</span>`}
      <${Symbol} name="pfeilunten" klasse="pfeil" /></button>
    ${auf && html`<${Einzelheiten} p=${p} z=${z} mitPreis=${mitPreis} />`}</li>`;
}

function Gruppe({ p, g, zeilen, mitPreis, offen, setzeOffen, summe = true }) {
  return html`<section class="angebot-gruppe" id=${`angebot-${g.id}`}>
    <header><h2>${g.titel}</h2>${g.unter && html`<span class="kuerzen">${g.unter}</span>`}${summe && mitPreis && html`<b class="zahl">${g.summe || !g.offen ? betrag(g.summe) : 'auf Anfrage'}</b>`}</header>
    <ul>${zeilen.map(z => html`<${Zeile} key=${z.id} p=${p} z=${z} mitPreis=${mitPreis} auf=${offen === z.id} onAuf=${() => setzeOffen(offen === z.id ? null : z.id)} />`)}</ul></section>`;
}

/** Was zum Bestellen noch fehlt. Wegklicken gilt für dieses Projekt auf diesem Gerät */
function Luecken({ p, a }) {
  const weg = a.weg || [];
  const l = luecken(p).filter(x => !weg.includes(`${p.id}:${x.id}`));
  if (!l.length) return null;
  const hin = x => { if (x.ziel.art === 'schrank') zuSchrank(x.ziel.id); else setzen({ raumId: x.ziel.id, modul: 'raum' }); };
  return html`<section class="angebot-luecken" aria-label="Noch offen"><h2>${mehrzahl(l.length, 'Punkt', 'Punkte')} vor der Bestellung klären</h2>
    <ul>${l.map(x => html`<li key=${x.id} class=${x.art}><${Symbol} name=${x.art === 'warnung' ? 'warnung' : 'info'} />
      <div><b>${x.titel}</b><span>${x.text}${x.quelle ? html` <small>${x.quelle}</small>` : ''}</span></div>
      ${x.vorschlag ? html`<${Knopf} klein onKlick=${() => tun('angebot.ergaenzen', { positionen: x.vorschlag.positionen })}>${x.vorschlag.titel}</${Knopf}>` : x.ziel && html`<${Knopf} klein onKlick=${() => hin(x)}>Öffnen</${Knopf}>`}
      <${Knopf} klein art="still" symbol="zu" tipp="Ausblenden" tippLage="links" onKlick=${() => ansichtSetzen('angebot', { weg: [...weg.slice(-200), `${p.id}:${x.id}`] })} /></li>`)}</ul></section>`;
}

function Bauseits({ p, liste }) {
  const gruppen = [...new Set(liste.map(x => x.gruppe))].sort((a, b) => ['Raum', 'Stromanschlüsse', 'Kälte', 'IT-Technik'].indexOf(a) - ['Raum', 'Stromanschlüsse', 'Kälte', 'IT-Technik'].indexOf(b));
  return html`<section class="angebot-gruppe angebot-bauseits" id="angebot-bauseits"><header><h2>Stellt der Kunde</h2><span class="kuerzen">Nicht im Angebot enthalten</span></header>
    <div class="angebot-bauseits-spalten">${gruppen.map(g => html`<div key=${g}><h3>${g}</h3><ul>${liste.filter(x => x.gruppe === g).map(x => html`<li key=${x.key} title=${ortText(p, x.orte, 12)}><span class="zahl">${zahl(x.menge, Number.isInteger(x.menge) ? 0 : 1)}${x.einheit === 'Stück' ? '' : ` ${x.einheit}`}</span><span>${x.text}</span></li>`)}</ul></div>`)}</div></section>`;
}

export function Flaeche() {
  const { p, k, a, setzeA, mitPreis, preise } = useAngebot();
  const [offen, setzeOffen] = useState(null);
  if (!p) return html`<${Leer} symbol="angebot" titel="Noch kein Projekt" />`;
  const zeigen = g => ({ ...g, sicht: g.zeilen.filter(z => passt(z, a, a.suche ? ortText(p, z.orte, 40) : '')) });
  const gruppen = k.gruppen.map(zeigen).filter(g => g.sicht.length);
  const leer = !k.gruppen.length && !k.alternativen.length;
  const gefiltert = a.filter !== 'alle' || a.suche.trim();
  const mehr = e => menue(e, [
    { titel: 'CSV für SAP', text: 'Artikelnummer und Menge', symbol: 'herunterladen', tun: () => sapLaden(p, k) },
    { titel: 'Anfrage an den Vertrieb', text: 'Stückliste mit Kontakt senden', symbol: 'zeigen', tun: () => anfrageOeffnen() },
    preise.liste?.darfAendern && 'linie',
    preise.liste?.darfAendern && { titel: 'Preisliste', text: preise.liste.liste ? `${preise.liste.liste.name}, ${zahl(preise.liste.liste.anzahl)} Artikel` : 'Noch keine geladen', symbol: 'einstellungen', tun: () => preislisteOeffnen(preise.liste.liste) },
  ]);
  return html`<div class="seite angebot-seite"><div class="seite-breite">
    <header class="angebot-kopf"><div><h1 class="seite-titel">Angebot</h1><p>${[p.name, p.kunde, p.ort].filter(Boolean).join(', ')}</p></div>
      ${!leer && html`<div class="angebot-knoepfe"><${Knopf} art="haupt" onKlick=${() => druckOeffnen()}>PDF ansehen</${Knopf}><${Knopf} symbol="herunterladen" onKlick=${() => excelLaden(p, k, mitPreis)}>Excel</${Knopf}><${Knopf} art="still" symbol="mehr" tipp="Weitere Ausgaben" tippLage="links" onKlick=${mehr} /></div>`}</header>
    ${leer ? html`<${Leer} symbol="angebot" titel="Hier entsteht die Stückliste" text=${p.raeume.length && !k.raeume.length ? 'Kein Raum ist für das Angebot gewählt. Links können Sie Räume aufnehmen.' : 'Stellen Sie Schränke in den Raum. Artikel und Mengen erscheinen von selbst.'}><${Knopf} art="haupt" onKlick=${() => setzen({ modul: 'raum' })}>Raum öffnen</${Knopf}></${Leer}>` : html`
      ${!gefiltert && html`<${Luecken} p=${p} a=${a} />`}
      ${gefiltert && html`<p class="angebot-filter" role="status">${gruppen.length ? `${mehrzahl(gruppen.reduce((s, g) => s + g.sicht.length, 0), 'Position', 'Positionen')} gefunden` : 'Keine Position passt.'} <button type="button" onClick=${() => setzeA({ filter: 'alle', suche: '' })}>Alle zeigen</button></p>`}
      ${gruppen.map(g => html`<${Gruppe} key=${g.id} p=${p} g=${g} zeilen=${g.sicht} mitPreis=${mitPreis} offen=${offen} setzeOffen=${setzeOffen} summe=${!gefiltert} />`)}
      ${k.alternativen.map(x => html`<section class="angebot-alternative" key=${x.raum.id} id=${`angebot-alt-${x.raum.id}`}>
        <header><h2>Alternative: ${x.raum.name}</h2><span>statt ${x.statt.name}</span>${mitPreis && html`<b class="zahl">${x.unterschied === null ? offenText(x.offen) || 'auf Anfrage' : `${x.unterschied >= 0 ? '+' : '−'} ${betrag(Math.abs(x.unterschied))}`}</b>`}</header>
        ${x.gruppen.map(zeigen).filter(g => g.sicht.length).map(g => html`<${Gruppe} key=${g.id} p=${p} g=${g} zeilen=${g.sicht} mitPreis=${mitPreis} offen=${offen} setzeOffen=${setzeOffen} />`)}</section>`)}
      <div class="angebot-ergaenzen"><${Knopf} symbol="plus" onKlick=${() => positionNeu('frei')}>Leistung oder eigene Position</${Knopf}><${Knopf} art="still" symbol="suche" onKlick=${() => positionNeu('artikel')}>Artikel suchen</${Knopf}></div>
      ${!gefiltert && k.bauseits.length > 0 && html`<${Bauseits} p=${p} liste=${k.bauseits} />`}`}
  </div></div>`;
}
