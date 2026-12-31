/* =====================================================================
   Bereinigte Kopie für die Kundenansicht (läuft auf dem Server, planer/server/freigabe.js)
   ---------------------------------------------------------------------
   Grundsatz: Es wird nichts weggelassen, sondern alles neu aufgebaut. Jedes Feld, das nach außen geht, steht hier namentlich.
   Kommt im Datenmodell ein neues Feld dazu, bleibt es deshalb drinnen, bis es jemand hier einträgt.

   inhaltVon(projekt, { titel, zeigt, raeume }) → {
     format, titel, stand (Datum), zeigt,
     projekt   kleines Projekt für 3D und Grundriss oder null: neue Kennungen, neutrale Namen, ohne Kunde, Ort, Notizen, Preise, Annahmen
     raeume    [{ id, name, zahlen: [Zahl], szenen: [Szene], takt }]
     liste     Stückliste [{ titel, zeilen: [{ nummer, text, menge, einheit }] }] oder null, nie mit Preisen oder freien Positionen
   }
   zeigt = { raum3d, luft, grundriss, kennzahlen, stueckliste, namen, kommentare }; zeigtLaden() macht daraus Ja/Nein-Werte.
   ===================================================================== */
import { FORMAT, OBJEKTE, RAUM_W, laden } from '../modell.js';
import { alleProdukte, produkt } from '../produkte.js';
import { gliedern, stueckliste } from '../stueckliste.js';
import { ohneInternes } from '../moduldaten/angebot.js';
import { ARTEN } from '../moduldaten/zeigen.js';
import { zahlenVon } from './zahlen.js';
import { szenenVon } from './szenen.js';

export const INHALT_FORMAT = 1;
export const RAEUME_MAX = 12;
/** Was der Kunde sehen kann: [Kennung, Name, Vorgabe, Erklärung] */
export const ZEIGT = [
  ['raum3d', '3D-Ansicht und Präsentation', true, 'Der Raum zum Drehen und die Szenen der Präsentation. Eigene Überschriften und Texte der Szenen gehen mit, Vortragsnotizen nicht.'],
  ['luft', 'Luft und Temperatur', true, 'Die Strömung wird beim Kunden berechnet. Dafür gehen Leistung und Kühlung der Racks mit.'],
  ['grundriss', 'Grundriss', true, 'Der Plan von oben mit Maßen.'],
  ['kennzahlen', 'Kennzahlen', true, 'Racks, Leistung, Kühlung, Fläche und Effizienz.'],
  ['stueckliste', 'Stückliste ohne Preise', false, 'Artikel, Nummern und Mengen. Freie Positionen des Angebots fehlen.'],
  ['namen', 'Eigene Bezeichnungen', false, 'Namen von Räumen, Racks und Geräten sowie Texte im Plan. Sonst heißen sie „Raum 1“ und „Rack 1“.'],
  ['kommentare', 'Kommentare des Kunden', true, 'Der Kunde kann Fragen und Wünsche schreiben.'],
];
export const zeigtLaden = z => {
  const aus = Object.fromEntries(ZEIGT.map(([id]) => [id, z?.[id] === true]));
  if (!aus.raum3d) aus.luft = false;
  return aus;
};

/* ---------- Neue Kennungen ---------- */
function kennungen() {
  const je = new Map();
  const zaehler = {};
  return (vor, alt) => {
    const key = `${vor}|${alt}`;
    if (!je.has(key)) {
      zaehler[vor] = (zaehler[vor] || 0) + 1;
      je.set(key, `${vor}${zaehler[vor]}`);
    }
    return je.get(key);
  };
}

/** Nur Merkmale, die das Produkt kennt, und nur Werte, die es anbietet. Freitext wie Gravuren bleibt drinnen */
function werteVon(id, werte) {
  const aus = {};
  for (const c of produkt(id)?.characteristics || []) {
    const v = werte[c.id];
    if (v === undefined) continue;
    if (Array.isArray(c.values) && c.values.some(x => String(x.id) === String(v))) aus[c.id] = String(v);
    else if (c.type === 'quantity' && Number.isFinite(Number(v))) aus[c.id] = Number(v);
  }
  return aus;
}

/* ---------- Bausteine ---------- */
const einbauVon = (e, neu, namen) => ({
  id: neu('e', e.id),
  he: e.he,
  geraet: e.geraet,
  name: namen ? e.name : '',
  ...(e.watt != null ? { watt: e.watt } : {}),
  ...(e.kg != null ? { kg: e.kg } : {}),
});
const geraetVon = (g, i, namen) => ({
  id: g.id,
  name: namen ? g.name : `Gerät ${i + 1}`,
  he: g.he,
  tiefe: g.tiefe,
  kg: g.kg,
  watt: g.watt,
  ...(g.wattMax != null ? { wattMax: g.wattMax } : {}),
  netzteile: g.netzteile,
  stecker: g.stecker,
  gruppe: 'Eigene Geräte',
  luft: g.luft,
  farbe: g.farbe,
  front: g.front,
});
function objektVon(o, neu, namen) {
  if (o.art === 'text' && !namen) return null;
  return {
    id: neu('o', o.id),
    art: o.art,
    x: o.x,
    z: o.z,
    dreh: o.dreh,
    name: namen ? o.name : '',
    ...Object.fromEntries(Object.keys(OBJEKTE[o.art].felder).map(k => [k, o[k]])),
    ...(o.y != null ? { y: o.y } : {}),
    ...(o.art === 'schrank' ? { schrank: neu('s', o.schrank) } : {}),
    ...(o.art === 'produkt' ? { produkt: o.produkt, werte: werteVon(o.produkt, o.werte) } : {}),
    ...(o.art === 'text' ? { text: o.text } : {}),
  };
}
const szeneVon = (s, neu, objekte) => ({
  id: neu('u', s.id),
  art: s.art,
  aus: s.aus,
  titel: s.titel,
  text: s.text,
  zahlen: s.zahlen ? [...s.zahlen] : null,
  // Ein frei stehendes Rack ist ein Objekt, kein Platz in einer Reihe
  platz: s.platz ? neu(objekte.has(s.platz) ? 'o' : 't', s.platz) : '',
  kamera: s.kamera ? { von: [...s.kamera.von], nach: [...s.kamera.nach], fov: s.kamera.fov } : null,
  notiz: '',
});
const raumKopie = (r, i, n, neu, namen) => ({
  id: neu('r', r.id),
  name: namen ? r.name : n > 1 ? `Raum ${i + 1}` : 'Ihr Serverraum',
  notiz: '',
  imAngebot: true,
  varianteVon: null,
  breite: r.breite,
  tiefe: r.tiefe,
  hoehe: r.hoehe,
  doppelboden: r.doppelboden,
  w: Object.fromEntries(Object.keys(RAUM_W).map(k => [k, r.w[k]])),
  reihen: r.reihen.map(q => ({
    id: neu('q', q.id),
    x: q.x,
    z: q.z,
    r: q.r,
    plaetze: q.plaetze.map(t => ({ id: neu('t', t.id), typ: t.typ === 'K' || t.typ === 'L' ? t.typ : neu('s', t.typ), name: namen ? t.name : '' })),
  })),
  objekte: r.objekte.map(o => objektVon(o, neu, namen)).filter(Boolean),
  klima: {
    klasse: r.klima.klasse,
    luefter: r.klima.luefter,
    geraete: r.klima.geraete.map((g, k) => ({ id: neu('g', g.id), name: namen ? g.name : `Umluftgerät ${k + 1}`, x: g.x, z: g.z, dreh: g.dreh, kw: g.kw, m3h: g.m3h })),
    faelle: [],
  },
  zeigen: { szenen: r.zeigen.szenen ? r.zeigen.szenen.map(s => szeneVon(s, neu, new Set(r.objekte.map(o => o.id)))) : null, takt: r.zeigen.takt },
});

/** Projekt aus erlaubten Feldern. Noch mit Leistung und Bestückung, abspecken() nimmt weg, was nicht gezeigt wird */
function kopie(p, raeume, { titel, namen }) {
  const neu = kennungen();
  const benutzt = new Set(raeume.flatMap(r => [...r.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...r.objekte.filter(o => o.art === 'schrank').map(o => o.schrank)]));
  const schraenke = p.schraenke.filter(s => benutzt.has(s.id));
  const geraete = new Set(schraenke.flatMap(s => s.bestueckung.map(e => e.geraet)));
  // Zuerst die Schränke, damit „Rack 1“ und die Kennungen in derselben Reihenfolge stehen
  schraenke.forEach(s => neu('s', s.id));
  // laden() ergänzt die Vorgaben der übrigen Module und verwirft alles Unbekannte
  return laden({
    format: FORMAT,
    id: 'ansicht',
    name: titel,
    annahmen: p.annahmen.zuluft != null ? { zuluft: p.annahmen.zuluft } : {},
    schraenke: schraenke.map((s, i) => ({
      id: neu('s', s.id),
      name: namen ? s.name : `Rack ${i + 1}`,
      produkt: s.produkt,
      farbe: s.farbe,
      werte: werteVon(s.produkt, s.werte),
      bestueckung: s.bestueckung.map(e => einbauVon(e, neu, namen)),
      auto: { pdu: s.auto.pdu, blenden: s.auto.blenden },
      notiz: '',
    })),
    geraete: p.geraete.filter(g => geraete.has(g.id)).map((g, i) => geraetVon(g, i, namen)),
    raeume: raeume.map((r, i) => raumKopie(r, i, raeume.length, neu, namen)),
  });
}

/** Was wirklich hinausgeht: ohne die Vorgaben anderer Module, die laden() ergänzt hat (die Kundenansicht lädt selbst noch einmal).
    Leistung und Gewicht gehen nur mit, wenn der Kunde Luft oder Kennzahlen sieht; Bestückung nur mit der 3D-Ansicht */
function abspecken(k, zeigt) {
  const werte = zeigt.luft || zeigt.kennzahlen;
  return {
    format: k.format,
    id: k.id,
    name: k.name,
    annahmen: zeigt.luft ? k.annahmen : {},
    schraenke: k.schraenke.map(s => ({ ...s, bestueckung: !zeigt.raum3d ? [] : werte ? s.bestueckung : s.bestueckung.map(({ watt: _w, kg: _k, ...e }) => e) })),
    geraete: !zeigt.raum3d ? [] : werte ? k.geraete : k.geraete.map(({ wattMax: _m, ...g }) => ({ ...g, kg: 0, watt: 0 })),
    raeume: k.raeume.map(r => ({
      id: r.id,
      name: r.name,
      breite: r.breite,
      tiefe: r.tiefe,
      hoehe: r.hoehe,
      doppelboden: r.doppelboden,
      w: r.w,
      reihen: r.reihen,
      objekte: r.objekte,
      klima: zeigt.luft ? r.klima : { ...r.klima, geraete: r.klima.geraete.map(g => ({ ...g, kw: 1, m3h: 500 })) },
      // Die fertigen Szenen stehen in inhalt.raeume
      zeigen: { szenen: null, takt: r.zeigen.takt },
    })),
  };
}

/** Szenen, die zur Auswahl passen */
const artenVon = zeigt => new Set(ARTEN.filter(a => (a !== 'luft' || zeigt.luft) && (a !== 'zahlen' || zeigt.kennzahlen) && (a !== 'grundriss' || zeigt.grundriss)));
const zahlKopie = z => ({ id: z.id, name: z.name, wert: z.wert, einheit: z.einheit, stellen: z.stellen, hilfe: z.hilfe });

export function inhaltVon(original, { titel, zeigt: wahl, raeume: ids = null }) {
  // Doppelt gesichert: eigene Kosten sind schon weg, bevor die Kopie aus erlaubten Feldern entsteht
  const p = ohneInternes(original);
  const zeigt = zeigtLaden(wahl);
  const raeume = p.raeume.filter(r => !ids || ids.includes(r.id)).slice(0, RAEUME_MAX);
  const voll = kopie(p, raeume, { titel, namen: zeigt.namen });
  const arten = artenVon(zeigt);
  return {
    format: INHALT_FORMAT,
    titel,
    stand: new Date().toISOString(),
    zeigt,
    projekt: zeigt.raum3d || zeigt.grundriss ? abspecken(voll, zeigt) : null,
    raeume: voll.raeume.map((r, i) => ({
      id: r.id,
      name: r.name,
      // Zahlen aus der echten Planung: Effizienz hängt an Annahmen, die selbst nicht mitgehen
      zahlen: zeigt.kennzahlen ? zahlenVon(p, raeume[i]).map(zahlKopie) : [],
      szenen: zeigt.raum3d
        ? szenenVon(voll, r, { zahlen: zeigt.kennzahlen, arten }).map(s => ({
          id: s.id,
          art: s.art,
          titel: s.titel,
          text: s.text,
          // Raumwerte wie oben aus der echten Planung, Werte eines einzelnen Racks hängen nicht an Annahmen
          zahlen: s.zahlen.map(z => zahlKopie((s.art !== 'schrank' && zahlenVon(p, raeume[i]).find(x => x.id === z.id)) || z)),
          platz: s.platz,
          kamera: s.kamera,
        }))
        : [],
      takt: r.zeigen.takt,
    })),
    liste: zeigt.stueckliste ? listeVon(voll) : null,
  };
}

/** Stückliste aus der bereinigten Kopie: Texte und Nummern stammen damit nur aus den Produkten */
function listeVon(voll) {
  if (!alleProdukte().length) return [];
  return gliedern(voll, stueckliste(voll).posten, 'gruppe').map(g => ({
    titel: g.titel,
    zeilen: g.zeilen.map(z => ({ nummer: z.sap || '', text: z.text, menge: z.menge, einheit: z.einheit })),
  }));
}
