# SCHÄFER Konfigurator: Produktordner bauen

Diese Anleitung richtet sich an KI-Entwicklungsumgebungen mit Dateizugriff und Node.js (zum Beispiel Claude Code, Codex oder Antigravity). Sie enthält alles, was für einen fertigen Produktordner nötig ist: Auftrag, Aussehen für Kunden, Qualitätsregeln, Dateiformat, Programmierschnittstelle und vollständige Vorlagen.

## 1. Auftrag

Aus den Unterlagen (3D-Modell als GLB, STEP, STL oder OBJ, Fotos, Katalogseiten) und kurzen Wünschen entsteht **ein Produktordner**. Er wird im Admin-Bereich des Konfigurators hochgeladen und ist danach ohne weitere Schritte online. Am Konfigurator selbst wird nichts geändert; alles Produktspezifische steckt im Ordner.

Vorgehen:

1. Unterlagen sichten. Was soll wählbar sein (Maße, Farben, Türen, Ausstattung, Zubehör)? Was gibt das Modell her (Einheit, Hochachse, Front, Teile- und Werkstoffnamen)?
2. Offene Punkte **gesammelt in einer Frage** klären. Nur fragen, was sich nicht aus den Unterlagen ableiten lässt.
3. `produkt.json` (was wählbar ist) und `aufbau.js` (wie das 3D-Modell entsteht) schreiben, Modelle nach `modelle/`, Fotos nach `bilder/`.
4. Selbst prüfen (Abschnitt 5), dann abgeben.

## 2. Was abgegeben wird

- Der Ordner `<produkt-id>/` oder dieselben Dateien als ZIP:
  ```
  <produkt-id>/
  ├─ produkt.json      Merkmale, Werte, Regeln, Nummern, Startseite
  ├─ aufbau.js         3D-Aufbau aus Modellen und einfachen Körpern
  ├─ modelle/*.glb     3D-Modelle (Meter oder Millimeter, siehe k.modell)
  └─ bilder/*.webp     echte Fotos (Startseite, Auswahl ohne 3D)
  ```
- Dazu zwei Sätze: was wählbar ist und was angenommen wurde.

**Hochladen:** Admin-Bereich → Produkte → „Produkt hochladen“ → Ordner oder ZIP hineinziehen. Der Prüfbericht zeigt Fehler und Hinweise; die Liste lässt sich kopieren und zurück an die KI geben. Danach „Als Entwurf speichern und ansehen“ und erst nach dem Ansehen veröffentlichen. Für Änderungen genügen `produkt.json` und die geänderten Dateien; der Rest kommt aus der letzten Version.

## 3. So sieht es für Kunden aus

- **Startseite:** eine Karte je Produkt. Die Bilder aus `startseite` wechseln sich ab; ein Klick öffnet genau diese Ausführung.
- **Konfigurator:** links die 3D-Bühne (drehen, zoomen, Türen und Schubladen per Klick öffnen, Ansichten Perspektive, Front, Innenraum, Seite, dazu Studio oder ein Raum als Hintergrund). Rechts die Schritte: **je Gruppe (`groups`) ein Schritt** mit Auswahlkarten. Am Ende Zusammenfassung und unverbindliche Anfrage. Preise stehen nie da, sie gibt es auf Anfrage.
- **Auswahlkarte:** Name, darunter eine kleine Zeile (`zusatz`) und ein Bild:
  - Farben: Sind alle Werte eines Merkmals RAL-Nummern, erscheinen sie von selbst als Farbfelder.
  - **Piktogramm:** kleine Strichzeichnung aus `piktogramm()` in `aufbau.js` (Abschnitt 4).
  - **Foto:** `bild` am Wert, für alles, was das 3D-Modell nicht zeigt (Zubehör, Zukaufteile).
- **Vorschaublase:** Verweilt die Maus auf einer Auswahl, erscheint eine Blase mit einem Bild der aktuellen Konfiguration **mit genau dieser Auswahl**. Das Bild rechnet der Konfigurator selbst aus dem 3D-Modell. Den Bildausschnitt wählt `ausschnitt` je Merkmal: `ganz`, `unten`, `innen` (alle Türen offen), `teiloffen`, `tuer`, `schloss` (Nahaufnahme). Der Text darunter kommt aus `hilfe` (am Wert, sonst am Merkmal). Daraus folgt: Was wählbar ist und im 3D sichtbar sein kann, muss sich im 3D-Modell auch sichtbar unterscheiden.
- **Zusammenfassung:** zeigt dieselben Piktogramme und Farbfelder.

## 4. Worauf es ankommt

**Nichts erfinden.** Maße, Farben, Varianten, Artikelnummern und Regeln nur aus den Unterlagen oder auf ausdrückliche Ansage. Fehlt etwas: fragen oder als Annahme nennen.

**Wenig Text.** Deutsch, einfache Sprache, Sie-Form. Namen kurz („1000 mm“, „Mit Sockel“), `zusatz` höchstens ein paar Wörter, `hilfe` ein Satz als Entscheidungshilfe, keine Werbesprache. Das Wichtigste zuerst wählen lassen; ein Schritt hängt nur von früheren ab.

**Piktogramme** (`piktogramm(merkmal, wert, werte)` liefert SVG-Text oder `''`):
- `viewBox="0 0 64 52"`, nur Linien: keine Füllungen, keine Farben, kein Text. Strichfarbe und -stärke setzt der Konfigurator (`currentColor`, gewählte Karte in Markenblau).
- Ein Stil für das ganze Produkt: gleiche Ansicht (meist von vorn), gleiche Proportionen, gleiche Bodenlinie.
- Zeigt genau den Unterschied dieser Auswahl und richtet sich nach der übrigen Auswahl (vier Abteile zeichnen, wenn vier gewählt sind).
- Entweder alle Werte eines Merkmals haben ein Piktogramm oder keiner. Farbmerkmale brauchen keins.

  ```js
  // in aufbau.js, im zurückgegebenen Objekt neben laden und aufbauen
  piktogramm(merkmal, wert, werte) {
    if (merkmal !== 'tueren') return '';                       // übrige Merkmale ohne Bild
    const n = Number(wert), b = 40, x0 = 32 - b / 2;
    let p = `<rect x="${x0}" y="8" width="${b}" height="36" rx="1"/>`;
    for (let i = 1; i < n; i++) p += `<path d="M${x0 + i * b / n} 8v36"/>`;   // Türfugen
    p += '<path d="M6 46.5h52" stroke-opacity=".35"/>';          // Bodenlinie, bei allen gleich
    return `<svg viewBox="0 0 64 52" aria-hidden="true">${p}</svg>`;
  },
  ```

**Fotos** (`bild`, `startseite`):
- Echte Produktfotos aus den Unterlagen, keine erzeugten Bilder.
- WebP, etwa 800 bis 1200 px Breite, einheitlicher Ausschnitt und ruhiger, heller Hintergrund. Je Merkmal dasselbe Format.
- Zubehör ohne 3D bekommt ein Foto und eine `hilfe`, damit die Vorschaublase etwas zeigen kann.

**3D-Modell:**
- Maßstab stimmt, das Produkt steht auf dem Boden, die Front zeigt nach vorn (+z), Nullpunkt in der Mitte der Standfläche.
- Türen drehen am Scharnier, Schubladen fahren gerade aus, keine Lücken und keine Durchdringungen in der kleinsten und der größten Ausführung.
- **Klein halten, damit das erste Bild schnell kommt:** Modelle web-tauglich komprimiert (meshopt), möglichst unter 3 MB je Datei. Was nur manche Ausführungen brauchen, in eigene Dateien legen und über `vorbereiten` nachladen; Beispielbestückung über `inhaltLaden`.

- **Austauschbar bauen:** Jedes sichtbare Teil ist ein eigener, sprechend benannter Knoten mit dem Nullpunkt am Befestigungspunkt (technische Beschreibung, „Damit sich Teile später einzeln austauschen lassen“).
- **Nur ein Teil ändern?** Dann nur dieses Teil als GLB abgeben, mit gleichem Namen, gleichem Nullpunkt und gleichen Werkstoffnamen. Sonst nichts anfassen.

**Regeln:** Jede unmögliche Kombination bekommt eine Regel mit verständlicher Begründung (`message`). Es darf keine Sackgasse geben: Jede Auswahl muss zu einer gültigen Ausführung führen.

## 5. Selbst prüfen

- `produkt.json` ist gültiges JSON (ohne Kommentare; die Beispiele unten mit `//` dienen nur der Erklärung). Dateinamen ohne Leerzeichen und Umlaute.
- `aufbau.js` ist ein ES-Modul mit `export default function (k) { … }` und verweist nur auf eigene Dateien (`./…`), `three`, `three/addons/…`, `konfigurator/kit` und `konfigurator/farben`. Kein Netzwerk, kein Browser-Speicher.
- Alle Dateien, auf die `produkt.json` und `aufbau.js` verweisen, liegen im Ordner; nichts Überflüssiges (Reste der Vorlage) bleibt liegen.
- Liegt der Quellordner `schaefer-configurator/` vor, zusätzlich `npm run paket -- pruefen <ordner>` und `PAKET=<ordner> npm test` (findet Sackgassen). Sonst übernimmt der Prüfbericht beim Hochladen diese Prüfung.
- Im Entwurf ansehen: kleinste und größte Ausführung, jede Farbe, offene Türen, Front und Seite, Vorschaublasen aller Merkmale.

Die folgenden Abschnitte sind die technische Beschreibung des Ordners, die Schnittstelle zwischen Konfigurator und Paket und vollständige Vorlagen.
