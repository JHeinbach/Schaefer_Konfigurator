/* =====================================================================
   Inhalt der Mappe: eine Quelle für PDF und PowerPoint
   ---------------------------------------------------------------------
   KAPITEL                    [[Kennung, Name]] in der Reihenfolge der Mappe
   seiten(p, o) → [Seite]     Seite = { id, kapitel, raum, titel, unter, elemente: [Element], deck }
     o = { kapitel: Set, raeume: [Kennung], format: 'a4' | 'folie', klima: Map Raum → { aufgabe, auswertung }, datum }
   Alle Maße in mm auf einem Blatt von 297 mm Breite; HOEHE[format] ist die Höhe. PowerPoint vergrößert auf Folienbreite.
   Element
     { art: 'text', x, y, b, h, absaetze: [Text | [{ t, fett, leise, farbe, pt }]], pt, leicht, fett, leise, farbe, lage: 'l' | 'm' | 'r', unten, punkte }
     { art: 'bild', x, y, b, h, was: { typ: 'foto' | 'plan' | 'reihe' | 'schrank' | 'klima' | 'leiste' | 'schaltbild', … }, alt, einpassen }
     { art: 'tabelle', x, y, b, pt, spalten: [{ name, b, r, luft (mehr Abstand links) }], zeilen: [{ zellen: [Text | { t, leise, fett }], hoehe, gruppe }], kopf }
     { art: 'flaeche', x, y, b, h, farbe, voll }   kleines Farbfeld der Legende
   Alle Zahlen kommen aus denselben Funktionen wie Fußzeile, Strom und Angebot. Preise, Kosten und Notizen stehen hier nirgends.
   Läuft ohne DOM (Test).
   ===================================================================== */
import { ANNAHMEN, annahmenVon, raumVon, schrankVon } from '../../kern/modell.js';
import { projektKennzahlen, raumKennzahlen } from '../../kern/kennzahlen.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { ortText } from '../../kern/stueckliste.js';
import { versorgung, zeitText } from '../../kern/strom/aufbau.js';
import { energie } from '../../kern/strom/energie.js';
import { alsReihe, massstabFuer as ansichtMassstab, reihenAnsicht, schrankAnsicht } from '../../kern/ausgabe/ansicht.js';
import { grad, kgText, kwText, mehrzahl, wattText, zahl } from '../format.js';
import { massstabFuer as planMassstab } from '../plan/planbild.js';
import { legende as legendeVon } from '../plan/farben.js';
import { schaltbildMasse } from '../strom/schaltbild.js';

export const KAPITEL = [['ueberblick', 'Überblick'], ['raum3d', 'Raum in 3D'], ['grundriss', 'Grundriss'], ['ansichten', 'Ansichten der Reihen'], ['belegung', 'Belegung der Schränke'], ['klima', 'Klima'], ['strom', 'Strom'], ['technik', 'Technische Daten'], ['annahmen', 'Annahmen']];
export const BREITE = 297;
export const HOEHE = { a4: 210, folie: 167.0625 };
export const RAND = 16;
const OBEN = 34;
const INNEN = BREITE - 2 * RAND;
const MASSSTAEBE = [10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200];

const PT = 0.3528;
/** Zeilen eines Textes: mittlere Zeichenbreite 0,56 der Schrifthöhe, lieber eine Zeile zu viel als zu wenig */
export function zeilenZahl(t, breite, pt) {
  const max = Math.max(4, Math.floor(breite / (pt * PT * 0.56)));
  let zeilen = 1;
  let voll = 0;
  for (const wort of String(t).split(/\s+/)) {
    const l = wort.length + (voll ? 1 : 0);
    if (voll + l > max && voll) { zeilen++; voll = wort.length; } else voll += l;
    while (voll > max) { zeilen++; voll -= max; }
  }
  return zeilen;
}
const ganz = (n, stellen = 2) => zahl(n, Number.isInteger(n) ? 0 : stellen);
const T = z => (typeof z === 'object' && z ? z.t : z);
/** Zahl und Einheit bleiben beim Umbruch zusammen (geschütztes Leerzeichen) */
export const zusammen = t => String(t ?? '').replace(/ × /g, '\u00a0×\u00a0').replace(/(\d) (mm|m²|m|kW|W|kg|t|HE|OU|A|°C|%)(?![\wäöüß])/g, '$1\u00a0$2');

/* ---------- Bausteine ---------- */
/** Tabelle mit fertigen Zeilenhöhen: beide Ausgaben brechen gleich um */
function tabelle({ x, y, b, spalten, zeilen, pt = 9, kopf = true }) {
  const frei = b - spalten.reduce((a, s) => a + (s.b || 0), 0);
  const offen = spalten.filter(s => !s.b).length || 1;
  // Text rechts neben einer Zahlenspalte bekommt Luft
  const sp = spalten.map((s, i) => ({ ...s, b: s.b || frei / offen, luft: i && spalten[i - 1].r && !s.r ? 7 : 0 }));
  const zeile = pt * PT * 1.35;
  const l = zeilen.map(z => {
    const q = Array.isArray(z) ? { zellen: z } : z;
    const n = q.gruppe ? 1 : Math.max(...q.zellen.map((c, i) => zeilenZahl(T(c) ?? '', sp[i].b - 3 - sp[i].luft, pt)));
    return { ...q, hoehe: n * zeile + (q.gruppe ? 4.4 : 2.6) };
  });
  const kopfHoehe = kopf ? zeile + 2.4 : 0;
  return { art: 'tabelle', x, y, b, h: kopfHoehe + l.reduce((a, z) => a + z.hoehe, 0), pt, spalten: sp, zeilen: l, kopf, kopfHoehe };
}
/** Tabelle auf Stücke verteilen, die in „hoehe“ passen (erste Seite) und „weiter“ (jede weitere) */
function teilen(t, hoehe, weiter = hoehe) {
  const aus = [];
  let stueck = [];
  let h = t.kopfHoehe;
  let platz = hoehe;
  const ab = () => { aus.push({ ...t, zeilen: stueck, h }); stueck = []; h = t.kopfHoehe; platz = weiter; };
  t.zeilen.forEach((z, i) => {
    // Eine Überschrift in der Tabelle bleibt bei ihrer ersten Zeile
    const braucht = z.hoehe + (z.gruppe ? t.zeilen[i + 1]?.hoehe || 0 : 0);
    if (stueck.length && h + braucht > platz) ab();
    stueck.push(z);
    h += z.hoehe;
  });
  if (stueck.length) ab();
  return aus;
}
/** Kennzahlen untereinander: große dünne Zahl, darunter klein der Name */
function zahlen(l, x, y, b, { spalten = 1, hoehe = 15.5, pt = 19 } = {}) {
  const breit = b / spalten;
  return l.filter(Boolean).map(([name, wert], i) => ({ art: 'text', x: x + (i % spalten) * breit, y: y + Math.floor(i / spalten) * hoehe, b: breit - 3, h: hoehe - 1, absaetze: [[{ t: wert, pt, leicht: true }], [{ t: name, pt: 8.5, leise: true }]], pt, kennzahl: true }));
}
/** Dieselben Werte wie in der Fußzeile, dazu Reserve, Dichte und PUE wie in Klima und Strom */
export function raumZahlen(p, raum) {
  const k = raumKennzahlen(p, raum);
  const frei = [k.heFrei || !k.ouFrei ? `${zahl(k.heFrei)} HE` : '', k.ouFrei ? `${zahl(k.ouFrei)} OU` : ''].filter(Boolean).join(' + ');
  return [
    ['Schränke', zahl(k.racks)],
    ['IT-Last', kwText(k.kw)],
    k.kuehlung + k.eigenKw > 0 && ['Kühlleistung', kwText(k.kuehlung + k.eigenKw)],
    k.kuehlung > 0 && k.kaeltereserve >= 0 && ['Reserve der Kühlung', kwText(k.kaeltereserve)],
    k.racks > 0 && k.he > 0 && ['Frei zum Wachsen', frei],
    ['Fläche', `${zahl(k.flaeche, 1)} m²`],
  ].filter(Boolean);
}

/* ---------- Seiten ---------- */
export function seiten(p, { kapitel = new Set(KAPITEL.map(([id]) => id)), raeume = null, format = 'a4', klima = new Map(), datum = new Date() } = {}) {
  const H = HOEHE[format];
  const UNTEN = H - 14;
  const HOCH = UNTEN - OBEN;
  const folie = format === 'folie';
  const aus = [];
  const liste = (raeume ? raeume.map(id => raumVon(p, id)).filter(Boolean) : p.raeume.filter(r => r.imAngebot));
  const mitTechnik = r => r.reihen.some(q => q.plaetze.length) || r.objekte.some(o => ['schrank', 'produkt'].includes(o.art));
  const viele = liste.length > 1;
  const seite = (kap, titel, elemente, { raum = null, unter = '', ...mehr } = {}) => aus.push({ id: `${kap}-${aus.length + 1}`, kapitel: kap, raum: raum?.id || null, titel, unter: [viele && raum && kap !== 'ueberblick' ? raum.name : '', unter].filter(Boolean).join(' · '), elemente, ...mehr });
  const massText = m => (folie ? '' : `Maßstab 1:${m}, gedruckt auf A4 ohne Anpassen`);
  const tag = datum.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

  /* Titel */
  const erster = [...liste].sort((a, b) => raumKennzahlen(p, b).racks - raumKennzahlen(p, a).racks)[0];
  const bildAb = 36;
  const bildH = H * (folie ? 0.46 : 0.5);
  seite('titel', p.name || 'Planung', [
    ...(erster && mitTechnik(erster) ? [{ art: 'bild', x: 0, y: bildAb, b: BREITE, h: bildH, was: { typ: 'foto', raum: erster.id, blick: 'start' }, alt: `${erster.name} in 3D` }] : []),
    { art: 'text', x: RAND, y: bildAb + bildH + 12, b: 190, h: 18, absaetze: [p.name || 'Planung'], pt: 34, leicht: true, titel: true },
    { art: 'text', x: RAND, y: bildAb + bildH + 31, b: 190, h: 8, absaetze: [[p.kunde, p.ort].filter(Boolean).join(', ') || 'Planung der IT-Infrastruktur'], pt: 13, leise: true },
    { art: 'text', x: BREITE - RAND - 70, y: bildAb + bildH + 31, b: 70, h: 8, absaetze: [tag], pt: 13, leise: true, lage: 'r' },
  ], { deck: true });

  /* Überblick über alle Räume */
  if (kapitel.has('ueberblick') && viele) {
    const im = p.raeume.filter(r => r.imAngebot);
    const alle = liste.length === im.length && liste.every(r => r.imAngebot);
    const k = projektKennzahlen({ ...p, raeume: liste }, { alle: true });
    const l = [['Räume', zahl(k.raeume)], ['Schränke', zahl(k.racks)], ['IT-Last', kwText(k.kw)], k.kuehlung + k.eigenKw > 0 && ['Kühlleistung', kwText(k.kuehlung + k.eigenKw)]].filter(Boolean);
    const t = tabelle({ x: RAND, y: OBEN + 24, b: INNEN, pt: 10, spalten: [{ name: 'Raum' }, { name: 'Fläche', b: 34, r: true }, { name: 'Schränke', b: 34, r: true }, { name: 'IT-Last', b: 38, r: true }, { name: 'Kühlleistung', b: 40, r: true }],
      zeilen: liste.map(r => { const x = raumKennzahlen(p, r); return [r.name, `${zahl(x.flaeche, 1)} m²`, zahl(x.racks), kwText(x.kw), x.kuehlung + x.eigenKw ? kwText(x.kuehlung + x.eigenKw) : 'keine']; }) });
    teilen(t, HOCH - 24, HOCH).forEach((q, i) => seite('ueberblick', 'Überblick', [...(i ? [] : zahlen(l, RAND, OBEN, INNEN, { spalten: 4 })), { ...q, y: i ? OBEN : OBEN + 24 }], { unter: alle ? '' : mehrzahl(liste.length, 'Raum', 'Räume') }));
  }

  for (const raum of liste) {
    const technik = mitTechnik(raum);
    const k = raumKennzahlen(p, raum);
    const racks = k.racks > 0;

    if (kapitel.has('ueberblick')) {
      const l = raumZahlen(p, raum);
      const bb = 197;
      seite('ueberblick', viele ? raum.name : 'Überblick', [
        ...(technik ? [{ art: 'bild', x: RAND, y: OBEN, b: bb, h: HOCH, was: { typ: 'foto', raum: raum.id, blick: 'ueberblick' }, alt: `${raum.name} von oben` }] : []),
        ...zahlen(l, technik ? RAND + bb + 12 : RAND, OBEN, technik ? INNEN - bb - 12 : INNEN, { spalten: technik ? 1 : 3, hoehe: Math.min(23, HOCH / Math.max(5, l.length)), pt: 21 }),
      ], { raum, unter: viele ? '' : raum.name });
    }

    if (kapitel.has('raum3d') && technik) {
      const gross = 180;
      const klein = INNEN - gross - 5;
      const halb = (HOCH - 5) / 2;
      const foto = (blick, x, y, b, h, alt) => ({ art: 'bild', x, y, b, h, was: { typ: 'foto', raum: raum.id, blick }, alt });
      seite('raum3d', 'Der Raum in 3D', [foto('hinten', RAND, OBEN, gross, HOCH, 'Blick von hinten'), foto('gang', RAND + gross + 5, OBEN, klein, halb, 'Blick in den Gang'), foto('seite', RAND + gross + 5, OBEN + halb + 5, klein, halb, 'Blick von der Seite')], { raum });
    }

    if (kapitel.has('grundriss')) {
      const l = legendeVon(p, raum, 'farbe').map(q => ({ ...q, text: q.zahl ? `${q.zahl} × ${q.text}` : q.text }));
      const kuehler = raum.reihen.reduce((a, q) => a + q.plaetze.filter(t => t.typ === 'K').length, 0);
      if (kuehler) l.push({ farbe: '#1E88C7', text: `${kuehler} × SideCooler` });
      const rechts = l.length ? 52 : 0;
      const bb = INNEN - rechts;
      const m = planMassstab(raum, bb, HOCH, { schriftfeld: false, legende: false, rahmen: false, projekt: p });
      const hoechstens = Math.floor(HOCH / 6.5);
      const zeigen = l.length > hoechstens ? l.slice(0, hoechstens - 1) : l;
      seite('grundriss', 'Grundriss', [{ art: 'bild', x: RAND, y: OBEN, b: bb, h: HOCH, was: { typ: 'plan', raum: raum.id, massstab: m }, alt: `Grundriss ${raum.name}` },
        ...zeigen.flatMap((q, i) => [{ art: 'flaeche', x: RAND + bb + 6, y: OBEN + 1.2 + i * 6.5, b: 3.4, h: 3.4, farbe: q.farbe, voll: q.voll }, { art: 'text', x: RAND + bb + 11.5, y: OBEN + 0.8 + i * 6.5, b: rechts - 11.5, h: 5, absaetze: [q.text], pt: 8.5 }]),
        ...(zeigen.length < l.length ? [{ art: 'text', x: RAND + bb + 11.5, y: OBEN + 0.8 + zeigen.length * 6.5, b: rechts - 11.5, h: 5, absaetze: [`und ${l.length - zeigen.length} weitere`], pt: 8.5, leise: true }] : [])],
      { raum, unter: [`${zahl(raum.breite / 1000, 2)} × ${zahl(raum.tiefe / 1000, 2)} m`, massText(m)].filter(Boolean).join(' · ') });
    }

    if (kapitel.has('ansichten')) {
      const o = { masse: true, namen: true };
      for (const reihe of raum.reihen.filter(q => q.plaetze.length)) {
        const [v, h] = ['vorn', 'hinten'].map(s => reihenAnsicht(p, raum, reihe, s));
        const einzeln = ansichtMassstab(v, INNEN, HOCH, MASSSTAEBE, o);
        const doppelt = ansichtMassstab(v, INNEN, HOCH / 2 - 5, MASSSTAEBE, o);
        const kopf = { raum };
        const bild = (seite2, m, y, hoch) => ({ art: 'bild', x: RAND, y, b: INNEN, h: hoch, was: { typ: 'reihe', raum: raum.id, reihe: reihe.id, seite: seite2, massstab: m, skala: folie }, alt: `${v.titel} von ${seite2}` });
        const hinweis = 'ohne Türen, Trassen und Einhausung gezeichnet';
        if (doppelt <= einzeln * 1.34) seite('ansichten', v.titel, [{ art: 'text', x: RAND, y: OBEN - 2, b: 60, h: 5, absaetze: ['Von vorn'], pt: 9, fett: true }, bild('vorn', doppelt, OBEN + 3, HOCH / 2 - 5), { art: 'text', x: RAND, y: OBEN + HOCH / 2, b: 60, h: 5, absaetze: ['Von hinten'], pt: 9, fett: true }, bild('hinten', doppelt, OBEN + HOCH / 2 + 5, HOCH / 2 - 5)], { ...kopf, unter: [hinweis, massText(doppelt)].filter(Boolean).join(' · ') });
        else for (const a of [v, h]) seite('ansichten', `${a.titel} von ${a.seite}`, [bild(a.seite, einzeln, OBEN, HOCH)], { ...kopf, unter: [hinweis, massText(einzeln)].filter(Boolean).join(' · ') });
      }
    }

    if (kapitel.has('belegung')) for (const { schrank, n, orte } of schraenkeIn(p, raum)) belegungsSeite({ p, raum, schrank, n, orte, seite, H: HOCH, massText, folie });
    if (kapitel.has('klima') && racks && klima.get(raum.id)) klimaSeite({ p, raum, k, klima: klima.get(raum.id), seite, H: HOCH, folie });
    if (kapitel.has('strom') && racks && k.kw > 0) stromSeite({ p, raum, k, seite, H: HOCH });
  }

  if (kapitel.has('technik') && liste.length) technikSeiten({ p, liste, seite, H: HOCH });
  if (kapitel.has('annahmen')) annahmenSeite({ p, liste, klima, kapitel, seite, H: HOCH });
  return aus;
}

/** Schränke eines Raums mit Anzahl und Orten, in der Reihenfolge ihres Vorkommens */
export function schraenkeIn(p, raum) {
  const m = new Map();
  const dazu = (id, ort) => { const x = m.get(id) || { n: 0, orte: [] }; x.n++; x.orte.push(ort); m.set(id, x); };
  for (const q of raum.reihen) for (const t of q.plaetze) if (t.typ !== 'K' && t.typ !== 'L') dazu(t.typ, { raum: raum.id, reihe: q.id, platz: t.id });
  for (const o of raum.objekte) if (o.art === 'schrank') dazu(o.schrank, { raum: raum.id, objekt: o.id });
  return [...m].map(([id, x]) => ({ ...x, schrank: schrankVon(p, id) })).filter(x => x.schrank);
}

/** Geräte eines Schranks von oben nach unten, gleiche Nachbarn zusammengefasst */
export function geraeteListe(a) {
  const aus = [];
  for (const g of a.geraete.filter(q => !q.auto)) {
    const vor = aus.at(-1);
    if (vor && vor.name === g.name && vor.watt1 === g.watt && vor.kg1 === g.kg && vor.n === g.n && vor.von === g.he + g.n) Object.assign(vor, { von: g.he, zahl: vor.zahl + 1, watt: vor.watt + g.watt, kg: vor.kg + g.kg });
    else aus.push({ name: g.name, von: g.he, bis: g.he + g.n - 1, n: g.n, zahl: 1, watt: g.watt, kg: g.kg, watt1: g.watt, kg1: g.kg, ort: g.ort });
  }
  return aus;
}
/** Platz im Schrank: innerhalb eines Felds zählen, bei mehreren Feldern mit dessen Namen */
function platzText(a, g) {
  const f = a.felder.find(x => g.von >= x.start && g.von < x.start + x.n);
  if (!f) return '';
  const [von, bis] = [g.von - f.start + 1, g.bis - f.start + 1];
  const feld = a.felder.length > 1 ? `Feld ${a.felder.indexOf(f) + 1}, ` : '';
  return `${feld}${von === bis ? von : `${von} bis ${bis}`}`;
}

function belegungsSeite({ p, raum, schrank, n, orte, seite, H, massText, folie }) {
  const d = schrankDaten(p, schrank);
  if (!d.felder.length) return;
  const [v, h] = ['vorn', 'hinten'].map(s => schrankAnsicht(p, schrank, s));
  if (v.senkrecht) return;
  const platz = 75;
  const m = ansichtMassstab(alsReihe(v), platz, H - 6, MASSSTAEBE, { masse: true, namen: false });
  const bild = (s, x) => [{ art: 'text', x: x + 9, y: OBEN - 2, b: 60, h: 5, absaetze: [s === 'vorn' ? 'Von vorn' : 'Von hinten'], pt: 9, fett: true }, { art: 'bild', x, y: OBEN + 4, b: platz, h: H - 6, was: { typ: 'schrank', schrank: schrank.id, seite: s, massstab: m, skala: folie }, alt: `${schrank.name} von ${s}` }];
  const einheit = d.eintrag.weite === 21 ? 'OU' : 'HE';
  const x = RAND + 2 * platz + 8;
  const b = BREITE - RAND - x;
  const fakten = [['Leistung', d.s.watt ? kwText(d.s.watt / 1000) : '0 kW'], ['Geräte', kgText(d.s.kg)], ['Frei', `${zahl(d.frei)} ${einheit}`]];
  const l = geraeteListe(v);
  const t = tabelle({ x, y: OBEN + 17, b, pt: 8, spalten: [{ name: einheit, b: a4breit(v) }, { name: 'Gerät' }, { name: 'Leistung', b: 17, r: true }, { name: 'Gewicht', b: 16, r: true }],
    zeilen: l.length ? l.map(g => [{ t: platzText(v, g), leise: true }, `${g.zahl > 1 ? `${zahl(g.zahl)} × ` : ''}${g.name}`, g.watt ? wattText(g.watt) : '–', g.kg ? `${ganz(g.kg, 1)} kg` : '–']) : [['', { t: 'Keine Geräte geplant', leise: true }, '', '']] });
  const unter = [`${n} ×${orte.length ? ` ${ortText(p, orte, 8)}` : ''}`, `${zahl(d.masse.breite)} × ${zahl(d.masse.hoehe)} × ${zahl(d.masse.tiefe)} mm`, massText(m)].filter(Boolean).join(' · ');
  const rest = H - 17;
  teilen(t, rest).forEach((q, i) => seite('belegung', schrank.name, [...bild('vorn', RAND - 6), ...bild('hinten', RAND + platz - 4), ...zahlen(fakten, x, OBEN - 2, b, { spalten: 3, pt: 15, hoehe: 15 }), q], { raum, unter: i ? `${unter} · weiter` : unter }));
}
const a4breit = a => (a.felder.length > 1 ? 27 : 20);

function klimaSeite({ p, raum, k, klima, seite, H }) {
  const w = klima.auswertung;
  const bb = 172;
  const x = RAND + bb + 12;
  const b = BREITE - RAND - x;
  const annahmen = annahmenVon(p);
  const leiste = 17;
  const l = [['Wärmste Zuluft am Gerät', grad(w.raum.max)], ['Zuluft der Kühler', grad(klima.aufgabe.zuluft ?? annahmen.zuluft)], k.kuehlung > 0 && k.kaeltereserve >= 0 && ['Reserve der Kühlung', kwText(k.kaeltereserve)]].filter(Boolean);
  const t = tabelle({ x, y: OBEN + l.length * 17 + 3, b, pt: 8, spalten: [{ name: 'Schrank' }, { name: 'Wärmster Eintritt', b: 31, r: true }], zeilen: [...w.racks].sort((a, c) => c.max - a.max).map(r => [r.name, grad(r.max)]) });
  const passt = teilen(t, H - l.length * 17 - 3 - 6);
  const rest = w.racks.length - passt[0].zeilen.length;
  seite('klima', 'Luft und Temperatur', [
    { art: 'bild', x: RAND, y: OBEN, b: bb, h: H - leiste, was: { typ: 'klima', raum: raum.id }, alt: `Temperaturen im Raum ${raum.name}` },
    { art: 'bild', x: RAND, y: OBEN + H - leiste + 3, b: bb, h: leiste - 3, was: { typ: 'leiste', raum: raum.id }, alt: 'Farben und Temperaturen' },
    ...zahlen(l, x, OBEN, b, { hoehe: 17, pt: 18 }), passt[0],
    ...(rest > 0 ? [{ art: 'text', x, y: passt[0].y + passt[0].h + 1, b, h: 5, absaetze: [`und ${mehrzahl(rest, 'kühlerer Schrank', 'kühlere Schränke')}`], pt: 8, leise: true }] : []),
  ], { raum, unter: 'Lufttemperatur 1,2 m über dem Boden, an den Schränken der wärmste Eintritt. Simulation für die Planung' });
}

function stromSeite({ p, raum, k, seite, H }) {
  const v = versorgung(p, raum);
  if (v.leer) return;
  const e = energie(p, raum);
  const zeiten = v.usvWege.map(w => v.usv[w].minuten).filter(x => x !== null);
  const l = [
    ['Leistung am Netzanschluss', kwText(v.leistung.gesamt)],
    ['davon IT-Last', kwText(k.kw)],
    ['Netzanschluss', `${zahl(v.hv.nenn)} A`],
    zeiten.length > 0 && ['Batterie bei größter Last', zeitText(Math.min(...zeiten))],
    Number.isFinite(e?.pue) && k.kuehlung > 0 && ['PUE im Jahr', zahl(e.pue, 2)],
  ].filter(Boolean);
  // Kennzahlen neben oder über das Schaltbild: was mehr Platz für das Bild lässt
  const m = schaltbildMasse(p, raum);
  const passt = (b, h) => Math.min(b / m.breite, h / m.hoehe);
  const neben = passt(INNEN - 58, H) > passt(INNEN, H - 18);
  const ort = neben ? { x: RAND + 58, y: OBEN, b: INNEN - 58, h: H } : { x: RAND, y: OBEN + 18, b: INNEN, h: H - 18 };
  seite('strom', 'Stromversorgung', [...zahlen(l, RAND, neben ? OBEN : OBEN - 1, neben ? 55 : INNEN, { spalten: neben ? 1 : 5, pt: 17, hoehe: neben ? 18 : 15 }), { art: 'bild', ...ort, was: { typ: 'schaltbild', raum: raum.id }, einpassen: true, alt: `Schaltbild ${raum.name}` }],
    { raum, unter: `${v.zweiWege ? 'Zwei Wege, A und B' : 'Ein Weg'}. Linienbreite nach Leistung, Farbe nach Auslastung` });
}

function technikSeiten({ p, liste, seite, H }) {
  const JE = 4;
  for (let i = 0; i < liste.length; i += JE) {
    const l = liste.slice(i, i + JE).map(r => [r, raumKennzahlen(p, r)]);
    const z = (n, f) => [n, ...l.map(([r, x]) => f(x, r))];
    const reihen = [
      z('Maße, Breite × Tiefe × Höhe', (x, r) => `${zahl(r.breite / 1000, 2)} × ${zahl(r.tiefe / 1000, 2)} × ${zahl(r.hoehe / 1000, 2)} m`),
      z('Fläche', x => `${zahl(x.flaeche, 1)} m²`), z('Doppelboden', (x, r) => (r.doppelboden ? `${zahl(r.doppelboden)} mm` : 'keiner')), z('Schränke', x => zahl(x.racks)),
      z('Höheneinheiten', x => [`${zahl(x.he)}, davon ${zahl(x.heFrei)} frei`, x.ouFrei ? `${zahl(x.ouFrei)} OU frei` : ''].filter(Boolean).join(', ')),
      z('Geräte', x => zahl(x.geraete)), z('IT-Last', x => kwText(x.kw)), z('IT-Last je Schrank', x => kwText(x.kwJeRack)), z('Wärme aller Geräte samt USV', x => kwText(x.watt / 1000)),
      z('Kühler', x => zahl(x.kuehler)), z('Kühlleistung bei 38 °C Rückluft', x => (x.kuehlung ? kwText(x.kuehlung) : '–')),
      ...(l.some(([, x]) => x.eigenKw) ? [z('Kühlleistung in den Schränken', x => (x.eigenKw ? kwText(x.eigenKw) : '–'))] : []),
      z('Steckdosenleisten', x => zahl(x.pdus)), z('Gewicht der Geräte', x => kgText(x.kg)),
    ];
    const t = tabelle({ x: RAND, y: OBEN, b: Math.min(INNEN, 70 + l.length * 60), pt: 9, spalten: [{ name: 'Raum', b: 70 }, ...l.map(([r]) => ({ name: r.name, r: true }))], zeilen: reihen });
    teilen(t, H).forEach(q => seite('technik', 'Technische Daten', [q], {}));
  }
  const alle = new Map();
  for (const r of liste) for (const x of schraenkeIn(p, r)) { const da = alle.get(x.schrank.id) || { schrank: x.schrank, n: 0 }; da.n += x.n; alle.set(x.schrank.id, da); }
  if (!alle.size) return;
  const mitUsv = [...alle.values()].some(({ schrank }) => schrankDaten(p, schrank).b.plaetze.some(q => q.id === 'uv'));
  const t = tabelle({ x: RAND, y: OBEN, b: INNEN, pt: 9, spalten: [{ name: 'Schrank' }, { name: 'Anzahl', b: 20, r: true }, { name: 'Bauart', b: 50 }, { name: 'B × H × T in mm', b: 42, r: true }, { name: 'Leistung', b: 24, r: true }, { name: 'Geräte', b: 24, r: true }, { name: 'Traglast', b: 30, r: true }],
    zeilen: [...alle.values()].map(({ schrank, n }) => { const d = schrankDaten(p, schrank); return [schrank.name, zahl(n), d.eintrag.name, `${zahl(d.masse.breite)} × ${zahl(d.masse.hoehe)} × ${zahl(d.masse.tiefe)}`, d.s.watt ? kwText(d.s.watt / 1000) : '–', d.s.kg ? kgText(d.s.kg) : '–', d.traglast ? kgText(d.traglast) : 'auf Anfrage']; }) });
  teilen(t, H - 6).forEach(q => seite('technik', 'Schränke', [q, ...(mitUsv ? [{ art: 'text', x: RAND, y: q.y + q.h + 2, b: INNEN, h: 5, absaetze: ['Leistung je Schrank samt den Verlusten eingebauter USV-Anlagen.'], pt: 8, leise: true }] : [])], {}));
}

function annahmenSeite({ p, liste, klima, kapitel, seite, H }) {
  const w = annahmenVon(p);
  const wert = x => (ANNAHMEN[x].einheit ? `${ganz(w[x])} ${ANNAHMEN[x].einheit}` : `${zahl(w[x] * 100)} %`);
  const zeigen = ['zuluft', 'auslastung', 'usvGrad', 'nebenKw', ...(w.wachstum ? ['wachstum'] : [])];
  const texte = [
    'Leistung, Gewicht und Luftmenge der IT-Geräte sind Richtwerte und keine Angaben der Hersteller. IT-Geräte gehören nicht zum Lieferumfang.',
    'Mengen und Maße sind aus der Planung gerechnet. Ein Aufmaß vor Ort geht vor.',
    'Leitungswege und Kaltwasserleitungen werden nach Aufmaß festgelegt.',
    ...(kapitel.has('klima') && liste.some(r => klima.get(r.id)) ? ['Die Temperaturen sind eine Simulation für die Planung. Sie ersetzt keine Abnahme.'] : []),
    ...(kapitel.has('strom') ? ['Schutz und Leitungen legt die Elektroplanung fest.'] : []),
  ];
  const t = tabelle({ x: RAND, y: OBEN, b: INNEN, pt: 9.5, spalten: [{ name: 'Annahme', b: 90 }, { name: 'Wert', b: 45, r: true }, { name: 'Herkunft' }], zeilen: zeigen.map(x => [ANNAHMEN[x].name, wert(x), { t: p.annahmen[x] === undefined ? ANNAHMEN[x].quelle : 'im Projekt festgelegt', leise: true }]) });
  void H;
  seite('annahmen', 'Annahmen', [t, { art: 'text', x: RAND, y: OBEN + t.h + 9, b: INNEN - 40, h: texte.length * 9, absaetze: texte, pt: 10, punkte: true }], {});
}
