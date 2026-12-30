/* =====================================================================
   Rechte Spalte des Moduls Raum: Eigenschaften der Auswahl, ohne Auswahl die des Raums
   ===================================================================== */
import { buchstabe, FARBEN, platzName } from '../../kern/modell.js';
import { einbauMerkmale, schrankDaten, freieObjekte, raumWerte } from '../../kern/bruecke.js';
import { raumKennzahlen } from '../../kern/kennzahlen.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { Abschnitt, Auswahl, Farbwahl, html, Kennzahl, Knopf, Schalter, Spalte, TextFeld, Wahl, ZahlFeld, Zeile } from '../ui.js';
import { kw, kwText, mehrzahl, zahl } from '../format.js';
import { tun, tunListe, useProjekt, useRaum, useZ, waehlen } from '../zustand.js';
import { formVon, gaenge, GANGBREITEN, kastenVon, masseObjekt, raumKasten, reihenBild } from './geo.js';
import { ausrichtenMenue, bestuecken, drehen, einfuegeMenue, gangMenue, loeschen, tauschMenue, teilName, verdoppeln } from './aktionen.js';
import { Merkmale } from './merkmale.js';
import { VorlageFelder } from './vorlage.js';

const Gruppe = ({ children }) => html`<div class="plan-gruppe">${children}</div>`;
const RICHTUNGEN = [{ wert: 0, name: '↓', tipp: 'Front nach vorn' }, { wert: 1, name: '→', tipp: 'Front nach rechts' }, { wert: 2, name: '↑', tipp: 'Front nach hinten' }, { wert: 3, name: '←', tipp: 'Front nach links' }];
const Zahlen = ({ l }) => html`<div class="plan-zahlen">${l.filter(Boolean).map(([name, wert, einheit, art, tipp]) => html`<${Kennzahl} eng key=${name} name=${name} wert=${wert} einheit=${einheit} art=${art} tipp=${tipp} />`)}</div>`;
const GERAETE = 'Summe der eingebauten Geräte aus der Gerätebibliothek, ohne den Schrank selbst.';

/* ---------- Lage: Abstand der Kanten zu Wand links und hinten ---------- */
function Lage({ e, raum, projekt }) {
  const k = kastenVon(projekt, raum, e);
  const w = raumKasten(raum);
  if (!k) return null;
  const setze = achse => v => { const d = v - (achse === 'x' ? k.x0 - w.x0 : k.z0 - w.z0); if (Math.abs(d) >= 0.5) tun('plan.bewegen', { teile: [e.id], dx: achse === 'x' ? d : 0, dz: achse === 'z' ? d : 0 }); };
  return html`<div class="spalten-2"><${ZahlFeld} name="Von links" quer=${false} einheit="mm" schritt=${100} wert=${Math.round(k.x0 - w.x0)} onWert=${setze('x')} /><${ZahlFeld} name="Von hinten" quer=${false} einheit="mm" schritt=${100} wert=${Math.round(k.z0 - w.z0)} onWert=${setze('z')} /></div>`;
}

/* ---------- Raum ---------- */
function RaumFelder({ raum, projekt }) {
  const w = raum.w;
  const setze = patch => tun('raum.aendern', { raum: raum.id, ...patch });
  const setzeW = k => v => setze({ w: { [k]: v } });
  const an = (k, ja, nein) => v => setze({ w: { [k]: v ? ja : nein } });
  const g = gaenge(projekt, raum).filter(x => x.art === 'kalt' && x.gang != null);
  const weiten = [...new Set(g.map(x => Math.round(x.gang)))];
  const zahlen = raumKennzahlen(projekt, raum);
  const kuehlbedarf = zahlen.racks > 0 && zahlen.kaeltereserve < -0.05;
  const raumKw = (zahlen.watt - zahlen.eigenWatt) / 1000, eigen = zahlen.eigenKw ? ` ${kwText(zahlen.eigenWatt / 1000)} kühlen Schränke mit eigenem Kühlkreis.` : '';
  const kuehlText = zahlen.kuehlung ? `Kühlung ${kwText(zahlen.kuehlung)} für ${kwText(raumKw)} Wärme.${eigen}` : raumKw > 0.05 ? `Noch keine Kühlung für ${kwText(raumKw)} Wärme.${eigen}` : eigen.trim() || 'Noch keine IT-Last.';
  const { flaeche, ecken } = formVon(raum);
  const wand = feld => v => tun('plan.wand', { raum: raum.id, wand: feld === 'breite' ? 1 : 2, um: v - raum[feld] });
  return html`
    <${Gruppe}><${TextFeld} name="Name" wert=${raum.name} onWert=${name => name.trim() && setze({ name })} /></${Gruppe}>
    <${Abschnitt} id="plan-raum" titel="Größe" rechts=${html`<span class="leise zahl">${zahl(flaeche, 1)} m²</span>`}>
      <div class="spalten-2"><${ZahlFeld} name="Breite" quer=${false} einheit="mm" schritt=${100} min=${1500} max=${60000} wert=${raum.breite} onWert=${wand('breite')} /><${ZahlFeld} name="Tiefe" quer=${false} einheit="mm" schritt=${100} min=${1500} max=${60000} wert=${raum.tiefe} onWert=${wand('tiefe')} />
        <${ZahlFeld} name="Höhe" quer=${false} einheit="mm" schritt=${100} min=${2000} max=${8000} wert=${raum.hoehe} onWert=${hoehe => setze({ hoehe })} /><${Auswahl} name="Doppelboden" wert=${raum.doppelboden} optionen=${[0, 200, 300, 400, 500, 600].map(x => [x, x ? `${x} mm` : 'ohne'])} onWert=${doppelboden => setze({ doppelboden })} /></div>
      ${ecken.size > 0 && html`<span class="feld-hinweis">${mehrzahl(ecken.size, 'Ecke', 'Ecken')} abgezogen, die Fläche rechnet ohne sie.</span>`}
      ${raum.reihen.length > 0 && html`<${Knopf} klein symbol="einpassen" onKlick=${() => tun('raum.einpassen', { raum: raum.id })}>An die Reihen anpassen</${Knopf}>`}
    </${Abschnitt}>
    <${Abschnitt} id="plan-racks" titel="Racks im Raum">
      <${Wahl} name="Höhe" wert=${w.hoehe} optionen=${[['2000', '2.000 mm'], ['2200', '2.200 mm']]} onWert=${setzeW('hoehe')} tipp="Gilt für alle IS-1 Racks in den Reihen." />
      <${Wahl} name="Tiefe" wert=${w.tiefe} optionen=${[['1000', '1.000 mm'], ['1200', '1.200 mm']]} onWert=${setzeW('tiefe')} />
      <${Wahl} name="Farbe" wert=${w.farbe} optionen=${[['7035', 'RAL 7035'], ['9005', 'RAL 9005']]} onWert=${setzeW('farbe')} />
    </${Abschnitt}>
    <${Abschnitt} id="plan-gang" titel="Kaltgang und Kühlung">
      <${Schalter} name="Einhausung" an=${w.einhausung === 'kalt'} onWert=${an('einhausung', 'kalt', 'ohne')} tipp="Dach und Türen über jedem Kaltgang, dessen Reihen gleich lang sind und 1.000, 1.200 oder 1.800 mm Abstand haben." />
      ${w.einhausung === 'kalt' && g.length > 0 && !g.every(x => x.passt) && html`<div class="plan-hinweis"><span>Noch nicht jeder Gang passt zur Einhausung.</span><${Knopf} klein onKlick=${() => tun('gang.angleichen', { raum: raum.id })}>Angleichen</${Knopf}></div>`}
      ${w.einhausung === 'kalt' && html`<${Auswahl} name="Türen am Gang" wert=${w.tuer} optionen=${[['mech', 'Schiebetür, mechanisch'], ['elek', 'Schiebetür, elektrisch'], ['fluegel', 'Flügeltür']]} onWert=${setzeW('tuer')} />`}
      ${g.length > 0 && html`<${Wahl} name="Gangbreite" wert=${weiten.length === 1 ? weiten[0] : ''} optionen=${GANGBREITEN.map(x => [x, zahl(x)])} onWert=${breite => tun('gang.breite', { raum: raum.id, breite })} />`}
      <${Auswahl} name="SideCooler" wert=${w.kuehlerart} optionen=${[['enterprise', 'Enterprise, Kaltwasser'], ['dx', 'DX, Kältemittel'], ['hpc', 'HPC, Kaltwasser']]} onWert=${setzeW('kuehlerart')} />
      ${w.kuehlerart !== 'dx' && html`<${Wahl} name="Kaltwasser" wert=${w.kaltwasser} optionen=${[['kws', 'Kaltwassersatz'], ['haus', 'Vom Gebäude']]} onWert=${setzeW('kaltwasser')} />`}
      <${Schalter} name="Schottung" an=${raumWerte(projekt, raum).schottung === 'ja'} onWert=${an('schottung', 'ja', 'nein')} tipp="Schottsets und Blindblenden trennen kalte und warme Luft." />
      ${zahlen.racks > 0 && html`<div class=${kuehlbedarf ? 'plan-hinweis warn' : 'plan-hinweis'}><span>${kuehlText}</span>${kuehlbedarf && raum.reihen.length > 0 && html`<${Knopf} klein onKlick=${() => tun('kuehler.ergaenzen', { raum: raum.id })}>Ergänzen</${Knopf}>`}</div>`}
    </${Abschnitt}>
    <${Abschnitt} id="plan-kabel" titel="Kabel und Strom" offen=${false}>
      <${Auswahl} name="Datentrasse" wert=${w.trasse} optionen=${[['ohne', 'Im Doppelboden'], ['gelb', 'Über den Racks, gelb'], ['orange', 'Über den Racks, orange'], ['schwarz', 'Über den Racks, schwarz']]} onWert=${setzeW('trasse')} />
      ${w.trasse !== 'ohne' && html`<${Wahl} name="Breite der Trasse" wert=${w.trassenbreite} optionen=${[['100', '100'], ['220', '220'], ['300', '300 mm']]} onWert=${setzeW('trassenbreite')} />`}
      <${Schalter} name="Strom über den Racks" an=${w.stromtrasse === 'ja'} onWert=${an('stromtrasse', 'ja', 'nein')} />
      <${Schalter} name="Kabel in 3D zeigen" an=${w.verkabelung === 'ja'} onWert=${an('verkabelung', 'ja', 'nein')} />
    </${Abschnitt}>
    <${Abschnitt} id="plan-sicher" titel="Sicherheit" offen=${false}>
      <${Schalter} name="Brandfrüherkennung" an=${w.brand === '1'} onWert=${an('brand', '1', 'ohne')} tipp="Ein Gerät je fünf Racks." />
      <${Schalter} name="Überwachung je Reihe" an=${w.monitoring === 'ja'} onWert=${an('monitoring', 'ja', 'nein')} />
    </${Abschnitt}>
    <${Abschnitt} id="plan-vorlage" titel="Grundriss des Kunden" offen=${!!raum.planvorlage}><${VorlageFelder} raum=${raum} /></${Abschnitt}>
    <${Abschnitt} id="plan-notiz" titel="Notiz" offen=${false}><${TextFeld} mehrzeilig wert=${raum.notiz} max=${2000} platzhalter="Zugang, Traglast des Bodens, Absprachen" onWert=${notiz => setze({ notiz })} aria-label="Notiz zum Raum" /></${Abschnitt}>`;
}

/* ---------- Schrank (in der Reihe oder frei) ---------- */
function SchrankFelder({ projekt, schrank, platz }) {
  const d = schrankDaten(projekt, schrank);
  const anzahl = projekt.raeume.reduce((n, r) => n + r.reihen.reduce((a, q) => a + q.plaetze.filter(t => t.typ === schrank.id).length, 0) + r.objekte.filter(o => o.schrank === schrank.id).length, 0);
  const setze = patch => tun('schrank.aendern', { schrank: schrank.id, ...patch });
  const he = d.felder.reduce((a, b) => a + b, 0);
  const last = d.traglast && d.s.kg > d.traglast;
  return html`<${Gruppe}>
      <${Zahlen} l=${[['Leistung', kw(d.s.watt / 1000), 'kW', null, GERAETE], he > 0 && ['Frei', zahl(d.frei), `von ${zahl(he)} HE`], ['Geräte', zahl(d.s.geraete), ''], ['Gewicht', zahl(d.s.kg), 'kg', last ? 'fehler' : null, d.traglast ? `${GERAETE} Traglast ${zahl(d.traglast)} kg.` : GERAETE]]} />
      <${Knopf} art="haupt" symbol="schrank" onKlick=${bestuecken}>Bestücken</${Knopf}>
    </${Gruppe}>
    <${Abschnitt} id="plan-schrank" titel="Schrank">
      <${TextFeld} name="Name" wert=${schrank.name} onWert=${name => name.trim() && setze({ name })} />
      <${Farbwahl} name="Farbe im Plan" wert=${schrank.farbe} farben=${FARBEN} onWert=${farbe => setze({ farbe })} />
      ${anzahl > 1 && html`<div class="plan-hinweis"><span>${anzahl} Mal im Projekt. Änderungen gelten für alle.</span>${platz && html`<${Knopf} klein onKlick=${() => tun('schrank.kopieren', { schrank: schrank.id, platz: platz.id, name: `${schrank.name} ${projekt.schraenke.filter(s => s.name.startsWith(schrank.name)).length + 1}`.slice(0, 60) })}>Nur diesen</${Knopf}>`}</div>`}
    </${Abschnitt}>
    <${Merkmale} produkt=${schrank.produkt} werte=${schrank.werte} id=${`s-${schrank.produkt}`} offen=${0} ausser=${Object.keys(einbauMerkmale([], d.eintrag.zaehlt))} onWerte=${werte => setze({ werte })} />`;
}

/* ---------- Plätze ---------- */
function PlatzFelder({ projekt, raum, ids }) {
  const l = raum.reihen.flatMap(q => q.plaetze.filter(t => ids.includes(t.id)).map(t => ({ t, q })));
  if (!l.length) return null;
  const typen = [...new Set(l.map(x => x.t.typ))];
  const schrank = typen.length === 1 && projekt.schraenke.find(s => s.id === typen[0]);
  const einzeln = l.length === 1 ? l[0] : null;
  const name = typ => (typ === 'K' ? 'SideCooler' : typ === 'L' ? 'Lücke, 600 mm' : projekt.schraenke.find(s => s.id === typ)?.name);
  const summe = l.map(x => projekt.schraenke.find(s => s.id === x.t.typ)).filter(Boolean).map(s => schrankDaten(projekt, s));
  return html`<${Gruppe}>
      ${einzeln && html`<${TextFeld} name="Bezeichnung" wert=${einzeln.t.name} platzhalter=${`${buchstabe(raum.reihen.indexOf(einzeln.q))}${String(einzeln.q.plaetze.indexOf(einzeln.t) + 1).padStart(2, '0')}`} max=${30} onWert=${n => tun('platz.benennen', { platz: einzeln.t.id, name: n.trim() })} />`}
      <div class="feld"><span class="feld-name">Hier steht</span><${Knopf} symbolNach="pfeilunten" klasse="plan-typ" onKlick=${tauschMenue}>${typen.length === 1 ? name(typen[0]) : `${typen.length} verschiedene`}</${Knopf}></div>
      ${!einzeln && summe.length > 0 && html`<${Zahlen} l=${[['Leistung', kw(summe.reduce((a, d) => a + d.s.watt, 0) / 1000), 'kW', null, GERAETE], ['Gewicht', zahl(summe.reduce((a, d) => a + d.s.kg, 0)), 'kg', null, GERAETE], ['Frei', zahl(summe.reduce((a, d) => a + d.frei, 0)), 'HE'], ['Schränke', zahl(summe.length), '']]} />`}
    </${Gruppe}>
    ${typen[0] === 'K' && typen.length === 1 && html`<${Gruppe}><${Auswahl} name="Bauart, für alle SideCooler im Raum" wert=${raum.w.kuehlerart} optionen=${[['enterprise', 'Enterprise, Kaltwasser'], ['dx', 'DX, Kältemittel'], ['hpc', 'HPC, Kaltwasser']]} onWert=${v => tun('raum.aendern', { raum: raum.id, w: { kuehlerart: v } })} /><${Zahlen} l=${[['Kühlleistung', kw(raumKennzahlen(projekt, raum).kuehlerKw), 'kW je Gerät']]} /></${Gruppe}>`}
    ${schrank && html`<${SchrankFelder} projekt=${projekt} schrank=${schrank} platz=${einzeln?.t} />`}`;
}

/* ---------- Reihen ---------- */
function ReihenFelder({ projekt, raum, ids }) {
  const l = raum.reihen.filter(q => ids.includes(q.id));
  if (!l.length) return null;
  const [q] = l;
  const daten = l.flatMap(x => x.plaetze).map(t => projekt.schraenke.find(s => s.id === t.typ)).filter(Boolean).map(s => schrankDaten(projekt, s));
  const gleich = l.every(x => x.r === q.r);
  const laenge = l.reduce((a, x) => a + reihenBild(projekt, raum, x).laenge, 0);
  const kuehler = l.flatMap(x => x.plaetze).filter(t => t.typ === 'K').length;
  return html`<${Gruppe}>
      <${Zahlen} l=${[['Schränke', zahl(daten.length), kuehler ? `+ ${kuehler} Kühler` : ''], ['Leistung', kw(daten.reduce((a, d) => a + d.s.watt, 0) / 1000), 'kW', null, GERAETE], [l.length > 1 ? 'Länge zusammen' : 'Länge', zahl(laenge / 1000, 1), 'm'], ['Gewicht', zahl(daten.reduce((a, d) => a + d.s.kg, 0)), 'kg', null, GERAETE]]} />
      ${l.length === 1 && html`<div class="spalten-2"><${Knopf} symbol="gang" onKlick=${e => gangMenue(e, q)}>Kaltgang</${Knopf}><${Knopf} symbol="plus" onKlick=${e => einfuegeMenue(e, q, q.plaetze.length)}>Anfügen</${Knopf}></div>`}
    </${Gruppe}>
    <${Abschnitt} id="plan-lage" titel="Lage">
      ${l.length === 1 && html`<${Lage} e=${{ art: 'reihe', id: q.id }} raum=${raum} projekt=${projekt} />`}
      <${Wahl} name="Front zeigt" wert=${gleich ? q.r : ''} optionen=${RICHTUNGEN} onWert=${r => tunListe(l.filter(x => x.r !== r).map(x => ({ name: 'plan.drehen', args: { teile: [x.id], viertel: (r - x.r + 4) % 4 } })), { titel: 'Gedreht' })} />
    </${Abschnitt}>
    ${l.length === 1 && html`<${Abschnitt} id="plan-inhalt" titel="Schränke der Reihe">${q.plaetze.map(t => { const s = projekt.schraenke.find(x => x.id === t.typ); return html`<${Zeile} key=${t.id} titel=${platzName(raum, q, t)} text=${t.typ === 'K' ? 'SideCooler' : t.typ === 'L' ? 'Lücke' : s?.name} farbe=${s?.farbe || (t.typ === 'K' ? '#2B7FB8' : '#AEB6BD')} rechts=${s && html`<span class="leise zahl">${kwText(schrankDaten(projekt, s).s.watt / 1000)}</span>`} onKlick=${() => waehlen({ art: 'platz', id: t.id })} />`; })}</${Abschnitt}>`}`;
}

/* ---------- Freie Objekte ---------- */
const WAENDE = [[0, 'Hinten'], [1, 'Rechts'], [2, 'Vorn'], [3, 'Links']];
function ObjektFelder({ projekt, raum, o }) {
  const setze = (patch, w) => tun('objekt.aendern', { objekt: o.id, ...patch }, w);
  const e = { art: 'objekt', id: o.id };
  const Name = html`<${TextFeld} name="Bezeichnung" wert=${o.name} platzhalter=${teilName(projekt, raum, { ...e })} max=${60} onWert=${name => setze({ name: name.trim() })} />`;
  if (o.art === 'tuer') {
    const lang = o.wand % 2 ? raum.tiefe : raum.breite;
    return html`<${Gruppe}><${Wahl} name="Wand" wert=${o.wand} optionen=${WAENDE} onWert=${wand => setze({ wand, pos: 0 })} />
      <div class="spalten-2"><${ZahlFeld} name="Breite" quer=${false} einheit="mm" schritt=${10} min=${700} max=${3000} wert=${o.breite} onWert=${breite => setze({ breite })} /><${ZahlFeld} name=${o.wand % 2 ? 'Von hinten' : 'Von links'} quer=${false} einheit="mm" schritt=${100} min=${0} max=${lang - o.breite} wert=${Math.round(o.pos + lang / 2 - o.breite / 2)} onWert=${v => setze({ pos: v - lang / 2 + o.breite / 2 })} /></div>${Name}</${Gruppe}>`;
  }
  if (o.art === 'text') return html`<${Gruppe}><${TextFeld} name="Text" wert=${o.text} onWert=${text => setze({ text: text || 'Text' })} /><${ZahlFeld} name="Drehung" einheit="°" schritt=${15} min=${-360} max=${360} wert=${o.dreh} onWert=${dreh => setze({ dreh })} /></${Gruppe}>`;
  if (o.art === 'mass') {
    const l = Math.hypot(o.x2 - o.x, o.z2 - o.z) || 1;
    return html`<${Gruppe}><${ZahlFeld} name="Länge" einheit="mm" min=${1} max=${60000} wert=${Math.round(l)} onWert=${v => setze({ x2: Math.round(o.x + (o.x2 - o.x) * v / l), z2: Math.round(o.z + (o.z2 - o.z) * v / l) })} /></${Gruppe}>`;
  }
  const flaeche = o.art === 'saeule' || o.art === 'block';
  const schrank = o.art === 'schrank' ? projekt.schraenke.find(s => s.id === o.schrank) : null;
  const eintrag = o.art === 'produkt' ? planbar(o.produkt) : null;
  const frei = eintrag && freieObjekte(projekt, raum).find(x => (x.objekt?.id || x.id) === o.id);
  const werte = frei?.werte || o.werte;
  const k = eintrag?.kuehlung(werte);
  const st = eintrag?.strom(werte);
  const m = masseObjekt(projekt, raum, o);
  const raumhoch = o.art === 'block' && o.hoehe >= raum.hoehe;
  return html`<${Gruppe}>${!schrank && Name}
      ${eintrag && html`<${Zahlen} l=${[['Grundfläche', `${zahl(m.breite)} × ${zahl(m.tiefe)}`, 'mm'], ['Höhe', zahl(m.hoehe), 'mm'], k?.kw && ['Kühlleistung', kw(k.kw), 'kW', null, k.beleg], (st?.kw || st?.watt) && ['Leistung', kw(st.kw || st.watt / 1000), 'kW']]} />`}
    </${Gruppe}>
    <${Abschnitt} id="plan-olage" titel="Lage">
      <${Lage} e=${e} raum=${raum} projekt=${projekt} />
      ${flaeche && html`<div class="spalten-2"><${ZahlFeld} name="Breite" quer=${false} einheit="mm" schritt=${50} min=${100} max=${o.art === 'saeule' ? 3000 : 30000} wert=${o.breite} onWert=${breite => setze({ breite })} /><${ZahlFeld} name="Tiefe" quer=${false} einheit="mm" schritt=${50} min=${100} max=${o.art === 'saeule' ? 3000 : 30000} wert=${o.tiefe} onWert=${tiefe => setze({ tiefe })} /></div>`}
      ${o.art === 'block' && html`<${Schalter} name="Raumhoch" an=${raumhoch} onWert=${v => setze({ hoehe: v ? 8000 : 1000 })} tipp="Raumhohe Flächen an einer Wand zählen nicht zum Raum. So entstehen L-förmige Räume." />${!raumhoch && html`<${ZahlFeld} name="Höhe" einheit="mm" schritt=${100} min=${100} max=${8000} wert=${o.hoehe} onWert=${hoehe => setze({ hoehe })} />`}`}
      ${!flaeche && html`<${Wahl} name="Front zeigt" wert=${o.dreh % 90 ? '' : ((o.dreh / 90) % 4 + 4) % 4} optionen=${RICHTUNGEN} onWert=${r => setze({ dreh: r * 90 })} />`}
      <${ZahlFeld} name="Drehung" einheit="°" schritt=${15} min=${-360} max=${360} wert=${o.dreh} onWert=${dreh => setze({ dreh })} />
    </${Abschnitt}>
    ${schrank && html`<${SchrankFelder} projekt=${projekt} schrank=${schrank} />`}
    ${eintrag && html`<${Merkmale} produkt=${o.produkt} werte=${o.werte} id=${`o-${o.produkt}`} onWerte=${w => setze({ werte: w })} />`}`;
}

/* ---------- Spalte ---------- */
function Mehrere({ projekt, raum, l }) {
  const objekte = l.filter(e => e.art === 'objekt').map(e => raum.objekte.find(o => o.id === e.id)).filter(Boolean);
  const arten = new Set(objekte.map(o => o.art));
  const gleich = objekte.length === l.length && arten.size === 1 && ['saeule', 'block', 'tuer'].includes(objekte[0].art);
  const gemeinsam = k => (objekte.every(o => o[k] === objekte[0][k]) ? objekte[0][k] : null);
  const setze = patch => tunListe(objekte.map(o => ({ name: 'objekt.aendern', args: { objekt: o.id, ...patch } })), { titel: 'Objekte geändert' });
  return html`<${Gruppe}>
      ${gleich && html`<div class="spalten-2">${['breite', 'tiefe'].filter(k => objekte[0][k] != null).map(k => html`<${ZahlFeld} key=${k} name=${k === 'breite' ? 'Breite' : 'Tiefe'} quer=${false} einheit="mm" schritt=${50} min=${100} max=${30000} wert=${gemeinsam(k)} leer platzhalter="verschieden" onWert=${v => v != null && setze({ [k]: v })} />`)}</div>`}
      <div class="spalten-2"><${Knopf} symbol="ausrichten" onKlick=${ausrichtenMenue}>Ausrichten</${Knopf}><${Knopf} symbol="drehen" onKlick=${() => drehen(1)}>Drehen</${Knopf}><${Knopf} symbol="kopieren" onKlick=${verdoppeln}>Verdoppeln</${Knopf}><${Knopf} symbol="papierkorb" gefahr onKlick=${loeschen}>Löschen</${Knopf}></div>
    </${Gruppe}>
    <${Abschnitt} id="plan-mehrere" titel="Gewählt">${l.slice(0, 60).map(e => html`<${Zeile} key=${e.id} titel=${teilName(projekt, raum, e)} onKlick=${() => waehlen(e)} />`)}</${Abschnitt}>`;
}
export function Rechts() {
  const projekt = useProjekt();
  const raum = useRaum();
  const auswahl = useZ(s => s.auswahl);
  if (!raum) return html`<${Spalte} seite="rechts" titel="Eigenschaften"><span /></${Spalte}>`;
  const l = auswahl.filter(e => ['reihe', 'platz', 'objekt'].includes(e.art));
  const ids = l.map(e => e.id);
  const plaetze = l.length > 0 && l.every(e => e.art === 'platz');
  const reihen = l.length > 0 && l.every(e => e.art === 'reihe');
  const objekt = l.length === 1 && l[0].art === 'objekt' && raum.objekte.find(o => o.id === l[0].id);
  const titel = !l.length ? 'Raum' : l.length === 1 ? teilName(projekt, raum, l[0]) : plaetze ? mehrzahl(l.length, 'Platz', 'Plätze') : reihen ? mehrzahl(l.length, 'Reihe', 'Reihen') : `${l.length} Teile`;
  const rechts = l.length > 0 && html`<${Knopf} art="still" klein symbol="zu" tipp="Auswahl aufheben" taste="Esc" tippLage="links" onKlick=${() => waehlen(null)} />`;
  return html`<${Spalte} seite="rechts" titel=${titel} rechts=${rechts} klasse="plan-rechts"><div key=${ids.join() || raum.id}>
    ${!l.length ? html`<${RaumFelder} raum=${raum} projekt=${projekt} />` : plaetze ? html`<${PlatzFelder} projekt=${projekt} raum=${raum} ids=${ids} />` : reihen ? html`<${ReihenFelder} projekt=${projekt} raum=${raum} ids=${ids} />` : objekt ? html`<${ObjektFelder} projekt=${projekt} raum=${raum} o=${objekt} />` : html`<${Mehrere} projekt=${projekt} raum=${raum} l=${l} />`}
  </div></${Spalte}>`;
}
