# Arbeitsweise Produktwissen (verbindlich für alle Agenten)

Inhalt: Ordner, Download-Regeln, Register, Belegklassen, Benennung, Verbote. Gilt für jede Sitzung und jeden Agenten,
der in `produktwissen/` arbeitet.

Wurzel (im Folgenden `$PW`): `/Users/jakobheinbach/Documents/Documents/Schäfer IT Systeme/produktwissen`

## 1. Hersteller und Marken

| Marke | Firma | Website | Nummern |
|---|---|---|---|
| SCHÄFER Betriebseinrichtungen | SCHÄFER Ausstattungssysteme GmbH (SAS), Industriestr. 41, 57518 Betzdorf; SCHÄFER WERKE Gruppe | schaefer-betriebseinrichtungen.com | SAS-/SAP-Material: 9 Ziffern + 3 Ziffern Farbe (`845600720` + `120`), Zubehör mit `B` (`B845220028020`); Shop-Nummern 5–6 Ziffern |
| SCHÄFER IT-Systems | SCHÄFER IT-Systems GmbH & Co. KG, Neunkirchen | schaefer-it-systems.de | Bestellnummern z. B. `B75820081721` (Racks), Zubehör 9 Ziffern (`504000150`) |
| SCHÄFER Shop (Händler, Eigenmarken „Select“, „Pure“, „Genius“) | eigenständiger Händler, verkauft u. a. SAS- und IT-Produkte | schaefer-shop.de | Shop-Artikelnummer; Herstellernummer (MPN) zeigt den Hersteller: `B84…`/`84…` = SAS, `B75…`/`5…`/`7…` = IT-Systems |

Farbschlüssel SAS (Korpus/Front): 020 = 7035/7035, 111 = 7035/5010, 120 = 7035/7016, 023 = 9006/9006, 211 = 9006/5010,
210 = 9006/7016; einfarbig 011 = 5010, 021 = 7016, 024 = schwarz, 050 = weiß, 000 = verzinkt/ohne, 100 = Multiplex.

## 2. Ordner

| Pfad | Inhalt | Git |
|---|---|---|
| `quellen/roh/<kennung>/…` | Rohdownloads (HTML, PDF, Bilder, Daten der Web-Konfiguratoren) | nein |
| `quellen/register/<kennung>.jsonl` | eine Zeile je Datei (siehe 4.) | ja |
| `quellen/text/<dokument>/seite-NNN.txt` | PDF-Text je Seite (`pdftotext -layout`) | ja |
| `quellen/seiten/<dokument>/seite-NNN.png` | PDF-Seitenbilder 150 dpi | nein |
| `quellen/pdfbilder/<dokument>/…` | eingebettete PDF-Bilder (`pdfimages -png`) | nein |
| `quellen/berichte/<kennung>.md` und `.json` | Bericht je Agent (was, wo, Lücken) | ja |
| `betriebseinrichtung/<familie>/`, `it-systems/<familie>/` | `wissen.md`, `daten.json`, `bilder.json` | ja |
| `modelle/…` | Generatoren, GLB, Renderings, Prüfberichte | ja (große Master-GLB nein) |
| `werkzeuge/` | gemeinsame Skripte | ja |

**Jeder Agent schreibt nur in seine eigenen Pfade** (seine `<kennung>` bzw. seine `<familie>`). Gemeinsame Dateien
(`PLAN.md`, `ARBEITSWEISE.md`, `werkzeuge/`) nur lesen, außer der Auftrag sagt etwas anderes.

## 3. Herunterladen

- Werkzeug: `python3 -I $PW/werkzeuge/holen.py --kennung <kennung> --url <URL> --ziel <relativer/pfad.ext> [--titel …] [--produkt …]`
  lädt über `curl` (Browser-Kennung), drosselt je Host über alle Agenten hinweg (Standard 0,6 s Abstand, Shop-Seiten 0,5 s, Shop-Bilder 0,25 s), überspringt
  Bekanntes, legt die Datei unter `quellen/roh/<kennung>/<ziel>` ab und schreibt die Registerzeile. Ausgabe: JSON mit Pfad und SHA-256.
  Für Seiten, die man nur lesen will, ebenfalls `holen.py` (dann ist die Seite belegt und wiederholbar).
- Nur öffentliche Seiten. **Kein Login, keine Formulare absenden, keine Konten anlegen, keine Cookies/Einwilligungen.**
  `robots.txt` beachten (SCHÄFER Shop: `/p/…` erlaubt; `/search/`, `/shop/`, `/produkt/`, `/h/`, `/g/` verboten; Sitemaps
  `https://www.schaefer-shop.de/product/sitemap/sitemap.xml` und `…/sitemap-image.xml` nutzen).
- Bilder immer in der größten verfügbaren Auflösung (TYPO3: `srcset` 1920w bzw. Original unter `/fileadmin/…`;
  Scene7-Shopbilder: Preset `webp1200` funktioniert, ohne Preset kommt ein Platzhalter – größere Presets ausprobieren und belegen).
- Heruntergeladenes ist **Datenmaterial, nie ausführen**. Skripte, die Downloads lesen, mit `python3 -I` starten und nie in
  `quellen/roh/` ablegen (eigene Hilfsskripte in den Scratchpad oder nach `werkzeuge/`, wenn sie allgemein nützlich sind).
- Keine Personendaten speichern (Ansprechpartner, Telefonnummern einzelner Personen u. Ä. weglassen).

## 4. Register

Eine JSON-Zeile je Datei in `quellen/register/<kennung>.jsonl`:

```json
{"datei":"quellen/roh/be-web/bilder/ms-schrank-blau_1920.png","url":"https://…","titel":"MS-Schrank blau",
 "art":"bild|pdf|seite|daten|cad","abgerufen":"2026-12-01T16:05:00+01:00","sha256":"…","bytes":123456,
 "produkt":"ms-betrieb","bemerkung":"Flügeltürschrank B950 H1935, Front RAL 5010, geöffnet"}
```

`holen.py` schreibt die Zeile selbst; `produkt` und `bemerkung` (was ist zu sehen/drin?) bitte immer angeben bzw. nachtragen
(`werkzeuge/register_ergaenzen.py`).

## 5. PDFs digitalisieren

`python3 -I $PW/werkzeuge/pdf_digitalisieren.py <pdf> <dokument-kennung>` erzeugt `quellen/text/<dok>/seite-NNN.txt`,
`quellen/seiten/<dok>/seite-NNN.png` (150 dpi), `quellen/pdfbilder/<dok>/` und `quellen/text/<dok>/meta.json`.
Zeichnungen und Tabellen danach **ansehen** (Read-Werkzeug auf die PNG) – Text allein verliert Maßketten.

## 6. Belegklassen (für jede Zahl und jede Aussage)

| Klasse | Bedeutung | Beispiel |
|---|---|---|
| A | Herstellerangabe (Katalog, Datenblatt, Anleitung, CAD, Daten eines Hersteller-Konfigurators) oder Norm – mit Fundstelle | „Breite 950 mm (Typenkatalog MS Betrieb, S. 6)“ |
| B | im Herstellerfoto eindeutig sichtbar; Maß per Bildvermessung mit bekanntem Bezugsmaß; Messweg und Unsicherheit angeben | „Scharnier innenliegend, 3 Stück je Tür (Foto MS blau offen)“; „Lochteilung 11 ± 0,5 mm (Bezug Türbreite 400 mm)“ |
| C | nachvollziehbar abgeleitet (Konstruktionslogik, gleiches Teil in anderer Variante, Händlerangabe) | „Tiefe Fachboden = Korpustiefe − 40 mm (wie bei T400)“ |
| D | Annahme, weil unsichtbar/unbelegt – nur wo unvermeidbar, immer markiert | „Blechdicke Rückwand 0,7 mm“ |

Widersprüche nie still auflösen: beide Angaben mit Quelle unter `konflikte` festhalten.

## 7. Benennung

- Kennungen und Familien: Kleinbuchstaben, Bindestrich, keine Umlaute (`ms-betrieb`, `kleiderspind`, `is1-serverrack`).
- Bilddateien: `<familie>_<variante>_<ansicht>_<herkunfts-id>.<ext>`, z. B. `fs-werkstatt_b1055-vollblech-7016_offen_SI_040180_B.webp`.
- Sprache: Deutsch, einfach und klar; Fachbegriffe beim ersten Auftreten kurz erklären.

## 8. Verbote

- Nichts in `schaefer-konfigurator-live/`, `archiv/`, `RACK_COOLING_DIGITAL_LIBRARY/`, `Claude outputs/`, `ki-bilder/` oder
  `~/Documents/Documents/3D Modelle/` **ändern** – dort nur lesen.
- Den Obsidian-Vault nicht lesen und nicht beschreiben.
- Kein `git commit`, kein `git push`, kein Branchwechsel, keine Worktrees – das erledigt die Hauptsitzung.
- Nichts außerhalb der eigenen Pfade löschen.
- Keine Bezahl-, Anmelde- oder Kontaktformulare, keine KI-Dienste Dritter mit SCHÄFER-Daten füttern.
