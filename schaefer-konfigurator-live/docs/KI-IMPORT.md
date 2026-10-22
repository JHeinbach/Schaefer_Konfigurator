# Vollständige KI-Produktpakete

Stand 22.10.2026. Der Import unterstützt Produkte beliebiger Hersteller. Ausgangspunkt ist der
**[fertige universelle Prompt](KI-PRODUKT-PROMPT.md)**. Die aktuelle Fassung gibt es außerdem unter
**Produkte → Mit KI importieren → Prompt kopieren** und mit `npm run ki -- prompt`.

## Ablauf für Jakob und die externe KI

1. Den Prompt unverändert in ein KI-Werkzeug mit **Datei-/Codeausführung und geeignetem 3D-Konverter** geben.
   Originalmodelle (CAD/STEP/FBX/OBJ/GLB usw.) und alle Vorgaben ausschließlich dort anhängen.
2. Die KI liefert ein fertiges Paket: `produkt.json`, echte GLB-Dateien mit eingebetteten Texturen und optional Bilder.
   Ein ZIP vorher entpacken. Ein Textchat ohne geeignete Werkzeuge kann die tatsächliche Konvertierung nicht zusichern.
3. Das komplette Paket an Codex weitergeben **oder** unter `/intern/produkte/ki-import` den Paketordner auswählen.
   Alternativ die zusammengehörigen Dateien gemeinsam auswählen. Flache Dateiauswahl funktioniert bei eindeutigen Dateinamen;
   bei gleichen Namen in unterschiedlichen Unterordnern den Ordner auswählen.
4. **Prüfen** kontrolliert Vollständigkeit und SHA-256, verarbeitet die Medien über den bestehenden Upload, verknüpft
   sie automatisch und prüft serverseitig auch die echten Modellnamen, Materialien, Bewegungen und Montageanker.
5. Das fehlerfreie Paket als **Entwurf** übernehmen. Die 3D-Vorschau und die mitgelieferten Konfigurationen prüfen,
   danach im bestehenden Produkt-Assistenten freigeben. Ein fehlerhaftes Paket lässt sich nicht mit „Trotzdem“ übernehmen.

Der Entwickler benötigt keine ursprünglichen Unterlagen oder frühere Chat-Historie: Definition, Quellenangaben,
Geometrie, Zuordnungen und Konfigurationsfälle sind im Paket enthalten. Fehlende Herstellerangaben bleiben als
`offeneFragen` erhalten. Mechanik-/Geometrieprobleme gehören in `blocker` und verhindern einen fertigen Import.

## Format `konfigurator-produktpaket`, Version 1

```text
produktpaket/
  produkt.json
  modelle/produkt.glb
  modelle/alternative-tuer.glb  (optional)
  bilder/produkt.png          (optional)
  README.md                   (optional: Quellen, Messungen, Grenzen)
```

```json
{
  "format": "konfigurator-produktpaket",
  "version": 1,
  "dateien": [{ "pfad": "modelle/produkt.glb", "sha256": "SHA-256 DER ECHTEN DATEIBYTES" }],
  "produkt": {
    "id": "hersteller-produkt",
    "name": "Produktname",
    "model": { "type": "glb", "file": "modelle/produkt.glb" }
  },
  "prueffaelle": [
    { "name": "Standard", "values": { "breite": "800" } },
    { "name": "Breit", "values": { "breite": "1200" } }
  ],
  "blocker": [],
  "offeneFragen": []
}
```

Das Schema oben zeigt die Hülle; `produkt` benötigt die vollständige Definition gemäß Prompt.
Ein **[vollständiges Beispiel](../data/ki-import/produktpaket/produkt.json)** samt echter GLB liegt in
`data/ki-import/produktpaket/`. Es ist ein ausdrücklich fiktiver Demoschrank, keine Herstellerrekonstruktion.
Ein vorhandener parametrischer Baukasten benötigt keine Dateien (`dateien: []`).

- Jede Modelldatei steht in `model.file`, auch bei `model.components[].model.file`.
- Bilder stehen als `paket:bilder/produkt.png` in `produkt.images` bzw. `model.images`.
- Alle benötigten Dateien stehen genau einmal in `dateien`, mit tatsächlicher SHA-256-Prüfsumme.
- Paketpfade sind relativ; absolute Pfade, `..`, Fremd-URLs und vorhandene Server-IDs sind ausgeschlossen.
- Bis 80 Medien (GLB je 150 MB, Bilder je 25 MB), Produktdefinition bis 5 MB, bis 40 Baugruppen, 2–100 Konfigurationsfälle.
- Importiert werden nur Daten/Medien. Mitgelieferte Python-/Blender-Skripte werden nicht ausgeführt.
- Die serverseitige Zuordnung akzeptiert nur Medien-IDs; Adressen und Metadaten kommen aus der eigenen Medienverwaltung.
- Bei Uploadfehlern bleibt ein existierender Produktentwurf unangetastet. Bereits verarbeitete Medien können in der
  Medienbibliothek verbleiben; Wiederholungen erkennen gleiche Dateibytes automatisch. Es gibt keine Löschung bestehender Daten.

## Maßänderungen und Mechanik

Ein GLB ist ein Auslieferungsformat und erhält keine CAD-Konstruktionshistorie
([Khronos-Spezifikation](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)). Die KI muss deshalb explizit liefern,
welche Teile wachsen, sich verschieben oder als Variante ausgetauscht werden.

`model.transforms` verändert einzelne benannte Teile relativ zum exportierten Zustand:

```json
[
  { "name": "Seitenwand_rechts", "position": ["({breite.mm}-800)/2", 0, 0] },
  { "name": "Boden", "scale": ["({breite.mm}-40)/760", 1, 1] }
]
```

`position` ist ein Versatz in physischen mm entlang der lokalen Elternachsen, `rotation` eine zusätzliche lokale
XYZ-Drehung in Grad, `scale` ein Faktor pro lokaler Achse um den Objektursprung. Eltern werden vor Kindern verändert.
Erlaubt sind Zahlen und Rechnungen mit `+ - * /`, Klammern und Merkmalsbezügen. Die Prüfung berechnet konservative
Wertebereiche über alle Merkmalswerte; Ausdrücke mit möglicher Division durch null werden abgelehnt.
Transformiert wird eine Kopie des Originalmodells pro Konfiguration; Änderungen sammeln sich nicht auf.

Danach greifen Raster, Sichtbarkeit, Materialien und Tür-/Schubgelenke. Türursprung bevorzugt direkt auf das
Scharnier legen (`pivot: [0,0,0]`). Wandstärken, Griffe und Scharniere werden separat gehalten.
`model.dimensions` skaliert dagegen das gesamte Modell; das ist nur bei konstruktiv geeigneten Modellen korrekt.
Für konstruktiv unterschiedliche Größen oder Formen sind getrennte Varianten-GLBs mit Bedingungen die bessere Wahl.
Der alte Plattform-Vertrag und das Produkt AST31 werden dadurch nicht geändert.

## Was automatisch geprüft wird und was anschließend zu prüfen bleibt

Automatisch: Dateien, Prüfsummen, GLB/Khronos, Modellnamen, Zuordnungen, Montage, numerische Wertebereiche,
Produktstruktur, Regeln, Artikel und die vollständigen Auswahlen aus `prueffaelle`. Die Prüffälle bleiben unter
`produkt.importChecks` im gespeicherten Entwurf erhalten. Fehlende Preise erscheinen weiterhin als „auf Anfrage“.

Die Konfigurationsprüfung ist **keine** geometrische Kollisions- oder Herstellerfreigabe. Maßhaltigkeit, richtige
Scharnierlage, Wandstärken, kollisionsfreie Bewegung und optische Übereinstimmung muss die erzeugende KI tatsächlich
prüfen und der Produktverantwortliche in der Vorschau kontrollieren. Bei unklarer Geometrie sind Varianten oder
gezielte manuelle 3D-Vorbereitung effizienter als wiederholtes Raten im Textchat. Kein aktueller Import kann aus
beliebigen unbeschrifteten Modellen automatisch verlässliche Konstruktionsregeln herleiten.

## Offline für Codex oder andere Programmieragenten

```bash
npm run ki -- prompt --datei produkt-prompt.md
npm run ki -- pruefen /pfad/zum/paket/produkt.json
npm run ki -- pruefen /pfad/zum/paket/produkt.json --korrektur
```

Die Offline-Prüfung liest die tatsächlichen Dateien neben `produkt.json`, prüft SHA-256 und GLB-Inhalte und kontrolliert
Zuordnungen und Anker. Symlinks außerhalb des Paketordners werden abgelehnt. Kein Datenbankzugriff, kein Upload.
Exit-Codes: 0 ohne Fehler, 1 mit Befunden, 2 bei unlesbarer JSON-Datei. `--ausgabe` allein installiert keine Medien;
für den vollständigen Import die Oberfläche oder die API verwenden.

Die API bleibt kompatibel. Bei einem Paket zusätzlich `dateien: { "modelle/produkt.glb": "<hochgeladene Medien-ID>" }`
an `pruefen` und `uebernehmen` senden; die Dateiübertragung nutzt weiterhin die bestehenden Medienrouten
(auch den direkten Blob-Upload auf Vercel). Die JSON-Anfrage enthält keine großen Modelldateien.

---

# Bisherige Produktantworten (`schaefer-produkt`, Version 1)

Kataloge, Preislisten, Excel-Typenlisten, Fotos oder Zeichnungen in ein KI-Werkzeug geben, die KI erzeugt daraus
eine vollständige Produktdefinition (alle Auswahlmöglichkeiten, Regeln, Artikelnummern, Preise, 3D-Einstellungen),
der Konfigurator prüft sie und legt sie als **Entwurf** an. Veröffentlicht wird erst nach Freigabe im Produkt-Assistenten.

## 1. Im Mitarbeiterbereich (für alle)

**Produkte → „Mit KI importieren“** (`/intern/produkte/ki-import`, Recht „produkte“):

1. **Prompt kopieren** (optional Produktname und Hinweise eintragen, z. B. „nur Breiten 545 und 1055 mm, Preise aus Liste 2027“)
   oder als Datei speichern.
2. Prompt im KI-Werkzeug einfügen, Unterlagen anhängen, absenden.
3. **Die komplette Antwort** einfügen (Fließtext + Codeblock ist in Ordnung) oder die `.json`/`.md`-Datei hineinziehen → **Prüfen**.
4. Prüfbericht lesen: Kennzahlen (Merkmale, Kombinationen, Stichprobe ohne Artikel), offene Fragen der KI, Fehler/Warnungen/Hinweise
   mit Lösungsvorschlag. Bei Fehlern **„Korrektur-Prompt kopieren“** → in dieselbe KI-Unterhaltung einfügen → neue Antwort erneut prüfen.
5. **Als Entwurf anlegen** – als neues Produkt oder als Ersatz für den Entwurf eines vorhandenen Produkts (der veröffentlichte Stand bleibt unberührt).
   Mit Fehlern nur nach ausdrücklicher Bestätigung; Veröffentlichen ist erst ohne Fehler möglich.

## 2. Was der Prompt der KI mitgibt

Der Prompt wird **aus dem Code erzeugt** (`shared/ai-import.js → buildPrompt`) und ist dadurch immer aktuell:

- Format `schaefer-produkt` Version 1 mit Erklärung jedes Felds (Merkmale, Sichtbarkeit, Regeln, Stückliste mit Artikeltabellen, Vorlagen).
- **Alle 3D-Baukästen mit allen Parametern** (Typ, Einheit, erlaubte Werte, Standard) aus `shared/builders-meta.js`,
  Platzhalter-Syntax (`{merkmal}`, `{merkmal.attribut}`, `{abteile} * 300`), GLB-Zuordnung (Bauteile, Materialien, Bewegungen).
- Die RAL-Farben, die das 3D-Modell kennt.
- Ein vollständiges, gültiges Beispiel (`data/ki-import/beispiel-produkt.json`, aus dem Kleiderspind abgeleitet).
- Harte Regeln: genau ein JSON-Block, **keine erfundenen Artikelnummern oder Preise** (fehlt etwas → `null` + `offeneFragen`), Quellen angeben,
  Selbstprüfung vor der Ausgabe.

## 3. Was geprüft wird (gleicher Code in Browser, Server und Kommandozeile)

| Stufe | Funktion | Beispiele |
|---|---|---|
| Einlesen | `extractJson` | Codeblock oder Fließtext; bei kaputtem JSON die Fehlerstelle und typische Ursachen (abgeschnitten, Kommentare, Komma) |
| Vereinheitlichen | `normalizeImport` | Hülle `produkt`, ID → Kleinbuchstaben/Bindestrich, Zahlen-IDs → Text, Regeln mit mehreren Wirkungen teilen, „1.299,00 €“ → 1299 |
| Struktur | `structuralIssues` | Bezüge in Regeln/Sichtbarkeit/Tabellen/Vorlagen, genau ein Hauptartikel, doppelte Kombinationen, fehlende Nummern, Preistypen |
| 3D | `structuralIssues` | Baukasten vorhanden, unbekannte Parameter, Platzhalter-Bezüge, **Stichprobe über 80 Auswahlen**: jeder Parameter ergibt gültige mm/Zahl/RAL/Auswahl; GLB-Bezüge |
| Fachlich | `checkProduct` (wie Produkt-Assistent) | Begründungspflicht für Regeln, Standardauswahl ergibt Artikel, Artikeltabelle vollständig |
| Ergebnis | `analyzeImport` | `ok`, sortierte `issues` (fehler/warnung/hinweis mit Bereich, Pfad, Lösung), Kennzahlen |

Der Server prüft beim Übernehmen **selbst** – dem Browser wird nichts geglaubt.

## 4. Schnittstelle (für eigene Werkzeuge)

Alle Routen brauchen eine Mitarbeiter-Sitzung mit Recht `produkte` und die übliche CSRF-Kopfzeile.

| Methode & Pfad | Körper | Antwort |
|---|---|---|
| `GET /api/intern/ki-import/vorlage?produktname=&hinweise=` | – | `{ format, version, prompt }` |
| `POST /api/intern/ki-import/pruefen` | `{ text }` (KI-Antwort) oder `{ definition }` | `{ definition, notes, offeneFragen, bericht, korrekturPrompt }` |
| `POST /api/intern/ki-import/uebernehmen` | `{ text \| definition, ziel: "neu" \| "<produkt-id>", expectedRevision?, trotzFehlern? }` | `{ ok, id, revision, neu }` |

Fehlercodes: `422 ki_json` (kein JSON), `422 ki_format` (kein Produktobjekt), `422 ki_grunddaten` (ID/Listen ungültig – nie übernehmbar),
`409 ki_fehler` (Fehler vorhanden, `trotzFehlern` nicht gesetzt), `409 veraltet` (Entwurf wurde inzwischen geändert).
Gleiche ID wie ein vorhandenes Produkt bei `ziel: "neu"` → eigener Entwurf mit Zusatz (`…-2`), nichts wird überschrieben.

## 5. Kommandozeile (auch für KI-Programmieragenten)

```bash
npm run ki -- prompt --name "Werkstattschrank FS" --datei prompt.md
npm run ki -- pruefen antwort.md
npm run ki -- pruefen antwort.md --korrektur
npm run ki -- pruefen antwort.md --ausgabe data/seed/products/10-neu.json
```

Exit-Code 0 = keine Fehler, 1 = Fehler gefunden, 2 = Datei/JSON unlesbar. Ein Agent kann so in einer Schleife
erzeugen → prüfen → korrigieren, bis Exit 0, und die Datei dann über die Oberfläche oder `POST …/uebernehmen` einspielen.

## 6. Pflege

- Neuer Baukasten oder Parameter: nur `shared/builders-meta.js` ändern – Prompt und Prüfung ziehen automatisch nach.
- Formatänderung: `IMPORT_VERSION` erhöhen, `normalizeImport` für alte Versionen erweitern, Beispiel und `tests/ki-import.test.mjs` anpassen.
- Das Beispiel muss fehlerfrei bleiben (Test „Beispielprodukt ist fehlerfrei“).
