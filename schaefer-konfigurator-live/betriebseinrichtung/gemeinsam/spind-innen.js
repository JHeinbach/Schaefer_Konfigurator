/* =====================================================================
   Kleiderspind BA26 – Innenausstattung und Sonderausführung: alles, was den Spind selbst verändert (in 3D sichtbar)
   ---------------------------------------------------------------------
   Ohne Oberfläche und ohne 3D: von Browser (Konfigurator, 3D-Aufbau), Server und Tests gemeinsam genutzt.
     { abteile: [{ tuer: 'eine' | 'zwei', breite: 0 | 300 | 400, teile: [{ art: 'boden' | 'stange' | 'schuhboden', h }],
                   wand: null | { von, bis }, farben: [RAL | ''] }],
       dach: boolean, sockel/korpus/tuerfarbe: RAL | '', schloss: '' | Schlüssel aus SCHLOESSER, wunsch: Text }
   h, von, bis = Höhe über dem Innenboden in mm (Teilmitte; CAD-Bausatz BA26, Korpus 1750 mm). Bei zwei Türen liegt ein fester
   Trennboden auf Höhe der Türteilung. schuhboden = C+P „Schuhboden“ (RAL 7021, Standard 250 mm), höchstens einer je Abteil;
   wand = C+P „Trennwand transluzent“ mittig (1210 mm unter dem Hutboden). farben = Farbe je Tür von unten ('' = wie gewählt),
   dach = Schrägdach, sockel/korpus/tuerfarbe = Sonderfarben. Auf Anfrage: 1–6 Abteile, Breite je Abteil (0 = wie gewählt),
   andere Schlossart, freie Wünsche für den Vertrieb.
   Inhalt
     1. Maße  2. Standard  3. Bereinigen  4. Kurzform für Adresse, Merkliste und KI  5. Hinweise  6. Klartext für Anfrage und Vertrieb
   ===================================================================== */
import { COLORS } from '../../shared/surface-library.js';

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
  min: 80, max: 1600, raster: 25,
  abteileMin: 1, abteileMax: 6, wunschMax: 400,
};
export const BREITEN = [300, 400];
export const SCHLOESSER = { zylinder: 'Zylinderschloss', vorhaenge: 'Vorhängeschloss-Überfalle', zahlen: 'Zahlenschloss', pfand: 'Münzpfandschloss', elektronik: 'Elektronikschloss (RFID)' };
const SCHLOSS_KURZ = { zylinder: 'z', vorhaenge: 'v', zahlen: 'c', pfand: 'p', elektronik: 'e' };
export const abteileZahl = n => Math.min(INNEN.abteileMax, Math.max(INNEN.abteileMin, Math.round(Number(n)) || 3));
export const ARTEN = { boden: 'Fachboden', stange: 'Kleiderstange', schuhboden: 'Schuhboden' };
const ART_KURZ = { boden: 'b', stange: 's', schuhboden: 'u' };
/** Böden (auch der Schuhboden) tragen; Stangen hängen */
export const istBoden = art => art === 'boden' || art === 'schuhboden';
/** Schuhboden: Einbauhöhe laut Schäfer Shop „250 mm über dem Spindboden“; Trennwand transluzent: H 1210 mm */
export const SCHUHBODEN_H = 250, TRENNWAND_H = 1210;
export const TUEREN = { eine: 'Eine Tür', zwei: 'Zwei Türen' };
export const RAL = Object.keys(COLORS);
export const farbName = c => (COLORS[c] ? `${COLORS[c].name} (RAL ${c})` : `RAL ${c}`);
const zahl = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const runden = (v, r = 5) => Math.round(v / r) * r;
const farbe = v => { const c = String(v ?? '').replace(/^RAL\s*/i, '').trim(); return COLORS[c] ? c : ''; };

/* 2. Standard */
/** Innenleben, das der Auswahl „Fachhöhe“ entspricht (Ausgangspunkt für die freie Einteilung) */
export function standardAbteil(fach = 'durchgehend') {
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
export const standardInnen = (anzahl, fach) => ({ abteile: Array.from({ length: abteileZahl(anzahl) }, () => standardAbteil(fach)), dach: false, sockel: '', korpus: '', tuerfarbe: '', schloss: '', wunsch: '' });
const wunschText = v => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, INNEN.wunschMax);

/* 3. Bereinigen: Arten, Grenzen, Reihenfolge; bei zwei Türen genau ein fester Trennboden */
/** @param {any} roh @param {number} [anzahl] Anzahl der Abteile (ohne Angabe: so viele, wie roh hat) */
export function innenBereinigen(roh, anzahl) {
  const quelle = Array.isArray(roh?.abteile) ? roh.abteile : [];
  anzahl = abteileZahl(anzahl ?? (quelle.length || 3));
  const abteile = [];
  for (let i = 0; i < anzahl; i++) {
    const a = quelle[i] ?? quelle[quelle.length - 1] ?? standardAbteil();
    const tuer = a?.tuer === 'zwei' ? 'zwei' : 'eine';
    let teile = (Array.isArray(a?.teile) ? a.teile : [])
      .filter(t => t && ARTEN[t.art] && Number.isFinite(zahl(t.h)) && !t.fest)
      .map(t => ({ art: t.art, h: Math.min(INNEN.max, Math.max(INNEN.min, runden(zahl(t.h)))) }))
      .filter((t, k, l) => t.art !== 'schuhboden' || l.findIndex(x => x.art === 'schuhboden') === k)
      .slice(0, 12);
    if (tuer === 'zwei') {
      // Trennboden steht fest; ein frei gesetzter Boden an fast derselben Stelle ist derselbe
      teile = teile.filter(t => !(t.art === 'boden' && Math.abs(t.h - INNEN.trenn) < 30));
      teile.push({ art: 'boden', h: INNEN.trenn, fest: true });
    }
    teile.sort((x, y) => x.h - y.h);
    let wand = null;
    if (a?.wand && Number.isFinite(zahl(a.wand.von)) && Number.isFinite(zahl(a.wand.bis))) {
      const [v, b] = [zahl(a.wand.von), zahl(a.wand.bis)].map(x => Math.min(INNEN.hoehe, Math.max(0, runden(x)))).sort((x, y) => x - y);
      if (b - v >= 100) wand = { von: v, bis: b };
    }
    const n = tuer === 'zwei' ? 2 : 1, f = Array.isArray(a?.farben) ? a.farben : [];
    const breite = BREITEN.includes(Number(a?.breite)) ? Number(a.breite) : 0;
    abteile.push({ tuer, breite, teile, wand, farben: Array.from({ length: n }, (_, k) => farbe(f[k] ?? (n === 2 && f.length === 1 ? f[0] : ''))) });
  }
  return { abteile, dach: !!roh?.dach, sockel: farbe(roh?.sockel), korpus: farbe(roh?.korpus), tuerfarbe: farbe(roh?.tuerfarbe),
    schloss: SCHLOESSER[roh?.schloss] ? roh.schloss : '', wunsch: wunschText(roh?.wunsch) };
}
/** Standard = genau das, was die Merkmale ohne Anfrage ergeben (anzahl = Merkmal „Anzahl Abteile“, ohne Angabe nicht geprüft) */
export const istStandard = (innen, fach, anzahl) => !innen || ((anzahl === undefined || innen.abteile.length === Number(anzahl))
  && innenKurz(innenBereinigen(innen)) === innenKurz(innenBereinigen(standardInnen(innen.abteile.length, fach))));
/** Trennwand unter dem Hutboden (oberster Boden über 1 m), TRENNWAND_H hoch; steht ein Schuhboden im Weg, endet sie darauf
    @param {{ teile: any[] }} a */
export function trennwandBereich(a) {
  const hut = [...(a?.teile || [])].reverse().find(t => istBoden(t.art) && t.h > 1000);
  const bis = runden((hut ? hut.h - INNEN.dicke / 2 : INNEN.hoehe) - 5);
  const schuh = (a?.teile || []).find(t => t.art === 'schuhboden' && t.h < bis - 100);
  return { von: Math.max(0, bis - TRENNWAND_H, schuh ? runden(schuh.h + INNEN.dicke / 2) : 0), bis };
}
/** Sonderausführung im engeren Sinn (Farben, Schrägdach, Schloss, Wunsch) – ohne Einteilung */
export const sonderAktiv = innen => !!innen && !!(innen.dach || innen.korpus || innen.tuerfarbe || innen.sockel || innen.schloss || innen.wunsch
  || innen.abteile.some(a => (a.farben || []).some(Boolean)));
/** Eigene Einteilung (Böden, Stangen, Schuhboden, Trennwand) gegenüber dem Standard der Fachhöhe */
export function einteilungEigen(innen, fach) {
  if (!innen) return false;
  const nur = x => innenKurz({ abteile: innenBereinigen(x).abteile.map(a => ({ ...a, farben: [] })) });
  return nur(innen) !== nur(standardInnen(innen.abteile.length, fach));
}
/** Gesamtbreite in mm (Abteile nebeneinander); grund = Abteilbreite laut Merkmal */
export const innenBreiten = (innen, grund) => innen.abteile.map(a => a.breite || Number(grund) || 300);

/* 4. Kurzform: Abteile mit „_“ getrennt, je Abteil Tür (e/z) und Teile: b = Fachboden, s = Kleiderstange, u = Schuhboden (Höhe in mm),
   w = Trennwand von.bis, f = Türfarben von unten (0 = Standard), a = eigene Abteilbreite; danach Extras: !d Schrägdach,
   !s Sockel-, !k Korpus-, !t Türfarbe, !l Schlossart (Buchstabe), !n Wunsch (URI-kodiert, „!“ als %21).
   Beispiel: e-a400-s1300-b1370-w0.1250-f5010_z-b325!d!s9005!lz!nSchubladen%20unten */
const TEIL = '(?:-(?:[bsu]\\d{1,4}|w\\d{1,4}\\.\\d{1,4}|f\\d{1,4}(?:\\.\\d{1,4})?|a\\d{3}))*';
const KURZ = new RegExp(`^[ez]${TEIL}(_[ez]${TEIL}){0,${INNEN.abteileMax - 1}}(!(?:d|[skt]\\d{4}|l[a-z]|n[A-Za-z0-9%'()*._~-]{1,1600}))*$`);
const wunschKodieren = t => encodeURIComponent(t).replace(/!/g, '%21');
export function innenKurz(innen) {
  if (!innen) return '';
  const abteile = innen.abteile.map(a => [a.tuer === 'zwei' ? 'z' : 'e', ...(a.breite ? ['a' + a.breite] : []),
    ...a.teile.filter(t => !t.fest).map(t => ART_KURZ[t.art] + Math.round(t.h)),
    ...(a.wand ? [`w${a.wand.von}.${a.wand.bis}`] : []),
    ...((a.farben || []).some(Boolean) ? ['f' + a.farben.map(c => c || '0').join('.')] : [])].join('-')).join('_');
  return abteile + (innen.dach ? '!d' : '') + (innen.sockel ? '!s' + innen.sockel : '') + (innen.korpus ? '!k' + innen.korpus : '') + (innen.tuerfarbe ? '!t' + innen.tuerfarbe : '')
    + (innen.schloss ? '!l' + SCHLOSS_KURZ[innen.schloss] : '') + (innen.wunsch ? '!n' + wunschKodieren(innen.wunsch) : '');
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
      else a.teile.push({ art: Object.keys(ART_KURZ).find(k => ART_KURZ[k] === r[0]) || 'boden', h: Number(r.slice(1)) });
    }
    return a;
  });
  const x = k => extras.find(e => e[0] === k)?.slice(1) || '';
  let wunsch = ''; try { wunsch = decodeURIComponent(x('n')); } catch { wunsch = ''; }
  const schloss = Object.keys(SCHLOSS_KURZ).find(k => SCHLOSS_KURZ[k] === x('l')) || '';
  return innenBereinigen({ abteile, dach: extras.includes('d'), sockel: x('s'), korpus: x('k'), tuerfarbe: x('t'), schloss, wunsch }, anzahl);
}

/* 5. Hinweise je Abteil: freundlich, ohne die Eingabe zu verbieten */
/** @returns {{ abteil: number, text: string }[]} */
export function innenHinweise(innen) {
  const out = [];
  innen?.abteile.forEach((a, i) => {
    const t = a.teile, sagen = text => out.push({ abteil: i, text });
    for (let k = 0; k < t.length; k++) {
      const x = t[k], oben = t.slice(k + 1).find(y => istBoden(y.art)), unten = t.slice(0, k).reverse().find(y => istBoden(y.art));
      const naechster = t[k + 1];
      if (naechster && naechster.h - x.h < 60) sagen(`${ARTEN[x.art]} bei ${x.h} mm und ${ARTEN[naechster.art]} bei ${naechster.h} mm liegen sehr dicht beieinander.`);
      if (x.art === 'stange') {
        const platzOben = (oben ? oben.h - INNEN.dicke / 2 : INNEN.hoehe) - x.h;
        // Serie (CAD): obere Stange bei zwei Türen 25 mm unter dem Deckel – das reicht für Bügelhaken
        if (platzOben < 20) sagen(`Über der Kleiderstange bei ${x.h} mm ist kein Platz für Bügelhaken (mind. 2 cm).`);
        const platzUnten = x.h - (unten ? unten.h + INNEN.dicke / 2 : 0);
        if (platzUnten < 600) sagen(`Unter der Kleiderstange bei ${x.h} mm sind nur ${Math.round(platzUnten)} mm frei – für Jacken sollten es mindestens 600 mm sein.`);
      }
    }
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
    const wand = a.wand ? `; Trennwand transluzent mittig ${a.wand.von}–${a.wand.bis} mm` : '';
    const f = a.farben || [], farben = f.some(Boolean) ? `; Türfarbe ${a.tuer === 'zwei' ? `unten ${f[0] ? farbName(f[0]) : 'Standard'}, oben ${f[1] ? farbName(f[1]) : 'Standard'}` : farbName(f[0])}` : '';
    const breite = gemischt ? `, ${a.breite || Number(grund) || 300} mm breit` : '';
    return `Abteil ${i + 1}: ${TUEREN[a.tuer]}${breite}${teile ? ' – ' + teile : ' – ohne Einbauten'}${wand}${farben}`;
  });
  // gleiche Abteile zusammenfassen
  const gleich = zeilen.every(z => z.replace(/^Abteil \d+/, '') === zeilen[0].replace(/^Abteil \d+/, ''));
  const liste = gleich && zeilen.length > 1 ? [`Alle ${zeilen.length} Abteile${zeilen[0].replace(/^Abteil 1/, '')}`] : zeilen;
  const breiten = innenBreiten(innen, grund), gesamt = breiten.reduce((s, b) => s + b, 0);
  const kopf = `${innen.abteile.length} ${innen.abteile.length === 1 ? 'Abteil' : 'Abteile'}${new Set(breiten).size === 1 ? ` à ${breiten[0]} mm` : ''}, Korpusbreite ${gesamt.toLocaleString('de-DE')} mm`;
  const extras = [innen.dach ? 'Schrägdach aufgesetzt' : '', innen.schloss ? SCHLOESSER[innen.schloss] : '', innen.korpus ? `Korpus in Sonderfarbe ${farbName(innen.korpus)}` : '', innen.tuerfarbe ? `Türen in Sonderfarbe ${farbName(innen.tuerfarbe)}` : '', innen.sockel ? `Sockel/Unterbau in ${farbName(innen.sockel)}` : ''].filter(Boolean);
  return ['Innenausstattung und Sonderausführung (Höhen = Mitte über Innenboden):', kopf, ...liste, ...(extras.length ? ['Extras: ' + extras.join('; ')] : []), ...(innen.wunsch ? ['Weitere Wünsche: ' + innen.wunsch] : [])].join('\n');
}
