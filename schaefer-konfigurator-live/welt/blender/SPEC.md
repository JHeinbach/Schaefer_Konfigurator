# SCHÄFER Produktwelt – Vorgaben für 3D-Bausteine (Blender)

Die Produktwelt ist eine vorgerenderte Luftbild-Landschaft („Stadt“) mit allen Produkten der SCHÄFER-Gruppe.
Aus der Szene werden Standbilder (3840 × 2160) und Kamerafahrten (2560 × 1440, 30 fps) mit **Cycles** gerendert;
im Browser liegen darüber anklickbare Hotspots. Jeder Baustein wird von einem eigenen Python-Skript erzeugt
und später von `welt/blender/welt.py` in die Gesamtszene geladen.

## Vertrag für jedes Baustein-Skript

| Punkt | Vorgabe |
|---|---|
| Blender | 4.5 LTS, läuft headless: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/<name>/<name>.py` |
| Ausgabe | `welt/blender/assets/<name>/<name>.blend` (überschreiben, wird nicht eingecheckt) und Vorschaubilder `welt/blender/assets/<name>/vorschau/*.png` (Cycles, 1600 × 1000, je Sammlung mind. eine Schrägansicht) |
| Aufbau | **Eine Sammlung (Collection) je Baustein**, Name exakt wie im Auftrag (z. B. `lkw_sattelzug`). Keine Objekte außerhalb dieser Sammlungen außer Hilfsobjekten in einer Sammlung `_hilfe` (wird nicht geladen). |
| Ursprung | Bodenmitte des Bausteins = Weltursprung (0, 0, 0). Boden liegt auf Z = 0. |
| Ausrichtung | Z oben. Vorderseite (Einfahrt, Front, Haupteingang) zeigt nach **−Y**. |
| Maßstab | Echte Meter (Blender-Einheit = 1 m). Reale Maße, z. B. Sattelzug 16,5 m lang, 4 m hoch; Rack 0,8 × 1,2 × 2,0 m; KEG 50 l ≈ Ø 0,41 × 0,60 m. |
| Licht/Kamera | **Keine** Lampen, Kameras oder Welteinstellungen im Baustein (Licht kommt aus der Gesamtszene: Himmel „Nishita“ + Sonne). Für Vorschaubilder Licht/Kamera nur in `_hilfe` anlegen. Ausnahme: selbstleuchtende Materialien (Emission) für LED-Streifen, Bildschirme, Fenster nachts – sparsam. |
| Materialien | Principled BSDF, physikalisch plausibel (Metall: Metallic 1, Roughness 0,25–0,45; Lack: Roughness 0,35–0,55; Glas: Transmission). Prozedurale Texturen erlaubt. Bilddateien nur aus dem Repository (Logos, s. u.), Pfade **relativ zum Skript** auflösen und **in die .blend packen** (`bpy.ops.file.pack_all()`). Keine Downloads aus dem Internet. |
| Wiederholungen | Gleiche Teile (Räder, Racks, KEGs, Fenster) als verknüpfte Duplikate/Instanzen (`object.data` geteilt), nicht kopieren. |
| Dreiecke | Je Sammlung höchstens ca. 300 000 Dreiecke (ausgenommen Instanzen). Kanten mit Bevel (Modifier oder Geometrie), damit sie im Licht glänzen – das macht den Unterschied zwischen „Spielzeug“ und „Architekturmodell“. |
| Benennung | Objekte sprechend und ohne Umlaute benennen. Bewegliche Teile eigene Objekte mit Ursprung im Drehpunkt (Räder `rad_*` mit Ursprung in der Achse, Türen `tuer_*` im Scharnier, Dächer `dach*` – siehe unten). |
| Aufschnitt | Gebäude mit Innenleben haben ein **abnehmbares Dach**: alle Dachteile (inkl. Dachaufbauten) als Kinder eines Leerobjekts `dach` (Ursprung auf Traufhöhe, Mitte). Die Gesamtszene hebt das Dach beim Heranfliegen an und blendet es aus. Ohne Dach muss der Innenraum von schräg oben (ca. 45–60°, 25–60 m Entfernung) gut lesbar, aufgeräumt und vollständig eingerichtet aussehen. |
| Marke | SCHÄFER-Blau `#009FE3` (sRGB) als Akzent. Logos: `schaefer-konfigurator-live/public/assets/img/schaefer-it-systems-logo.png`, `…/schaefer-betriebseinrichtungen-logo.png` (983 × ~196, transparent), Zeichen (Schleife) `…/schaefer-zeichen-180.png`. Keine fremden Marken. |
| Stil | Hochwertige Architektur-/Industrievisualisierung, sauber und leicht idealisiert (wie eine Image-Broschüre): helle Fassaden, klare Kanten, realistische Proportionen, keine Comic-Optik. Aus 150–400 m Luftbild-Entfernung muss jeder Baustein auf einen Blick erkennbar sein, aus 25–60 m (Bezirksansicht) muss er Details zeigen. |
| Reproduzierbar | Kein Zufall ohne festen Seed. Das Skript erzeugt alles von null (factory-startup) – keine Handarbeit in der .blend. |
| Grenzen | Nur im eigenen Auftragsordner `welt/blender/assets/<name>/` schreiben. Nichts committen, nichts außerhalb des Auftrags ändern. |

## Namen (Blender-Namen sind dateiweit eindeutig)

`welt.py` sucht **innerhalb einer Sammlung nach Präfix**, nicht nach exaktem Namen:

- Abnehmbare Dächer: Leerobjekte, deren Name mit `dach` beginnt (z. B. `dach_werk_halle`, `dach_buero`) **und** die die Eigenschaft `obj["abnehmbar"] = True` tragen. Mehrere Dächer je Sammlung sind erlaubt; alle Dachteile sind Kinder davon.
- Fahrzeuge: `zugmaschine*`, `auflieger*`, `rad_*` (z. B. `rad_1_l_it`), Türen `tuer_*`, Lüfter `luefter_*`, Rotor `rotor*`.
- Wiederholungen innerhalb eines Bausteins: Sammlungs-Instanzen (`instance_type = 'COLLECTION'`) **oder** verknüpfte Duplikate sind beide in Ordnung – Hauptsache, die Daten werden geteilt.
- Mehrere Sammlungen in einer .blend-Datei, jede für sich am Ursprung (0, 0, 0), Boden Z = 0, vorn −Y.
- Prüfskript: im eigenen Ordner (`pruefen.py` oder am Ende des Hauptskripts).
- Ausnahmen (Ausbau 11/2026): Fahrbahn-Bausteine (`zk_schraegseilbruecke`, `zk_fussgaengerbruecke`, `zk_kreisverkehr`, `zk_ueberfuehrung_*`) reichen mit Pfeilern und Widerlagern unter Z = 0, ebenso `sk_bogenbruecke`; Platzflächen (`sk_ringplatz`, `sk_sportplatz`) liegen 0,2–0,3 m tief im Gelände. Der Baustein `sketchfab` liest heruntergeladene Modelle aus `quellen/` (nicht eingecheckt, Herkunft und Lizenz in `QUELLEN.md`); sonst gilt weiter: keine Downloads im Skript.

## Ablauf je Auftrag

1. Skript schreiben, headless ausführen, Vorschaubilder ansehen.
2. Mindestens **drei** Verbesserungsrunden anhand der Vorschaubilder (Proportionen, Kanten, Materialien, Lesbarkeit aus Luftbild-Entfernung).
3. Prüfskript: Sammlungen vorhanden, Ursprung/Boden (min Z ≈ 0), Maße im Soll, Dreiecke im Soll, keine fehlenden Bilder (`bpy.data.images` alle gepackt), keine Lampen/Kameras außerhalb `_hilfe`.
4. Ergebnis mit Dateiliste, Maßen, Dreieckszahlen und Prüfergebnissen melden.
