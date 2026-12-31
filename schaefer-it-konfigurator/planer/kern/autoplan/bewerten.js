/* =====================================================================
   Entwürfe bewerten, nachbessern und in einfachen Worten begründen
   ---------------------------------------------------------------------
   nachbessern(angaben, r)   behebt, was die Prüfung noch meldet (Leitungswege, Türen, Boden), zuletzt mit deren eigenen Vorschlägen (allesBeheben)
   zahlenVon(r)              Kennzahlen für Vergleich und Rang, alle aus kennzahlen.js und der Prüfung
   rang(z, angaben, preis)   kleiner ist besser: Prüfung, Aufwand oder Kosten je kW, Strom für die Kühlung, Fläche, Reserve, Platz für später
   gruende(z, alle, r)       { vorteile: [Text], nachteile: [Text] } im Vergleich zu den anderen Vorschlägen
   Preise stehen nur angemeldet zur Verfügung. Ohne Preis zählt der Aufwand in Bauteilen, das ist eine Rangzahl und wird nie als Preis gezeigt.
   ===================================================================== */
import { hoeheTechnik } from '../../../werkzeug/bau/raumpruefung.js';
import { raumWerte } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { schnell } from '../luft/index.js';
import { neuesObjekt } from '../modell.js';
import { phasenLaden } from '../moduldaten/strom.js';
import { allesBeheben, ampel, raumPruefen } from '../pruefung.js';
import '../regeln.js';
import { energie } from '../strom/energie.js';
import { phasenAusgleichen } from '../strom/phasen.js';
import { verbraucherVon } from '../strom/verbraucher.js';
import { tuerenSetzen } from './bauen.js';

const de = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s });
const mehr = (n, eins, viele) => `${de(n)} ${n === 1 ? eins : viele}`;

const offen = (p, raum) => raumPruefen(p, raum).filter(x => (x.art === 'fehler' || x.art === 'warnung') && !x.kenntnis);
const mitRaum = (r, raum) => ({ ...r, raum, projekt: { ...r.projekt, raeume: r.projekt.raeume.map(q => (q.id === raum.id ? raum : q)) } });
const notiz = (r, text) => (r.notizen.includes(text) ? r : { ...r, notizen: [...r.notizen, text] });

/** Was gegen einen Hinweis hilft. Jede Funktion liefert einen neuen Stand oder null */
const HILFE = {
  'kabel-trasse': (a, r) => {
    const { w } = r.raum;
    if (w.stromtrasse !== 'ja' && hoeheTechnik({ ...raumWerte(r.projekt, r.raum), stromtrasse: 'ja' }) <= r.raum.hoehe) return mitRaum(r, { ...r.raum, w: { ...w, stromtrasse: 'ja' } });
    return w.trasse !== 'ohne' && w.trassenbreite !== '300' ? mitRaum(r, { ...r.raum, w: { ...w, trassenbreite: '300' } }) : null;
  },
  punktlast: (a, r) => {
    const g = r.raum.pruefung.grenzen;
    if (g.bodenklasse === 6) return null;
    return notiz(mitRaum(r, { ...r.raum, pruefung: { ...r.raum.pruefung, grenzen: { ...g, bodenklasse: 6 } } }), 'Der Doppelboden braucht Klasse 6, die Schränke sind schwer.');
  },
  wasser: (a, r) => (r.raum.doppelboden && r.raum.doppelboden < 600 ? mitRaum(r, { ...r.raum, doppelboden: r.raum.doppelboden + 100 }) : null),
  fluchtlaenge: (a, r) => {
    const tueren = r.raum.objekte.filter(o => o.art === 'tuer');
    if (tueren.length >= 4) return null;
    const { breite, tiefe } = r.raum;
    const neu = tuerenSetzen({ ...a, breite, tiefe }, r.entwurf.achse, tueren.length + 1, tueren).slice(tueren.length);
    if (!neu.length) return null;
    const naechster = mitRaum(r, { ...r.raum, objekte: [...r.raum.objekte, ...neu.map(t => neuesObjekt('tuer', t))] });
    return a.tueren.length ? notiz(naechster, 'Eine weitere Raumtür verkürzt den Fluchtweg.') : naechster;
  },
};
HILFE.fluchtweg = HILFE.fluchtlaenge;

export function nachbessern(a, r0) {
  let r = r0;
  for (let i = 0; i < 8; i++) {
    const l = offen(r.projekt, r.raum);
    if (!l.length) break;
    const neu = l.map(x => HILFE[x.regel]?.(a, r)).find(Boolean);
    if (!neu) return mitVorschlaegen(r);
    r = neu;
  }
  return r;
}

const schrankzahl = raum => raum.reihen.reduce((s, q) => s + q.plaetze.filter(t => t.typ !== 'K' && t.typ !== 'L').length, 0) + raum.objekte.filter(o => o.schrank).length;
/** Was hier nicht bekannt ist, löst oft ein Vorschlag der Prüfung. Er zählt nur, wenn danach alles sauber ist und kein Schrank fehlt */
function mitVorschlaegen(r) {
  const b = allesBeheben(r.projekt, [r.raum.id]);
  if (!b.schritte.length || b.offen.length) return r;
  const raum = b.projekt.raeume.find(x => x.id === r.raum.id);
  return schrankzahl(raum) === schrankzahl(r.raum) ? { ...r, projekt: b.projekt, raum } : r;
}

/** Schränke und Kühler gleichmäßig auf L1, L2 und L3 legen, wie der Befehl strom.phasen.ausgleichen */
export function phasenVerteilen(r) {
  const e = phasenAusgleichen(verbraucherVon(r.projekt, r.raum), r.raum.strom.phasen);
  return e.besser ? mitRaum(r, { ...r.raum, strom: { ...r.raum.strom, phasen: phasenLaden(e.phasen) } }) : r;
}

/* Annahmen, nur für die Reihenfolge, in Racks gerechnet: ein DX-Kühler zählt samt eigenem Außengerät, Kaltwasser braucht dazu eine Kälteanlage mit Reserve.
   So gewinnt Kältemittel in kleinen Räumen und Kaltwasser in großen */
const AUFWAND_KUEHLER = { enterprise: 1.4, dx: 2.2, hpc: 2.4 };
const AUFWAND_KAELTE = 2;
const KAELTE_SONST = 0.11;      // Anteil der Kälteerzeugung an der IT, solange die Jahresrechnung noch fehlt (Mittel aus strom/energie.js)
export function zahlenVon(r, mitPruefung = true) {
  const k = raumKennzahlen(r.projekt, r.raum);
  const s = k.kw > 0.05 ? schnell(r.projekt, r.raum) : null;
  const gang = r.raum.w.einhausung === 'kalt';
  const kuehlung = k.kuehlung + k.eigenKw;
  const waerme = k.watt / 1000;
  const wasser = !r.edge && r.raum.w.kuehlerart !== 'dx';
  // Lüfter und Kälteerzeugung über das ganze Jahr: erst damit sind Kaltwasser und Kältemittel vergleichbar
  const jahr = mitPruefung && k.kw > 0.05 ? energie(r.projekt, r.raum) : null;
  return {
    racks: k.racks, itRacks: r.edge ? r.edge.racks : k.racks - (r.usv?.racks || 0) - r.spaeter, spaeter: r.spaeter, usvRacks: r.usv?.racks || 0,
    kw: k.kw, waerme, kuehler: k.kuehler, kuehlung, reserve: waerme > 0 ? kuehlung / waerme - 1 : 0, usvKw: k.usvKw || (r.edge ? r.edge.stufe : 0),
    flaeche: k.flaeche, heFrei: k.heFrei, eintritt: s?.dauer && Number.isFinite(s.raum.max) ? s.raum.max : null, kuehlerWatt: k.kuehlerWatt,
    gaenge: gang ? k.gaenge : 0, doppelboden: r.raum.doppelboden, ampel: mitPruefung ? ampel(raumPruefen(r.projekt, r.raum)) : { fehler: 0, warnungen: 0, infos: 0, kenntnis: 0, art: 'ok' },
    kuehlungJahr: jahr ? jahr.luefter + jahr.kaelte : null, pue: jahr ? jahr.pue : null,
    kuehlAnteil: jahr ? (jahr.luefter + jahr.kaelte) / jahr.it : k.kw > 0.05 ? k.kuehlerWatt / 1000 / k.kw + KAELTE_SONST : 0,
    aufwand: r.edge ? 3 + r.edge.racks * 1.5 : k.racks + k.kuehler * AUFWAND_KUEHLER[r.raum.w.kuehlerart] + (wasser ? AUFWAND_KAELTE : 0) + k.gaenge * 2,
  };
}

/** Kleiner ist besser. Fehler und Warnungen schlagen alles andere */
export function rang(z, a, preis = null) {
  const kw = Math.max(1, z.kw);
  return z.ampel.fehler * 1000 + z.ampel.warnungen * 200
    + 10 * (preis === null ? z.aufwand / Math.max(2, kw / 7.5) : preis / kw / 2000)
    + (a.fest ? 0 : 8 * z.flaeche / Math.max(12, 2.2 * kw / 7.5))
    + 25 * z.kuehlAnteil
    + (z.reserve < 0.2 ? 3 : 0)
    + (z.eintritt !== null && z.eintritt > 26 ? 2 : 0)
    - Math.min(3, (z.spaeter / Math.max(1, z.itRacks)) * 6);
}

const KUEHLERNAME = { enterprise: 'Kaltwasser', hpc: 'Kaltwasser, große Kühler', dx: 'Kältemittel, ohne Kaltwasser' };
export const kuehlungText = r => (r.edge ? 'eingebaut' : KUEHLERNAME[r.raum.w.kuehlerart]);

/** Kurze Beschreibung des Aufbaus */
export function aufbauText(r, z) {
  if (r.edge) return `${r.edge.art === 'micro' ? 'Micro DC' : 'Mini DC'} mit eingebauter Kühlung und USV`;
  if (!z.gaenge) return `Eine Reihe mit ${mehr(z.racks, 'Schrank', 'Schränken')}`;
  return `${z.gaenge === 1 ? 'Ein Kaltgang' : `${de(z.gaenge)} Kaltgänge`} mit ${mehr(z.racks, 'Schrank', 'Schränken')}`;
}

/** Vergleich mit den übrigen Vorschlägen: nur, was wirklich anders ist */
export function gruende(r, z, andere) {
  const vorteile = [];
  const nachteile = [];
  /** 2 = klar besser als alle anderen, 1 = besser als ein anderer und schlechter als keiner, 0 = kein Unterschied */
  const vorn = (f, richtung, abstand) => {
    const d = andere.map(o => (f(o.zahlen) - f(z)) * richtung / abstand(f(z), f(o.zahlen)));
    if (!d.length || d.some(x => !Number.isFinite(x) || x < -0.2)) return 0;
    return d.every(x => x >= 1) ? 2 : d.some(x => x >= 1) ? 1 : 0;
  };
  const sagen = (liste, stufe, einer, alle) => stufe && liste.push(stufe === 2 ? alle : einer);
  const anteil = q => (x, y) => Math.max(Math.abs(x), Math.abs(y), 1e-9) * q;
  const eigene = !r.edge;
  const wasser = eigene && r.raum.w.kuehlerart !== 'dx';
  const anders = andere.some(o => o.kuehlerart && (o.kuehlerart !== 'dx') !== wasser);
  if (r.edge) vorteile.push('Kühlung, USV und Brandfrüherkennung sind schon eingebaut');
  sagen(vorteile, vorn(o => o.flaeche, 1, anteil(0.06)), 'Braucht weniger Raum', 'Kleinster Raum');
  if (eigene) sagen(vorteile, vorn(o => o.kuehlAnteil, 1, anteil(0.05)), 'Kühlung braucht weniger Strom', 'Kühlung braucht am wenigsten Strom');
  if (eigene && !wasser && anders) vorteile.push('Kein Kaltwasser nötig');
  if (eigene && vorn(o => o.kuehler, 1, () => 2)) vorteile.push(`Nur ${mehr(z.kuehler, 'Kühler', 'Kühler')}, weniger Wartung`);
  sagen(vorteile, vorn(o => o.kuehlung / Math.max(1, o.waerme), -1, () => 0.15), 'Mehr Reserve bei der Kühlung', 'Größte Reserve bei der Kühlung');
  sagen(vorteile, vorn(o => o.heFrei, -1, () => 40), 'Mehr Platz für später', 'Am meisten Platz für später');
  if (z.gaenge && vorteile.length < 2) vorteile.push('Kalte und warme Luft sind getrennt');
  if (!vorteile.length) vorteile.push('Einfacher Aufbau');

  sagen(nachteile, vorn(o => o.flaeche, -1, anteil(0.06)), 'Braucht mehr Raum', 'Braucht den größten Raum');
  if (eigene && !z.gaenge) nachteile.push('Kalte und warme Luft mischen sich, deshalb mehr Kühler');
  if (wasser && anders) nachteile.push('Braucht Kaltwasser, vom Gebäude oder aus eigenen Kaltwassersätzen');
  if (eigene && !wasser) nachteile.push(z.kuehler === 1 ? 'Braucht ein Außengerät' : `Braucht ${de(z.kuehler)} Außengeräte, eins je Kühler`);
  if (eigene && !(wasser && anders)) sagen(nachteile, vorn(o => o.kuehlAnteil, -1, anteil(0.05)), 'Kühlung braucht mehr Strom', 'Kühlung braucht am meisten Strom');
  if (r.edge && z.kw > 0.8 * r.edge.stufe) nachteile.push('Wenig Reserve für mehr Last');
  if (eigene && !r.usvImRaum && z.kw > 3) nachteile.push('Die USV braucht einen eigenen Technikraum');
  return { vorteile: vorteile.slice(0, 3), nachteile: nachteile.slice(0, 3) };
}
