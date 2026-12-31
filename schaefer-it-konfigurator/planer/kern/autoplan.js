/* =====================================================================
   Automatische Planung: aus wenigen Angaben ein fertiger Raum, ohne KI
   ---------------------------------------------------------------------
   vorschlaege(projekt, angaben, o)  → { liste: [Vorschlag], kw, racks, passt, hinweis }   die besten zwei bis drei, der erste ist die Empfehlung
     Vorschlag = { id, name, aufbau, kuehlung, projekt, raum, zahlen, vorteile, nachteile, notizen }   projekt = eigener Stand mit diesem Raum und seinen Schränken
     o = { zahl: 3, schnell: nur die Empfehlung, preis: (projekt) → € oder null }
   planen(projekt, angaben)          → { projekt, raum: Kennung, schritte: [Text], vorschlag }   setzt die Empfehlung in ein bestehendes Projekt ein
   uebernehmen(projekt, vorschlag)   → { projekt, raum: Kennung }
   gesamt(vorschlag)                 → zahlen über alle gleichen Räume, wenn die Leistung auf mehrere verteilt ist
   verbessern(projekt, raum)         → [{ id, titel, text, gewinn, befehle: [{ name, args }], nachher }]   (autoplan/verbessern.js)
   Angaben und Stufen: autoplan/angaben.js. Gerechnet wird mit denselben Funktionen wie in Prüfung, Klima und Strom.

   Ablauf: Entwürfe (Richtung, Gassen, Kühlerart, Schrankgröße) → Raum bauen, Kühler nach Klimaschätzung (bauen.js) → nachbessern, prüfen, Rang (bewerten.js)
   → der beste, dazu Entwürfe, die in einer Sache klar besser sind.
   ===================================================================== */
import { DICHTEN, angabenLesen } from './autoplan/angaben.js';
import { bauen } from './autoplan/bauen.js';
import { aufbauText, gruende, kuehlungText, nachbessern, phasenVerteilen, rang, zahlenVon } from './autoplan/bewerten.js';
import { racksFuer } from './autoplan/schraenke.js';
import { neueId } from './modell.js';

export { DICHTEN, VERFUEGBARKEIT, WACHSTUM, angabenLesen } from './autoplan/angaben.js';
export { verbessern } from './autoplan/verbessern.js';

const GROSS = 100;          // ab so vielen Schränken weniger Entwürfe rechnen
const HOCH = 2506;          // so hoch muss ein Raum sein, damit ein 2.200 mm hohes Rack aufgerichtet werden kann (regeln/einbringung.js)
const GANG = 1200;
/** Größte IT-Last je Raum: darüber reicht der größte übliche Nennstrom einer Verteilung nicht mehr (strom/werte.js NENNSTROEME) */
export const RAUM_MAX_KW = 650;

/** Ein Entwurf, der an einer ungewöhnlichen Raumform scheitert, darf den Rest nicht aufhalten */
function bauenSicher(a, e) {
  try {
    return bauen(a, e);
  } catch (fehler) {
    if (globalThis.process?.env?.LAUT) console.error(fehler);
    return null;
  }
}

/** Größe und Kühlerart: Bauweisen, die in Frage kommen */
function bauweisen(a, racks) {
  const aus = [];
  if (a.kaltwasser !== 'nein') aus.push({ kuehlerart: 'enterprise', hoehe: '2000', tiefe: '1200' });
  if (a.kaltwasser !== 'ja') aus.push({ kuehlerart: 'dx', hoehe: '2000', tiefe: '1200' });
  if (a.kaltwasser !== 'nein' && a.hoehe >= HOCH && racks >= 6) aus.push({ kuehlerart: 'hpc', hoehe: '2200', tiefe: '1200' });
  return aus.map(b => ({ ...b, gang: GANG }));
}

/** Kleinste Zahl von Gassen, bei der alles passt, und bei Bedarf eine mehr */
function gassenEntwuerfe(a, basis, rechne, hoechstens) {
  const tief = 2 * Number(basis.tiefe) + basis.gang;
  const quer = basis.achse === 'x' ? a.tiefe : a.breite;
  const max = a.fest ? Math.floor((quer - 900) / (tief + 900)) : 12;
  const bloecke = !a.fest && basis.racks >= GROSS ? [1, 2] : [1];
  let zahl = 0;
  for (let gassen = a.fest ? 1 : Math.max(1, Math.ceil(basis.racks / 44)); gassen <= max && zahl < hoechstens; gassen++) {
    if (bloecke.filter(n => rechne({ ...basis, form: 'gasse', gassen, bloecke: n })).length) zahl++;
  }
}

/** Alle Entwürfe, in die jeder Schrank hineinpasst. deckung = größter Anteil der Schränke, der sonst Platz fände */
function entwuerfe(a, racks, dichte, { sparsam = false, enger = false } = {}) {
  const liste = [];
  let deckung = 0;
  const rechne = e => {
    const r = bauenSicher(a, e);
    if (r?.zuKlein !== undefined) deckung = Math.max(deckung, r.zuKlein);
    else if (r) liste.push(r);
    return Boolean(r?.raum);
  };
  const achsen = a.fest ? (a.breite >= a.tiefe ? ['x', 'z'] : ['z', 'x']) : ['x'];
  let weisen = bauweisen(a, racks);
  if (enger) {
    const tiefeNoetig = dichte === 'ki' || dichte === 'fluessig';
    weisen = weisen.filter(b => b.kuehlerart !== 'hpc').flatMap(b => (tiefeNoetig ? [b] : [{ ...b, tiefe: '1000' }, { ...b, breite: 600 }])).map(b => ({ ...b, gang: 1000, eng: true }));
  }
  if (sparsam) weisen = weisen.slice(0, 1);
  const kw = a.kw ?? racks * DICHTEN[dichte].kw;
  if (!enger && kw <= 30 && (a.racks ?? 1) <= 4 && dichte !== 'ki' && dichte !== 'fluessig' && a.kaltwasser !== 'nein') achsen.forEach(achse => rechne({ form: 'edge', achse, racks }));
  for (const b of weisen) {
    for (const achse of achsen) {
      const basis = { ...b, achse, racks, dichte };
      if (racks >= 3) gassenEntwuerfe(a, basis, rechne, sparsam || racks >= 50 ? 1 : 2);
      if (racks <= 14) rechne({ ...basis, form: 'reihe', gassen: 1 });
    }
  }
  return { liste, deckung };
}

/** Wie stark sich zwei Vorschläge unterscheiden: gleicher Aufbau zählt nicht als Alternative */
const muster = r => (r.edge ? 'edge' : `${r.entwurf.form}|${r.raum.w.kuehlerart}|${r.zahlen.gaenge}|${r.entwurf.dichte}|${Boolean(r.wachsen)}`);

/** Rollen für die Alternativen: name und was sie besser machen muss als die Empfehlung. zahl = so viele Entwürfe genau rechnen, der beste zählt */
const ROLLEN = [
  { id: 'fertig', name: 'Fertiges System', gilt: r => Boolean(r.edge) },
  { id: 'reihen', name: 'Eigene Schränke', zahl: 2, gilt: (r, e) => !r.edge && Boolean(e.edge) },
  { id: 'kaeltemittel', name: 'Ohne Kaltwasser', gilt: (r, e) => !r.edge && !r.wachsen && r.raum.w.kuehlerart === 'dx' && (e.edge || e.raum.w.kuehlerart !== 'dx') },
  { id: 'kaltwasser', name: 'Mit Kaltwasser', gilt: (r, e) => !r.edge && !r.wachsen && r.raum.w.kuehlerart !== 'dx' && !e.edge && e.raum.w.kuehlerart === 'dx' },
  { id: 'wachsen', name: 'Platz zum Wachsen', gilt: r => Boolean(r.wachsen) },
  { id: 'wenig', name: 'Weniger Kühler', gilt: (r, e) => !r.edge && !e.edge && r.zahlen.kuehler < e.zahlen.kuehler },
  { id: 'kaltgang', name: 'Mit Kaltgang', gilt: (r, e) => r.zahlen.gaenge > 0 && !e.zahlen.gaenge },
  { id: 'klein', name: 'Kleinerer Raum', gilt: (r, e) => r.zahlen.flaeche < e.zahlen.flaeche * 0.94 },
  { id: 'aufteilung', name: 'Andere Aufteilung', gilt: (r, e) => r.zahlen.gaenge !== e.zahlen.gaenge },
];

const KEIN_PLATZ = 'In diesen Raum passt keine Planung. Eine Reihe braucht vorn 1.000 mm und hinten 900 mm Platz. Mit den Schränken sind das etwa 3 m Tiefe ohne Säulen.';

export function vorschlaege(projekt, eingabe = {}, o = {}) {
  let v = null;
  // Viel Kaltwasser braucht dicke Rohre, die in keinen Doppelboden passen. Dann hilft ein Raum mehr
  for (let mehr = 0; mehr <= 4; mehr++) {
    v = rechnen(eingabe, o, mehr);
    if (v) return v;
  }
  return { liste: [], kw: null, racks: null, raeume: 1, passt: false, hinweis: KEIN_PLATZ };
}

const VIEL_KW = 300;
/** null = in dieser Aufteilung auf Räume geht es nicht ohne Warnung, mit einem Raum mehr vielleicht */
function rechnen(eingabe, { zahl = 3, schnell = false, preis = null }, mehrRaeume) {
  const ganzes = angabenLesen(eingabe);
  const alleRacks = ganzes.racks ?? racksFuer(ganzes.kw, ganzes.dichte);
  // Eine Stromverteilung trägt nur eine begrenzte Last. Größere Leistungen kommen in mehrere gleiche Räume
  const kwAlle = ganzes.kw ?? alleRacks * DICHTEN[ganzes.dichte].kw;
  const raeume = Math.max(1, Math.ceil(kwAlle / RAUM_MAX_KW - 1e-9)) + mehrRaeume;
  const a = raeume > 1 ? { ...ganzes, kw: ganzes.kw && ganzes.kw / raeume, racks: ganzes.racks && Math.ceil(ganzes.racks / raeume) } : ganzes;
  const racks = raeume > 1 ? Math.ceil(alleRacks / raeume) : alleRacks;

  const sauber = r => r.zahlen.ampel.art === 'ok';
  const kosten = r => rang(r.zahlen, r.angaben, preis ? preis(r.projekt) : null);
  const genau = r => {
    if (!r.genau) {
      const q = nachbessern(r.angaben, r);
      r.genau = { ...q, zahlen: zahlenVon(q) };
      r.genau.rang = kosten(r.genau);
    }
    return r.genau;
  };
  /** Ein Versuch: alle Entwürfe grob ordnen, die besten genau prüfen. Es zählt nur, was ohne Fehler und Warnung durch die Prüfung kommt */
  const versuch = (b, n, dichte, wahl, mehr = {}) => {
    const e = entwuerfe(b, n, dichte, { sparsam: schnell, ...wahl });
    const l = e.liste.map(r => ({ ...r, ...mehr, angaben: b, zahlen: zahlenVon(r, false) }));
    l.forEach(r => { r.rang = kosten(r); });
    l.sort((x, y) => x.rang - y.rang);
    let beste = null;
    for (let i = 0; i < Math.min(l.length, 6) && (i < 2 || !beste); i++) {
      const g = genau(l[i]);
      if (sauber(g) && (!beste || g.rang < beste.rang)) beste = g;
    }
    return { liste: l, beste, deckung: e.deckung };
  };

  const kwJetzt = kwAlle / raeume;
  let v = versuch(a, racks, a.dichte);
  let deckung = v.deckung;
  if (!v.beste && v.liste.length && kwJetzt > VIEL_KW && mehrRaeume < 4) return null;
  // Passt nicht alles: flachere oder schmalere Schränke und ein schmalerer Gang, dann dichter gepackte Schränke
  if (!v.beste) {
    v = versuch(a, racks, a.dichte, { enger: true });
    deckung = Math.max(deckung, v.deckung);
  }
  if (!v.beste && a.kw && (a.dichte === 'leicht' || a.dichte === 'normal')) {
    for (const dichte of a.dichte === 'leicht' ? ['normal', 'hoch'] : ['hoch']) {
      const weniger = racksFuer(a.kw, dichte);
      if (v.beste || weniger >= racks) continue;
      const dichter = { ...a, dichte };
      v = versuch(dichter, weniger, dichte, {}, { dichter: true });
      if (!v.beste) v = versuch(dichter, weniger, dichte, { enger: true }, { dichter: true });
    }
  }
  // Der Raum ist zu klein: so viel planen, wie sicher hineinpasst
  let fehlt = 0;
  if (!v.beste && a.fest) {
    let vorher = racks;
    for (const f of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0]) {
      const n = Math.max(1, Math.floor(racks * Math.min(0.95, deckung || 0.6) * f));
      if (n >= vorher) continue;
      vorher = n;
      const teil = { ...a, kw: a.kw && a.kw * n / racks, racks: a.racks && n };
      v = versuch(teil, n, a.dichte);
      if (!v.beste) v = versuch(teil, n, a.dichte, { enger: true });
      if (v.beste) {
        fehlt = racks - n;
        break;
      }
    }
  }
  const { beste, liste: l } = v;
  if (!beste) return { liste: [], kw: ganzes.kw, racks: alleRacks, raeume, passt: false, hinweis: KEIN_PLATZ };

  const gewaehlt = [{ ...beste, name: 'Empfehlung', rolle: 'empfehlung' }];
  if (!schnell && zahl > 1) {
    const kandidaten = [...l];
    if (!beste.edge) {
      const r = bauenSicher(beste.angaben, { ...beste.entwurf, zusatz: Math.max(2, Math.ceil(beste.entwurf.racks / 4)) });
      if (r?.raum && r.spaeter >= beste.spaeter + 2) {
        const w = { ...r, wachsen: true, dichter: beste.dichter, angaben: beste.angaben, zahlen: zahlenVon(r, false) };
        kandidaten.push({ ...w, rang: kosten(w) });
      }
    }
    for (const rolle of ROLLEN) {
      if (gewaehlt.length >= zahl) break;
      const da = new Set(gewaehlt.map(muster));
      const passend = [];
      for (const x of kandidaten) {
        if (passend.length >= (rolle.zahl || 1)) break;
        if (!da.has(muster(x)) && x.rang < beste.rang * 1.5 + 10 && rolle.gilt(x, beste) && sauber(genau(x))) passend.push(genau(x));
      }
      const r = passend.sort((x, y) => x.rang - y.rang)[0];
      if (r) gewaehlt.push({ ...r, name: rolle.name, rolle: rolle.id });
    }
  }
  // Gleichmäßige Phasen nur, wenn die Prüfung danach noch sauber ist: andere Ströme heißt andere Kabel
  const ausgeglichen = r => {
    const p = phasenVerteilen(r);
    if (p === r) return r;
    const zahlen = zahlenVon(p);
    return sauber({ zahlen }) ? { ...p, zahlen } : r;
  };
  const liste = gewaehlt.map(ausgeglichen).map((r, nr) => {
    const andere = gewaehlt.filter((o, i) => i !== nr).map(o => ({ zahlen: o.zahlen, kuehlerart: o.edge ? null : o.raum.w.kuehlerart }));
    const notizen = [...r.notizen];
    if (r.dichter) notizen.push('Damit alles passt, stecken die Server in weniger, dichter gepackten Schränken.');
    return {
      id: r.rolle, name: r.name, aufbau: (!ganzes.fest && raeume > 1 ? 'Je Raum: ' : '') + aufbauText(r, r.zahlen), kuehlung: kuehlungText(r), projekt: r.projekt, raum: r.raum, raeume: ganzes.fest ? 1 : raeume,
      zahlen: r.zahlen, rang: r.rang, entwurf: r.entwurf, ...gruende(r, r.zahlen, andere), notizen,
    };
  });
  let hinweis = '';
  if (fehlt) hinweis = `Der Raum ist zu klein für alles. Geplant ist, was sicher hineinpasst: ${beste.zahlen.kw.toLocaleString('de-DE', { maximumFractionDigits: 0 })} von ${kwAlle.toLocaleString('de-DE', { maximumFractionDigits: 0 })} kW.`;
  else if (raeume > 1) hinweis = ganzes.fest ? `Für die ganze Leistung sind ${raeume} solche Räume nötig, jeder mit eigener Stromverteilung. Geplant ist einer.` : `Für diese Leistung sind ${raeume} gleiche Räume geplant, jeder mit eigener Stromverteilung.`;
  return { liste, kw: ganzes.kw, racks: alleRacks, raeume, passt: !fehlt && !(ganzes.fest && raeume > 1), hinweis };
}

const JE_RAUM = ['racks', 'itRacks', 'spaeter', 'usvRacks', 'kw', 'waerme', 'kuehler', 'kuehlung', 'usvKw', 'flaeche', 'heFrei', 'kuehlerWatt', 'kuehlungJahr'];
/** Zahlen eines Vorschlags über alle seine gleichen Räume */
export function gesamt(v) {
  if (v.raeume === 1) return v.zahlen;
  return { ...v.zahlen, ...Object.fromEntries(JE_RAUM.map(k => [k, v.zahlen[k] === null ? null : v.zahlen[k] * v.raeume])) };
}

/** Raum und Schränke eines Vorschlags in ein Projekt einsetzen */
export function uebernehmen(projekt, vorschlag, name = '') {
  const schraenke = [...projekt.schraenke];
  const neu = new Map();
  const inhalt = s => JSON.stringify([s.name, s.produkt, s.werte, s.bestueckung.map(e => [e.he, e.geraet, e.watt])]);
  for (const s of vorschlag.projekt.schraenke) {
    const gleich = projekt.schraenke.find(x => inhalt(x) === inhalt(s));
    const id = gleich ? gleich.id : projekt.schraenke.some(x => x.id === s.id) ? neueId('s') : s.id;
    if (!gleich) schraenke.push({ ...s, id });
    neu.set(s.id, id);
  }
  const alt = vorschlag.raum;
  const raeume = Array.from({ length: vorschlag.raeume || 1 }, (_, i) => ({
    ...alt, id: neueId('r'), name: (name || alt.name) + (vorschlag.raeume > 1 ? ` ${i + 1}` : ''),
    reihen: alt.reihen.map(q => ({ ...q, id: neueId('q'), plaetze: q.plaetze.map(t => ({ ...t, id: neueId('t'), typ: neu.get(t.typ) || t.typ })) })),
    objekte: alt.objekte.map(o => ({ ...o, id: neueId('o'), ...(o.schrank ? { schrank: neu.get(o.schrank) || o.schrank } : {}) })),
  }));
  return { projekt: { ...projekt, schraenke, raeume: [...projekt.raeume, ...raeume] }, raum: raeume[0].id };
}

export function planen(projekt, angaben = {}) {
  const v = vorschlaege(projekt, angaben, { zahl: 1 });
  const beste = v.liste[0];
  if (!beste) throw new Error(v.hinweis);
  const r = uebernehmen(projekt, beste, angaben.name || '');
  return { projekt: r.projekt, raum: r.raum, vorschlag: beste, schritte: [beste.aufbau, `Kühlung: ${beste.kuehlung}`, ...beste.notizen, ...(v.hinweis ? [v.hinweis] : [])] };
}
