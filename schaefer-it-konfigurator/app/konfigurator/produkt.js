/* =====================================================================
   Konfigurator – Vertrag zwischen Oberfläche und Produktpaket
   ---------------------------------------------------------------------
   Ein Produktpaket bringt seinen 3D-Aufbau als Modul „aufbau.js“ mit:

     export default function (k) {
       return {
         async laden() { … return kit; },              // einmal: Modelle laden (k.modell)
         aufbauen(kit, werte, { inhalt }) { … },        // je Ausführung: THREE.Group, gebaut mit k.bau()
       };
     }

   Alles Weitere ist freiwillig (Standard unten in STANDARD):
     vorbereiten(kit, werte)   Teile nachladen, die diese Ausführung braucht (Promise)
     bereit(kit, werte)        sind diese Teile schon da? (Vorschaublase)
     vorabLaden(kit, werte)    nach dem Start im Hintergrund laden
     inhaltLaden(kit)          Beispielbestückung nachladen; gibt es die Funktion, erscheint der Schalter „Beispielbestückung“
     titel(werte)              Überschrift der Ausführung
     imTitel                   Merkmale, die schon im Titel stehen (entfallen im Kurztext)
     anzeige(merkmal, wert)    eigener Anzeigetext eines Werts (undefined = Name aus produkt.json)
     zusatz(merkmal, wert, werte)   kleine Zeile unter der Auswahl (Standard: „zusatz“ des Werts)
     piktogramm(merkmalId, wertId, werte)   SVG/HTML der Auswahl (Standard: „bild“ des Werts)
     ausschnitt                Vorschaublase je Merkmal: ganz, unten, innen, teiloffen, tuer, schloss
     bemassen({ THREE, gruppe, dim, offen, eng, ansicht })   eigene Bemaßung (Standard: Breite, Höhe, Tiefe)
     texte                     { oeffnen, schliessen } Beschriftung des Türknopfs
     schritte                  eigene Schritte nach den Merkmalen, mit vor: '<Gruppe>' davor: { id, name, vor?, ansicht?, html(), text(), zeilen(ICON), klick?(e), eingabe?(e), zeiger?(e) }
     extras                    eigene Angaben neben den Merkmalen: { schluessel, lesen, setzen, gewaehlt, hinweis, kurz, fuerVorschau }
     alteWerte(werte)          frühere Links und Warenkörbe übernehmen

   k sind die Werkzeuge aus baukasten.js, dazu: k.def, k.esc, k.toast, k.werte(), k.kit(), k.gesperrt(), k.geaendert(art),
   k.artikel() liefert die Artikel der Auswahl [{ menge, nr, name, gruppe }],
   k.waehlen({ merkmal: wert }) setzt Merkmale aus einem eigenen Schritt. Merkmale mit „internal“: true erscheinen nirgends in der Oberfläche,
   gehören aber zu Link und Code (z. B. der Plan eines eigenen Schritts als Textmerkmal mit affectsNumber)
   Inhalt: STANDARD · produktLaden(def, rahmen)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (produktLaden).
// Achtung: Der Kopfkommentar oben wird wörtlich in die KI-Anleitung übernommen (server/ki-anleitung.js liest den ersten /* … */).
// Davor keinen anderen Blockkommentar einfügen; Ergänzungen für Pakete gehören in diesen Kopf.
import { mitTeileregeln } from './teilregeln.js';
import { createBaukasten } from './baukasten.js';

// Antworten für alles, was ein Paket weglässt. Bemaßung: Maßketten 0,16 m vor bzw. 0,14 m neben dem Produkt (bei offenen Türen 0,3 m weiter vorn).
const STANDARD = def => ({
  vorbereiten: async () => {}, bereit: () => true, alteWerte: w => w, imTitel: [], ausschnitt: {}, schritte: [],
  titel: () => def.name, anzeige: () => undefined, zusatz: (ch, v) => (v && v.zusatz) || '',
  piktogramm(cid, vid) {
    const v = (def.characteristics.find(c => c.id === cid)?.values || []).find(x => String(x.id) === String(vid));
    return v && v.bild ? `<img class="opt-foto" src="${encodeURI(def.basis + v.bild)}" alt="" loading="lazy">` : '';
  },
  texte: { oeffnen: 'Öffnen', schliessen: 'Schließen' },
  bemassen({ THREE, gruppe, dim, offen, ansicht }) {
    const d = gruppe.userData.dims, box = gruppe.userData.rahmen, V = (x, y, z) => new THREE.Vector3(x, y, z), mm = v => `${Math.round(v).toLocaleString('de-DE')} mm`;
    const seitlich = ansicht === 'side', frontal = ansicht === 'front' || ansicht === 'open', vor = box.max.z + (offen ? 0.3 : 0);
    if (!seitlich) dim(V(box.min.x, 0.002, vor), V(box.max.x, 0.002, vor), V(0, 0, 0.16), mm(d.w));
    dim(V(box.min.x, 0, box.max.z), V(box.min.x, box.max.y, box.max.z), seitlich ? V(0, 0, 0.18) : V(-0.14, 0, 0), mm(d.h), '', 0.42);
    if (!frontal) dim(V(box.max.x, 0.002, box.max.z), V(box.max.x, 0.002, box.min.z), V(offen ? 0.34 : 0.18, 0, 0), mm(d.d));
  },
});
// Standard für „extras“: keine eigenen Angaben
const OHNE_EXTRAS = { schluessel: [], lesen: () => ({}), setzen() {}, gewaehlt() {}, hinweis: () => '', kurz: () => [], fuerVorschau: () => ({}) };

/** Aufbau-Modul des Pakets laden und mit den Standardantworten ergänzen
    @param {any} def Produktdaten samt def.basis (Adresse des Paketordners) @param {Record<string, any>} rahmen Verbindung zur Oberfläche (app.js) */
export async function produktLaden(def, rahmen) {
  // Lädt fremden Code des Pakets (gleiche Adresse wie die Seite); Grenzen setzt die Prüfung beim Hochladen (gemeinsam/paket.js, server/produkte.js)
  const modul = await import(new URL('aufbau.js', location.origin + def.basis).href);
  if (typeof modul.default !== 'function') throw new Error('aufbau.js liefert keine Standardfunktion (export default function (k) { … }).');
  const p = await modul.default({ ...createBaukasten(def), ...rahmen, def });
  for (const f of ['laden', 'aufbauen']) if (typeof p?.[f] !== 'function') throw new Error(`aufbau.js: „${f}“ fehlt.`);
  const std = STANDARD(def);
  return mitTeileregeln(def, { ...std, ...p, texte: { ...std.texte, ...p.texte }, extras: { ...OHNE_EXTRAS, ...p.extras } });
}
