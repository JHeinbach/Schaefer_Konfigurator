# SCHÄFER Studio – neuer 3D-Konfigurator

Stand 18.10.2026. Kopie von `schaefer-konfigurator-live` mit komplett neu gebauter Konfigurator-Oberfläche. Server, Datenbank, Regel-Engine, Preise, Nummern und 3D-Baukästen sind unverändert übernommen. Neu ist nur die Seite unter `/` bzw. `/studio`. Der klassische Konfigurator bleibt unter `/konfigurator` erreichbar.

## Idee

Das Produkt ist die Bühne. Das 3D-Fenster füllt den ganzen Bildschirm, die Bedienung schwebt als monochrome Glasflächen darüber. Farbe kommt nur vom Produkt. Es gibt zwei Lichtstimmungen: **Nacht** (Showroom mit Spiegelboden) und **Tag** (Fotostudio). Als Schrift dient Geist; alles Messbare (Maße, Preise, Nummern) steht in Geist Mono.

## Aufbau

| Datei | Inhalt |
|---|---|
| `public/studio.html` | Seite, Overlays, Ebenen (Sortiment, Suche, Anfrage, Tastenkürzel) |
| `public/studio/studio.css` | Designsprache (Tokens, Themen, Glas, Konsole, Responsive) |
| `public/studio/js/stage.js` | 3D-Bühne: Softbox-Umgebungslicht, weicher Spiegelboden, VSM-Schatten, Kamera-Regie mit Insets, Übergänge, Türen, Klickpunkte, Maßlinien, Foto, USDZ |
| `public/studio/js/product.js` | Brücke zur Regel-Engine (`/shared/engine.js`): Kapitel, Optionen, Aufpreise, Sperren |
| `public/studio/js/main.js` | Ablauf: Laden, Auswahl, Vorschau, Kapitel, Übersicht, Suche, Anfrage, Teilen |
| `public/vendor/fonts/Geist*.woff2` | Schriften (SIL OFL, Lizenz liegt daneben) |

## Funktionen

- Ein **Kapitel-Dock** unten (Start mit Vorlagen → Gruppen der Produktdefinition → Übersicht) mit Kamerafahrt je Kapitel; bei passenden Baukasten-Ansichten etwa die Verschluss-Nahansicht.
- Eine **Optionsleiste** über dem Dock mit großen Kennzahl-Tasten, Karten, Farbfeldern, Schaltern und Stückzahl. An jeder Option steht der Aufpreis aus der Engine.
- **Vorschau beim Zeigen:** Das Produkt wechselt live, die Preisdifferenz erscheint am Preis, ein Klick übernimmt.
- **Übergänge:** Ein Standbild des alten Zustands löst sich kreisförmig vom Produkt aus auf. Ändern sich die Maße, folgt danach eine weiche Neu-Einpassung der Kamera.
- **Regeln:** Gesperrte Optionen sind gedimmt und nennen den Grund. Folgeänderungen meldet ein Hinweis mit „Rückgängig“.
- **Werkzeuge:** Blickpunkte (Gesamt, Front, Seite und die Ansichten des Baukastens), Maßlinien in 3D, Türen öffnen (auch per Klickpunkt oder Klick auf die Tür), Drehteller, Fokusansicht ohne Bedienung, Vollbild.
- **Übersicht:** Das Panel fährt rechts ein (mobil von unten), das Produkt rückt in die freie Fläche und dreht sich. Das Panel zeigt Endproduktnummer, Ausführung (jeder Wert springt ins Kapitel), Positionen, Stückzahl und Summen. Darunter liegen Anfrage, Link und Foto.
- **⌘K-Suche** über alle Optionen, Vorlagen, Befehle und Produkte.
- **Anfrage** über `/api/anfrage`, mit Vorschaubild.
- **Teilen** per `#cfg=`-Link, gleiches Format wie im klassischen Konfigurator.
- **Foto** als hochauflösendes PNG mit Bühnenhintergrund.
- **AR** (USDZ, nur iPhone/iPad).
- **Rückgängig/Wiederholen** (⌘Z / ⇧⌘Z). Der lokale Stand wird je Produkt gemerkt.
- **Tastatur:** ← → 1–9 Kapitel, Leertaste Türen, M Maße, R Drehen, T Nacht/Tag, H Fokus, F Vollbild, ? Hilfe.

## Starten

```bash
cd schaefer-konfigurator-studio && KOPIE_BEIM_START=0 PORT=5197 node server/local.js
```

Ohne `data/pglite` legt der Server eine frische lokale Testdatenbank aus den Seed-Daten an. Es findet kein Online-Abgleich statt.

## Offen

- Nicht geprüft: echte Geräte (iPhone/iPad, AR), schwache GPUs, Online-Daten mit mehreren veröffentlichten Produkten. Lokal ist nur der Spind veröffentlicht.
- Nicht übernommen: Kundenkonto/Speichern im Konto und Vertriebsfunktionen. Dafür bleibt der klassische Konfigurator.
