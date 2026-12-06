# AST31-Konfigurator (eigenständiges Projekt)

Konfigurator für den Arbeitstisch **AST31 / AST31-EL** von SCHÄFER Betriebseinrichtungen. Gestaltung und Bedienung sind
vom Kleiderspind BA26 übernommen (`schaefer-konfigurator-live/betriebseinrichtung/`), das Projekt ist aber eigenständig:
eine statische Seite ohne Server, ohne Build und ohne externe Abhängigkeiten. **Nicht live** und nicht mit Vercel verbunden.

## Starten

```bash
cd ast31-konfigurator
python3 -m http.server 8031        # oder ein beliebiger statischer Server
# Browser: http://localhost:8031/
```

Direkt als Datei (`file://`) geht es nicht, weil Browser ES-Module nur über HTTP laden.

## Was man einstellen kann

Alles, was der SCHÄFER-Web-Konfigurator (`/konfigurator/ast`) anbietet, plus das Zubehör aus Typenkatalog und Shop:

| Schritt | Auswahl |
|---|---|
| 1 Tisch | 4 Beispielkonfigurationen von SCHÄFER · Antrieb manuell/elektrisch · Breite 750/1500/2000 · Platte Melamin/Multiplex · Gestell 7035/9006 · Arbeitshöhe (stufenlos im Bereich) |
| 2 Blenden und Unterbau | Seitenblenden links/rechts/beidseitig in 4 Farben · Schubladenblock links/rechts/beidseitig in 6 Farbkombinationen + Sortimentskästen · Ablageboden Melamin/Multiplex |
| 3 Aufbau | ohne/niedrig (H 1035)/hoch (H 1615) · 0–3 Lochwände · 0–4 Verstellböden · 0–2 Laufschienen · Energieleiste · LED-Leuchte |
| 4 Halter und Zubehör | Handy-, Tablet-, Monitorhalter, Monitorhalter mit Tastaturablage, Becherhalter offen/geschlossen (je mit Anzahl) · Spreizmuttersets · Rollwagen |
| 5 Anordnung | automatisch oder **frei**: jede Lochwand, jeden Boden (Höhe, Vorschub, Neigung) und die Energieleiste per Ziehen oder Regler im 38-mm-Raster setzen; Ort jedes Halters (Säule links/rechts, Lochwand, Gestell) |
| 6 Zusammenfassung | Bild, Maße, Auswahl mit „Ändern“, Stückliste mit SAS- und Web-Nummern (Vertriebsansicht: Preise und Summe), Konfigurationscode |
| 7 Anfrage | Stückzahl, Kontaktdaten, Nachricht → E-Mail an `konfigurator@schaefer-werke.de` (Postfach muss die IT noch einrichten; Adresse in `js/app.js`, `ANFRAGE_AN`) |

Nicht wählbare Kombinationen bleiben sichtbar, grau und mit „i“ samt Begründung (Regeln in `js/regeln.js`, Belege in `QUELLEN.md`).

Kopfleiste: Merken und Merkliste (im Browser), Teilen (Link), Code eingeben, Rückgängig/Wiederholen, Neu beginnen.
3D-Fenster: Ansichten (Perspektive, vorne, Seite, oben), Arbeitshöhe fahren (Pfeile halten; beim EL auch die Tasten am Bedienteil
im Modell anklicken – das Display zeigt die Höhe), Schubladen öffnen (Vollauszug, Schlüssel dreht), Vollbild,
Menü „Szene“ mit Hintergrund, Bemaßung, Beispielbestückung, Leuchte an/aus, Qualität sowie Downloads: Bild, 4K-Bild,
alle Ansichten, **3D-Modell als GLB**, Stückliste als CSV, Drucken. Fuß: „Schritt für Schritt“ / „Alles untereinander“, Kunden-/Vertriebsansicht.

Konfigurationscode: `AST31-XXXX-XXXX-XXXX-XXXX` (Mischbasis-Zahl über alle Merkmale, wie beim Web-Konfigurator); bei freier
Anordnung oder gewählten Halterorten folgt `~…` mit den Positionen. Der Link `?c=<Code>` öffnet die Ausführung.

## Vorschau (Blender-Renderings der exportierten GLB)

| | |
|---|---|
| ![Beispiel Montage](vorschau/beispiel-montage.png) | ![Beispiel EL voll](vorschau/beispiel-el-voll.png) |
| ![Beispiel Werkstatt](vorschau/beispiel-werkstatt.png) | ![Vollausstattung 1500](vorschau/vollausstattung-1500.png) |
| ![Vollausstattung 2000 seitlich](vorschau/vollausstattung-2000-seite.png) | ![Bedienteil AST31-EL](vorschau/el-bedienteil.png) |

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html`, `css/` | Seite und Gestaltung (SCHÄFER-Linie wie Kleiderspind) |
| `js/daten.js` | Katalog: Farben, Tische, Zubehör, Artikelnummern, Preise, Maße, Beispielkonfigurationen |
| `js/regeln.js` | Regeln mit Begründung, Anordnung, Stückliste, Konfigurationscode |
| `js/modell/` | 3D-Modelle, parametrisch in mm: `tisch.js` (Platte, Gestell manuell/EL, Blenden, Bedienteil), `aufbau.js` (Portal, Lochwand, Verstellboden, Laufschiene, Leuchte, Energieleiste), `zubehoer.js` (Halter, Schubladenblock, Rollwagen), `bestueckung.js` (Werkzeug, Kästen), `werkstoff.js` (RAL-Lacke, Lochblech, Holz, Display), `teile.js` (Grundteile) |
| `js/buehne.js` | 3D-Bühne (three.js r169): Licht, Schatten, Kamera, Bemaßung, Animationen, Bild-/GLB-Export |
| `js/app.js` | Ablauf und Oberfläche |
| `modelle/` | fertige GLB (Meter, Y oben, Vorderseite +Z): Grundtische, Beispielkonfigurationen, Vollausstattung je Breite |
| `werkzeuge/` | `glb-export.mjs` (GLB in Node erzeugen), `render.py` (Prüfrenderings mit Blender), `vergleich.html` (Foto gegen Modell, siehe unten), `node-browser.mjs` |
| `tests/` | Regeln, Code, Stückliste; Modelle (Maße, Hub, Kollisionen, Vollauszug, Neigung); Oberfläche (jsdom) |
| `vendor/` | three.js, Open Sans (lokal) |

## Prüfen und erzeugen

```bash
npm test                                                    # Regeln + 3D-Modelle (Node ≥ 20, keine Pakete nötig)
JSDOM_PFAD=/pfad/zu/node_modules/jsdom npm test             # zusätzlich die Oberfläche
node --import ./tests/three-loader.mjs werkzeuge/glb-export.mjs [ordner] [--alle]   # GLB neu erzeugen
python werkzeuge/render.py modelle/Beispiel_el-voll.glb bild.png 28 14 900 24        # Blender (bpy) Prüfbild
/Applications/Blender.app/Contents/MacOS/Blender -b -P werkzeuge/render.py -- modelle/Beispiel_el-voll.glb bild.png 28 14
```

### Foto gegen Modell

`werkzeuge/vergleich.html` stellt ein Referenzfoto aus `werkzeuge/referenz/` neben oder über das Modell (Kamera aus Azimut,
Höhenwinkel und Brennweite, Abstand und Lage werden auf den Umriss des Fotos eingepasst; `opt=1` sucht die Kamera selbst).
Die Fotos (SCHÄFER-Shop, Typenkatalog, Produktinformation, Beispielkonfigurationen) liegen nur lokal und sind nicht im
Repository; `QUELLEN.md` §1 nennt sie. Beispiele bei laufendem Server (`python3 -m http.server 8031`):

```text
/werkzeuge/vergleich.html?ref=SI_403881_C.jpg&az=0&el=16&fov=20&s={"antrieb":"manuell","breite":1500,"hoehe":850}
/werkzeuge/vergleich.html?ref=SI_403892_B_cut.png&az=-24&el=18&fov=20&modus=ueber&s={"antrieb":"el","platte":"MP"}
/werkzeuge/vergleich.html?fov=30&cam=-0.35,0.45,0.95,-0.72,0.2,0.37&s={"antrieb":"manuell"}      # freie Kamera, ohne Foto
```

## Genauigkeit

Hüllmaße, Höhenbereiche, Farben, Artikelnummern und Regeln sind Herstellerangaben. Gestelle, Blenden, Portal, Lochwand,
Verstellboden, Schubladenblock und Rollwagen sind nach den SCHÄFER-Fotos nachgebaut: Profile, Lochbilder und Lagen aus
orthogonalen Shopansichten in Pixeln gemessen und über bekannte Maße (Breite, Tiefe, Plattendicke, Lochraster 38 mm)
in Millimeter umgerechnet. `QUELLEN.md` §4 nennt für jedes Teil den Wert, das Foto und die Belegklasse; dort steht auch,
welche Unterlagen SCHÄFER liefern müsste, damit jedes Teil auf den Millimeter stimmt.
