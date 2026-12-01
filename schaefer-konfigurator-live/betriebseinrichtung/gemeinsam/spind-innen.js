/* =====================================================================
   Kleiderspind BA26 – Sonderausführung (Vertriebsansicht): Innenleben und Extras
   ---------------------------------------------------------------------
   Ohne Oberfläche und ohne 3D: von Browser (Konfigurator, 3D-Aufbau), Server (KI) und Tests gemeinsam genutzt.
     { abteile: [{ tuer: 'eine' | 'zwei', breite: 0 | 300 | 400, teile: [{ art: 'boden' | 'stange', h }], wand: null | { von, bis }, farben: [RAL | ''], gruppe: 0 | 1–6 }],
       dach: boolean, sockel: RAL | '', korpus: RAL | '', tuerfarbe: RAL | '', schloss: '' | Schlüssel aus SCHLOESSER, wunsch: Text }
   h, von, bis = Höhe über dem Innenboden in mm (Teilmitte; Maße aus dem CAD-Bausatz BA26, Korpus 1750 mm).
   wand = senkrechte Trennwand mittig im Abteil über einen Bereich (z. B. Schwarz-Weiß-Trennung).
   farben = Farbe je Tür von unten nach oben ('' = Türfarbe der Ausführung); dach = aufgesetztes Schrägdach;
   sockel/korpus/tuerfarbe = Sonderfarben ('' = wie gewählt). Bei zwei Türen liegt ein fester Trennboden auf Höhe der Türteilung.
   Auf Anfrage geht mehr als im Standardprogramm: 1–6 Abteile (die Liste der Abteile zählt, nicht das Merkmal), jede Abteilbreite
   einzeln (breite 0 = wie gewählt), 400 mm auch bei vier und mehr Abteilen, eine andere Schlossart und freie Wünsche für den
   Vertrieb (wunsch: Schubladen, Spiegel, Namensschild … – was der Bausatz nicht zeigen kann).
   Inhalt
     1. Maße  2. Standard  3. Bereinigen, Gruppen, Muster  4. Kurzform für Adresse, Merkliste und KI  5. Hinweise  6. Klartext für Anfrage und Vertrieb
   gruppe = verknüpfte Abteile (Bedienhilfe für den Vertrieb): Abteile derselben Gruppe sind immer genau gleich; eine Änderung an
   einem gilt für alle. Neue Abteile setzen ein begonnenes Muster fort (A B A → B), siehe musterNaechstes().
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
    ? { tuer: 'zwei', breite: 0, teile: [{ art: 'stange', h: INNEN.stangeUnten }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: INNEN.stangeOben }], wand: null, farben: ['', ''], gruppe: 0 }
    : { tuer: 'eine', breite: 0, teile: [{ art: 'stange', h: INNEN.stange }, { art: 'boden', h: INNEN.hutboden }], wand: null, farben: [''], gruppe: 0 };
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

/* 3. Bereinigen: Arten, Grenzen, Reihenfolge; bei zwei Türen genau ein fester Trennboden; Trennwand rastet in ihr Fach;
   Gruppen: nur mit mindestens zwei Abteilen, nach erstem Auftreten nummeriert, alle Mitglieder wie das erste */
/** Inhalt eines Abteils ohne Gruppe (zum Vergleichen: Muster, gleiche Abteile im Klartext) */
const inhaltSchluessel = a => JSON.stringify([a.tuer, a.breite || 0, (a.teile || []).filter(t => !t.fest).map(t => [t.art, Math.round(t.h)]), a.wand ? [a.wand.von, a.wand.bis] : null, (a.farben || []).map(c => c || '')]);
/** Abteil, mit dem ein angehängtes Abteil beginnt: Wiederholt sich die Reihe schon (A B A, A A B A A), geht das Muster weiter;
    zwei verschiedene Abteile gelten als Wechsel (A B → A); sonst wie das letzte. Die Gruppe kommt mit. @param {any[]} abteile */
export function musterNaechstes(abteile) {
  const n = abteile.length; if (!n) return standardAbteil();
  const k = abteile.map(inhaltSchluessel);
  for (let p = 1; p < n; p++) if (k.every((x, i) => i < p || x === k[i - p])) return structuredClone(abteile[n - p]);
  return structuredClone(abteile[n === 2 ? 0 : n - 1]);
}
/** Abteil i auf alle Abteile seiner Gruppe übertragen (vor dem Bereinigen, damit das geänderte Abteil gewinnt) @param {any} innen @param {number} i */
export function gruppeAngleichen(innen, i) {
  const a = innen?.abteile?.[i]; if (!a?.gruppe) return innen;
  innen.abteile.forEach((x, j) => { if (j !== i && x.gruppe === a.gruppe) innen.abteile[j] = { ...structuredClone(a), gruppe: a.gruppe }; });
  return innen;
}
/** Abteile einer Gruppe (Nummern ab 0) @param {any} innen @param {number} g */
export const gruppeAbteile = (innen, g) => (g ? innen.abteile.flatMap((a, i) => (a.gruppe === g ? [i] : [])) : []);
export const gruppeName = g => (g ? String.fromCharCode(64 + g) : '');
/** Fächer eines Abteils von unten nach oben: [{ von, bis }] in mm (Oberkante Boden darunter bis Unterkante Boden darüber, ganze mm innerhalb) */
export function faecher(teile) {
  const grenzen = (teile || []).filter(t => t.art === 'boden').map(t => Number(t.h)).sort((x, y) => x - y);
  const out = []; let unten = 0;
  for (const h of grenzen) { out.push({ von: Math.ceil(unten), bis: Math.floor(h - INNEN.dicke / 2) }); unten = h + INNEN.dicke / 2; }
  out.push({ von: Math.ceil(unten), bis: INNEN.hoehe });
  return out.filter(f => f.bis - f.von >= 100);
}
/** Fach, in dem die Höhe h liegt (sonst das nächstgelegene) – null, wenn es keines gibt */
const fachUm = (teile, h) => {
  const f = faecher(teile); if (!f.length) return null;
  return f.find(x => h >= x.von - 1 && h < x.bis) || [...f].sort((x, y) => Math.abs(x.von - h) - Math.abs(y.von - h))[0];
};
/** @param {any} roh @param {number} [anzahl] Anzahl der Abteile (ohne Angabe: so viele, wie roh hat) */
export function innenBereinigen(roh, anzahl) {
  const quelle = Array.isArray(roh?.abteile) ? roh.abteile : [];
  anzahl = abteileZahl(anzahl ?? (quelle.length || 3));
  const abteile = [];
  for (let i = 0; i < anzahl; i++) {
    const a = quelle[i] ?? (abteile.length ? musterNaechstes(abteile) : standardAbteil());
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
    // Trennwand füllt immer genau ein Fach: vom Boden bzw. einem Fachboden bis unter den nächsten Fachboden darüber
    let wand = null;
    if (a?.wand && Number.isFinite(zahl(a.wand.von))) wand = fachUm(teile, Math.min(INNEN.hoehe, Math.max(0, zahl(a.wand.von))));
    const n = tuer === 'zwei' ? 2 : 1, f = Array.isArray(a?.farben) ? a.farben : [];
    const breite = BREITEN.includes(Number(a?.breite)) ? Number(a.breite) : 0;
    const gruppe = Number.isInteger(Number(a?.gruppe)) && a.gruppe >= 1 && a.gruppe <= INNEN.abteileMax ? Number(a.gruppe) : 0;
    abteile.push({ tuer, breite, teile, wand, farben: Array.from({ length: n }, (_, k) => farbe(f[k] ?? (n === 2 && f.length === 1 ? f[0] : ''))), gruppe });
  }
  // Gruppen: Einzelne fallen weg, Nummern nach erstem Auftreten (gleiche Einteilung → gleiche Kurzform), alle wie das erste Mitglied
  const mitglieder = {}; abteile.forEach(a => { if (a.gruppe) mitglieder[a.gruppe] = (mitglieder[a.gruppe] || 0) + 1; });
  const neu = {}; let naechste = 1;
  abteile.forEach((a, i) => {
    if (!a.gruppe || mitglieder[a.gruppe] < 2) { a.gruppe = 0; return; }
    if (!neu[a.gruppe]) neu[a.gruppe] = { nr: naechste++, erstes: i };
    const g = neu[a.gruppe]; a.gruppe = g.nr;
    if (g.erstes !== i) abteile[i] = { ...structuredClone(abteile[g.erstes]), gruppe: g.nr };
  });
  return { abteile, dach: !!roh?.dach, sockel: farbe(roh?.sockel), korpus: farbe(roh?.korpus), tuerfarbe: farbe(roh?.tuerfarbe),
    schloss: SCHLOESSER[roh?.schloss] ? roh.schloss : '', wunsch: wunschText(roh?.wunsch) };
}
/** Standard = genau das, was die Merkmale ohne Anfrage ergeben (anzahl = Merkmal „Anzahl Abteile“, ohne Angabe nicht geprüft) */
export const istStandard = (innen, fach, anzahl) => !innen || ((anzahl === undefined || innen.abteile.length === Number(anzahl))
  && innenKurz(innenBereinigen(innen), { gruppen: false }) === innenKurz(innenBereinigen(standardInnen(innen.abteile.length, fach)), { gruppen: false }));
/** Gesamtbreite in mm (Abteile nebeneinander); grund = Abteilbreite laut Merkmal */
export const innenBreiten = (innen, grund) => innen.abteile.map(a => a.breite || Number(grund) || 300);

/* 4. Kurzform: Abteile mit „_“ getrennt, je Abteil Tür (e/z) und Teile: b = Fachboden, s = Kleiderstange (Höhe in mm),
   w = Trennwand von.bis, f = Türfarben von unten (0 = Standard), a = eigene Abteilbreite, g = Gruppe (1–6); danach Extras: !d Schrägdach,
   !s Sockel-, !k Korpus-, !t Türfarbe, !l Schlossart (Buchstabe), !n Wunsch (URI-kodiert, „!“ als %21).
   Beispiel: e-a400-s1300-b1370-w0.1250-f5010_z-b325!d!s9005!lz!nSchubladen%20unten */
const TEIL = '(?:-(?:[bs]\\d{1,4}|w\\d{1,4}\\.\\d{1,4}|f\\d{1,4}(?:\\.\\d{1,4})?|a\\d{3}|g[1-6]))*';
const KURZ = new RegExp(`^[ez]${TEIL}(_[ez]${TEIL}){0,${INNEN.abteileMax - 1}}(!(?:d|[skt]\\d{4}|l[a-z]|n[A-Za-z0-9%'()*._~-]{1,1600}))*$`);
const wunschKodieren = t => encodeURIComponent(t).replace(/!/g, '%21');
/** @param {any} innen @param {{ gruppen?: boolean }} [o] gruppen: false = ohne Gruppen (Code der Sonderausführung, Vergleich mit Standard) */
export function innenKurz(innen, { gruppen = true } = {}) {
  if (!innen) return '';
  const abteile = innen.abteile.map(a => [a.tuer === 'zwei' ? 'z' : 'e', ...(a.breite ? ['a' + a.breite] : []),
    ...a.teile.filter(t => !t.fest).map(t => (t.art === 'boden' ? 'b' : 's') + Math.round(t.h)),
    ...(a.wand ? [`w${a.wand.von}.${a.wand.bis}`] : []),
    ...((a.farben || []).some(Boolean) ? ['f' + a.farben.map(c => c || '0').join('.')] : []),
    ...(gruppen && a.gruppe ? ['g' + a.gruppe] : [])].join('-')).join('_');
  return abteile + (innen.dach ? '!d' : '') + (innen.sockel ? '!s' + innen.sockel : '') + (innen.korpus ? '!k' + innen.korpus : '') + (innen.tuerfarbe ? '!t' + innen.tuerfarbe : '')
    + (innen.schloss ? '!l' + SCHLOSS_KURZ[innen.schloss] : '') + (innen.wunsch ? '!n' + wunschKodieren(innen.wunsch) : '');
}
/** @param {string} s @param {number} [anzahl] ohne Angabe: so viele Abteile, wie die Kurzform nennt */
export function innenAusKurz(s, anzahl) {
  const text = String(s || '').trim(); if (!KURZ.test(text)) return null;
  const [teil, ...extras] = text.split('!');
  const abteile = teil.split('_').map(x => {
    const [t, ...rest] = x.split('-'), a = { tuer: t === 'z' ? 'zwei' : 'eine', breite: 0, teile: [], wand: null, farben: [], gruppe: 0 };
    for (const r of rest) {
      if (r[0] === 'w') { const [von, bis] = r.slice(1).split('.').map(Number); a.wand = { von, bis }; }
      else if (r[0] === 'a') a.breite = Number(r.slice(1));
      else if (r[0] === 'g') a.gruppe = Number(r.slice(1));
      else if (r[0] === 'f') a.farben = r.slice(1).split('.').map(c => (c === '0' ? '' : c));
      else a.teile.push({ art: r[0] === 'b' ? 'boden' : 'stange', h: Number(r.slice(1)) });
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
      const x = t[k], oben = t.slice(k + 1).find(y => y.art === 'boden'), unten = t.slice(0, k).reverse().find(y => y.art === 'boden');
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
  const texte = innen.abteile.map(a => {
    const teile = [...a.teile].reverse().map(t => `${t.fest ? 'Trennboden' : ARTEN[t.art]} ${Math.round(t.h)} mm`).join(', ');
    const wand = a.wand ? `; Trennwand mittig ${a.wand.von}–${a.wand.bis} mm` : '';
    const f = a.farben || [], farben = f.some(Boolean) ? `; Türfarbe ${a.tuer === 'zwei' ? `unten ${f[0] ? farbName(f[0]) : 'Standard'}, oben ${f[1] ? farbName(f[1]) : 'Standard'}` : farbName(f[0])}` : '';
    const breite = gemischt ? `, ${a.breite || Number(grund) || 300} mm breit` : '';
    return `${TUEREN[a.tuer]}${breite}${teile ? ' – ' + teile : ' – ohne Einbauten'}${wand}${farben}`;
  });
  // gleiche Abteile zusammenfassen: „Alle 4 Abteile: …“ bzw. „Abteile 1, 3, 5: …“
  const arten = [...new Set(texte)], nr = t => texte.flatMap((x, i) => (x === t ? [i + 1] : []));
  const liste = arten.length === 1 && texte.length > 1 ? [`Alle ${texte.length} Abteile: ${arten[0]}`]
    : arten.map(t => { const n = nr(t); return `${n.length > 1 ? 'Abteile ' + n.join(', ') : 'Abteil ' + n[0]}: ${t}`; });
  const breiten = innenBreiten(innen, grund), gesamt = breiten.reduce((s, b) => s + b, 0);
  const kopf = `${innen.abteile.length} ${innen.abteile.length === 1 ? 'Abteil' : 'Abteile'}${new Set(breiten).size === 1 ? ` à ${breiten[0]} mm` : ''}, Korpusbreite ${gesamt.toLocaleString('de-DE')} mm`;
  const extras = [innen.dach ? 'Schrägdach aufgesetzt' : '', innen.schloss ? SCHLOESSER[innen.schloss] : '', innen.korpus ? `Korpus in Sonderfarbe ${farbName(innen.korpus)}` : '', innen.tuerfarbe ? `Türen in Sonderfarbe ${farbName(innen.tuerfarbe)}` : '', innen.sockel ? `Sockel/Unterbau in ${farbName(innen.sockel)}` : ''].filter(Boolean);
  return ['Sonderausführung (Höhen = Mitte über Innenboden):', kopf, ...liste, ...(extras.length ? ['Extras: ' + extras.join('; ')] : []), ...(innen.wunsch ? ['Weitere Wünsche: ' + innen.wunsch] : [])].join('\n');
}
