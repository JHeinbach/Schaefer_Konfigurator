/* =====================================================================
   Kleiderspind KL26 – Innenausstattung und Sonderausführung je Abteil: alles, was den Spind selbst verändert (in 3D)
   ---------------------------------------------------------------------
   Daten und Regeln ohne Oberfläche und ohne 3D; genutzt von aufbau.js, innenausstattung.js (Schritt „Sonderwunsch“),
   bausatz.js und piktogramme.js. Gespeichert wird die Ausführung als Kurzform (Abschnitt 4) in der Angabe „_innen“.
     { abteile: [{ tuer: 'eine' | 'zwei', breite: 0 | 300 | 400, teile: [{ art: 'boden' | 'stange', h }], wand: null | { von, bis },
                   farben: [RAL | ''] }], dach: boolean, schloss: '' | SCHLOESSER, wunsch: Text }
   h, von, bis = Höhe über dem Innenboden in mm (Teilmitte). Fachböden hängen nur in den 13 Einhängeschlitzen der Seiten- und
   Mittelwände (RASTER, aus dem CAD vermessen); eine Kleiderstange hängt immer unter einem Boden (Halter im selben Schlitz)
   oder unter dem Deckel. Bei zwei Türen liegt ein fester Trennboden auf Höhe der Türteilung. wand = C+P „Trennwand
   transluzent“ (1210 mm) zum Einhängen an der obersten Kleiderstange. farben = Farbe je Tür von unten ('' = wie gewählt),
   dach = Schrägdach. Auf Anfrage: 1–6 Abteile, Breite je Abteil, andere Schlossart, freie Wünsche für den Vertrieb.
   Inhalt
     1. Maße und Produktgruppen  2. Standard (je Produktgruppe)  3. Bereinigen und Bearbeiten  4. Kurzform für Adresse, Merkliste und Warenkorb
     5. Hinweise  6. Klartext für Anfrage und Vertrieb
   Produktgruppen (Typenübersicht KL26): KL26 und KL26-G mit Hutboden und Kleiderstange je Abteil (G: zwei Fächer übereinander);
   KL26-SW, -W4FB, -W8FB bestehen aus Doppel-Abteilen (2 × 300 mm, Türen gegenläufig): SW links und rechts Hutboden und
   Kleiderstange (Straßen- und Arbeitskleidung), W4FB links Hutboden und Kleiderstange, rechts 4 Fachböden, W8FB beidseitig 4 Fachböden.
   ===================================================================== */
import { COLORS } from 'konfigurator/farben';

/* 1. Maße in mm über dem Innenboden (Bodenblech oben 69,8 mm über Korpusunterkante) */
export const INNEN = {
  boden: 69.8,          // Korpusunterkante → Innenboden
  hoehe: 1627,          // lichte Höhe bis unter den Deckel
  dicke: 25,            // Fachboden
  hutboden: 1369,       // Standard: Hutboden (Mitte)
  stange: 1302,         // Standard: Kleiderstange darunter (Mitte)
  trenn: 813,           // Trennboden bei zwei Türen (Mitte)
  stangeUnten: 746, stangeOben: 1602,   // Standard zwei Fächer
  stangeAbstand: 55,    // Kleiderstange so weit unter der Unterkante des Bodens darüber (wie im CAD)
  stangeUnter: 67,      // Stangenmitte unter Bodenmitte (CAD: Hutboden 1369 → Stange 1302; unter dem Deckel 1602)
  // min/max: erlaubte Höhe eines Teils über dem Innenboden in mm. abteileMin/Max: 1–6 Abteile bei Sonderausführung.
  // wunschMax: freier Wunschtext höchstens 400 Zeichen (in der Adresse URI-kodiert, daher bis 1600 Zeichen in KURZ unten).
  min: 80, max: 1600,
  abteileMin: 1, abteileMax: 6, wunschMax: 400,
};
// Abteilbreiten in mm, die die Sonderausführung je Abteil erlaubt
const BREITEN = [300, 400];
export const SCHLOESSER = { zylinder: 'Zylinderschloss', vorhaenge: 'Vorhängeschloss-Überfalle', zahlen: 'Zahlenschloss', pfand: 'Münzpfandschloss', elektronik: 'Elektronikschloss (RFID)' };
const SCHLOSS_KURZ = { zylinder: 'z', vorhaenge: 'v', zahlen: 'c', pfand: 'p', elektronik: 'e' };
// Anzahl Abteile auf 1–6 begrenzen; ungültig → 3
const abteileZahl = n => Math.min(INNEN.abteileMax, Math.max(INNEN.abteileMin, Math.round(Number(n)) || 3));
/** Einhängeschlitze (Bodenmitte über dem Innenboden): CAD „KL Mittelwand BA26“, 13 Schlitze 13 mm hoch vorn und hinten;
    der Fachboden liegt 1,5 mm über der Schlitzmitte (Hutboden im CAD: 1369). Dazwischen geht kein Boden. */
export const RASTER = [197, 253, 308, 392, 532, 643, 811, 978, 1090, 1229, 1313, 1369, 1424];
const ARTEN = { boden: 'Fachboden', stange: 'Kleiderstange' };
/** 4 Fachböden (W4FB, W8FB): der oberste fluchtet mit dem Hutboden (Schlitz 1369) wie bei Schäfer Shop „Select“ (Foto 137015B:
    oberster Fachboden auf Hutbodenhöhe) und in der Skizze der Typenübersicht; die übrigen drei in den Schlitzen 308/643/978 →
    fünf Fächer mit 296 / 310 / 310 / 366 / 246 mm lichter Höhe */
const VIER_FACHBOEDEN = [308, 643, 978, INNEN.hutboden];
/** Produktgruppen mit Doppel-Abteilen (je zwei Abteile à 300 mm gehören zusammen, Türen gegenläufig) */
const DOPPEL = ['kl26-sw', 'kl26-w4fb', 'kl26-w8fb'];
// Produktgruppe mit Doppel-Abteilen?
export const istDoppel = gruppe => DOPPEL.includes(String(gruppe || ''));
/** Einteilung von Abteil i in der Produktgruppe: 'garderobe' (Hutboden und Kleiderstange) oder 'faecher' (4 Fachböden) */
export const abteilArt = (gruppe, i) => (gruppe === 'kl26-w8fb' || (gruppe === 'kl26-w4fb' && i % 2 === 1) ? 'faecher' : 'garderobe');
/** Bandseite der Tür von Abteil i: Doppel-Abteile gegenläufig (links Band links, rechts Band rechts); null = wie im CAD */
export const bandSeite = (gruppe, i) => (istDoppel(gruppe) ? (i % 2 === 0 ? 'links' : 'rechts') : null);
/** Öffnungswinkel (Grad) der Tür von Abteil i bei n Abteilen: 100° (Hersteller 100–110°); hängen zwei gegenläufige Türen an
    derselben Mittelwand (Doppel-Abteile 4/1: Tür 2 und 3), höchstens 90° – sonst schwenken ihre freien Kanten ineinander.
    CAD-Tür: Band rechts. @param {string} gruppe @param {number} i @param {number} n */
export function tuerWinkel(gruppe, i, n) {
  const band = k => bandSeite(gruppe, k) || 'rechts';
  const begrenzt = (band(i) === 'rechts' && i + 1 < n && band(i + 1) === 'links') || (band(i) === 'links' && i > 0 && band(i - 1) === 'rechts');
  return begrenzt ? 90 : 100;
}
const ART_KURZ = { boden: 'b', stange: 's' };
// Ist das Teil ein Fachboden (sonst Kleiderstange)?
const istBoden = art => art === 'boden';
/** Trennwand transluzent (C+P): 1210 mm hoch, hängt an der Kleiderstange */
const TRENNWAND_H = 1210;
// Höchstens 5 frei gesetzte Fachböden je Abteil (innenausstattung.js sperrt dann „Boden dazu“)
export const GRENZE_BOEDEN = 5;
const TUEREN = { eine: 'Eine Tür', zwei: 'Zwei Türen' };
// RAL-Nummer → „Name (RAL 1234)“
export const farbName = c => (COLORS[c] ? `${COLORS[c].name} (RAL ${c})` : `RAL ${c}`);
// Zahl oder NaN
const zahl = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
// Auf r mm runden (Standard 5 mm)
const runden = (v, r = 5) => Math.round(v / r) * r;
/** Wählbare Türfarben (RAL), von aufbau.js aus produkt.json übernommen. Andere Farben gibt es nicht: In älteren Links und Warenkörben
    werden frühere Sonderfarben zu „wie gewählt“. */
let tuerfarben = [];
// Wählbare Türfarben setzen (aus produkt.json, durch aufbau.js)
export const tuerfarbenFestlegen = l => { tuerfarben = l.map(String); };
// Gültige Türfarbe oder '' (= wie gewählt)
const farbe = v => { const c = String(v ?? '').replace(/^RAL\s*/i, '').trim(); return tuerfarben.includes(c) ? c : ''; };

/* 2. Standard */
/** Innenleben, das der Auswahl „Fachhöhe“ bzw. der Produktgruppe entspricht (Ausgangspunkt für die freie Einteilung)
    @param {string} [fach] @param {'garderobe' | 'faecher'} [art] */
function standardAbteil(fach = 'durchgehend', art = 'garderobe') {
  if (art === 'faecher' && fach !== 'halb') return { tuer: 'eine', breite: 0, teile: VIER_FACHBOEDEN.map(h => ({ art: 'boden', h })), wand: null, farben: [''] };
  return fach === 'halb'
    ? { tuer: 'zwei', breite: 0, teile: [{ art: 'stange', h: INNEN.stangeUnten }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: INNEN.stangeOben }], wand: null, farben: ['', ''] }
    : { tuer: 'eine', breite: 0, teile: [{ art: 'stange', h: INNEN.stange }, { art: 'boden', h: INNEN.hutboden }], wand: null, farben: [''] };
}
/** Türzahl wechseln: Hat das Abteil noch die übliche Einteilung (oder ist leer), bekommt es die übliche der neuen Türzahl;
    eine eigene Einteilung bleibt, wie sie ist (der feste Trennboden kommt bzw. geht beim Bereinigen). */
export function tuerenWechseln(a, tuer) {
  if (!a || a.tuer === tuer) return a;
  const eigen = t => JSON.stringify((t || []).filter(x => !x.fest).map(x => [x.art, runden(Number(x.h))]).sort());
  const ueblich = eigen(standardAbteil(a.tuer === 'zwei' ? 'halb' : 'durchgehend').teile);
  if (!a.teile?.some(x => !x.fest) || eigen(a.teile) === ueblich) a.teile = standardAbteil(tuer === 'zwei' ? 'halb' : 'durchgehend').teile;
  a.tuer = tuer;
  return a;
}
/** @param {number | string} anzahl @param {string} [fach] @param {string} [gruppe] Produktgruppe (kl26, kl26-g, kl26-sw, kl26-w4fb, kl26-w8fb) */
export const standardInnen = (anzahl, fach, gruppe = '') => ({ abteile: Array.from({ length: abteileZahl(anzahl) }, (_, i) => standardAbteil(fach, abteilArt(gruppe, i))), dach: false, schloss: '', wunsch: '' });
// Wunschtext: ohne Steuerzeichen, Leerraum zusammengefasst, höchstens INNEN.wunschMax Zeichen
const wunschText = v => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, INNEN.wunschMax);

/* 3. Bereinigen: Böden in die Schlitze, Stangen unter einen Boden oder den Deckel; bei zwei Türen genau ein fester Trennboden */
/** Nächster Schlitz zu h, ohne die Schlitze in „nicht“ @param {number} h @param {number[]} [nicht] */
export const schlitz = (h, nicht = []) => RASTER.filter(r => !nicht.includes(r)).reduce((a, r) => (Math.abs(r - h) < Math.abs(a - h) ? r : a), Infinity);
/** Wo eine Stange hängen kann: unter jedem Boden und unter dem Deckel @param {{ h: number }[]} boeden */
const stangenPlaetze = boeden => [...boeden.map(b => b.h - INNEN.stangeUnter), INNEN.stangeOben];
/** Teile eines Abteils ordnen: Schlitze, Stangen an ihren Träger, nichts kollidiert @param {any[]} roh @param {'eine' | 'zwei'} tuer */
function teileOrdnen(roh, tuer) {
  const liste = (Array.isArray(roh) ? roh : []).filter(t => t && ARTEN[t.art] && Number.isFinite(zahl(t.h)) && !t.fest);
  const fest = tuer === 'zwei' ? [{ art: 'boden', h: INNEN.trenn, fest: true }] : [];
  const boeden = [];
  for (const t of liste.filter(x => x.art === 'boden')) {
    const h = schlitz(zahl(t.h), boeden.map(b => b.h));
    if (Number.isFinite(h) && !fest.some(f => Math.abs(f.h - h) < 40) && boeden.length < GRENZE_BOEDEN) boeden.push({ art: 'boden', h });
  }
  const alle = [...boeden, ...fest].sort((x, y) => x.h - y.h);
  const plaetze = stangenPlaetze(alle), stangen = [];
  for (const t of liste.filter(x => x.art === 'stange')) {
    const h = plaetze.reduce((a, p) => (Math.abs(p - zahl(t.h)) < Math.abs(a - zahl(t.h)) ? p : a), Infinity);
    if (!Number.isFinite(h) || stangen.some(s => s.h === h)) continue;
    // kein Boden darf zwischen Stange und Träger liegen oder die Haken berühren
    const traeger = alle.find(b => b.h - INNEN.stangeUnter === h)?.h ?? INNEN.hoehe;
    if (alle.some(b => b.h !== traeger && b.h > h - 45 && b.h < traeger)) continue;
    stangen.push({ art: 'stange', h });
  }
  return [...alle, ...stangen].sort((x, y) => x.h - y.h);
}
/** Trennwand an der obersten Kleiderstange: hängt TRENNWAND_H nach unten; null, wenn darunter kein Platz ist @param {{ teile: any[] }} a */
export function trennwandBereich(a) {
  const t = a?.teile || [], s = [...t].reverse().find(x => x.art === 'stange'); if (!s) return null;
  const unten = Math.max(0, ...t.filter(x => x.art === 'boden' && x.h < s.h).map(x => x.h + INNEN.dicke / 2));
  return s.h - unten >= TRENNWAND_H ? { von: s.h - TRENNWAND_H, bis: s.h } : null;
}
/** @param {any} roh @param {number} [anzahl] Anzahl der Abteile (ohne Angabe: so viele, wie roh hat) */
export function innenBereinigen(roh, anzahl) {
  const quelle = Array.isArray(roh?.abteile) ? roh.abteile : [];
  anzahl = abteileZahl(anzahl ?? (quelle.length || 3));
  const abteile = [];
  for (let i = 0; i < anzahl; i++) {
    const a = quelle[i] ?? quelle[quelle.length - 1] ?? standardAbteil();
    const tuer = a?.tuer === 'zwei' ? 'zwei' : 'eine';
    const teile = teileOrdnen(a?.teile, tuer);
    const wand = a?.wand ? trennwandBereich({ teile }) : null;
    const n = tuer === 'zwei' ? 2 : 1, f = Array.isArray(a?.farben) ? a.farben : [];
    const breite = BREITEN.includes(Number(a?.breite)) ? Number(a.breite) : 0;
    abteile.push({ tuer, breite, teile, wand, farben: Array.from({ length: n }, (_, k) => farbe(f[k] ?? (n === 2 && f.length === 1 ? f[0] : ''))) });
  }
  return { abteile, dach: !!roh?.dach, schloss: SCHLOESSER[roh?.schloss] ? roh.schloss : '', wunsch: wunschText(roh?.wunsch) };
}
/* Bearbeiten (Oberfläche): Boden verschieben (seine Stange zieht mit), Stange unter einem Boden an- und abhängen */
/** Freie Schlitze eines Abteils (ohne den Boden k) */
export function freieSchlitze(a, k = -1) {
  const belegt = a.teile.filter((t, i) => t.art === 'boden' && i !== k).map(t => t.h);
  return RASTER.filter(r => !belegt.some(h => Math.abs(h - r) < 40));
}
/** Boden k auf Höhe h (nächster freier Schlitz) setzen; die Stange darunter wandert mit */
export function bodenSetzen(a, k, h) {
  const b = a.teile[k]; if (!b || b.art !== 'boden' || b.fest) return a;
  const ziel = schlitz(h, RASTER.filter(r => !freieSchlitze(a, k).includes(r))); if (!Number.isFinite(ziel)) return a;
  const s = a.teile.find(t => t.art === 'stange' && t.h === b.h - INNEN.stangeUnter);
  if (s) s.h = ziel - INNEN.stangeUnter;
  b.h = ziel;
  return a;
}
/** Stange unter dem Boden mit Bodenmitte h (null = Deckel) an- oder abhängen */
export function stangeUmschalten(a, h) {
  const ziel = h === null ? INNEN.stangeOben : h - INNEN.stangeUnter;
  const i = a.teile.findIndex(t => t.art === 'stange' && t.h === ziel);
  if (i >= 0) a.teile.splice(i, 1); else a.teile.push({ art: 'stange', h: ziel });
  return a;
}

/** Standard = genau das, was die Merkmale ohne Anfrage ergeben (anzahl = Merkmal „Anzahl Abteile“, ohne Angabe nicht geprüft) */
export const istStandard = (innen, fach, anzahl, gruppe = '') => !innen || ((anzahl === undefined || innen.abteile.length === Number(anzahl))
  && innenKurz(innenBereinigen(innen)) === innenKurz(innenBereinigen(standardInnen(innen.abteile.length, fach, gruppe))));
/** Sonderausführung im engeren Sinn (Türfarben, Schrägdach, Schloss, Wunsch) – ohne Einteilung */
export const sonderAktiv = innen => !!innen && !!(innen.dach || innen.schloss || innen.wunsch
  || innen.abteile.some(a => (a.farben || []).some(Boolean)));
/** Eigene Einteilung (Böden, Stangen, Trennwand) gegenüber dem Standard der Fachhöhe */
export function einteilungEigen(innen, fach, gruppe = '') {
  if (!innen) return false;
  const nur = x => innenKurz({ abteile: innenBereinigen(x).abteile.map(a => ({ ...a, farben: [] })) });
  return nur(innen) !== nur(standardInnen(innen.abteile.length, fach, gruppe));
}
/** Breite je Abteil in mm; grund = Abteilbreite laut Merkmal (für Abteile ohne eigene Breite) */
const innenBreiten = (innen, grund) => innen.abteile.map(a => a.breite || Number(grund) || 300);

/* 4. Kurzform: Abteile mit „_“ getrennt, je Abteil Tür (e/z) und Teile: b = Fachboden, s = Kleiderstange (Höhe in mm),
   w = Trennwand von.bis (wird aus der Stange neu berechnet; früheres u = Schuhboden wird ignoriert), f = Türfarben von unten (0 = Standard), a = eigene Abteilbreite; danach Extras: !d Schrägdach,
   !l Schlossart (Buchstabe), !n Wunsch (URI-kodiert, „!“ als %21). Frühere Sonderfarben (!s Sockel, !k Korpus, !t Türen) stehen noch
   in älteren Links; sie werden gelesen und übergangen.
   Beispiel: e-a400-s1300-b1370-w0.1250-f5010_z-b325!d!lz!nSchubladen%20unten */
const TEIL = '(?:-(?:[bsu]\\d{1,4}|w\\d{1,4}\\.\\d{1,4}|f\\d{1,4}(?:\\.\\d{1,4})?|a\\d{3}))*';
const KURZ = new RegExp(`^[ez]${TEIL}(_[ez]${TEIL}){0,${INNEN.abteileMax - 1}}(!(?:d|[skt]\\d{4}|l[a-z]|n[A-Za-z0-9%'()*._~-]{1,1600}))*$`);
// Wunschtext für die Kurzform kodieren („!“ trennt Extras, deshalb %21)
const wunschKodieren = t => encodeURIComponent(t).replace(/!/g, '%21');
// Ausführung → Kurzform (Adresse, Merkliste, Warenkorb); null → ''
export function innenKurz(innen) {
  if (!innen) return '';
  const abteile = innen.abteile.map(a => [a.tuer === 'zwei' ? 'z' : 'e', ...(a.breite ? ['a' + a.breite] : []),
    ...a.teile.filter(t => !t.fest).map(t => ART_KURZ[t.art] + Math.round(t.h)),
    ...(a.wand ? [`w${a.wand.von}.${a.wand.bis}`] : []),
    ...((a.farben || []).some(Boolean) ? ['f' + a.farben.map(c => c || '0').join('.')] : [])].join('-')).join('_');
  return abteile + (innen.dach ? '!d' : '') + (innen.schloss ? '!l' + SCHLOSS_KURZ[innen.schloss] : '') + (innen.wunsch ? '!n' + wunschKodieren(innen.wunsch) : '');
}
/** @param {string} s @param {number} [anzahl] ohne Angabe: so viele Abteile, wie die Kurzform nennt */
export function innenAusKurz(s, anzahl) {
  const text = String(s || '').trim(); if (!KURZ.test(text)) return null;
  const [teil, ...extras] = text.split('!');
  const abteile = teil.split('_').map(x => {
    const [t, ...rest] = x.split('-'), a = { tuer: t === 'z' ? 'zwei' : 'eine', breite: 0, teile: [], wand: null, farben: [] };
    for (const r of rest) {
      if (r[0] === 'w') { const [von, bis] = r.slice(1).split('.').map(Number); a.wand = { von, bis }; }
      else if (r[0] === 'a') a.breite = Number(r.slice(1));
      else if (r[0] === 'f') a.farben = r.slice(1).split('.').map(c => (c === '0' ? '' : c));
      else { const art = Object.keys(ART_KURZ).find(k => ART_KURZ[k] === r[0]); if (art) a.teile.push({ art, h: Number(r.slice(1)) }); }
    }
    return a;
  });
  const x = k => extras.find(e => e[0] === k)?.slice(1) || '';
  let wunsch = ''; try { wunsch = decodeURIComponent(x('n')); } catch { wunsch = ''; }
  const schloss = Object.keys(SCHLOSS_KURZ).find(k => SCHLOSS_KURZ[k] === x('l')) || '';
  return innenBereinigen({ abteile, dach: extras.includes('d'), schloss, wunsch }, anzahl);
}

/* 5. Hinweise je Abteil: freundlich, ohne die Eingabe zu verbieten */
/** @returns {{ abteil: number, text: string }[]} */
export function innenHinweise(innen) {
  const out = [];
  innen?.abteile.forEach((a, i) => {
    const t = a.teile;
    t.forEach((x, k) => {
      if (x.art !== 'stange') return;
      const unten = t.slice(0, k).reverse().find(y => istBoden(y.art)), platz = x.h - (unten ? unten.h + INNEN.dicke / 2 : 0);
      if (platz < 600) out.push({ abteil: i, text: `Unter der Kleiderstange sind nur ${Math.round(platz)} mm frei – für Jacken sollten es 600 mm sein.` });
    });
  });
  return out;
}

/* 6. Klartext (Anfrage, E-Mail an den Vertrieb, Merkliste) */
/** @param {any} innen @param {number | string} [grund] Abteilbreite laut Merkmal (für die Breitenangabe je Abteil) */
export function innenText(innen, grund) {
  if (!innen) return '';
  const gemischt = innen.abteile.some(a => a.breite && a.breite !== Number(grund));
  const zeilen = innen.abteile.map((a, i) => {
    const teile = [...a.teile].reverse().map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} ${Math.round(t.h)} mm`).join(', ');
    const wand = a.wand ? `; Trennwand transluzent an der Kleiderstange (${a.wand.von}–${a.wand.bis} mm)` : '';
    const f = a.farben || [], farben = f.some(Boolean) ? `; Türfarbe ${a.tuer === 'zwei' ? `unten ${f[0] ? farbName(f[0]) : 'Standard'}, oben ${f[1] ? farbName(f[1]) : 'Standard'}` : farbName(f[0])}` : '';
    const breite = gemischt ? `, ${a.breite || Number(grund) || 300} mm breit` : '';
    return `Abteil ${i + 1}: ${TUEREN[a.tuer]}${breite}${teile ? ' – ' + teile : ' – ohne Einbauten'}${wand}${farben}`;
  });
  // gleiche Abteile zusammenfassen
  const gleich = zeilen.every(z => z.replace(/^Abteil \d+/, '') === zeilen[0].replace(/^Abteil \d+/, ''));
  const liste = gleich && zeilen.length > 1 ? [`Alle ${zeilen.length} Abteile${zeilen[0].replace(/^Abteil 1/, '')}`] : zeilen;
  const breiten = innenBreiten(innen, grund), gesamt = breiten.reduce((s, b) => s + b, 0);
  const kopf = `${innen.abteile.length} ${innen.abteile.length === 1 ? 'Abteil' : 'Abteile'}${new Set(breiten).size === 1 ? ` à ${breiten[0]} mm` : ''}, Korpusbreite ${gesamt.toLocaleString('de-DE')} mm`;
  const extras = [innen.dach ? 'Schrägdach aufgesetzt' : '', innen.schloss ? SCHLOESSER[innen.schloss] : ''].filter(Boolean);
  return ['Sonderwunsch – Einteilung und Ausführung (Höhen = Mitte über Innenboden; ab Stückzahl, Machbarkeit prüfen):', kopf, ...liste, ...(extras.length ? ['Extras: ' + extras.join('; ')] : []), ...(innen.wunsch ? ['Weitere Wünsche: ' + innen.wunsch] : [])].join('\n');
}
