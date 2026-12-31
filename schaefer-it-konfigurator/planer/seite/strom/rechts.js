/* Modul Strom, rechte Spalte: das Ergebnis je Reiter, Einzelheiten beim Aufklappen */
import { ausfallTabelle, folge, zeitText } from '../../kern/strom/aufbau.js';
import { energie, gesetz, varianten } from '../../kern/strom/energie.js';
import { DREHFELD } from '../../kern/strom/liste.js';
import { kabelRegeln } from '../../kern/strom/regeln.js';
import { SCHIEFLAST_MAX, SPANNUNGSFALL_MAX } from '../../kern/strom/werte.js';
import { kabelplan } from '../../kern/verkabelung.js';
import { euro, kwText, mehrzahl, prozent, wattText, zahl } from '../format.js';
import { Abschnitt, Balken, Kennzahl, Knopf, Spalte, Symbol, Wahl, html, klassen } from '../ui.js';
import { tun, waehlen } from '../zustand.js';
import { tonnen, uebernehmen } from './energieseite.js';
import { csvSpeichern } from './kabelseite.js';
import { useLage } from './lage.js';

export function Rechts() {
  const l = useLage();
  if (!l) return null;
  const Teil = l.v.leer ? null : { versorgung: Versorgung, energie: Energie, kabel: Verkabelung }[l.ansicht.reiter] || Versorgung;
  return html`<${Spalte} seite="rechts" titel="Ergebnis" klasse="strom-rechts">${Teil ? html`<${Teil} l=${l} />` : html`<p class="strom-hinweis" style="padding:0 var(--rand)">Noch nichts zu rechnen.</p>`}</${Spalte}>`;
}
const Urteil = ({ art, satz, text }) => html`<div class=${klassen('strom-urteil', art)} role="status"><b>${satz}</b>${text && html`<span>${text}</span>`}</div>`;
const Paare = ({ liste }) => html`<div class="strom-paare">${liste.filter(Boolean).map(([name, wert, art]) => html`<span>${name}</span><b class=${art || ''}>${wert}</b>`)}</div>`;
const artVon = last => (last > 1.0001 ? 'fehler' : last > 0.8 ? 'warnung' : 'ok');
const ampere = x => `${zahl(x, x > 0 && x < 10 ? 1 : 0)} A`;

/* ---------- 1. Versorgung ---------- */
/** Ohne simulierten Ausfall zählt, was der Ausfall eines einzelnen Teils bewirkt */
function urteil(l, tabelle) {
  const { v, b } = l;
  if (b.aus.size || b.ueber.length) return folge(v, b);
  const schwach = v.usvWege.map(w => v.usv[w]).find(u => !u.passt);
  if (schwach) return { art: 'fehler', satz: `${schwach.name} ist zu klein.`, text: `Bei Ausfall des anderen Wegs braucht sie ${kwText(schwach.last)}, sie liefert ${kwText(schwach.kw)}.` };
  const einzeln = tabelle.filter(q => /^(usv|uv[AB])/.test(q.id));
  const schlecht = einzeln.filter(q => q.art === 'fehler');
  const warnung = einzeln.find(q => q.art === 'warnung');
  if (!schlecht.length) return { art: warnung ? 'warnung' : 'ok', satz: !v.zweiWege ? 'Alles hat Strom.' : warnung?.betrieb.teilweise.length ? 'Fällt ein Weg aus, sind einzelne Geräte ohne Strom.' : 'Fällt ein Weg aus, laufen die Schränke weiter.', text: warnung?.text || '' };
  return { art: 'warnung', satz: `Fällt ${schlecht[0].name} aus: ${schlecht[0].satz.charAt(0).toLowerCase()}${schlecht[0].satz.slice(1)}`, text: v.zweiWege ? schlecht[0].text : 'Ein zweiter Weg schützt davor.' };
}
function Versorgung({ l }) {
  const { v, b } = l;
  const tabelle = ausfallTabelle(v);
  const u = v.usv.A;
  const zeiten = v.usvWege.map(w => v.usv[w].minuten).filter(x => x !== null);
  const minuten = zeiten.length ? Math.min(...zeiten) : null;
  const last = v.leistung;
  const teile = [['IT-Geräte', last.it, 'd1'], ['Kälteerzeugung', last.kaelte, 'd2'], ['Lüfter der Kühler', last.luefter, 'd3'], ['Verlust der USV', last.verlust, 'd4'], ['Licht und anderes', last.neben, 'd5']].filter(q => q[1] > 0.005);
  return html`
    <${Urteil} ...${urteil(l, tabelle)} />
    <div class="strom-zahlen">
      <${Kennzahl} eng name="Leistung" wert=${zahl(v.leistung.gesamt, v.leistung.gesamt < 100 ? 1 : 0)} einheit="kW" tipp=${v.einst.last === 'hoechst' ? 'Höchste Last mit Gleichzeitigkeit' : 'Typische Last am Netzanschluss'} />
      <${Kennzahl} eng name="Netzanschluss" wert=${zahl(v.hv.nenn)} einheit="A" tipp=${`Vorschlag für die Hauptsicherung mit ${zahl(v.einst.zuschlag)} % Reserve`} />
      ${u && html`<${Kennzahl} eng name="Batterie" wert=${minuten === null ? '–' : zahl(minuten, minuten < 10 ? 1 : 0)} einheit="min" tipp="Bei der größten Last, die auf die USV kommen kann" art=${minuten !== null && minuten < v.einst.minuten * 0.9 ? 'warnung' : ''} />`}
      <${Kennzahl} eng name="Schieflast" wert=${zahl(v.schieflast.alles)} einheit="%" art=${v.schieflast.alles > SCHIEFLAST_MAX ? 'warnung' : ''} tipp="Größte Abweichung einer Phase vom Mittelwert" />
    </div>
    ${l.gewaehlt && html`<${Anschluss} l=${l} />`}
    <${Abschnitt} id="strom-ausfall" titel="Was passiert, wenn …">
      <div class="strom-faelle">${tabelle.map(q => html`<button type="button" key=${q.id} class=${klassen('strom-fall', q.art)} aria-pressed=${String(b.aus.has(q.id) && b.aus.size === 1)} onClick=${() => l.setzeAus(b.aus.has(q.id) && b.aus.size === 1 ? [] : [q.id])}>
        <${Symbol} name=${q.art === 'ok' ? 'haken' : q.art === 'warnung' ? 'warnung' : 'fehler'} /><span><b>${q.name} fällt aus</b><small>${q.satz}</small></span></button>`)}</div>
    </${Abschnitt}>
    <${Abschnitt} id="strom-verteilung" titel="Wohin die Leistung geht">
      <div class="strom-stapel" role="img" aria-label=${teile.map(q => `${q[0]} ${kwText(q[1])}`).join(', ')}>${teile.map(q => html`<i style=${`flex:${q[1]};background:var(--${q[2]})`} />`)}</div>
      <div class="strom-paare">${teile.map(q => html`<span><i class="farbpunkt" style=${`background:var(--${q[2]})`} />${q[0]}</span><b>${kwText(q[1])}</b>`)}</div>
    </${Abschnitt}>
    <${Abschnitt} id="strom-klasse" titel=${`Verfügbarkeit: Klasse ${v.klasse.nr} von 4`} offen=${false}>
      <p class="strom-hinweis">${v.klasse.text} Einordnung der Stromwege nach DIN EN 50600-2-2, kein Zertifikat.</p>
    </${Abschnitt}>
    <${Abschnitt} id="strom-leitungen" titel="Verteilungen und Leitungen" offen=${false}>
      ${Object.values(v.uv).map(q => html`<div class="strom-verteiler" key=${q.id}><div class="reihe"><b class="dehnen">${q.name}</b><b class="zahl">${zahl(q.nenn)} A</b></div>
        <${Balken} name=${`${q.name} im schlimmsten Fall`} wert=${q.ib / q.nenn} art=${artVon(q.ib / q.nenn)} />
        <${Paare} liste=${[['Größter Strom L1, L2, L3', q.strom.map(x => zahl(x)).join(' / ') + ' A'], ['Leitung', q.leitung.name], ['Spannungsfall', `${zahl(q.leitung.fall, 2)} %`], !q.selektiv && ['Sicherung darunter', `${q.unten} A, zu nah`, 'warnung']]} /></div>`)}
      <p class="strom-hinweis">Vorschlag für die Vorplanung. Die Elektroplanung legt Schutz und Leitungen fest.</p>
    </${Abschnitt}>`;
}

/** Der gewählte Schrank */
function Anschluss({ l }) {
  const { v, b } = l;
  const liste = v.anschluesse.filter(a => a.v.id === l.gewaehlt);
  if (!liste.length) return null;
  const q = liste[0].v;
  return html`<div class="strom-gewaehlt"><div class="reihe"><b class="dehnen">${q.name}</b><${Knopf} art="still" klein symbol="zu" tipp="Auswahl aufheben" tippLage="links" onKlick=${() => waehlen(null)} /></div>
    <p class="strom-hinweis">${q.typ}, ${wattText(q.watt)} typisch, höchstens ${wattText(q.wattMax)}${q.pdu ? `, ${q.pdu}` : ''}</p>
    ${liste.map(a => { const s = b.je.get(a.id); return html`<div class="strom-verteiler" key=${a.id}><div class="reihe"><b class="dehnen">${a.zwei ? `Anschluss ${a.seite ? 'B' : 'A'}` : 'Anschluss'}</b><span class=${s.an ? '' : 'strom-rot'}>${s.an ? a.nennText : 'ohne Strom'}</span></div>
      <div class="strom-phasen">${[0, 1, 2].map(i => html`<span><small>L${i + 1}</small><${Balken} name=${`Phase L${i + 1}`} wert=${s.strom[i] / a.nenn} art=${artVon(s.strom[i] / a.nenn)} /><b class="zahl">${ampere(s.strom[i])}</b></span>`)}</div>
      <${Paare} liste=${[['Bei Ausfall des anderen Wegs', a.zwei && ampere(a.ib)], ['Leitung', a.leitung.name], ['Länge', `${zahl(a.leitung.laenge, 1)} m`], ['Spannungsfall gesamt', `${zahl(a.fallGesamt, 2)} %`, a.fallGesamt > SPANNUNGSFALL_MAX ? 'warnung' : '']].filter(x => x[1])} /></div>`; })}
    <${Wahl} name="Phasenfolge" voll wert=${liste[0].drehung} optionen=${DREHFELD.map((name, wert) => ({ wert, name }))} onWert=${drehung => l.aendern('strom.phase', { platz: q.id, drehung })} />
    ${q.hinweis && html`<p class="strom-hinweis">${q.hinweis}</p>`}
  </div>`;
}

/* ---------- 2. Energie ---------- */
function Energie({ l }) {
  const e = energie(l.projekt, l.raum);
  if (!(e.it > 0)) return null;
  const g = gesetz(l.projekt, l.raum, e);
  const pue = g.punkte.find(q => q.id === 'pue');
  const besser = varianten(l.projekt, l.raum).filter(q => q.tun && q.geht && q.euro > 0).slice(0, 3);
  const gut = e.pue <= pue.soll + 1e-9;
  return html`
    ${e.zuWarm ? html`<${Urteil} art="fehler" satz=${`Kaltwasser mit ${zahl(e.vorlauf)} °C ist zu warm.`} text=${`Der Rücklauf überschreitet die Grenze der Kaltwassersätze. Erlaubt sind höchstens ${zahl(e.vorlaufMax)} °C.`} />` : e.reicht && e.kann >= e.voll ? html`<${Urteil} art=${gut ? 'ok' : 'warnung'} satz=${gut ? `PUE ${zahl(e.pue, 2)} bleibt unter dem Grenzwert ${zahl(pue.soll, 1)}.` : `PUE ${zahl(e.pue, 2)} liegt über dem Grenzwert ${zahl(pue.soll, 1)}.`} text=${g.betroffen ? 'Der Grenzwert ist für diesen Raum Pflicht.' : 'Der Grenzwert gilt erst für größere Rechenzentren.'} />`
    : html`<${Urteil} art="fehler" satz="Die Kühler schaffen die Last nicht." text=${`Bei ${zahl(e.vorlauf)} °C Kaltwasser ${kwText(e.kann)} von ${kwText(e.voll)}.`} />`}
    <${Abschnitt} id="strom-besser" titel="Vorschläge">
      ${besser.length ? besser.map(q => html`<div class="strom-vorschlag" key=${q.id}><span><b>${q.titel}</b><small>spart ${euro(q.euro)} und ${tonnen(q.co2)} CO₂ im Jahr</small></span><${Knopf} klein onKlick=${() => uebernehmen(q)}>Übernehmen<//></div>`) : html`<p class="strom-hinweis">Keine der gerechneten Varianten spart noch Strom.</p>`}
    </${Abschnitt}>
    <${Abschnitt} id="strom-kaelte" titel="Kühlung im Jahr">
      <${Paare} liste=${[
        ['Wärme im Raum', kwText(e.waermeKw)],
        ['Kälteerzeugung', { kws: mehrzahl(e.anlage.liste.length, 'Kaltwassersatz', 'Kaltwassersätze'), haus: 'Kaltwasser aus dem Haus', dx: 'Kältemittel, direkt', ohne: 'keine' }[e.kaelteArt]],
        e.kaelteEer && ['Kälte je kWh Strom', `${zahl(e.kaelteEer, 1)} kWh`],
        e.kaelteArt === 'kws' && ['Verdichter ganz aus', `${zahl(e.stundenFrei)} Stunden`],
        e.freiAb !== null && ['bis Außentemperatur', `${zahl(e.freiAb)} °C`],
        e.kuehler > 0 && ['Drehzahl der Lüfter', prozent(e.drehzahl)],
      ]} />
    </${Abschnitt}>
    <${Abschnitt} id="strom-recht" titel="Gesetz">
      <p class="strom-hinweis">${g.betroffen ? `Mit ${kwText(g.leistung)} gilt das Energieeffizienzgesetz (ab ${zahl(g.schwelle)} kW).` : `Mit ${kwText(g.leistung)} gilt das Energieeffizienzgesetz nicht (erst ab ${zahl(g.schwelle)} kW).`}</p>
      ${g.betroffen && g.punkte.filter(q => q.art === 'warnung').map(q => html`<p class="strom-meldung warnung" key=${q.id}><${Symbol} name="warnung" /><span><b>${q.name}:</b> ${q.text}</span></p>`)}
    </${Abschnitt}>`;
}

/* ---------- 3. Verkabelung ---------- */
function Verkabelung({ l }) {
  const p = kabelplan(l.projekt, l.raum);
  if (!p.kabel.length) return null;
  const voll = p.trassen.filter(t => t.anteil > 1);
  const fehlt = p.offen.filter(t => !/nicht gebraucht/.test(t));
  const u = voll.length ? { art: 'warnung', satz: `${mehrzahl(voll.length, 'Trasse ist', 'Trassen sind')} zu voll.`, text: `Am vollsten: ${voll[0].name} mit ${prozent(voll[0].anteil)}.` } : fehlt.length ? { art: 'warnung', satz: 'Einige Verbindungen fehlen noch.', text: fehlt[0] } : { art: 'ok', satz: 'Alle Geräte sind verbunden, alle Kabel passen.', text: '' };
  const rat = voll.length ? kabelRegeln(l.projekt, l.raum).find(r => r.id === 'kabel-trasse')?.vorschlag : null;
  return html`
    <${Urteil} ...${u} />
    ${rat && html`<div class="strom-rat"><${Knopf} klein symbol="funke" onKlick=${() => tun(rat.befehl, rat.args)}>${rat.titel}<//></div>`}
    <div class="strom-zahlen">
      <${Kennzahl} eng name="Kabel" wert=${zahl(p.summe.zahl)} />
      <${Kennzahl} eng name="Länge gesamt" wert=${zahl(p.summe.meter)} einheit="m" />
      <${Kennzahl} eng name="Daten" wert=${zahl(p.summe.daten)} />
      <${Kennzahl} eng name="Strom" wert=${zahl(p.summe.strom)} />
    </div>
    ${p.offen.length > 0 && html`<${Abschnitt} id="strom-offen" titel="Noch offen">${p.offen.map(t => html`<p class="strom-meldung" key=${t}><${Symbol} name="info" /><span>${t}</span></p>`)}</${Abschnitt}>`}
    <${Abschnitt} id="strom-trassen" titel="Füllung der Trassen">
      ${p.trassen.length ? p.trassen.map(t => html`<div class="strom-verteiler" key=${t.kanal}><div class="reihe"><span class="dehnen">${t.name}</span><b class=${klassen('zahl', t.anteil > 1 && 'strom-rot')}>${prozent(t.anteil)}</b></div><${Balken} name=${t.name} wert=${t.anteil} art=${artVon(t.anteil)} /><small class="leise">${zahl(t.breite)} × ${zahl(t.hoehe)} mm, bis zu ${zahl(t.kabel)} Kabel an einer Stelle</small></div>`) : html`<p class="strom-hinweis">Keine Trasse geplant.</p>`}
      <p class="strom-hinweis">100 % heißt: 70 % des Querschnitts sind belegt. Der Rest bleibt für Luft zwischen den Kabeln.</p>
    </${Abschnitt}>
    <${Abschnitt} id="strom-ports" titel="Freie Anschlüsse" offen=${false}>
      <div class="strom-ports">${p.ports.filter(q => q.gesamt > 0).map(q => html`<div key=${q.key}><span><b>${q.rack}</b> ${q.name}<small>${q.he ? `HE ${q.he}, ` : ''}${q.klasse || ''}</small></span><b class=${klassen('zahl', q.belegt > q.gesamt && 'strom-rot')}>${zahl(q.belegt)} / ${zahl(q.gesamt)}</b></div>`)}</div>
    </${Abschnitt}>
    <${Abschnitt} id="strom-bestellung" titel="Bestellliste" offen=${false}>
      <div class="strom-ports">${p.bestellung.map(q => html`<div key=${q.key}><span><b>${q.name}, ${zahl(q.laenge, 2)} m</b><small>${q.typ}, ${q.farbname}</small></span><b class="zahl">${zahl(q.zahl)}</b></div>`)}</div>
      <${Knopf} klein symbol="herunterladen" onKlick=${() => csvSpeichern(l, p)}>Kabelliste als CSV<//>
    </${Abschnitt}>`;
}
