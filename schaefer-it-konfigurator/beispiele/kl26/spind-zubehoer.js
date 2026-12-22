/* =====================================================================
   Kleiderspind KL26 – Zubehör zum Dazukaufen (nicht im 3D-Fenster)
   ---------------------------------------------------------------------
   Daten und Regeln ohne Oberfläche; genutzt von aufbau.js (Angabe „_zub“, Zusammenfassung, Anfrage) und zukauf.js (Schritt „Zubehör“).
   Zubehör sind lose Teile, die man zum Spind dazukauft – sie verändern den Spind nicht und erscheinen
   deshalb nur als Foto und Stückzahl. Was den Spind selbst verändert (Böden, Trennwand, Schrägdach, Türfarben),
   steht in spind-innen.js und ist in 3D zu sehen.
   Vorlage: C+P-Zubehör für Stahlspinde im Schäfer Shop (Stand 12/2026; Fotos unter bilder/). Ob ein Teil zum KL26 passt,
   bestätigt der Vertrieb mit dem Angebot – deshalb steht das Zubehör als Wunsch in der Anfrage (Preise auf Anfrage).
   Handy-Ladeanschluss: noch ohne Quelle und Foto (Platzhalter).
   Auswahl: { [id]: Stückzahl }   (nur gewählte Teile; leer = null = ohne Zubehör)
   Inhalt
     1. Katalog  2. Bereinigen  3. Kurzform für Adresse, Merkliste und Warenkorb  4. Klartext für Anfrage und Vertrieb
   ===================================================================== */

/* 1. Katalog: Reihenfolge = Anzeige. kurz = Buchstabe in der Kurzform (nie ändern, steht in gespeicherten Links); bild = Foto
   bilder/<bild>.webp; shop = Artikelnummer Schäfer Shop; jeAbteil: Vorschlag beim Hinzufügen = Anzahl der Abteile */
export const ZUBEHOER = [
  { id: 'schuhschale', kurz: 's', name: 'Schuhschale', text: 'Kunststoff schwarz, 242 × 330 mm', bild: 'schuhschale', shop: '408130', jeAbteil: true },
  { id: 'handtuchhalter', kurz: 'h', name: 'Handtuchhalter', text: 'Für die Türinnenseite', bild: 'handtuchhalter', shop: '408138', jeAbteil: true },
  { id: 'duschgelhalter', kurz: 'd', name: 'Handtuch- und Duschgelhalter', text: 'Für die Türinnenseite', bild: 'duschgelhalter', shop: '408139', jeAbteil: true },
  { id: 'latschenhalter', kurz: 'l', name: 'Schuh- und Badelatschenhalter', text: 'Für die Türinnenseite', bild: 'latschenhalter', shop: '408140', jeAbteil: true },
  { id: 'handtuchbuegel', kurz: 'b', name: 'Handtuchbügel', text: 'Zum Einhängen', bild: 'handtuchbuegel', shop: '408132', jeAbteil: true },
  { id: 'kleiderbuegel-haken', kurz: 'k', name: 'Kleiderbügel mit Multifunktionshaken', text: '', bild: 'kleiderbuegel-haken', shop: '408170', jeAbteil: true },
  { id: 'kleiderbuegel-netz', kurz: 'n', name: 'Kleiderbügel mit Wäschenetz', text: '', bild: 'kleiderbuegel-netz', shop: '408171', jeAbteil: true },
  { id: 'spindverbinder', kurz: 'v', name: 'Spindverbindungs-Set', text: '1 Satz für zwei Spinde', bild: 'spindverbinder', shop: '408131', jeAbteil: false },
  { id: 'ladeanschluss', kurz: 'u', name: 'Handy-Ladeanschluss', text: 'USB, im Abteil', bild: '', shop: '', jeAbteil: true },
];
export const ZUBEHOER_ID = Object.fromEntries(ZUBEHOER.map(z => [z.id, z]));
// Höchstens 99 Stück je Zubehörteil (Kurzform: zwei Ziffern)
export const ZUBEHOER_MAX = 99;
/** Pfad des Fotos ('' = noch keins) */
export const zubehoerBild = z => (z.bild ? new URL(`bilder/${z.bild}.webp`, import.meta.url).href : '');

/* 2. Bereinigen: nur Katalogteile, Stückzahl 1–99; leer = null */
/** @param {any} roh @returns {Record<string, number> | null} */
export function zubehoerBereinigen(roh) {
  if (!roh || typeof roh !== 'object') return null;
  const out = {};
  for (const z of ZUBEHOER) {
    const n = Math.round(Number(roh[z.id]));
    if (Number.isFinite(n) && n > 0) out[z.id] = Math.min(ZUBEHOER_MAX, n);
  }
  return Object.keys(out).length ? out : null;
}
/** Anzahl verschiedener Teile */
export const zubehoerAnzahl = z => (z ? Object.keys(z).length : 0);

/* 3. Kurzform: je Teil Buchstabe und Stückzahl, mit „-“ getrennt – Beispiel „s3-h3-v1“ */
// Kurzform „_zub“: <Buchstabe><Stückzahl>, mit „-“ getrennt, höchstens 16 Teile (z. B. s3-h3-v1)
const KURZ = /^[a-z]\d{1,2}(-[a-z]\d{1,2}){0,15}$/;
// Auswahl → Kurzform (z. B. s3-h3-v1); null → ''
export function zubehoerKurz(z) {
  const x = zubehoerBereinigen(z); if (!x) return '';
  return ZUBEHOER.filter(t => x[t.id]).map(t => t.kurz + x[t.id]).join('-');
}
/** @param {string} s */
export function zubehoerAusKurz(s) {
  const text = String(s || '').trim(); if (!KURZ.test(text)) return null;
  const roh = {};
  for (const t of text.split('-')) { const z = ZUBEHOER.find(x => x.kurz === t[0]); if (z) roh[z.id] = Number(t.slice(1)); }
  return zubehoerBereinigen(roh);
}

/* 4. Klartext */
/** Zeilen für Zusammenfassung und Warenkorb @returns {{ id: string, name: string, menge: number }[]} */
export const zubehoerListe = z => (z ? ZUBEHOER.filter(t => z[t.id]).map(t => ({ id: t.id, name: t.name, menge: z[t.id] })) : []);
// Achtung: Die Kopfzeile „Zubehör (…):“ und die Zeilen „<n> × <Name>“ liest server/vorlagen/mail-vorlagen.js (zubehoerAus); Form beibehalten
/** Text für Anfrage und E-Mail an den Vertrieb */
export function zubehoerText(z) {
  const l = zubehoerListe(z); if (!l.length) return '';
  return ['Zubehör (bitte mit anbieten, Passung zum KL26 prüfen):', ...l.map(x => `${x.menge} × ${x.name}${ZUBEHOER_ID[x.id].shop ? ` (Schäfer Shop ${ZUBEHOER_ID[x.id].shop})` : ''}`)].join('\n');
}
