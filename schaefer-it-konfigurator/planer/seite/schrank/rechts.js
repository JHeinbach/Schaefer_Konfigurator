/* =====================================================================
   Rechte Spalte des Moduls Schränke: gewähltes Gerät, mehrere Geräte oder der Schrank mit Auslastung, Hinweisen und Merkmalen
   ===================================================================== */
import { einbauMerkmale, schrankDaten } from '../../kern/bruecke.js';
import { FARBEN, orteVon, platzName } from '../../kern/modell.js';
import { produkt } from '../../kern/produkte.js';
import { heDes, heText, nameDes, schrankmasse } from '../../kern/schrankplan.js';
import { auslastung, schrankHinweise } from '../../kern/schrankwerte.js';
import { techVon } from '../../kern/technik.js';
import { engpass } from '../../../werkzeug/bau/auslegung.js';
import { kgText, kw, kwText, mehrzahl, wattText, zahl } from '../format.js';
import { Abschnitt, Balken, Farbwahl, html, Info, klassen, Knopf, Schalter, Spalte, Symbol, TextFeld, ZahlFeld } from '../ui.js';
import { dialog, setzen, tun, useProjekt, useZ, waehlen } from '../zustand.js';
import { Merkmale } from '../plan/merkmale.js';
import { entfernen, gewaehlte, kopieren, schieben, tauschMenue, verdoppeln } from './aktionen.js';
import { geraetBild, WEITE } from './bild.js';
import { GeraetDialog } from './geraet.js';
import { useOffenerSchrank } from './stand.js';

const LUFT = { vh: 'von vorn nach hinten', hv: 'von hinten nach vorn', seite: 'zur Seite', ohne: 'keine eigene' };
const RICHTWERT = 'Richtwert der Bibliothek. Eigene Werte aus dem Datenblatt sind genauer.';
const Wert = ({ name, tipp, children }) => html`<div class="schrank-wert"><span>${name}${tipp && html`<${Info} text=${tipp} />`}</span><b class="zahl">${children}</b></div>`;

/* ---------- Ein Gerät ---------- */
function Geraet({ p, s, e }) {
  const d = schrankDaten(p, s);
  const felder = schrankmasse(d.eintrag, d.v).felder;
  const t = techVon(e.geraet);
  const h = heDes(p, e.geraet, d.v);
  const eigen = p.geraete.find(g => g.id === e.geraet);
  const feld = felder.find(f => e.he >= f.start && e.he < f.start + f.n) || felder[0];
  const setze = patch => tun('einbau.aendern', { einbau: e.id, ...patch });
  const weite = feld?.weite || 19;
  return html`<div class="schrank-gruppe">
      <span class="schrank-vorschau" style=${`aspect-ratio:${WEITE[weite]} / ${(h * (feld?.einheit || 44.45)).toFixed(1)}`}><img src=${geraetBild(e.geraet, { werte: d.v })} alt="" /></span>
      <${TextFeld} name="Bezeichnung" wert=${e.name} platzhalter=${nameDes(p, e.geraet)} max=${60} onWert=${name => setze({ name: name.trim() })} data-feld="name" />
      <div class="reihe"><span class="dehnen">${e.name ? nameDes(p, e.geraet) : heText(d.eintrag, felder, e.he, h)}${e.name && html`<br /><small class="leise">${heText(d.eintrag, felder, e.he, h)}</small>`}</span>
        <${Knopf} art="still" klein symbol="pfeilunten" klasse="schrank-hoch" tipp="Nach oben" onKlick=${() => schieben(1)} /><${Knopf} art="still" klein symbol="pfeilunten" tipp="Nach unten" tippLage="links" onKlick=${() => schieben(-1)} /></div>
      <div class="schrank-knoepfe">${t && html`<${Knopf} klein symbol="vergleich" onKlick=${ev => tauschMenue(ev, e)}>Tauschen</${Knopf}>`}<${Knopf} klein symbol="kopieren" onKlick=${verdoppeln}>Verdoppeln</${Knopf}><${Knopf} klein gefahr symbol="papierkorb" tipp="Entfernen" tippLage="links" onKlick=${entfernen} /></div>
    </div>
    ${t && html`<${Abschnitt} id="schrank-geraet" titel="Werte">
      <${ZahlFeld} name="Leistung" tipp=${RICHTWERT} wert=${e.watt ?? null} platzhalter=${zahl(t.watt)} leer einheit="W" min=${0} max=${200000} onWert=${watt => setze({ watt })} />
      <${ZahlFeld} name="Gewicht" tipp=${RICHTWERT} wert=${e.kg ?? null} platzhalter=${zahl(t.kg, t.kg % 1 ? 1 : 0)} leer einheit="kg" min=${0} max=${3000} onWert=${kg => setze({ kg })} />
      ${t.wattMax > t.watt && html`<${Wert} name="Höchstens">${wattText(t.wattMax)}</${Wert}>`}
      <${Wert} name="Einbautiefe">${zahl(t.tiefe)} mm</${Wert}>
      ${t.netzteile > 0 && html`<${Wert} name="Netzteile">${zahl(t.netzteile)} × ${t.stecker === 'c20' ? 'C20' : 'C14'}</${Wert}>`}
      ${t.usv > 0 && html`<${Wert} name="USV-Leistung">${kwText(t.usv)}</${Wert}>`}
      ${t.liefert > 0 && html`<${Wert} name="Speist die Stromschiene mit">${kwText(t.liefert)}</${Wert}>`}
      ${t.fluessig > 0 && html`<${Wert} name="Wärme ins Wasser">${zahl(100 * t.fluessig)} %</${Wert}>`}
      ${t.ports > 0 && html`<${Wert} name="Anschlüsse vorn">${zahl(t.ports)}</${Wert}>`}
      <${Wert} name="Luft">${t.luft?.m3h ? `${zahl(t.luft.m3h)} m³/h` : 'keine'}</${Wert}>${t.luft?.m3h > 0 && html`<${Wert} name="Luftrichtung">${LUFT[t.luft.richtung] || ''}</${Wert}>`}
      ${eigen && html`<${Knopf} klein symbol="bearbeiten" onKlick=${() => dialog(GeraetDialog, { geraet: eigen })}>Eigenes Gerät bearbeiten</${Knopf}>`}
    </${Abschnitt}>`}
    <${Abschnitt} id="schrank-geraet-notiz" titel="Notiz" offen=${Boolean(e.notiz)}><${TextFeld} mehrzeilig wert=${e.notiz || ''} max=${400} platzhalter="Seriennummer, Ansprechpartner" onWert=${notiz => setze({ notiz })} aria-label="Notiz zum Gerät" /></${Abschnitt}>
    <p class="leise schrank-klein schrank-fussnote">${t ? 'Neutraler Platzhalter, kein Lieferumfang.' : 'Artikel von SCHÄFER, steht in der Stückliste.'}</p>`;
}
function Mehrere({ p, s, l }) {
  const d = schrankDaten(p, s);
  const summe = l.reduce((a, e) => { const t = techVon(e.geraet); return { he: a.he + heDes(p, e.geraet, d.v), watt: a.watt + (e.watt ?? t?.watt ?? 0), kg: a.kg + (e.kg ?? t?.kg ?? 0) }; }, { he: 0, watt: 0, kg: 0 });
  return html`<div class="schrank-gruppe"><${Wert} name="Höheneinheiten">${zahl(summe.he)}</${Wert}><${Wert} name="Leistung">${wattText(summe.watt)}</${Wert}><${Wert} name="Gewicht">${kgText(summe.kg)}</${Wert}>
    <div class="schrank-knoepfe"><${Knopf} klein symbol="kopieren" onKlick=${verdoppeln}>Verdoppeln</${Knopf}><${Knopf} klein onKlick=${kopieren}>Kopieren</${Knopf}><${Knopf} klein gefahr symbol="papierkorb" onKlick=${entfernen}>Entfernen</${Knopf}></div></div>`;
}

/* ---------- Schrank ---------- */
const stufe = a => (a > 1.0001 ? 'fehler' : a > 0.9 ? 'warnung' : '');
const Last = ({ name, text, anteil, tipp, art = stufe(anteil) }) => html`<div class="schrank-last"><div class="reihe"><span class="dehnen">${name}${tipp && html`<${Info} text=${tipp} />`}</span><b class=${klassen('zahl', art)}>${text}</b></div>${anteil != null && html`<${Balken} name=${name} wert=${anteil} art=${art} />`}</div>`;
function Auslastung({ p, s }) {
  const a = auslastung(p, s);
  const { strom, last, kuehlung, he } = a;
  return html`<div class="schrank-gruppe">
    <${Last} name=${he.einheit === 'OU' ? 'OpenU' : 'Höheneinheiten'} text=${`${zahl(he.voll)} von ${zahl(he.n)}`} anteil=${he.n ? he.voll / he.n : 0} art="" />
    <${Last} name="Strom" tipp=${strom.max ? `${strom.name}. ${strom.wege === 1 ? 'Eine PDU, ohne zweite Einspeisung.' : 'Fällt ein Weg aus, trägt der andere alles.'}${strom.wo ? ` Engste Stelle: ${engpass(strom.wo)}.` : ''}` : 'Im Schrank ist keine Stromverteilung gewählt.'} text=${strom.max ? `${kw(strom.watt / 1000)} von ${kwText(strom.max)}` : wattText(strom.watt)} anteil=${strom.max ? strom.anteil : null} />
    ${a.dosen.filter(x => x.max != null).map(x => html`<${Last} key=${x.name} name=${`Dosen ${x.name} je PDU`} text=${`${zahl(Math.max(x.a, x.b))} von ${zahl(x.max)}`} anteil=${x.max ? Math.max(x.a, x.b) / x.max : 2} />`)}
    <${Last} name="Gewicht" tipp=${last.max ? 'Geräte ohne Schrank und Kabel, Traglast laut Katalog.' : 'Für diesen Schrank ist keine Traglast veröffentlicht.'} text=${last.max ? `${zahl(last.kg)} von ${kgText(last.max)}` : kgText(last.kg)} anteil=${last.max ? last.anteil : null} />
    ${kuehlung.max > 0 && html`<${Last} name="Kühlung im Schrank" tipp=${kuehlung.beleg || undefined} text=${`${kw(kuehlung.kw)} von ${kwText(kuehlung.max)}`} anteil=${kuehlung.anteil} />`}
    <${Wert} name="Luftmenge">${zahl(a.luft.m3h)} m³/h</${Wert}>
    ${a.schwerpunkt && html`<${Wert} name="Schwerpunkt der Geräte">${zahl(a.schwerpunkt.mm / 1000, 2)} m</${Wert}>`}
    ${a.ports.netz > 0 && html`<${Wert} name="Ports an Switches">${zahl(a.ports.netz)}</${Wert}>`}${a.ports.patch > 0 && html`<${Wert} name="Ports an Patchfeldern">${zahl(a.ports.patch)}</${Wert}>`}
  </div>`;
}
function Hinweise({ p, s }) {
  const l = schrankHinweise(p, s);
  return l.length > 0 && html`<div class="schrank-hinweise">${l.map(x => {
    const innen = html`<${Symbol} name=${x.art} /><span><b>${x.titel}</b>${x.text}</span>`;
    return x.einbau ? html`<button type="button" key=${x.id} class=${x.art} onClick=${() => waehlen({ art: 'einbau', id: x.einbau })}>${innen}</button>` : html`<div key=${x.id} class=${x.art}>${innen}</div>`;
  })}</div>`;
}
function Orte({ p, s }) {
  const orte = orteVon(p, s.id);
  const raeume = p.raeume.map(raum => ({ raum, l: orte.filter(o => o.raum === raum) })).filter(x => x.l.length);
  const hin = (raum, l) => setzen({ modul: 'raum', raumId: raum.id, auswahl: l.map(o => (o.platz ? { art: 'platz', id: o.platz.id } : { art: 'objekt', id: o.objekt.id })) });
  return html`<${Abschnitt} id="schrank-orte" titel="Steht in" offen=${false}>
    ${raeume.map(({ raum, l }) => html`<button type="button" class="zeile" key=${raum.id} onClick=${() => hin(raum, l)}><span class="zeile-text"><b>${raum.name}</b><span>${l.map(o => (o.platz ? platzName(raum, o.reihe, o.platz) : o.objekt.name || 'frei im Raum')).join(', ')}</span></span></button>`)}
    ${!raeume.length && html`<p class="leise schrank-klein">Noch in keinem Raum. Im Modul Raum steht der Schrank in der Bibliothek bereit.</p><${Knopf} klein symbol="raum" onKlick=${() => setzen({ modul: 'raum' })}>Zum Raum</${Knopf}>`}
  </${Abschnitt}>`;
}
function Schrank({ p, s }) {
  const d = schrankDaten(p, s);
  const setze = patch => tun('schrank.aendern', { schrank: s.id, ...patch });
  // Was als Einbau im Schrank sitzt, wird dort gezählt und nicht als Merkmal gewählt
  const ausser = Object.keys(einbauMerkmale([], d.eintrag.zaehlt));
  return html`<${Auslastung} p=${p} s=${s} /><${Hinweise} p=${p} s=${s} />
    <${Abschnitt} id="schrank-angaben" titel="Schrank">
      <${TextFeld} name="Name" wert=${s.name} max=${60} onWert=${name => name.trim() && setze({ name: name.trim() })} />
      <${Farbwahl} name="Farbe im Plan" wert=${s.farbe} farben=${FARBEN} onWert=${farbe => setze({ farbe })} />
      <${Wert} name="Bauart">${produkt(s.produkt)?.name || d.eintrag.name}</${Wert}><${Wert} name="B × H × T">${zahl(d.masse.breite)} × ${zahl(d.masse.hoehe)} × ${zahl(d.masse.tiefe)} mm</${Wert}>
      ${d.platzTiefe > 0 && html`<${Wert} name="Platz für Geräte" tipp="Größte Einbautiefe ab der vorderen Ebene. Hinten bleibt Raum für Stecker und Kabel.">${zahl(d.platzTiefe)} mm tief</${Wert}>`}
      ${d.v.pdus && d.v.pdus !== '0' && html`<${Schalter} name="PDU passend zur Last wählen" an=${s.auto.pdu} onWert=${pdu => setze({ auto: { pdu } })} />`}
      ${d.v.schottung === 'ja' && html`<${Schalter} name="Freie HE mit Blindblenden schließen" an=${s.auto.blenden} onWert=${blenden => setze({ auto: { blenden } })} />`}
    </${Abschnitt}>
    <${Merkmale} produkt=${s.produkt} werte=${s.werte} id=${`schrank-${s.produkt}`} offen=${0} ausser=${ausser} onWerte=${werte => setze({ werte })} />
    <${Orte} p=${p} s=${s} />
    <${Abschnitt} id="schrank-notiz" titel="Notiz" offen=${Boolean(s.notiz)}><${TextFeld} mehrzeilig wert=${s.notiz} max=${1000} platzhalter="Absprachen, Besonderheiten" onWert=${notiz => setze({ notiz })} aria-label="Notiz zum Schrank" /></${Abschnitt}>`;
}

export function Rechts() {
  const p = useProjekt();
  const s = useOffenerSchrank();
  useZ(st => st.auswahl);
  if (!s) return null;
  const { schrank, einbauten } = gewaehlte();
  const titel = einbauten.length > 1 ? mehrzahl(einbauten.length, 'Gerät', 'Geräte') : einbauten.length ? 'Gerät' : s.name;
  return html`<${Spalte} seite="rechts" titel=${titel} klasse="schrank-rechts" rechts=${einbauten.length > 0 && html`<${Knopf} art="still" klein symbol="zu" tipp="Zum Schrank" tippLage="links" onKlick=${() => waehlen(null)} />`}>
    ${einbauten.length > 1 ? html`<${Mehrere} p=${p} s=${schrank} l=${einbauten} />` : einbauten.length ? html`<${Geraet} key=${einbauten[0].id} p=${p} s=${schrank} e=${einbauten[0]} />` : html`<${Schrank} key=${s.id} p=${p} s=${s} />`}
  </${Spalte}>`;
}
