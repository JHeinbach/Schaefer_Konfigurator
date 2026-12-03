/* =====================================================================
   Kleiderspind BA26 – Zubehör: Auswahl, Kurzform und Klartext
   ---------------------------------------------------------------------
   Ohne Oberfläche und ohne 3D: von Browser (Konfigurator, 3D-Aufbau, Warenkorb) und Tests gemeinsam genutzt.
   Vorlage sind die Zubehörteile für Stahlspinde aus dem Schäfer Shop (C+P „Cambio“, Stand 12/2026; Seiten in
   produktwissen/quellen/roh/shop-spinde/seiten/). Maße von dort; was die Seiten nicht nennen, ist im Feld „masse“
   als Schätzung gekennzeichnet. Ob ein Teil für den BA26 ab Werk lieferbar ist, bestätigt der Vertrieb mit dem Angebot –
   deshalb steht das Zubehör als Wunsch in der Anfrage (Preise auf Anfrage) und nicht als Merkmal des Produkts.
     { dach: '' | RAL, teile: { schuhboden, schuhschale, latschen, handtuch, trennwand } }
   dach = Schrägdachaufsatz in dieser Farbe ('' = ohne); teile = Anzahl je Abteil (0 oder 1 – jedes Abteil gleich ausgestattet).
   Inhalt
     1. Katalog  2. Bereinigen und Regeln  3. Kurzform für Adresse, Merkliste und Warenkorb  4. Klartext für Anfrage und Vertrieb
   ===================================================================== */

/* 1. Katalog: Reihenfolge = Anzeige. wo: „spind“ einmal je Spind, „abteil“ in jedem Abteil */
export const ZUBEHOER = [
  { id: 'dach', name: 'Schrägdachaufsatz', kurz: 'd', wo: 'spind', text: '26° Neigung – auf dem Spind bleibt nichts liegen. Nachrüstbar.',
    masse: 'H 230 × T 496 mm, Breite wie der Spind', farben: ['7035', '9006', '9016', '7021'] },
  { id: 'schuhboden', name: 'Schuhboden', kurz: 'b', wo: 'abteil', text: 'Stahlboden 250 mm über dem Boden – Schuhe getrennt von der Kleidung.',
    masse: 'Einbauhöhe 250 mm, Schwarzgrau RAL 7021' },
  { id: 'schuhschale', name: 'Schuhschale', kurz: 's', wo: 'abteil', text: 'Herausnehmbare Kunststoffschale für nasse oder staubige Schuhe.',
    masse: 'B 242 × T 330 × H 43 mm, Schwarz' },
  { id: 'latschen', name: 'Schuh- und Badelatschenhalter', kurz: 'l', wo: 'abteil', text: 'An der Türinnenseite – hält Badelatschen griffbereit.',
    masse: 'Türinnenseite, Metall silber', nurDurchgehend: true, nichtMit: ['trennwand'] },
  { id: 'handtuch', name: 'Handtuchhalter', kurz: 'h', wo: 'abteil', text: 'Stange an der Türinnenseite zum Trocknen des Handtuchs.',
    masse: 'Türinnenseite, Metall silber', nurDurchgehend: true },
  { id: 'trennwand', name: 'Trennwand transluzent', kurz: 't', wo: 'abteil', text: 'Teilt das Abteil unter dem Hutboden senkrecht – z. B. Straßen- und Arbeitskleidung.',
    masse: 'H 1210 × T 300 mm, Kunststoff transluzent', nurDurchgehend: true, nichtMit: ['latschen'] },
];
export const ZUBEHOER_ID = Object.fromEntries(ZUBEHOER.map(z => [z.id, z]));
const TEILE = ZUBEHOER.filter(z => z.wo === 'abteil');
export const DACH_FARBEN = ZUBEHOER_ID.dach.farben;

/* 2. Bereinigen und Regeln */
/** Leere Auswahl */
export const zubehoerLeer = () => ({ dach: '', teile: Object.fromEntries(TEILE.map(z => [z.id, 0])) });
/** Warum ein Teil gerade nicht geht ('' = geht). fach = Merkmal „Fachhöhe“, auswahl = aktuelle Auswahl. */
export function zubehoerSperre(id, fach, auswahl) {
  const z = ZUBEHOER_ID[id]; if (!z) return 'Unbekanntes Zubehör.';
  if (z.nurDurchgehend && fach === 'halb') return `${z.name} gibt es nur für Abteile mit durchgehender Tür.`;
  const anderes = (z.nichtMit || []).find(x => auswahl?.teile?.[x]);
  if (anderes) return `${z.name} passt nicht zusammen mit ${ZUBEHOER_ID[anderes].name}.`;
  return '';
}
/** Auf Katalog, Regeln und Grenzen bringen; was nicht passt, fällt heraus */
export function zubehoerBereinigen(roh, fach = 'durchgehend') {
  const out = zubehoerLeer();
  const dach = String(roh?.dach ?? '').replace(/^RAL\s*/i, '').trim();
  out.dach = DACH_FARBEN.includes(dach) ? dach : roh?.dach === true ? DACH_FARBEN[0] : '';
  for (const z of TEILE) if (Number(roh?.teile?.[z.id]) > 0 && !zubehoerSperre(z.id, fach, out)) out.teile[z.id] = 1;
  return out;
}
export const zubehoerLeerIst = z => !z || (!z.dach && !TEILE.some(t => z.teile?.[t.id]));
/** Anzahl gewählter Teile (Schrägdach zählt als eins) */
export const zubehoerAnzahl = z => (z ? (z.dach ? 1 : 0) + TEILE.filter(t => z.teile?.[t.id]).length : 0);

/* 3. Kurzform: d<RAL> für das Schrägdach, danach je gewähltes Teil sein Buchstabe – Beispiel „d7035-b-s-h“ */
const KURZ = /^(d\d{4})?(-?[bslht])*$/;
export function zubehoerKurz(z) {
  if (zubehoerLeerIst(z)) return '';
  return [z.dach ? 'd' + z.dach : '', ...TEILE.filter(t => z.teile[t.id]).map(t => t.kurz)].filter(Boolean).join('-');
}
/** @param {string} s @param {string} [fach] */
export function zubehoerAusKurz(s, fach) {
  const text = String(s || '').trim(); if (!text || !KURZ.test(text)) return null;
  const roh = { dach: '', teile: {} };
  for (const t of text.split('-')) {
    if (t[0] === 'd' && t.length === 5) roh.dach = t.slice(1);
    else { const z = TEILE.find(x => x.kurz === t); if (z) roh.teile[z.id] = 1; }
  }
  const out = zubehoerBereinigen(roh, fach);
  return zubehoerLeerIst(out) ? null : out;
}

/* 4. Klartext */
/** Zeilen für Zusammenfassung und Warenkorb: [{ name, menge, text }] @param {any} z @param {number} abteile */
export function zubehoerListe(z, abteile, farbName = c => `RAL ${c}`) {
  if (zubehoerLeerIst(z)) return [];
  const out = [];
  if (z.dach) out.push({ id: 'dach', name: ZUBEHOER_ID.dach.name, menge: 1, text: farbName(z.dach) });
  for (const t of TEILE) if (z.teile[t.id]) out.push({ id: t.id, name: t.name, menge: abteile, text: abteile > 1 ? 'je Abteil' : '' });
  return out;
}
/** Text für Anfrage und E-Mail an den Vertrieb */
export function zubehoerText(z, abteile, farbName) {
  const l = zubehoerListe(z, abteile, farbName); if (!l.length) return '';
  return ['Zubehör (Lieferbarkeit für BA26 bitte bestätigen):', ...l.map(x => `${x.menge} × ${x.name}${x.text ? ` (${x.text})` : ''}`)].join('\n');
}
