/* =====================================================================
   Energie eines Raums: Jahresverbrauch, PUE, Kosten, CO₂, Abwärme, Varianten, Wachstum und Gesetz
   ---------------------------------------------------------------------
   energie(p, raum, wunsch)     Jahresrechnung (gemerkt ohne wunsch): { it, luefter, kaelte, verlust, verteilung, neben, gesamt (kWh), pue, kosten, co2, monate, waerme, … }
                                wunsch = { einhausung, vorlauf, kuehlerart, kaltwasser, usvGrad, itFaktor } überschreibt die Planung
   varianten(p, raum)           Vergleich mit der Planung: [{ id, titel, text, e, kwh, euro, co2, geht, hinweis, tun }]
   wachstum(p, raum)            zehn Jahre: [{ jahr, it, gesamt, pue, euro, co2, summe, kw }]
   gesetz(p, raum, e)           Energieeffizienzgesetz: { betroffen, schwelle, leistung, punkte: [{ name, art, ist, soll, text }] }

   Rechnung
     IT          typische Last × mittlere Auslastung × 8.760 h
     Lüfter      je Kühler die kleinste Drehzahl, die Wärme und Luft der IT schafft (kuehldaten.js, dritte Potenz)
     Kälte       Kaltwassersätze Stunde für Stunde nach Außentemperatur, mit freier Kühlung (kuehldaten.js jahresenergie), DX nach dessen Kennfeld, Haus-Kaltwasser mit einer Arbeitszahl
     USV         Verluste aus dem Wirkungsgrad, nur für das, was über die USV läuft
   Der Monatsverlauf verteilt die Stunden des Jahres auf die Monate (Jahresgang angenommen). Seine Summe ist immer der Jahreswert.
   ===================================================================== */
import { ORTE, STUNDEN, drehzahlFuer, jahresenergie, kuehler as kuehlerDaten, kuehlleistung, stromVentilatoren, vorlaufHoechstens } from '../../../werkzeug/bau/kuehldaten.js';
import { RUECKLUFT } from '../../../werkzeug/bau/auslegung.js';
import { kuehltSelbst, raumWerte, schrankDaten } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { aufgabe, schnell } from '../luft/index.js';
import { merken } from '../merken.js';
import { annahmenVon, schrankVon } from '../modell.js';
import { stromVon, versorgung } from './aufbau.js';
import { kaelteanlage } from './verbraucher.js';
import { VERTEILVERLUST } from './werte.js';

export const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const TAGE = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** A: kleinste Drehzahl der Kühler im Dauerbetrieb */
const DREHZAHL_MIN = 0.3;
/** A: Tagesschwankung der Außentemperatur, trennt Jahresgang und Wetter (K) */
const WETTER_K = 5;
const summe = (l, f = x => x) => l.reduce((a, x) => a + f(x), 0);
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));

/** Stunden je Monat und Temperaturklasse: Anfang mit Glockenkurven um den Jahresgang, dann so abgeglichen, dass Monatsstunden und gemessene Jahreshäufigkeit stimmen */
const klimaMonate = new Map();
export function monatsklima(ort) {
  if (klimaMonate.has(ort)) return klimaMonate.get(ort);
  const { ab, stunden } = ORTE[ort];
  const n = stunden.length;
  const t = i => ab + i;
  const gesamt = summe(stunden);
  const mittel = summe(stunden.map((h, i) => h * t(i))) / gesamt;
  const streuung = Math.sqrt(summe(stunden.map((h, i) => h * (t(i) - mittel) ** 2)) / gesamt);
  const hub = Math.sqrt(2 * Math.max(1, streuung ** 2 - WETTER_K ** 2));
  const tageJahr = summe(TAGE);
  const zeilen = TAGE.map((tage, m) => { const mitte = mittel - hub * Math.cos(2 * Math.PI * (m + 0.5 - 0.65) / 12); return stunden.map((h, i) => h * Math.exp(-((t(i) - mitte) ** 2) / (2 * WETTER_K ** 2)) + 1e-12); });
  const soll = TAGE.map(tage => gesamt * tage / tageJahr);
  for (let runde = 0; runde < 200; runde++) {
    zeilen.forEach((z, m) => { const f = soll[m] / summe(z); for (let i = 0; i < n; i++) z[i] *= f; });
    for (let i = 0; i < n; i++) { const s = summe(zeilen, z => z[i]); const f = s > 0 ? stunden[i] / s : 0; for (const z of zeilen) z[i] *= f; }
  }
  const aus = { ab, zeilen, mittel: zeilen.map(z => summe(z.map((h, i) => h * t(i))) / summe(z)), stunden: zeilen.map(z => summe(z)) };
  klimaMonate.set(ort, aus);
  return aus;
}

/** Alle Kühler im Raum mit ihren Daten; art = andere Baureihe für die Reihenkühler */
function kuehlerListe(p, raum, art) {
  return aufgabe(p, raum, {}).kuehler.map(q => {
    const wechsel = art && q.reihe !== null;
    const w = raumWerte(p, raum);
    const produkt = wechsel ? `sidecooler-${art}` : q.produkt;
    const werte = wechsel ? (art === 'dx' ? { hoehe: w.hoehe, tiefe: w.tiefe, kw: 25 } : { hoehe: art === 'hpc' ? 2200 : w.hoehe, tiefe: w.tiefe }) : q.werte;
    return { name: q.name, k: kuehlerDaten(produkt, werte) };
  });
}

function rechnen(p, raum, wunsch = {}) {
  const s = stromVon(raum).energie;
  const a = annahmenVon(p);
  const v = versorgung(p, raum);
  const k = raumKennzahlen(p, raum);
  const w = raumWerte(p, raum);
  const anlage = kaelteanlage(p, raum);
  const faktor = a.auslastung * (wunsch.itFaktor ?? 1);
  const vorlauf = wunsch.vorlauf ?? s.vorlauf;
  const ort = ORTE[s.ort] ? s.ort : 'deutschland';
  const eta = wunsch.usvGrad ?? a.usvGrad;
  const kaelteArt = wunsch.kuehlerart ? (wunsch.kuehlerart === 'dx' ? 'dx' : anlage.art === 'dx' ? 'kws' : anlage.art) : wunsch.kaltwasser === 'haus' ? 'haus' : wunsch.kaltwasser === 'kws' ? 'kws' : anlage.art;

  const itKw = k.watt / 1000 * faktor;
  // Komplettlösungen mit eigenem Kreis: Wärme bleibt draußen, ihr Kühlstrom zählt nach Datenblatt mit
  const eigen = eigeneKreise(p, raum);
  const eigenKw = k.eigenWatt / 1000 * faktor;
  const waermeKw = Math.max(0, itKw - eigenKw);

  // Lüfter der Kühler
  const liste = kuehlerListe(p, raum, wunsch.kuehlerart);
  const luft = summe(aufgabe(p, raum, {}).racks, q => q.v) * 3600 * faktor;
  let luefterWatt = 0;
  let reicht = true;
  let stufe = 0;
  if (liste.length && waermeKw > 0) {
    const je = waermeKw / liste.length;
    const luftJe = luft / liste.length * 1.05;
    for (const { k: q } of liste) {
      const d = drehzahlFuer(q, { kw: je, luftEin: RUECKLUFT, wasserEin: vorlauf, aussen: 35 });
      if (!d.passt) reicht = false;
      const dreh = klemme(Math.max(d.drehzahl, q.m3hLuft ? luftJe / q.m3hLuft : 0), DREHZAHL_MIN, 1);
      stufe = Math.max(stufe, dreh);
      luefterWatt += stromVentilatoren(q, dreh);
    }
  }
  // Reserve: fällt ein Kühler aus, reicht der Rest dann bei voller Last noch?
  const vollJe = Math.max(0, k.watt - k.eigenWatt) / 1000;
  const kann = summe(liste, q => kuehlleistung(q.k, { luftEin: RUECKLUFT, wasserEin: vorlauf, aussen: 35 }).kw);
  const luefterKw = luefterWatt / 1000 + eigen.watt / 1000 * (eigenKw > 0 ? 1 : 0);

  // Verluste der USV und der Verteilung
  const n = v.normal;
  const ueberUsv = summe(v.usvWege, x => n.kw[`uv${x}`] || 0);
  const itUv = (n.kw.uvA || 0) + (n.kw.uvB || 0);
  const anteilUsv = itUv > 0 ? ueberUsv / itUv : 0;
  const luefterUsv = stromVon(raum).aufbau.kuehlungUsv ? luefterKw : 0;
  const verlustKw = (itKw + luefterUsv) * anteilUsv * (1 / eta - 1);
  const verteilKw = itKw * VERTEILVERLUST;

  // Kälteerzeugung: Wärme im Raum samt Lüftern; USV-Verluste nur, wenn die USV im Raum steht
  const usvImRaum = v.geplant.schraenke.length > 0;
  const kaltKw = liste.length || k.kuehler ? waermeKw + luefterKw + (usvImRaum ? verlustKw : 0) + verteilKw : 0;
  let kaelte = { kwh: 0, klassen: null, anteilFrei: 0, stundenFrei: 0, eer: null, fehltStunden: 0 };
  const klima = ORTE[ort];
  if (kaltKw > 0 && kaelteArt === 'kws' && anlage.liste.length) {
    const g = anlage.liste[0].daten;
    const j = jahresenergie({ kw: kaltKw, kws: g, vorlauf, ort, anzahl: anlage.laufend });
    kaelte = { ...j, kwh: j.kwhKaelteerzeugung };
  } else if (kaltKw > 0 && kaelteArt === 'dx' && liste.some(q => q.k.art === 'dx')) {
    const dx = liste.filter(q => q.k.art === 'dx');
    const je = kaltKw / dx.length;
    const klassen = klima.stunden.map((stunden, i) => {
      const aussen = klima.ab + i;
      const watt = summe(dx, q => kuehlleistung(q.k, { luftEin: RUECKLUFT, aussen, kw: je }).wattAussen || 0);
      return { aussen, stunden, modus: 'verdichter', kwh: watt / 1000 * stunden };
    });
    const kwh = summe(klassen, q => q.kwh);
    kaelte = { ...kaelte, kwh, klassen, eer: kwh > 0 ? kaltKw * STUNDEN / kwh : null };
  } else if (kaltKw > 0) {
    const eer = s.hausEer;
    kaelte = { ...kaelte, kwh: kaltKw * STUNDEN / eer, eer, klassen: klima.stunden.map((stunden, i) => ({ aussen: klima.ab + i, stunden, modus: 'haus', kwh: kaltKw / eer * stunden })) };
  }

  const nebenKw = k.racks ? a.nebenKw : 0;
  const teile = { it: itKw * STUNDEN, luefter: luefterKw * STUNDEN, kaelte: kaelte.kwh, verlust: verlustKw * STUNDEN, verteilung: verteilKw * STUNDEN, neben: nebenKw * STUNDEN };
  const gesamt = summe(Object.values(teile));
  const pue = teile.it > 0 ? gesamt / teile.it : null;
  const waermeKwh = kaltKw * STUNDEN;
  const genutzt = waermeKwh * s.waermeanteil / 100;
  return {
    ...teile, gesamt, pue, itKw, waermeKw: kaltKw, kosten: gesamt * a.strompreis, co2: gesamt * a.co2 / 1000, preis: a.strompreis, co2je: a.co2, ort, ortName: klima.name, station: klima.station, vorlauf, kaelteArt, anlage, vorlaufMax: kaelteArt === 'kws' && anlage.liste.length ? vorlaufHoechstens(anlage.liste[0].daten) : null, zuWarm: Boolean(kaelte.zuWarm),
    kaelteEer: kaelte.eer, anteilFrei: kaelte.anteilFrei, stundenFrei: kaelte.stundenFrei, freiAb: kaelte.freiAb ?? null, fehltStunden: kaelte.fehltStunden || 0, klassen: kaelte.klassen, reicht, kann, voll: vollJe, drehzahl: stufe, kuehler: liste.length,
    waerme: { kwh: waermeKwh, genutzt, erloes: genutzt * s.waermepreis, erf: gesamt > 0 ? genutzt / gesamt : 0, temperatur: kaelteArt === 'dx' ? null : vorlauf + 6 }, eigenKw, erneuerbar: s.oekostrom,
  };
}

/** Verbrauch der Schränke mit eigener Kühlung (Lüfter, Pumpen) nach Datenblatt */
function eigeneKreise(p, raum) {
  let watt = 0;
  const typen = [...raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...raum.objekte.filter(o => o.schrank).map(o => o.schrank)];
  for (const typ of typen) {
    const s = schrankVon(p, typ);
    const d = s && schrankDaten(p, s);
    if (d && kuehltSelbst(d)) watt += d.kuehlung.watt || 0;
  }
  return { watt };
}

function mitMonaten(e) {
  if (!(e.gesamt > 0)) return { ...e, monate: [] };
  const m = monatsklima(e.ort);
  const fest = e.gesamt - e.kaelte;
  const jahr = summe(m.stunden);
  const monate = m.zeilen.map((z, i) => {
    const anteil = m.stunden[i] / jahr;
    const kaelte = e.klassen ? summe(z.map((h, t) => (e.klassen[t]?.stunden > 0 ? e.klassen[t].kwh * h / e.klassen[t].stunden : 0))) : 0;
    const frei = e.klassen ? summe(z.map((h, t) => (e.klassen[t]?.modus === 'frei' ? h : 0))) / m.stunden[i] : 0;
    const it = e.it * anteil;
    const gesamt = fest * anteil + kaelte;
    return { name: MONATE[i], aussen: m.mittel[i], it, luefter: e.luefter * anteil, kaelte, verlust: (e.verlust + e.verteilung) * anteil, neben: e.neben * anteil, gesamt, pue: it > 0 ? gesamt / it : null, frei };
  });
  return { ...e, monate };
}
const gemerkt = merken((raum, schraenke, geraete, annahmen, p) => mitMonaten(rechnen(p, raum)), 3);
export const energie = (p, raum, wunsch = null) => (wunsch ? mitMonaten(rechnen(p, raum, wunsch)) : gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p));

/* ---------- Varianten ---------- */
const KUEHLERNAMEN = { enterprise: 'SideCooler Enterprise', hpc: 'SideCooler HPC', dx: 'SideCooler DX' };
const variantenGemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const e0 = energie(p, raum);
  if (!(e0.it > 0) || !(e0.kaelte + e0.luefter > 0)) return [];
  const w = raumWerte(p, raum);
  const s = stromVon(raum).energie;
  const a = annahmenVon(p);
  const aus = [];
  const dazu = (id, titel, text, wunsch, mehr = {}) => {
    const e = energie(p, raum, wunsch);
    const euro = e0.kosten - e.kosten;
    const kosten = s.mehrkosten[id] ?? null;
    aus.push({ id, titel, text, e, kwh: e0.gesamt - e.gesamt, euro, co2: e0.co2 - e.co2, geht: e.reicht && e.kann >= e.voll, hinweis: e.reicht && e.kann >= e.voll ? '' : `Die Kühler schaffen dann nur ${Math.round(e.kann)} von ${Math.round(e.voll)} kW.`, mehrkosten: kosten, jahre: kosten !== null && euro > 0 ? kosten / euro : null, tun: null, ...mehr });
  };
  const nass = e0.kaelteArt !== 'dx';
  const hoechstens = Math.min(28, e0.vorlaufMax ?? 28);
  // Einhausung: wie viel kälter muss das Wasser sein, damit der wärmste Eintritt gleich bleibt? (Schnellrechnung der Klimasimulation)
  if (raum.reihen.length > 1 && nass) {
    const mit = schnell(p, raum, { einhausung: 'kalt' });
    const ohne = schnell(p, raum, { einhausung: 'ohne' });
    if (mit.dauer && ohne.dauer) {
      const k = klemme(ohne.raum.max - mit.raum.max, 0, 10);
      const kText = `${k >= 10 ? 'mindestens ' : ''}${zahlDe(k)} K`;
      if (w.einhausung === 'kalt' && k > 0.2) dazu('ohne-einhausung', 'Ohne Einhausung', `Warme Luft mischt sich bei. Für den gleichen Lufteintritt muss das Wasser ${kText} kälter sein.`, { vorlauf: Math.max(6, e0.vorlauf - k) }, { vergleich: true });
      if (w.einhausung !== 'kalt' && k > 0.2) dazu('einhausung', 'Kaltgang einhausen', `Kalt und warm bleiben getrennt. Das Wasser darf ${kText} wärmer sein.`, { vorlauf: Math.min(hoechstens, e0.vorlauf + k) }, { tun: [{ name: 'raum.aendern', args: { raum: raum.id, w: { einhausung: 'kalt' } } }, { name: 'strom.energie', args: { raum: raum.id, vorlauf: Math.floor(Math.min(hoechstens, e0.vorlauf + k)) } }] });
    }
  }
  // Kaltwassersätze mit freier Kühlung nehmen nur bis 25 °C Rücklauf an, das begrenzt den Vorlauf (Cooling-Katalog S. 67)
  const waermer = [2, 4].filter(k => e0.vorlauf + k <= Math.min(26, hoechstens));
  if (!waermer.length && hoechstens - e0.vorlauf >= 1) waermer.push(Math.min(2, hoechstens - e0.vorlauf));
  if (nass) for (const k of waermer) dazu(`wasser-${k}`, `Kaltwasser ${zahlDe(e0.vorlauf + k)} °C`, `${k} K wärmer als geplant. Die freie Kühlung läuft öfter.`, { vorlauf: e0.vorlauf + k }, { tun: [{ name: 'strom.energie', args: { raum: raum.id, vorlauf: e0.vorlauf + k } }] });
  if (raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) for (const art of ['enterprise', 'hpc', 'dx']) if (art !== w.kuehlerart && e0.anlage.art !== 'haus') dazu(`kuehler-${art}`, KUEHLERNAMEN[art], art === 'dx' ? 'Kältemittel statt Kaltwasser, ohne freie Kühlung.' : art === 'hpc' ? 'Mehr Luft je Kühler.' : 'Kaltwasser mit freier Kühlung.', { kuehlerart: art }, { tun: [{ name: 'raum.aendern', args: { raum: raum.id, w: { kuehlerart: art } } }] });
  if (versorgung(p, raum).usvWege.length && a.usvGrad < 0.965) dazu('usv-97', 'USV mit 97 %', `Weniger Verlust als mit ${zahlDe(a.usvGrad * 100)} %.`, { usvGrad: 0.97 }, { tun: [{ name: 'projekt.annahme', args: { name: 'usvGrad', wert: 0.97 } }] });
  return aus.sort((x, y) => y.euro - x.euro);
}, 3);
export const varianten = (p, raum) => variantenGemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);
const zahlDe = v => v.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/* ---------- Wachstum ---------- */
const wachstumGemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const e0 = energie(p, raum);
  if (!(e0.it > 0)) return [];
  const a = annahmenVon(p);
  const s = stromVon(raum).energie;
  const aus = [];
  let bisher = 0;
  for (let j = 0; j < 10; j++) {
    const f = (1 + a.wachstum / 100) ** j;
    const e = j ? rechnen(p, raum, { itFaktor: f }) : e0;
    const euro = e.gesamt * a.strompreis * (1 + s.preisanstieg / 100) ** j;
    bisher += euro;
    aus.push({ nr: j + 1, jahr: s.betrieb + j, it: e.it, gesamt: e.gesamt, pue: e.pue, euro, co2: e.co2, summe: bisher, kw: e.itKw / a.auslastung, reicht: e.kann >= raumKennzahlen(p, raum).watt / 1000 * f });
  }
  return aus;
}, 3);
export const wachstum = (p, raum) => wachstumGemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);

/* ---------- Energieeffizienzgesetz ---------- */
/** Stand und Grenzwerte: docs/recherche/NORMEN-UND-RECHENWERTE.md Abschnitt 5 (EnEfG geltend; Novelle: Beschluss vom 10.12.2026) */
export const RECHT = {
  geltend: { name: 'Geltendes Gesetz', schwelle: 300, was: 'Anschlussleistung ohne Reserve', neuAb: 2026.5, pueNeu: () => 1.2, frist: 2, bestand: [[2027.5, 1.5], [2030.5, 1.3]], waerme: [[0, 10], [2027.5, 15], [2028.5, 20]], strom: [[2024, 50], [2027, 100]], quelle: 'enefg' },
  novelle: { name: 'Novelle (beschlossen, bitte Verkündung prüfen)', schwelle: 500, was: 'IT-Leistung', neuAb: 2026.5, pueNeu: mw => (mw >= 10 ? 1.2 : 1.3), frist: 4, bestand: [[2027.5, 1.6], [2030.5, 1.4]], waerme: [[0, 10], [2027.5, 15], [2028.5, 20]], strom: [[2030, 100]], stromGross: [[2028, 100]], quelle: 'novelle' },
};
const gueltig = (l, jahr) => l.filter(([ab]) => jahr >= ab).at(-1)?.[1] ?? null;
export function gesetz(p, raum, e = energie(p, raum)) {
  const s = stromVon(raum).energie;
  const r = RECHT[s.recht];
  const v = versorgung(p, raum);
  const k = raumKennzahlen(p, raum);
  // Alle Räume im Angebot zählen zusammen, sonst nur dieser
  const andere = p.raeume.filter(x => x !== raum && x.imAngebot);
  const itLeistung = k.kw + summe(andere, x => raumKennzahlen(p, x).kw);
  const leistung = s.recht === 'novelle' ? itLeistung : v.leistung.gesamt + summe(andere, x => versorgung(p, x).leistung.gesamt);
  const betroffen = leistung >= r.schwelle;
  const neu = s.betrieb + 0.99 >= r.neuAb && s.betrieb >= 2026;
  const jahr = s.betrieb;
  const pueSoll = neu ? r.pueNeu(itLeistung / 1000) : gueltig(r.bestand, 2030.5);
  const abJahr = neu ? jahr + r.frist : 2030;
  const waermeSoll = neu ? gueltig(r.waerme, jahr + 0.5) : null;
  const stromSoll = gueltig((itLeistung >= 10000 && r.stromGross) || r.strom, Math.max(jahr, 2027)) ?? 100;
  const stromAb = (itLeistung >= 10000 && r.stromGross ? r.stromGross : r.strom).at(-1)[0];
  const punkte = [
    { id: 'pue', name: 'PUE', ist: e.pue, soll: pueSoll, art: e.pue === null ? 'info' : e.pue <= pueSoll + 1e-9 ? 'ok' : 'warnung', text: neu ? `Höchstens ${zahlDe(pueSoll)}, spätestens ${abJahr}.` : `Höchstens ${zahlDe(pueSoll)} ab 1.7.2030.` },
    ...(neu ? [{ id: 'abwaerme', name: 'Genutzte Abwärme', ist: e.waerme.erf * 100, soll: waermeSoll, art: e.waerme.erf * 100 >= waermeSoll - 1e-9 ? 'ok' : 'warnung', text: `Mindestens ${waermeSoll} %, spätestens ${abJahr}. Das Gesetz nennt Ausnahmen, zum Beispiel ohne Wärmenetz in der Nähe.` }] : []),
    { id: 'strom', name: 'Strom aus erneuerbaren Quellen', ist: s.oekostrom, soll: stromSoll, art: s.oekostrom >= stromSoll ? 'ok' : 'warnung', text: `${stromSoll} % ab 1.1.${stromAb}.` },
    { id: 'management', name: 'Energiemanagement', ist: null, soll: null, art: 'info', text: itLeistung >= 1000 ? 'Energie- oder Umweltmanagementsystem mit Zertifikat.' : 'Energie- oder Umweltmanagementsystem einführen.' },
    ...(s.recht === 'geltend' ? [{ id: 'meldung', name: 'Jährliche Meldung', ist: null, soll: null, art: 'info', text: 'Verbrauch und Kennzahlen bis 31. März melden.' }] : []),
  ];
  return { recht: s.recht, name: r.name, betroffen, schwelle: r.schwelle, was: r.was, leistung, neu, punkte, quelle: r.quelle };
}
