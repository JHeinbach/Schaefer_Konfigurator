/* =====================================================================
   Planbar: PX Rack, NT Box, NT Mini Rack, NT Slimline (Aufbau eines Eintrags: ../planbar.js)
   ---------------------------------------------------------------------
   platzTiefe und Traglast stehen mit Herleitung in ../schrank-produkt.js (PLATZ, LAST).
   Leergewicht: für keines dieser Produkte veröffentlicht, daher null.
   luft: offene Fläche geteilt durch die ganze Außenfläche dieser Seite, aus dem Maßregister gerechnet.
   Bürstenleisten lassen wenig Luft durch; angenommen sind 10 % ihrer Öffnung (Klasse A).
   ===================================================================== */
import { pxBauen, ntBoxBauen, ntMiniBauen, slimBauen, PLATZ, LAST, STECKER, SCHUBLADE } from '../schrank-produkt.js';
import { PX_HE } from '../px.js';
import { mass } from '../masse.js';

const P = n => mass('px', n);
const T = n => mass('nt', n);
/** Annahme: Anteil der Öffnung, den eine Bürstenleiste frei lässt */
const BUERSTE = 0.1;
/** Freier Durchmesser eines Lüfters 120 × 120 (Öffnung im Lüftergehäuse, wie im Modell) und der kleinen Lüfter der Flanschplatte */
const LUEFTER = 113;
const LUEFTER_KLEIN = 88;
const kreis = d => Math.PI * d * d / 4;
const anteil = (offen, breite, laenge) => Math.min(1, Math.round(offen / (breite * laenge) * 1000) / 1000);

/** Gründe wie in einbautenPruefen() in ../schrank-produkt.js */
const KEIN_RANGIER = { xr: 'Vor der 19-Zoll-Ebene ist bis zur Tür zu wenig Platz.' };
const KEIN_AUSZUG = { xa: 'Passt nicht zum Abstand der 19-Zoll-Ebenen.' };
/** Ohne passende zweite Ebene wird die Schublade mit 2 HE geplant (schubladeHe in ../belegung.js); platz = platzTiefe des Schranks */
const lade = platz => (platz + STECKER >= SCHUBLADE[2] ? {} : { xs: `Braucht ${SCHUBLADE[2]} mm Platz hinter der 19-Zoll-Ebene.` });
const KEINE_LADE = { xs: 'Die 19-Zoll-Ebene steht hier senkrecht.' };
const KEIN_BODEN = { xf: 'Passt nicht zum Abstand der 19-Zoll-Ebenen.' };

/* ---------- PX Rack ---------- */
const pxHoehe = v => Number(v.hoehe) + P('fuss') + (v.sockel === 'ja' ? 100 : 0);

/** Lochtür: Lochfeld bis 404 breit, 75 Rand oben und unten, davon 64,7 % frei (Rack-Katalog S. 59, Maße S. 53) */
function pxLochtuer(v, geteilt) {
  const tuer = Number(v.breite) - 2 * P('rahmen') - 2 * P('spalt')[0];
  const breite = geteilt ? 2 * Math.min(P('scheibe'), (tuer - 1.5) / 2 - 114) : Math.min(P('scheibe'), tuer - 114);
  const hoehe = P('nutz')[PX_HE[v.hoehe]] - 2 * P('spalt')[1] - 2 * P('glasRand');
  return anteil(P('lochFrei') * breite * hoehe, Number(v.breite), Number(v.hoehe));
}
function pxLuft(v) {
  const B = Number(v.breite);
  const t = Number(v.tiefe);
  const server = v.art === 'server';
  const [b0, b1] = P('buersteLage');
  const buersten = P('buerste') * (b1 - b0) * BUERSTE;
  const boden = v.boden === 'ja' ? buersten : P('bodenFeld') * (t - 2 * P('stufe') - 10);
  return {
    vorn: server ? pxLochtuer(v, false) : 0,
    hinten: server && v.rueck !== 'wand' ? pxLochtuer(v, v.rueck === '2') : 0,
    seiten: v.seiten === 'nein' ? 1 : 0,
    oben: anteil(buersten + (Number(v.luefter) || 0) * 2 * kreis(LUEFTER), B, t),
    unten: anteil(boden, B, t),
    getrennt: false,
  };
}

/* ---------- NT Box und NT Mini Rack ---------- */
/** Seitenwand: zwei Reihen Schlitze oben und unten, Anzahl je Reihe (Tiefe − 100) / 12,5, dazu ein Schlitzfeld für einen Lüfter mit 77 Schlitzen 3,5 × 21,5 */
function ntSeite(tiefe, hoehe) {
  const [breite, laenge, teilung] = T('schlitz');
  const jeReihe = Math.round((tiefe - 100) / teilung);
  return anteil(2 * jeReihe * breite * laenge + 77 * 3.5 * 21.5, tiefe, hoehe);
}
/** Dach und Boden: Bürsten 400 × 35 (Lieferumfang), geschlossene Platte oder Platte mit 2 Lüftern */
function ntDach(art, tiefe) {
  const [b, t] = T('buerste');
  const offen = { buerste: b * t * BUERSTE, zu: 0, luefter: 2 * kreis(LUEFTER_KLEIN) }[art];
  return anteil(offen, T('breite'), tiefe);
}
function ntLuft(v, tiefe, hoehe, vorn = 0) {
  const oben = v.luft === 'zu' ? 'zu' : ['oben', 'beide'].includes(v.luft) ? 'luefter' : 'buerste';
  const unten = v.luft === 'zu' ? 'zu' : v.luft === 'beide' ? 'luefter' : 'buerste';
  return { vorn, hinten: 0, seiten: ntSeite(tiefe, hoehe), oben: ntDach(oben, tiefe), unten: ntDach(unten, tiefe), getrennt: false };
}
/** Perforierte Tür des Mini Racks: 52 × 93 Quadratlöcher mit 6 mm */
function miniTuer() {
  const [loch, , nx, ny] = T('miniLoch');
  return anteil(nx * ny * loch * loch, T('breite'), T('miniHoehe')[0]);
}
/** Eigener Verbrauch: Flanschplatte 7100700 mit 2 × 14,5 W, Slimline Lüfter 7719400 mit 25 W (Rack-Katalog S. 77) */
function ntStrom(v) {
  const platten = { oben: 1, beide: 2 }[v.luft] || 0;
  const watt = platten * 29 + (Number(v.seitluefter) || 0) * 25;
  return watt ? { watt, kw: null, phasen: 1, ampere: null, wege: 1 } : null;
}

const boxTiefe = v => (v.bauart === 'dreiteilig' ? 650 : Number(v.tiefe));
const boxMasse = v => ({
  breite: T('breite'),
  hoehe: T('hoehe')[v.he] + (v.stand === 'gummi' ? 11 : 0),
  tiefe: boxTiefe(v) + (v.stand === 'set' ? 13 : 0),
});

/* ---------- NT Slimline ---------- */
function slimLuft(v) {
  const B = T('slim')[v.he];
  const [laenge, breite, , anzahl] = T('slimSchlitz');
  const [b, t] = T('slimBuerste');
  const buersten = anteil(b * t * BUERSTE, B, 600);
  return { vorn: 0, hinten: anteil(laenge * breite * anzahl + (v.luefter === 'ja' ? kreis(LUEFTER) : 0), B, 600), seiten: 0, oben: buersten, unten: buersten, getrennt: false };
}

export const SCHRAENKE = {
  'px-rack': {
    name: 'PX Rack',
    gruppe: 'schrank',
    aufstellung: 'boden',
    masse: v => ({ breite: Number(v.breite), hoehe: pxHoehe(v), tiefe: Number(v.tiefe) }),
    felder: v => [PX_HE[v.hoehe] || 43],
    ohne: v => (v.tiefe === '600' ? { ...lade(PLATZ.px(v)), ...KEIN_AUSZUG, ...KEIN_BODEN } : {}),
    platzTiefe: PLATZ.px,
    traglast: LAST.px,
    luft: pxLuft,
    bauen: pxBauen,
  },
  'nt-box': {
    name: 'NT Box',
    gruppe: 'wand',
    aufstellung: 'wand',
    masse: boxMasse,
    felder: v => [Number(v.he)],
    ohne: v => ({ ...KEIN_RANGIER, ...lade(PLATZ.box(v)), ...KEIN_AUSZUG }),
    platzTiefe: PLATZ.box,
    traglast: LAST.box,
    luft: v => ntLuft(v, boxTiefe(v), T('hoehe')[v.he]),
    strom: ntStrom,
    bauen: ntBoxBauen,
  },
  'nt-mini-rack': {
    name: 'NT Mini Rack',
    gruppe: 'schrank',
    aufstellung: 'boden',
    masse: () => ({ breite: T('breite'), hoehe: T('miniHoehe')[0], tiefe: 600 }),
    felder: () => [18],
    ohne: () => ({ ...KEIN_RANGIER, ...lade(PLATZ.mini()), ...KEIN_AUSZUG }),
    platzTiefe: PLATZ.mini,
    traglast: LAST.mini,
    luft: v => ntLuft(v, 600, T('miniHoehe')[1], v.tuer === 'loch' ? miniTuer() : 0),
    strom: ntStrom,
    bauen: ntMiniBauen,
  },
  'nt-slimline': {
    name: 'NT Slimline',
    gruppe: 'wand',
    aufstellung: 'wand',
    masse: v => ({ breite: T('slim')[v.he], hoehe: 600, tiefe: 600 }),
    felder: v => [Number(v.he)],
    ohne: () => ({ ...KEINE_LADE, ...KEIN_AUSZUG }),
    platzTiefe: PLATZ.slim,
    traglast: LAST.slim,
    luft: slimLuft,
    strom: v => (v.luefter === 'ja' ? { watt: 25, kw: null, phasen: 1, ampere: null, wege: 1 } : null),
    bauen: slimBauen,
  },
};
