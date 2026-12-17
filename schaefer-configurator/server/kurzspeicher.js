/* =====================================================================
   SCHÄFER Konfigurator – Kurzspeicher für öffentliche Antworten (im Speicher der Instanz)
   ---------------------------------------------------------------------
   Viele Besucher laden dieselbe Produktdefinition. Statt bei jedem Seitenaufruf die Datenbank zu fragen,
   bleibt die fertige Antwort für Gäste kurz (Standard 20 Sekunden) im Speicher. Veröffentlichen und Änderungen
   der Kundensicht leeren ihn sofort (in dieser Instanz; andere Instanzen holen spätestens nach 20 Sekunden neu).
   Gleichzeitige Anfragen auf denselben Schlüssel teilen sich eine Datenbankabfrage.
   Inhalt: merken(schluessel, fn, ms) · leeren()
   ===================================================================== */
/* Aufgerufen von: server/produkte.js, bereiche.js, zugang.js, mail.js (merken und leeren).
   MAX: höchstens 500 Schlüssel (je Produkt und Variante einer). Ist er voll, wird alles geleert statt einzeln verdrängt –
   einfach und bei wenigen Produkten selten. Höher kostet nur Arbeitsspeicher. */
const MAX = 500;
/** @type {Map<string, { bis: number, wert: Promise<unknown> }>} */
const speicher = new Map();

/* merken: gibt die gemerkte Antwort zurück, solange sie jünger als ms ist; sonst fn() ausführen und merken.
   Gemerkt wird das Promise selbst, damit gleichzeitige Aufrufer dieselbe laufende Abfrage teilen.
   ms Standard 20 000 ms = 20 s: länger = weniger Datenbanklast, aber andere Instanzen zeigen Änderungen später. Sinnvoll 5–60 s. */
/** @template T @param {string} schluessel @param {() => Promise<T>} fn @param {number} [ms] @returns {Promise<T>} */
export function merken(schluessel, fn, ms = 20_000) {
  const jetzt = Date.now(), e = speicher.get(schluessel);
  if (e && e.bis > jetzt) return /** @type {Promise<T>} */ (e.wert);
  if (speicher.size >= MAX) speicher.clear();
  const wert = fn();
  speicher.set(schluessel, { bis: jetzt + ms, wert });
  wert.catch(() => speicher.delete(schluessel));   // Fehler nie zwischenspeichern
  return wert;
}
// Alles vergessen. Aufrufen nach jeder Änderung, die Gäste sehen (Veröffentlichen, Sichtbarkeit, Reihenfolge, Löschen, Bereiche, Mail, Entwicklerpasswort).
export function leeren() { speicher.clear(); }
