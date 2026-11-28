# SCHÄFER Produktwelt (`/welt`)

Eigenständiges Projekt: eine vorgerenderte 3D-Landschaft im Siegerland, in der alle Geschäftsbereiche der SCHÄFER-Gruppe zu sehen sind – Betriebseinrichtungen, IT-Systems, Container Systems (KEG, IBC), Lochbleche, EMW Stahl-Service-Center, dazu eine kurze Erwähnung von SSI SCHÄFER und SCHÄFER SHOP. Besucher fliegen in Bereiche (Werk, Produktion & Werkstatt, Rechenzentrum, Brauerei, Chemie, Stadt), klicken Produkte an und kommen direkt in den passenden Konfigurator (Kleiderspind `/kleiderspind`, IT-Racks `/rack?p=…`) oder auf die Website des Geschäftsbereichs.

Die Konfiguratoren selbst bleiben unverändert; sie verlinken nur auf `/welt`.

## Aufbau

| Pfad | Was |
|---|---|
| `seite/` | Die Seite: `index.html`, `css/welt.css` (SCHÄFER-Linie wie die Konfiguratoren), `js/welt.js` (Navigation, Hotspots, Tafel, Produktfinder), `js/spieler.js` (nahtlose Fahrten und Schleifen), `bilder/` |
| `daten/welt.json` | Inhalte: Geschäftsbereiche, Bereiche der Welt, Produkte mit Einsatzorten, Konfigurator- und Website-Links |
| `daten/anker.json` | **Erzeugt** von `rendern.py anker`: Lage jedes Hotspots in jeder Ansicht (0…1) |
| `daten/quellen-schaefer.json` | Recherche der offiziellen Websites (Quelle für Texte, nicht ausgeliefert) |
| `medien/` | **Erzeugt** von `werkzeuge/medien.mjs`: Standbilder (WebP/AVIF), Fahrten und Schleifen (MP4, 2560 und 1280 breit), `medien.json` |
| `blender/` | Szene als Skripte: `karte.py` (Gelände, Fluss, Straßen, Bezirke, Verkehr), `ansichten.py` (Licht, Bestückung, Kameras, Hotspot-Anker), `welt.py` (Szene bauen), `rendern.py` (Bilder, Fahrten, Hotspots), `SPEC.md` (Vertrag für Bausteine) |
| `blender/assets/<name>/` | Bausteine (je ein Skript → `.blend`): `lkw`, `werk`, `rechenzentrum`, `branchen`, `betrieb`, `stadt`, `stadt2`, `freizeit`, `stadion`, `hafen`, `flughafen`, `design`, `stadtleben`, `realhaus` (fotorealistische Gebäude), `realbaum` (Laubbäume), `realwald` (Nadelbäume aus Poly Haven), `realgras`, `realauto`, `modernhaus`, `villen`, `architektur`, `ampel`, `produkte_real` (echte SCHÄFER-Produkte), `zukunft` (Türme, Brücken, Kreisverkehr, Überführungen, Leuchten, Ladesäulen), `stadtkern` (Stadtmitte: Stadthäuser grau/anthrazit mit Kiesdach, SCHÄFER-Pavillon, Ring-Skulptur und -Platz, weiße Bogen-, Mittelbogen- und Pylonbrücke, Glas-Bürohäuser, Autohaus, Sportplatz, Einfamilienhäuser, Altstadthäuser), `sketchfab` (heruntergeladene Modelle, s. u.) |
| `blender/quartier.py`, `blender/wasser.py` | Ufer-Quartier mit Allee, Kreisverkehr, Schrägseil- und Fußgängerbrücke, Kai, Überführungen; fließendes Wasser (Flow-Map) |
| `blender/stadtmitte.py` | Stadtmitte am Nordufer (nach Referenzbildern 11/2026): Bogenbrücke, Uferkreisel, Alleen, Ufergrün, Hangwald, Auwald am Mündungslauf. Lage und Gassen in `karte.py` (3c), Flusskurve zur Mündung ins Meer in `karte.py` (3d), neue Viertel (Gewerbepark, Villen am See, Villen West) in `karte.py` (3e) und `ansichten.py` (2d), Gebäude und Blockrand (Häuserzeilen an jeder Straße) in `ansichten.py` (2c) |
| `werkzeuge/medien.mjs` | Renderbilder → weboptimierte Bilder/Videos + Manifest (Test: `tests/welt-medien.test.mjs`) |

`.blend`-Dateien und Einzelbilder (`welt/.render/`) sind nicht eingecheckt – sie entstehen jederzeit neu aus den Skripten.

## Neu erzeugen

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
# 1. Bausteine (nur wenn ein Skript geändert wurde)
$B -b --factory-startup --python welt/blender/assets/lkw/lkw.py        # usw. für alle Ordner unter assets/ (im jeweiligen Ordner starten)
# 2. Gesamtszene
$B -b --factory-startup --python welt/blender/welt.py
# 3. Hotspots, Bilder, Fahrten, Schleifen (Cycles, GPU)
$B -b welt/blender/welt.blend --python welt/blender/rendern.py -- alles
# 4. Weboptimieren
node welt/werkzeuge/medien.mjs
```

Einzeln: `rendern.py -- standbild werk`, `-- schleife uebersicht`, `-- fahrt rechenzentrum`, `-- anker`; Probe in klein: `--vorschau`.

## Wie die Bewegung nahtlos wird

- Alles Bewegte (Lkw, Autos, Windräder, Lüfter) ist periodisch in 12 s (`karte.SCHLEIFE_S`). Fahrzeuge fahren in Mustern, deren Länge Tempo × 12 s ist.
- Hinfahrt endet zur Zeit 0 → erstes Bild der Bezirksschleife ist das letzte Bild der Fahrt (harter Schnitt, unsichtbar).
- Rückfahrt endet bei 3 s → die Übersichtsschleife startet dort (`spieler.js`, `FAHRT_S`).
- Beim Heranfliegen hebt sich das Dach der Gebäude ab und blendet aus (Aufschnitt), beim Wegfliegen kommt es zurück.

## Inhalte pflegen

Texte, Produkte, Einsatzorte und Links stehen in `daten/welt.json`. Ein Einsatzort ist `[Bereich, Anker]`; den Anker legt `blender/ansichten.py` (`ANKER`) über Objektnamen fest. Neuer Hotspot: Anker ergänzen → `rendern.py -- anker` → Eintrag in `welt.json`.

## Ausliefern

`npm run build` kopiert `seite/`, `daten/welt.json`, `daten/anker.json` und `medien/` nach `public/welt/` (Vercel: Adresse `/welt`). Lokal liefert `server/local.js` die Welt direkt aus diesem Ordner, Videos mit Range-Anfragen.

## Fotomaterialien und Himmel (Poly Haven, CC0)

Böden, Straßen, Dächer, Fassaden, der Himmel (HDRI) und die Nadelbäume nutzen echte Fototexturen und Scans von Poly Haven (Lizenz CC0, keine Namensnennung nötig). Die Dateien (rund 1 GB) sind nicht eingecheckt; auf jedem Gerät einmal laden:

```bash
python3 welt/blender/assets/polyhaven/holen.py
```

Danach `assets/realwald/realwald.py` im Ordner bauen. Materialien entstehen über `assets/polyhaven/pbr.py`; `rendern.py` verknüpft die Bilder beim Start neu, falls der Ordner auf einem anderen Gerät liegt.

## Sketchfab-Modelle (CC BY 4.0)

Einzelne Gebäude (Bürohaus, Wohnanlage, Villen) stammen von Sketchfab. Die GLB-Dateien liegen in `blender/assets/sketchfab/quellen/` und sind **nicht eingecheckt** (20–70 MB je Datei); Herkunft, Urheber und Lizenz stehen in `blender/assets/sketchfab/QUELLEN.md`. Auf einem neuen Gerät dort laden und ablegen, dann `assets/sketchfab/sketchfab.py` bauen. Die Urheber sind im Fuß der Seite genannt (Pflicht bei CC BY). Neues Modell: Datei in `quellen/`, Eintrag in `MODELLE` (Maßstab prüfen), bei Lizenz „Sketchfab Standard“ nur nach Rücksprache verwenden.

## Fließendes Wasser

`blender/wasser.py`: Der Fluss nutzt eine Flow-Map mit zwei versetzten Phasen, die sich überblenden. Die Periode teilt 12 s, die Zeit kommt über einen Treiber `frame / 24` – Schleifen bleiben nahtlos. See, Meer und Hafenbecken bekommen windgetriebene Wellen.
