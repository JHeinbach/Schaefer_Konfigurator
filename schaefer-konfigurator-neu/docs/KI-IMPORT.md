# KI-Import – Produktdaten mit ChatGPT, Claude, Gemini & Co. erstellen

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
