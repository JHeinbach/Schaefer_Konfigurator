/* =====================================================================
   Mitte des Moduls Raum: Grundriss, 3D oder beides, mit Werkzeugen, Ebenen, Einfärbung und der Leiste an der Auswahl
   ===================================================================== */
import { SCHRANK_VORLAGEN } from '../../kern/vorlagen.js';
import { html, klassen, Knopf, Leer, tasteText, useEffect, useLayoutEffect, useMemo, useRef, useTasten, Wahl, ziehen, ZahlFeld } from '../ui.js';
import { zahl } from '../format.js';
import { ansichtSetzen, menue, raumJetzt, tun, tunListe, useProjekt, useRaum, useZ, waehlen, z } from '../zustand.js';
import { Szene } from '../szene/szene.js';
import { kastenVon, freierPlatz, formVon, vereinen } from './geo.js';
import { EBENEN } from './zeichnung.js';
import { FAERBUNGEN, legende } from './farben.js';
import { tischStarten } from './tisch.js';
import { aktionenAnmelden, ausrichtenMenue, bestuecken, drehen, gangMenue, hinauf, loeschen, reihenGewaehlt, schrankGewaehlt, tasten, tauschMenue, verdoppeln, WERKZEUGE } from './aktionen.js';
import { aendern, ansicht, einpassen, kameraStand, kamera, nullpunkt, raumGezeigt, ruhe, s, usePlan, VORGABEN, werkzeugSetzen, zoomen, zuBild } from './stand.js';
import { vorlageAusDatei, vorlageWaehlen } from './vorlage.js';
import { ausgabeDialog } from './ausgabe.js';
import { EBENEN_VORGABE } from './zeichnung.js';

const useBild = () => {
  const roh = useZ(st => st.ansicht.plan);
  return useMemo(() => { const a = { ...VORGABEN, ...roh }; return { ...a, ebenen: { ...EBENEN_VORGABE, ...a.ebenen } }; }, [roh]);
};
export const bildSetzen = patch => ansichtSetzen('plan', patch);
const BLICKE = ['plan', '3d', 'geteilt'];
const weiter = () => bildSetzen({ blick: BLICKE[(BLICKE.indexOf(ansicht().blick) + 1) % 3] });

/* ---------- Leisten ---------- */
function Werkzeuge() {
  const w = usePlan(st => st.werkzeug);
  const aktiv = WERKZEUGE.find(x => x?.[0] === w);
  const sonder = { skala: 'Zwei Punkte anklicken, deren Abstand Sie kennen', vorlage: 'Vorlage an ihren Platz ziehen', zuschnitt: 'Rechteck über den Raum in der Vorlage ziehen' }[w];
  return html`${(sonder || (aktiv && !['wahl', 'hand'].includes(w))) && html`<div class="plan-tipp" role="status"><span>${sonder || aktiv[4]}</span><button type="button" onClick=${() => werkzeugSetzen('wahl')}>Beenden <kbd>Esc</kbd></button></div>`}
    <div class="werkzeug plan-werkzeuge" role="toolbar" aria-label="Werkzeuge">${WERKZEUGE.map(x => (x ? html`<${Knopf} key=${x[0]} art="still" symbol=${x[2]} tipp=${x[1]} taste=${x[3].toUpperCase()} tippLage="oben" an=${w === x[0]} onKlick=${() => werkzeugSetzen(x[0])} />` : html`<span class="trenner" />`))}</div>`;
}
function Oben({ bild }) {
  const f = FAERBUNGEN[bild.faerben];
  const ebenenMenue = e => menue(e, [
    { gruppe: 'Einblenden' }, ...EBENEN.map(([id, titel, symbol]) => ({ titel, symbol, an: bild.ebenen[id], aus: id === 'vorlage' && !raumJetzt()?.planvorlage, tun: () => bildSetzen({ ebenen: { ...bild.ebenen, [id]: !bild.ebenen[id] } }) })), 'linie',
    { titel: 'Lineale', symbol: 'messen', an: bild.lineale, tun: () => bildSetzen({ lineale: !bild.lineale }) },
    ...(bild.versteckt.length ? [{ titel: 'Ausgeblendetes wieder zeigen', symbol: 'auge', tun: () => bildSetzen({ versteckt: [] }) }] : []),
  ], { breite: 260 });
  const farbMenue = e => menue(e, [{ gruppe: 'Schränke einfärben nach' }, ...Object.entries(FAERBUNGEN).map(([id, x]) => ({ titel: x.name, an: bild.faerben === id, tun: () => bildSetzen({ faerben: id }) }))]);
  const fangMenue = e => menue(e, [
    { gruppe: 'Einrasten' }, { titel: 'Raster und Fluchten', an: bild.fang, tun: () => bildSetzen({ fang: !bild.fang }) }, 'linie',
    ...[[50, 'Raster 50 mm'], [100, 'Raster 100 mm'], [600, 'Bodenplatten 600 mm']].map(([mm, titel]) => ({ titel, an: bild.fang && Number(bild.raster) === mm, tun: () => bildSetzen({ raster: mm, fang: true }) })),
  ]);
  return html`<div class="werkzeug plan-oben" data-ui>
    <${Knopf} art="still" symbol="ebenen" tipp="Ebenen ein- und ausblenden" tippLage="unten" onKlick=${ebenenMenue} />
    <${Knopf} art="still" symbol="kacheln" tipp="Einrasten und Raster" tippLage="unten" an=${bild.fang ? undefined : false} onKlick=${fangMenue} />
    <${Knopf} art="still" klein klasse="plan-faerben" an=${bild.faerben !== 'farbe' || undefined} symbolNach="pfeilunten" tipp="Schränke einfärben" tippLage="unten" onKlick=${farbMenue}>${f.name}</${Knopf}>
    <${Knopf} art="still" symbol="herunterladen" tipp="Plan drucken oder speichern" tippLage="unten" onKlick=${ausgabeDialog} />
  </div>`;
}
const Blick = ({ bild }) => html`<div class="werkzeug plan-blick" data-ui><${Wahl} wert=${bild.blick} tipp="Ansicht" onWert=${blick => bildSetzen({ blick })} optionen=${[{ wert: 'plan', symbol: 'grundriss', tipp: 'Plan  Tab' }, { wert: 'geteilt', symbol: 'geteilt', tipp: 'Plan und 3D  Tab' }, { wert: '3d', symbol: 'wuerfel', tipp: '3D  Tab' }]} /></div>`;
function Zoom() {
  return html`<div class="werkzeug plan-zoom" data-ui><${Knopf} art="still" klein symbol="plus" tipp="Größer" tippLage="links" onKlick=${() => zoomen(1.3)} /><${Knopf} art="still" klein symbol="minus" tipp="Kleiner" tippLage="links" onKlick=${() => zoomen(1 / 1.3)} /><${Knopf} art="still" klein symbol="einpassen" tipp="Alles zeigen" taste="0" tippLage="links" onKlick=${() => einpassen()} /></div>`;
}
/** Maßstabsleiste: runde Länge, die 60 bis 140 Bildpunkte breit ist */
function Massstab({ raum }) {
  usePlan(() => kameraStand());
  const st = kamera(raum).s;
  const mm = [100, 200, 500, 1000, 2000, 5000, 10000, 20000].find(x => x * st >= 60) || 50000;
  return html`<div class="plan-massstab" aria-label="Maßstab"><i style=${`width:${mm * st}px`} /><span>${mm >= 1000 ? `${zahl(mm / 1000)} m` : `${mm} mm`}</span></div>`;
}
function Legende({ bild }) {
  const projekt = useProjekt();
  const raum = useRaum();
  const l = useMemo(() => legende(projekt, raum, bild.faerben), [projekt, raum, bild.faerben]);
  if (bild.faerben === 'farbe') return null;
  return html`<div class="werkzeug plan-legende" data-ui><b>${FAERBUNGEN[bild.faerben].name}</b>${l.map(x => html`<span><i style=${`background:${x.farbe}`} />${x.text}</span>`)}</div>`;
}

/* ---------- An der Auswahl ---------- */
function Auswahlleiste() {
  const { auswahl } = useZ(st => ({ auswahl: st.auswahl, projekt: st.projekt }));
  const { zieht, werkzeug } = usePlan(st => ({ zieht: st.zieht, werkzeug: st.werkzeug, nr: kameraStand(), b: st.breite, e: st.eingabe }));
  const el = useRef();
  const raum = raumJetzt();
  const teile = auswahl.filter(e => ['platz', 'reihe', 'objekt'].includes(e.art));
  const k = raum && teile.length ? vereinen(teile.map(e => kastenVon(z.projekt, raum, e)).filter(Boolean)) : null;
  useLayoutEffect(() => {
    if (!el.current || !k) return;
    const n = nullpunkt(raumGezeigt());
    const { offsetWidth: b, offsetHeight: h } = el.current;
    const x = Math.min(s.breite - b - 10, Math.max(32, n.ox + (k.x0 + k.x1) / 2 * n.s - b / 2));
    let y = n.oz + k.z0 * n.s - h - 24;
    if (y < 70) y = n.oz + k.z1 * n.s + 24;
    if (y + h > s.hoehe - 64) y = Math.max(70, n.oz + k.z0 * n.s + 12);
    el.current.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  });
  if (!k || zieht || werkzeug !== 'wahl' || s.eingabe) return null;
  const plaetze = teile.every(e => e.art === 'platz');
  const reihen = teile.every(e => e.art === 'reihe') ? reihenGewaehlt() : [];
  const schrank = schrankGewaehlt();
  const [erstes] = teile;
  const tuer = teile.length === 1 && erstes.art === 'objekt' && raum.objekte.find(o => o.id === erstes.id)?.art === 'tuer';
  return html`<div class="werkzeug plan-auswahl" ref=${el} data-ui role="toolbar" aria-label="Auswahl">
    ${schrank && html`<${Knopf} art="still" klein symbol="schrank" taste="Enter" tipp="Schrank öffnen und bestücken" onKlick=${bestuecken}>Bestücken</${Knopf}>`}
    ${plaetze && html`<${Knopf} art="still" klein symbol="vergleich" tipp="Gegen einen anderen Schrank tauschen" onKlick=${tauschMenue}>Tauschen</${Knopf}>`}
    ${plaetze && html`<${Knopf} art="still" klein symbol="raum" tipp="Ganze Reihe wählen" taste="Esc" onKlick=${hinauf} />`}
    ${reihen.length === 1 && html`<${Knopf} art="still" klein symbol="gang" tipp="Gegenreihe stellen" taste="G" onKlick=${e => gangMenue(e, reihen[0])}>Kaltgang</${Knopf}>`}
    ${!plaetze && !tuer && html`<${Knopf} art="still" klein symbol="drehen" tipp="Drehen" taste="R" onKlick=${() => drehen(1)} />`}
    ${!plaetze && teile.length > 1 && html`<${Knopf} art="still" klein symbol="ausrichten" tipp="Ausrichten und verteilen" onKlick=${ausrichtenMenue} />`}
    <${Knopf} art="still" klein symbol="kopieren" tipp="Verdoppeln" taste=${tasteText('mod+d')} onKlick=${verdoppeln} />
    <${Knopf} art="still" klein symbol="papierkorb" tipp="Löschen" taste=${tasteText('delete')} onKlick=${loeschen} />
  </div>`;
}
/** Maß oder Text direkt im Plan eintippen */
function EingabeKarte({ e }) {
  const el = useRef();
  useLayoutEffect(() => { const i = el.current.querySelector('input'); i.focus(); i.select(); }, []);
  usePlan(() => kameraStand());
  const [x, y] = zuBild(raumGezeigt(), e.x, e.z);
  const zu = () => aendern({ eingabe: null });
  const geben = v => { zu(); if (v != null && v !== e.wert) e.tun(v); };
  const taste = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); zu(); } if (ev.key === 'Enter') setTimeout(() => { if (s.eingabe === e) zu(); }); };
  const text = ev => { if (s.eingabe !== e) return; const t = ev.currentTarget.value; zu(); e.tun(t); };
  return html`<div ref=${el} class="plan-eingabe" data-ui style=${`left:${x + e.versatz[0]}px;top:${y + e.versatz[1]}px`} onKeyDown=${taste}>
    ${e.text != null ? html`<input class="plan-textfeld" value=${e.text} maxlength="200" aria-label="Text" onKeyDown=${ev => { if (ev.key === 'Enter') text(ev); }} onBlur=${text} />`
    : html`<span class="plan-masstitel">${e.titel}</span><${ZahlFeld} wert=${e.wert} einheit="mm" min=${e.min} max=${60000} onWert=${geben} />
      ${e.schnell && html`<div class="reihe" style="gap:4px">${e.schnell.map(v => html`<button type="button" class=${klassen('plan-schnell', v === e.wert && 'an')} onPointerDown=${ev => ev.preventDefault()} onClick=${() => geben(v)}>${zahl(v)}</button>`)}</div>`}`}
  </div>`;
}
function Eingabe() {
  const e = usePlan(st => st.eingabe);
  return e && html`<${EingabeKarte} key=${`${e.id}${e.wert ?? ''}`} e=${e} />`;
}

/* ---------- Leerer Raum ---------- */
function ersteReihe(gegenueber) {
  const raum = raumJetzt();
  const v = SCHRANK_VORLAGEN[0];
  const werte = { hoehe: raum.w.hoehe, tiefe: raum.w.tiefe, farbe: raum.w.farbe };
  const alt = z.projekt.schraenke.find(x => x.produkt === 'is1-rack' && Object.entries(werte).every(([k, w]) => String(x.werte[k]) === String(w)));
  const typ = alt?.id || tun('schrank.neu', { vorlage: v.id, werte }, { zusammen: 'erste' });
  if (!typ) return;
  const T = Number(raum.w.tiefe);
  const n = Math.max(2, Math.min(6, Math.floor((raum.breite - 2400) / 800)));
  const plaetze = Array.from({ length: n }, () => typ);
  const p = freierPlatz(z.projekt, raum, { breite: n * 800, tiefe: gegenueber ? 2 * T + 1200 : T }, { x: 0, z: 0 });
  const zz = p.z;
  const werteNeu = tunListe(gegenueber
    ? [{ name: 'reihe.neu', args: { raum: raum.id, x: p.x, z: zz - (T + 1200) / 2, r: 0, plaetze } }, { name: 'reihe.neu', args: { raum: raum.id, x: p.x, z: zz + (T + 1200) / 2, r: 2, plaetze } }]
    : [{ name: 'reihe.neu', args: { raum: raum.id, x: p.x, z: zz, r: 0, plaetze } }], { titel: 'Reihe gestellt' });
  if (werteNeu) waehlen({ art: 'reihe', id: werteNeu[0] });
}
const LeererRaum = () => html`<div class="plan-leer"><div data-ui><b>Der Raum ist leer</b><span class="leise">Ziehen Sie Schränke aus der Bibliothek hinein oder starten Sie hiermit:</span>
  <${Knopf} art="haupt" symbol="gang" onKlick=${() => ersteReihe(true)}>Kaltgang mit zwei Reihen</${Knopf}><${Knopf} symbol="schrank" onKlick=${() => ersteReihe(false)}>Eine Reihe</${Knopf}><${Knopf} art="still" symbol="hochladen" onKlick=${vorlageWaehlen}>Grundriss des Kunden unterlegen</${Knopf}></div></div>`;

/* ---------- Zusammen ---------- */
function Tisch({ raum, bild }) {
  const el = useRef();
  useEffect(() => tischStarten(el.current), []);
  const leer = !raum.reihen.length && raum.objekte.every(o => o.art === 'tuer' || o.art === 'block') && !raum.planvorlage;
  const zieht = usePlan(st => st.zieht || st.werkzeug !== 'wahl');
  const fallen = e => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) vorlageAusDatei(f); };
  const flaeche = formVon(raum).flaeche;
  return html`<div class="plan-tisch" ref=${el} tabindex="0" role="application" aria-label=${`Grundriss ${raum.name}, ${zahl(raum.breite)} × ${zahl(raum.tiefe)} mm, ${zahl(flaeche, 1)} m²`} onDragOver=${e => e.preventDefault()} onDrop=${fallen}>
    <canvas aria-hidden="true" /><canvas aria-hidden="true" />
    ${leer && !zieht && html`<${LeererRaum} />`}
    <div class="plan-unten" data-ui><${Legende} bild=${bild} /><${Massstab} raum=${raum} /></div>
    <${Oben} bild=${bild} /><${Zoom} /><div class="plan-mitte" data-ui><${Werkzeuge} /></div>
    <${Auswahlleiste} /><${Eingabe} />
  </div>`;
}
export function Flaeche() {
  const raum = useRaum();
  const bild = useBild();
  const rahmen = useRef();
  useTasten({
    ...tasten({ blick: () => ansicht().blick }),
    tab: () => { const a = document.activeElement; if (a && a !== document.body && !a.closest('.plan-tisch,.szene')) return false; weiter(); return true; },
    escape: () => { if (s.messung) { aendern({ messung: null }); return true; } if (s.werkzeug !== 'wahl') { werkzeugSetzen('wahl'); return true; } return hinauf(); },
    '+': () => zoomen(1.3), '-': () => zoomen(1 / 1.3),
  });
  useEffect(() => aktionenAnmelden(weiter), []);
  useEffect(() => () => aendern({ ...ruhe, werkzeug: 'wahl', messung: null, eingabe: null }), []);
  if (!raum) return html`<${Leer} symbol="raum" titel="Noch kein Raum" text="Ein Projekt kann mehrere Räume haben, auch als Varianten."><${Knopf} art="haupt" symbol="plus" onKlick=${() => tun('raum.neu', { name: 'Raum 1', vorlage: 'leer' })}>Raum anlegen</${Knopf}></${Leer}>`;
  const teilen = e => {
    const r = rahmen.current.getBoundingClientRect();
    const t0 = bild.teilung;
    ziehen(e, { bewegt: dx => bildSetzen({ teilung: Math.min(0.8, Math.max(0.2, t0 + dx / r.width)) }), schwelle: 1 });
  };
  const geteilt = bild.blick === 'geteilt';
  return html`<div class="plan" ref=${rahmen} data-blick=${bild.blick} style=${geteilt ? `grid-template-columns:minmax(0,${bild.teilung}fr) 6px minmax(0,${1 - bild.teilung}fr)` : undefined}>
    ${bild.blick !== '3d' && html`<${Tisch} key="plan" raum=${raum} bild=${bild} />`}
    ${geteilt && html`<div class="plan-teiler" role="separator" aria-orientation="vertical" aria-label="Teilung" onPointerDown=${teilen}></div>`}
    ${bild.blick !== 'plan' && html`<div class="plan-szene" key="szene"><${Szene} raum=${raum} modus="bearbeiten" /></div>`}
    <${Blick} bild=${bild} />
  </div>`;
}
