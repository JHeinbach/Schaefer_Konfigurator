/* =====================================================================
   Kleiderspind BA26 – frei eingeteiltes Innenleben (Sonderanfrage)
   ---------------------------------------------------------------------
   Ohne Oberfläche und ohne 3D: von Browser (Konfigurator, 3D-Aufbau), Server (KI) und Tests gemeinsam genutzt.
   Ein Innenleben ist je Abteil eine Tür oder zwei Türen und eine Liste von Teilen:
     { abteile: [{ tuer: 'eine' | 'zwei', teile: [{ art: 'boden' | 'stange', h }] }] }
   h = Höhe der Teilmitte über dem Innenboden in mm (Maße aus dem CAD-Bausatz BA26, Korpus 1750 mm).
   Bei zwei Türen liegt ein fester Trennboden auf Höhe der Türteilung.
   Inhalt
     1. Maße  2. Standard-Innenleben (wie die Auswahl „Fachhöhe“)  3. Bereinigen  4. Kurzform für Adresse und Merkliste
     5. Hinweise (was nicht gut passt)  6. Klartext für Anfrage und Vertrieb
   ===================================================================== */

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
const zahl = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const runden = (v, r = 5) => Math.round(v / r) * r;

/* 2. Standard */
/** Innenleben, das der Auswahl „Fachhöhe“ entspricht (Ausgangspunkt für die freie Einteilung) */
export function standardAbteil(fach = 'durchgehend') {
  return fach === 'halb'
    ? { tuer: 'zwei', teile: [{ art: 'stange', h: INNEN.stangeUnten }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: INNEN.stangeOben }] }
    : { tuer: 'eine', teile: [{ art: 'stange', h: INNEN.stange }, { art: 'boden', h: INNEN.hutboden }] };
}
export const standardInnen = (anzahl, fach) => ({ abteile: Array.from({ length: anzahl }, () => standardAbteil(fach)) });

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
    abteile.push({ tuer, teile });
  }
  return { abteile };
}
export const istStandard = (innen, fach) => !innen || innenKurz(innenBereinigen(innen, innen.abteile.length)) === innenKurz(innenBereinigen(standardInnen(innen.abteile.length, fach), innen.abteile.length));

/* 4. Kurzform: Abteile mit „_“ getrennt, je Abteil Tür (e/z) und Teile (b = Boden, s = Stange, Höhe in mm), z. B. e-s1302-b1369_z-s746-s1602 */
export function innenKurz(innen) {
  if (!innen) return '';
  return innen.abteile.map(a => [a.tuer === 'zwei' ? 'z' : 'e', ...a.teile.filter(t => !t.fest).map(t => (t.art === 'boden' ? 'b' : 's') + Math.round(t.h))].join('-')).join('_');
}
/** @param {string} s @param {number} anzahl */
export function innenAusKurz(s, anzahl) {
  const text = String(s || '').trim(); if (!/^[ez](-[bs]\d{1,4})*(_[ez](-[bs]\d{1,4})*){0,7}$/.test(text)) return null;
  const abteile = text.split('_').map(x => { const [t, ...rest] = x.split('-'); return { tuer: t === 'z' ? 'zwei' : 'eine', teile: rest.map(r => ({ art: r[0] === 'b' ? 'boden' : 'stange', h: Number(r.slice(1)) })) }; });
  return innenBereinigen({ abteile }, anzahl);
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
    return `Abteil ${i + 1}: ${TUEREN[a.tuer]}${teile ? ' – ' + teile : ' – ohne Einbauten'}`;
  });
  // gleiche Abteile zusammenfassen
  const gleich = zeilen.every(z => z.replace(/^Abteil \d+/, '') === zeilen[0].replace(/^Abteil \d+/, ''));
  const liste = gleich && zeilen.length > 1 ? [`Alle ${zeilen.length} Abteile${zeilen[0].replace(/^Abteil 1/, '')}`] : zeilen;
  return ['Sonderausführung Innenleben (Höhen = Mitte über Innenboden):', ...liste].join('\n');
}
