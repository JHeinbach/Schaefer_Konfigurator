# Kleiderspind BA26 – 3D-Zubehör: Türmuster, schwarze Unterbauten, Räume

Inhalt: was bereitliegt, wie die Dateien aufgebaut sind, wie sie eingebunden werden und wie man sie neu erzeugt.
Stand 01.12.2026. **Türmotive und Unterbau sind eingebunden** (Merkmal „Türlüftung“, `bausatz.js`: `musterLaden()`, Werkstoff `unterbau`). **Seit 03.12.2026 auch die Räume** (`betriebseinrichtung/seite/js/szenen.js` statt `room-scenes.js`; ohne Vergleichsperson).

**Grundsatz: nichts erfinden.** Vorlage sind das CAD, die Fotos auf schaefer-betriebseinrichtungen.com (Betrieb → Kleiderspinde: Sockel 2/3/4 Abteile, Füße 3 Abteile, Sitzbank 3 Abteile, 2 Abteile, Sockel 3 Abteile gelocht) und – sobald vorhanden – der Katalog. Was aus Fotos geschätzt ist, steht als Schätzung im Code.

## 1. Was bereitliegt

| Datei | Inhalt | Größe |
|---|---|---|
| `public/assets/modelle/ba26-tuer-s-lochung.glb` | Lochfeld oben und unten wie im CAD, runde Löcher (Standard, lädt mit dem Bausatz) | 1,04 MB |
| `public/assets/modelle/ba26-tuer-kiemen.glb` | je 3 breite gepresste Lüftungskiemen oben und unten | 0,37 MB |
| `public/assets/modelle/ba26-tuer-lochung.glb` | „gelocht“: senkrechter Lochstreifen | 4,28 MB |
| `public/assets/modelle/ba26-tuer-<muster>-ohne.glb` | je Muster 300 mm durchgehend/halb **ohne Schloss und Schlossloch**: linke Tür der Doppel-Abteile (KL26-SW, -W4FB, -W8FB), lädt nur dort | 0,15–1,77 MB |
| `public/assets/modelle/ba26-ablage.glb` | Beispielbestückung der Fachböden (`tools/ba26-ablage.py`): Kleidungsstapel (zwei Farbsätze), Frotteehandtücher, Brotdose, Thermoskanne – Stoffe mit gerechneter Gewebe- bzw. Frotteestruktur; lädt mit der Beispielbestückung, füllt jedes freie Fach | 1,01 MB |
| `public/assets/modelle/ba26-unterbau.glb` | `sitzbank` in Schwarz (RAL 9005); `fuss` und `sockel` daraus werden nicht mehr genutzt (Füße und Sockel baut `bausatz.js` nach den Fotos) | 0,54 MB |
| `public/assets/modelle/raeume/ba26-raum-umkleide.glb` | Umkleide | 0,42 MB |
| `public/assets/modelle/raeume/ba26-raum-werkstatt.glb` | Werkhalle | 0,48 MB |
| `public/assets/modelle/raeume/ba26-raum-buero.glb` | Personalraum | 0,80 MB |
| `public/assets/modelle/raeume/ba26-raum-beton.glb` | Sichtbeton | 0,78 MB |

Alle Dateien: glTF 2.0, Y oben, Vorderseite +Z, Meter, Geometrie mit `EXT_meshopt_compression` (wie der Bausatz, `MeshoptDecoder` ist im Lader schon gesetzt), Texturen als WebP. Geprüft mit dem `GLTFLoader` der Seite.

## 2. Türmuster

Abgeleitet aus den vier echten CAD-Türen des Bausatzes. Außenmaße, Abkantungen, Schlossloch und Drehpunkt sind **identisch** mit `tuer-300`, `tuer-400`, `tuer-300-halb`, `tuer-400-halb` – nur das Türblatt im Musterbereich ist neu (echte Geometrie mit Blechdicke 0,55 mm, Lochwänden, Hauben).

- Knotennamen: `tuer-<muster>-<300|400>[-halb]`, z. B. `tuer-kiemen-400-halb`; ohne Schloss `tuer-<muster>-300[-halb]-ohne` (extras zusätzlich `ohneSchloss: true`, Schlossloch eben geschlossen)
- `extras` wie im Bausatz: `breite`, `hoehe`, `mitteX`, `unterkante`, `z`, `band`, `schloss`, `min`, `max` – dazu `muster`
- Werkstoff `tuer` (folgt also der gewählten Türfarbe)

| Muster | Ausführung |
|---|---|
| `s-lochung` | Lochfeld aus dem CAD: Mitten und Durchmesser (3–7 mm, nach unten kleiner) aus den CAD-Löchern gelesen, als echte Kreise (24 Segmente) neu gebaut; 192 Löcher (300 mm) bzw. 288 (400 mm) in zwei Feldern |
| `kiemen` | Select-Fotos 26760C/137222D (gleiches Muster wie das SCHÄFER-Foto „2 Abteile“): je Feld 3 Kiemen, Teilung 45 mm, Länge 43 % des Türblatts (110 / 153 mm), Haube 16 mm hoch, 5 mm Vorstand, runde Enden, Öffnung nach unten; Mitte der obersten Kieme 95 mm unter der Oberkante, der untersten 107 mm über der Unterkante (seit 08.12.2026, vorher 80/118 mm, 7 mm). Ohne Etikettenfach (das Foto zeigt eins; Jakob: ohne) |
| `lochung` | Foto „Sockel 3 Abteile gelocht“: Rundloch 6 mm, 60° versetzt, Teilung 11 mm; Streifen 9 bzw. 13 Lochreihen breit (≈ 94 / 138 mm), 150 mm von oben, 210 mm von unten (halbe Tür 75 / 105 mm). Ohne Etikettenfach |

Die CAD-Türen im Bausatz (`tuer-300` …, Löcher als grobe Vielecke) dienen nur noch als Rückfall, solange die Musterdatei lädt.

**Einbinden** (`betriebseinrichtung/seite/js/bausatz.js`): Musterdatei zusätzlich laden und ihre Knoten wie die Bausatzteile in `B.teile` übernehmen; in `tuerVon(i)` den Namen um das Muster erweitern:

```js
const variante = muster === 's-lochung' ? `tuer-${b}${h ? '-halb' : ''}` : `tuer-${muster}-${b}${h ? '-halb' : ''}`;
```

Schloss (`schloss`), Drehpunkt, Öffnen und Trefferkörper funktionieren unverändert, weil die `extras` gleich sind. Für die Auswahl braucht das Produkt `kleiderspind-ba26` ein neues Merkmal (z. B. `tuermuster` mit SAP-Namen) – das ist Teil der Einbindung.

## 3. Unterbauten in Schwarz

| Knoten | Herkunft | `extras` |
|---|---|---|
| `fuss` | Fußrohr 30 × 30 mm + Verstellgleiter aus dem CAD | `hoehe` 0,15 (wie im Bausatz) |
| `sitzbank` | Sitzbankgestell aus dem CAD; Gestell schwarz, Latten `buche` | `dehnung`, `spiel`, `hoehe` (wie im Bausatz) |
| `sockel` | neu: Blechrahmen 1,5 mm, 100 mm hoch, gerundete Ecken, Abkantung oben/unten 15 mm, Front 25 mm zurückgesetzt, innen vier Stellfüße | `dehnung` 0, `spiel` 0,772, `hoehe` 0,1 |

Schwarz ist der neue Werkstoff **`unterbau`** (RAL 9005, Pulver seidenmatt). Kunststoff, Zink und Stahl der Kleinteile bleiben wie im Bausatz.

**Einbinden:** Datei laden, Knoten in `B.teile` übernehmen (sie ersetzen `fuss` und `sitzbank` gleichen Namens) und in `material()` ergänzen:

```js
case 'unterbau': return powder('9005');
```

Sockel wie die Sitzbank symmetrisch dehnen – er ist für 900 mm Korpus gebaut (890 mm breit):

```js
root.add(teil(B, 'sockel', farben, { um: W - 0.9, symmetrisch: true }));
```

Damit entfällt die `RoundedBoxGeometry` im Zweig `a.unterbau === 'sockel'`. Kürzen geht bis 600 mm Korpus (Spiel 772 mm), verlängern beliebig.

## 4. Räume

Vier gestaltete Räume passend zu den Umgebungen der Seite (`umkleide`, `werkstatt`, `buero`, `beton`). Nicht fotorealistisch, sondern wie ein ruhiges Interior-Rendering: wenige abgestimmte Farben je Raum, weiche Oberflächen, Designerstücke (Jakob, 03.12.2026). Alles ist Geometrie aus `tools/ba26-raeume.py`, die Texturen (Terrazzo, Fischgrät, Ziegel, Beton, Travertin, Bouclé, Kunstdrucke …) rechnet das Skript selbst – keine fremden Modelle. Die Stücke sind freie Formen in der Art bekannter Klassiker, keine Nachbauten bestimmter Produkte. Die gestaltete Ecke steht bis gut 1 m neben dem Spind, so viel zeigt der Bildausschnitt; weiter außen geht der Raum ruhiger weiter.

| Raum | Ausstattung |
|---|---|
| Umkleide | Terrazzo, schmale Wandfliesen Salbei bis 1,20 m mit Messingabschluss; links Eichenbank mit Korb und Handtüchern, Garderobenleiste mit zwei Jacken (aus der Beispielbestückung), Kugelleuchte, Bogenhanf; rechts Wandkonsole mit Braunglasflaschen und Eukalyptus, Bogenspiegel, Hocker, Paradiesvogelpflanze, Handtuchstange |
| Werkhalle | polierter Estrich, Wand unten Petrol, oben weiß gestrichener Ziegel, schwarze Leitung; links Stütze in Ocker, Regal mit Stapelboxen, Bogenhanf; rechts Werkbank mit Schubladenschrank, Birken-Lochwand mit Werkzeug, zwei Emaille-Pendelleuchten, Drehhocker, runder Rollwagen |
| Personalraum | Fischgrät-Eiche, Wand Greige, Fenster in der Seitenwand; links Akustikpaneel, Tulpentisch auf rundem Teppich, zwei Schalenstühle, Papierleuchte, Pampas; rechts Sideboard mit Rillenfronten, Pilzleuchte, Bücher, angelehnter Kunstdruck, Mondvase mit Eukalyptus, Bouclé-Sessel, Travertin-Beistelltisch, Bogenleuchte, Paradiesvogelpflanze |
| Sichtbeton | glatter Sichtbeton mit Ankerlöchern, Mikrozement; links Stahlfenster, Eichenbank mit Keramik und Büchern, Bodenvase mit Pampas; rechts Eichenbord mit Keramik, Bouclé-Sessel, Travertin-Beistelltisch, großer Druck, Hocker, Paradiesvogelpflanze |

Aufbau jeder Datei:

```
raum-<name>      extras: wandZ (−0,30 = Vorderfläche der Rückwand), hoehe, spindTiefe, gespeichertFuerSpindbreite (0,9)
├─ feststehend   Boden und Rückwand (16 m breit), Sockelleiste – bleiben stehen
├─ links         extras { anker: 'links',  abstand } – Ursprung = rechte Kante der Gruppe (abstand je Raum, 0,15–0,25 m)
└─ rechts        extras { anker: 'rechts', abstand } – Ursprung = linke Kante der Gruppe
```

Ursprung der Datei = Boden unter der Mitte der Spindrückseite; der Spind steht 48 mm vor der Wand (wie heute in `room-scenes.js`: `box.min.z − 0,045`). **Damit jede Spindbreite passt**, die Seitengruppen nach der Spindbreite `W` setzen:

```js
raum.getObjectByName('links').position.x = -(W / 2 + links.userData.abstand);
raum.getObjectByName('rechts').position.x = W / 2 + rechts.userData.abstand;
raum.position.set(box.getCenter(v).x, 0, box.min.z + 0.252);   // Mitte des Spinds, Rückwand bei box.min.z − 0,048
```

Vor dem Spind bleibt der Boden frei (Türen öffnen 100°): Wandmöbel bleiben flacher als der Spind, Stücke im Raum halten Abstand zur Türschwenkung. Die Räume haben keine Decke und kein eigenes Licht – Licht, Schatten und Nebel kommen weiter von der Bühne (`product-stage.js`). Rück- und Seitenwand sind einseitig (von außen unsichtbar), wie bisher.

## 5. Neu erzeugen

Voraussetzungen: Blender 4.5, `npm install`. Arbeitsordner frei wählbar.

```bash
node tools/ba26-zubehoer.mjs entpacken /tmp/ba26
Blender -b --python tools/ba26-tuermuster.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/tuermuster-roh.glb
Blender -b --python tools/ba26-unterbau.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/unterbau-roh.glb
Blender -b --python tools/ba26-raeume.py -- /tmp/ba26
Blender -b --python tools/ba26-ablage.py -- /tmp/ba26/ablage-roh.glb
node tools/ba26-zubehoer.mjs packen /tmp/ba26
```

`Blender` = `/Applications/Blender.app/Contents/MacOS/Blender` (Mac) bzw. `blender.exe` (Windows). Nach einem neuen CAD-Export erst `node tools/ba26-bausatz.mjs`, dann diese Schritte. Maße der Muster stehen oben in `tools/ba26-tuermuster.py` (`muster_felder`), die Räume in `tools/ba26-raeume.py` (je Raum eine Funktion). Beim Einbinden `?v=` an den Adressen hochzählen.

## 6. Im Produkt (Merkmal „Türlüftung“)

Merkmal `tuermuster` (SAP-Name `KLEID_TUERLUEFTUNG`, bitte mit dem SAP-Team abstimmen) in der Gruppe „Ausstattung“ hinter „Unterbau“: `s-lochung` (Standard), `kiemen`, `lochung` („Gelocht“). Codes für den Typenschlüssel: SLOCH, KIEMEN, GELOCH.

In ein schon veröffentlichtes Produkt übernimmt es `npm run merkmal -- --produkt kleiderspind-ba26 --merkmal tuermuster --nach unterbau` (zeigt nur an) bzw. mit `--ausfuehren` (neue Version, alles andere bleibt); ein schon vorhandenes Merkmal ersetzt `--ersetzen`. Gegen die Cloud-Datenbank mit `DATABASE_URL=…` davor. Solange das Merkmal fehlt, zeigt die Seite keine Auswahl und baut die S-Lochung.

## 7. Füße und Sockel (01.12.2026)

- **Füße:** nur an den vier Ecken (Foto „Füße, 3 Abteile“), quadratisch und konisch, schwarz; 100 mm hoch (Schäfer Shop „Pure Kleiderspind … Füße“: H 1850 mm bei 1750 mm Korpus), oben 55 × 55 mm, unten 33 × 33 mm (Proportionen aus dem Foto geschätzt). In `bausatz.js` (`FUSS`), bis Katalogmaße vorliegen.
- **Sockel:** geschlossener schwarzer Kasten, 100 mm, vorn und seitlich bündig mit dem Korpus (Fotos „Sockel 2/3/4 Abteile“).
- **Sitzbank:** CAD-Gestell in Schwarz mit Buchenlatten, wie auf dem Foto.
