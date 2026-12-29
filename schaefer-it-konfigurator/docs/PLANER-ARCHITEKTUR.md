# IT-Planer: Aufbau

Der IT-Planer (`/planer`) ist die Vollbild-App für Planung und Vertrieb der IT-Systems: Räume einrichten, Schränke bestücken, Strom, Kühlung und Luftströmung rechnen, Angebot und Präsentation daraus erzeugen. Er setzt auf denselben maßhaltigen Modellen auf wie der Produktkonfigurator (`werkzeug/bau/`) und auf denselben Produktdefinitionen (`produkte/<id>/produkt.json`).

Kein Build-Schritt. Alles sind ES-Module, die Browser, Web Worker, Server und Tests gleich laden.

## Ordner

| Ordner | Inhalt | darf importieren |
|---|---|---|
| `planer/kern/` | Rechnen ohne Oberfläche: Datenmodell, Befehle, Kennzahlen, Simulation, Strom, Stückliste | nur relative Pfade: `../../werkzeug/bau/…`, `../../gemeinsam/…`. Kein `three`, kein DOM (läuft auch im Worker und in Node) |
| `planer/seite/` | Oberfläche: Hülle, gemeinsame Bausteine, ein Ordner je Modul | `kern/`, `ui.js`, `zustand.js`, `three` |
| `planer/server/` | Schnittstellen unter `/api/planer/…` | `server/`, `gemeinsam/`, `planer/kern/` |
| `planer/vendor/` | mitgelieferte Fremdbausteine (Preact mit htm) | – |
| `werkzeug/bau/planbar.js`, `planbar/*.js` | ein Eintrag je Produkt: Maße, Höheneinheiten, Luft, Kühlung, Strom, `bauen()` | `werkzeug/bau/` |

`app/`, `server/` und `gemeinsam/` bleiben produktneutral. Der Server liefert `/planer/…` und `/werkzeug/bau/…` als Dateien aus.

## Datenmodell (`planer/kern/modell.js`)

Ein Projekt ist ein JSON-Objekt. Maße in mm, Nullpunkt Raummitte auf dem Boden, x nach rechts, z nach vorn (im Grundriss nach unten), `dreh` in Grad gegen den Uhrzeigersinn von oben gesehen (wie three.js um y).

```
Projekt  { format: 1, id, name, kunde, ort, status, notiz, angelegt, geaendert, annahmen, schraenke[], geraete[], raeume[], positionen[] }
annahmen { strompreis €/kWh, co2 g/kWh, auslastung 0–1, zuluft °C, aussen °C (Jahresmittel), wachstum %/Jahr, usvGrad 0–1, nebenKw }
Schrank  { id 's1', name, produkt 'is1-rack', farbe '#…' (nur im Plan), werte {Merkmal: Wert, nur Abweichungen}, bestueckung [Einbau], auto { pdu, blenden }, notiz }
Einbau   { id, he (unterste HE, 1 = unten), geraet 'sa' (TECHNIK, EINBAU oder eigenes Gerät), name, watt?, kg?, notiz? }
Geraet   { id 'z0'…'zz' (eigenes Gerät), name, he, tiefe, kg, watt, netzteile, stecker 'c14'|'c20', gruppe, luft, farbe }
Raum     { id, name, notiz, imAngebot, varianteVon, breite, tiefe, hoehe, doppelboden, w {Merkmale des Produkts „serverraum“}, reihen[], objekte[] }
Reihe    { id, x, z (Mitte), r 0–3 (Front: 0 vorn, 1 rechts, 2 hinten, 3 links), plaetze[{ id, typ: Schrank-ID | 'K' SideCooler | 'L' Lücke, name }] }
Objekt   { id, art, x, z, dreh, name, … }
           saeule { breite, tiefe } · block { breite, tiefe, hoehe } (Mauer, Schacht, gesperrte Fläche) · tuer { wand 0–3, pos, breite }
           schrank { schrank: Schrank-ID } · produkt { produkt, werte } · text { text } · mass { x2, z2 }
```

Reihen sind das IS-1-System mit Seitenwänden, Trassen, Rohren, Einhausung. Alles andere (PX Rack, NT Box, Filialschrank, Micro DC, Kaltwassersatz …) steht frei als Objekt `schrank` oder `produkt` und lässt sich beliebig drehen. Varianten sind Kopien eines Raums mit `varianteVon`.

`bruecke.js` übersetzt einen Raum in die Werte `w`, die `werkzeug/bau/raum.js`, `raumplan.js` und `raumpruefung.js` erwarten. `produkte.js` hält die Produktdefinitionen und liefert `fertig(produkt, werte)` = alle Merkmale nach den Regeln.

## Befehle (`planer/kern/befehle.js`)

**Jede Änderung am Projekt ist ein Befehl**: `{ name, titel, beschreibung, parameter (JSON-Schema), tun(p, args) }`. `tun` ändert den übergebenen Entwurf `p` und darf einen Wert zurückgeben (z. B. neue ID). Oberfläche, Rückgängig und KI-Assistent benutzen dieselben Befehle. Neue Befehle eines Moduls stehen in `planer/kern/befehle/<modul>.js` und werden in `befehle.js` eingetragen.

`ausfuehren(projekt, name, args)` → `{ projekt, wert, text }`; unveränderte Teile behalten ihre Identität (`===`), damit Berechnungen gemerkt bleiben (`merken(fn)` in `merken.js`).

## Oberfläche

Preact mit `htm` (`planer/vendor/preact.js`): `import { html, useState … } from '../../vendor/preact.js'`.

- `zustand.js`: `z` (aktueller Stand), `tun(name, args)` (Befehl mit Rückgängig), `useZ(fn)` (Auswahl aus dem Stand, zeichnet nur bei Änderung neu), `setzen({…})` für reine Ansichtswerte (Modul, Auswahl, Darstellung), `melden(text)`, `dialog(Komponente, props)`.
- `ui.js`: alle Grundbausteine (Knopf, Feld, Zahl, Auswahl, Schalter, Register, Karte, Zeile, Kennzahl, Menü, Dialog, Leer, Balken, Symbol …). Module bauen keine eigenen Varianten davon, sondern ergänzen `ui.js` nur nach Absprache.
- `stil.css`: Farben, Abstände, Schrift als Variablen. Jedes Modul hat zusätzlich eine eigene CSS-Datei mit eigenem Präfix.
- Module melden sich in `module.js` an und werden erst beim Öffnen geladen: `{ id, name, symbol, taste, laden: () => import('./<modul>/modul.js') }`; `modul.js` exportiert `default { Flaeche, Links?, Rechts?, Fuss? }`.

### Auswahl

`z.auswahl` = Liste von `{ art: 'reihe' | 'platz' | 'objekt' | 'einbau' | 'schrank' | 'raum', id, … }`. 2D, 3D und Listen setzen und lesen dieselbe Auswahl.

### 3D (`planer/seite/szene/`)

`<${Szene} raum=${raum} modus="bearbeiten|ansehen" onBereit=${api => …} />`. Andere Module zeichnen über `api` in die Szene, sie bauen keine zweite:

```
api.THREE, api.scene, api.camera, api.canvas
api.raumZeigen(projekt, raum, ansicht) · api.schrankZeigen(projekt, schrank, { tueren: 'zu' | 'auf' | 'ohne' }) (ein Schrank in voller Genauigkeit)
api.gruppe(name) → THREE.Group in Metern, Nullpunkt Raummitte auf dem Rohboden (Technik steht auf doppelboden/1000)
api.neuZeichnen(), api.jedesBild(fn(dt)) → abmelden(), api.kamera({ von, nach, dauer }), api.foto({ breite, hoehe, hintergrund }) → Promise<Blob>
api.deckkraft(0–1) (Technik durchscheinend, z. B. für die Luftansicht), api.treffer(event) → { art, id, punkt } | null
api.frontbild(projekt, schrank, 'vorn' | 'hinten') → Promise<Bildadresse>: leerer Schrank ohne Türen, maßstäblich; darüber legt die 2D-Ansicht die Geräte
```

Genauigkeit: Der Raum steht in der Fernansicht (`grob`): ohne Schrauben und kleine Löcher, aber immer mit den echten Formen. Ersatzquader für Zukaufteile gibt es nicht. Was näher als 5 m ist, tauscht `nah.js` gegen dasselbe Modell wie im Produktkonfigurator (`Bau.genau`, `genaueNetze`). Damit das geht, nimmt jede `bauen`-Funktion eines Bausteins den Bau als zweiten Wert und liest `b.fern`: `b.baustein(key, name, (g, b) => …)`.

### Gestaltung

„SCHÄFER-Linie“ wie im Konfigurator, Werte in `seite/stil.css`: weiße Fläche, Überschriften in Open Sans 300, Hauptknöpfe als blaue Pillen, Auswahl mit 9 px Rundung und blauem Rahmen, graue Bühne mit schwebenden weißen Leisten (`.werkzeug`). Hell ist Standard, dunkel wählbar. Unter 980 px werden die Spalten zu Schubladen, die Knöpfe dafür stehen in der Fußzeile. In der Kopfzeile stehen nur Bereiche mit `fertig: true` (`seite/module.js`). Bilder der Vorlagen: `npm run vorlagenbilder`.

## Module und Besitz der Dateien

| Modul | Ordner | Inhalt |
|---|---|---|
| Projekt | `seite/projekt/`, `server/projekte.js` | Projektliste, Vorlagen, Assistent „Neues Projekt“, Kundendaten, Varianten vergleichen, Speichern lokal und im Team |
| Raum | `seite/plan/`, `seite/szene/` | Grundriss (2D) und 3D-Ansicht, Bibliothek zum Hineinziehen, Eigenschaften |
| Schränke | `seite/schrank/`, `kern/schrankplan.js`, `kern/schrankwerte.js`, `kern/einfuhr.js` | Rack-Editor je HE, Gerätebibliothek, eigene Geräte, Import aus Excel und CSV. `schrankplan.js` entscheidet allein über Platz: Vorschau beim Ziehen und Befehl `einbau.ablegen` rechnen dasselbe. Maße der Einbaufelder liest es aus dem 3D-Modell. `schrankwerte.js`: Auslastung und Hinweise |
| Klima | `seite/klima/`, `kern/luft/` | Luft- und Temperatursimulation im Raum, Kühlleistung, Ausfall. Genauigkeit und Grenzen: [`SIMULATION.md`](SIMULATION.md) |
| Strom | `seite/strom/`, `kern/strom/`, `kern/verkabelung.js` | Einspeisungen, Phasen, USV, Schema, Energie und PUE, Kabelliste |
| Prüfung | `kern/pruefung.js`, `seite/pruefung/` | alle Hinweise an einer Stelle, mit Sprung und Vorschlag |
| Angebot | `seite/angebot/`, `kern/stueckliste.js`, `server/preise.js` | Stückliste mit Artikelnummern, Preise (nur angemeldet), Ausgabe |
| Präsentation | `seite/zeigen/`, `server/freigabe.js` | Kundenansicht, Rundgang, PDF-Mappe, PowerPoint, DXF, GLB, STEP |
| Assistent | `seite/assistent/`, `server/ki.js`, `kern/autoplan.js` | Chat mit Befehlen, automatische Planung |

## Regeln

- Deutsch, einfache Sprache, wenig Text. Keine Gedankenstriche in der Oberfläche, keine Fachabkürzung ohne Erklärung per Tooltip.
- Zahlen mit Quelle: Katalog, Norm oder als „Annahme“ gekennzeichnet und in den Annahmen änderbar. Nichts schätzen und als belegt ausgeben.
- IT-Geräte neutral, ohne Marken, nie im Lieferumfang.
- Preise und Projektdaten verlassen den Server nur nach Anmeldung. Kundendaten gehen nie an die KI.
- Jedes Modul bringt Tests für seine Rechnung mit (`tests/planer-<modul>.test.mjs`).
- `werkzeug/bau/kern.js` und `anzeige.js` nur nach Absprache ändern.
