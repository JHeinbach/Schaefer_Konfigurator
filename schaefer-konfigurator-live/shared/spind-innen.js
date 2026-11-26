/* =====================================================================
   Kleiderspind BA26 – Sonderausführung (Vertriebsansicht): Innenleben und Extras
   ---------------------------------------------------------------------
   Ohne Oberfläche und ohne 3D: von Browser (Konfigurator, 3D-Aufbau), Server (KI) und Tests gemeinsam genutzt.
     { abteile: [{ tuer: 'eine' | 'zwei', teile: [{ art: 'boden' | 'stange', h }], wand: null | { von, bis }, farben: [RAL | ''] }],
       dach: boolean, sockel: RAL | '', korpus: RAL | '', tuerfarbe: RAL | '' }
   h, von, bis = Höhe über dem Innenboden in mm (Teilmitte; Maße aus dem CAD-Bausatz BA26, Korpus 1750 mm).
   wand = senkrechte Trennwand mittig im Abteil über einen Bereich (z. B. Schwarz-Weiß-Trennung).
   farben = Farbe je Tür von unten nach oben ('' = Türfarbe der Ausführung); dach = aufgesetztes Schrägdach;
   sockel/korpus/tuerfarbe = Sonderfarben ('' = wie gewählt). Bei zwei Türen liegt ein fester Trennboden auf Höhe der Türteilung.
   Inhalt
     1. Maße  2. Standard  3. Bereinigen  4. Kurzform für Adresse, Merkliste und KI  5. Hinweise  6. Klartext für Anfrage und Vertrieb
   ===================================================================== */
import { COLORS } from './surface-library.js';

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
};
export const ARTEN = { boden: 'Fachboden', stange: 'Kleiderstange' };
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
    ? { tuer: 'zwei', teile: [{ art: 'stange', h: INNEN.stangeUnten }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: INNEN.stangeOben }], wand: null, farben: ['', ''] }
    : { tuer: 'eine', teile: [{ art: 'stange', h: INNEN.stange }, { art: 'boden', h: INNEN.hutboden }], wand: null, farben: [''] };
}
export const standardInnen = (anzahl, fach) => ({ abteile: Array.from({ length: anzahl }, () => standardAbteil(fach)), dach: false, sockel: '', korpus: '', tuerfarbe: '' });

/* 3. Bereinigen: Arten, Grenzen, Reihenfolge; bei zwei Türen genau ein fester Trennboden */
/** @param {any} roh @param {number} anzahl */
export function innenBereinigen(roh, anzahl) {
  const quelle = Array.isArray(roh?.abteile) ? roh.abteile : [];
  const abteile = [];
  for (let i = 0; i < anzahl; i++) {
    const a = quelle[i] ?? quelle[quelle.length - 1] ?? standardAbteil();
    const tuer = a?.tuer === 'zwei' ? 'zwei' : 'eine';
    let teile = (Array.isArray(a?.teile) ? a.teile : [])
      .filter(t => t && ARTEN[t.art] && Number.isFinite(zahl(t.h)) && !t.fest)
      .map(t => ({ art: t.art, h: Math.min(INNEN.max, Math.max(INNEN.min, runden(zahl(t.h)))) }))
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
    abteile.push({ tuer, teile, wand, farben: Array.from({ length: n }, (_, k) => farbe(f[k] ?? (n === 2 && f.length === 1 ? f[0] : ''))) });
  }
  return { abteile, dach: !!roh?.dach, sockel: farbe(roh?.sockel), korpus: farbe(roh?.korpus), tuerfarbe: farbe(roh?.tuerfarbe) };
}
export const istStandard = (innen, fach) => !innen || innenKurz(innenBereinigen(innen, innen.abteile.length)) === innenKurz(innenBereinigen(standardInnen(innen.abteile.length, fach), innen.abteile.length));

/* 4. Kurzform: Abteile mit „_“ getrennt, je Abteil Tür (e/z) und Teile: b = Fachboden, s = Kleiderstange (Höhe in mm),
   w = Trennwand von.bis, f = Türfarben von unten (0 = Standard); danach Extras: !d Schrägdach, !s Sockel-, !k Korpus-, !t Türfarbe.
   Beispiel: e-s1300-b1370-w0.1250-f5010_z-b325!d!s9005 */
const KURZ = /^[ez](-(?:[bs]\d{1,4}|w\d{1,4}\.\d{1,4}|f\d{1,4}(?:\.\d{1,4})?))*(_[ez](-(?:[bs]\d{1,4}|w\d{1,4}\.\d{1,4}|f\d{1,4}(?:\.\d{1,4})?))*){0,7}(!(?:d|[skt]\d{4}))*$/;
export function innenKurz(innen) {
  if (!innen) return '';
  const abteile = innen.abteile.map(a => [a.tuer === 'zwei' ? 'z' : 'e',
    ...a.teile.filter(t => !t.fest).map(t => (t.art === 'boden' ? 'b' : 's') + Math.round(t.h)),
    ...(a.wand ? [`w${a.wand.von}.${a.wand.bis}`] : []),
    ...((a.farben || []).some(Boolean) ? ['f' + a.farben.map(c => c || '0').join('.')] : [])].join('-')).join('_');
  return abteile + (innen.dach ? '!d' : '') + (innen.sockel ? '!s' + innen.sockel : '') + (innen.korpus ? '!k' + innen.korpus : '') + (innen.tuerfarbe ? '!t' + innen.tuerfarbe : '');
}
/** @param {string} s @param {number} anzahl */
export function innenAusKurz(s, anzahl) {
  const text = String(s || '').trim(); if (!KURZ.test(text)) return null;
  const [teil, ...extras] = text.split('!');
  const abteile = teil.split('_').map(x => {
    const [t, ...rest] = x.split('-'), a = { tuer: t === 'z' ? 'zwei' : 'eine', teile: [], wand: null, farben: [] };
    for (const r of rest) {
      if (r[0] === 'w') { const [von, bis] = r.slice(1).split('.').map(Number); a.wand = { von, bis }; }
      else if (r[0] === 'f') a.farben = r.slice(1).split('.').map(c => (c === '0' ? '' : c));
      else a.teile.push({ art: r[0] === 'b' ? 'boden' : 'stange', h: Number(r.slice(1)) });
    }
    return a;
  });
  const x = k => extras.find(e => e[0] === k)?.slice(1) || '';
  return innenBereinigen({ abteile, dach: extras.includes('d'), sockel: x('s'), korpus: x('k'), tuerfarbe: x('t') }, anzahl);
}

/* 5. Hinweise je Abteil: freundlich, ohne die Eingabe zu verbieten */
/** @returns {{ abteil: number, text: string }[]} */
export function innenHinweise(innen) {
  const out = [];
  innen?.abteile.forEach((a, i) => {
    const t = a.teile, sagen = text => out.push({ abteil: i, text });
    for (let k = 0; k < t.length; k++) {
      const x = t[k], oben = t.slice(k + 1).find(y => y.art === 'boden'), unten = t.slice(0, k).reverse().find(y => y.art === 'boden');
      const naechster = t[k + 1];
      if (naechster && naechster.h - x.h < 60) sagen(`${ARTEN[x.art]} bei ${x.h} mm und ${ARTEN[naechster.art]} bei ${naechster.h} mm liegen sehr dicht beieinander.`);
      if (x.art === 'stange') {
        const platzOben = (oben ? oben.h - INNEN.dicke / 2 : INNEN.hoehe) - x.h;
        if (platzOben < 40) sagen(`Über der Kleiderstange bei ${x.h} mm ist kein Platz für Bügelhaken (mind. 4 cm).`);
        const platzUnten = x.h - (unten ? unten.h + INNEN.dicke / 2 : 0);
        if (platzUnten < 600) sagen(`Unter der Kleiderstange bei ${x.h} mm sind nur ${Math.round(platzUnten)} mm frei – für Jacken sollten es mindestens 600 mm sein.`);
      }
    }
  });
  return out;
}

/* 6. Klartext (Anfrage, E-Mail an den Vertrieb, Merkliste) */
export function innenText(innen) {
  if (!innen) return '';
  const zeilen = innen.abteile.map((a, i) => {
    const teile = [...a.teile].reverse().map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} ${Math.round(t.h)} mm`).join(', ');
    const wand = a.wand ? `; Trennwand mittig ${a.wand.von}–${a.wand.bis} mm` : '';
    const f = a.farben || [], farben = f.some(Boolean) ? `; Türfarbe ${a.tuer === 'zwei' ? `unten ${f[0] ? farbName(f[0]) : 'Standard'}, oben ${f[1] ? farbName(f[1]) : 'Standard'}` : farbName(f[0])}` : '';
    return `Abteil ${i + 1}: ${TUEREN[a.tuer]}${teile ? ' – ' + teile : ' – ohne Einbauten'}${wand}${farben}`;
  });
  // gleiche Abteile zusammenfassen
  const gleich = zeilen.every(z => z.replace(/^Abteil \d+/, '') === zeilen[0].replace(/^Abteil \d+/, ''));
  const liste = gleich && zeilen.length > 1 ? [`Alle ${zeilen.length} Abteile${zeilen[0].replace(/^Abteil 1/, '')}`] : zeilen;
  const extras = [innen.dach ? 'Schrägdach aufgesetzt' : '', innen.korpus ? `Korpus in Sonderfarbe ${farbName(innen.korpus)}` : '', innen.tuerfarbe ? `Türen in Sonderfarbe ${farbName(innen.tuerfarbe)}` : '', innen.sockel ? `Sockel/Unterbau in ${farbName(innen.sockel)}` : ''].filter(Boolean);
  return ['Sonderausführung (Höhen = Mitte über Innenboden):', ...liste, ...(extras.length ? ['Extras: ' + extras.join('; ')] : [])].join('\n');
}
