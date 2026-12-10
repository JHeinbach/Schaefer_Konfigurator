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
| `public/assets/modelle/raeume/ba26-raum-umkleide.glb` | Umkleide (Abschnitt 4) | 4,9 MB |
| `public/assets/modelle/raeume/ba26-raum-werkstatt.glb` | Werkhalle | 3,2 MB |
| `public/assets/modelle/raeume/ba26-raum-buero.glb` | Personalraum | 4,0 MB |
| `public/assets/modelle/raeume/ba26-raum-beton.glb` | Sichtbeton | 3,1 MB |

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

## 4. Räume (neu seit 08.12.2026)

Vier **geschlossene Räume** (Rückwand, Seitenwände, Decke, Sockelleisten), je nach einem Referenzraum nachgebaut (Jakob, 08.12.2026: Referenzräume suchen und 1:1 nachbauen, stimmig und ohne Fehler, nicht ultrarealistisch):

| Raum | Vorlage | Ausstattung |
|---|---|---|
| Umkleide | AJ Products „Warm & Vibrant“ (Umkleide für Mitarbeiter) | altrosa-beiger Putz, senfgelbe Filz-Akustikpaneele in Pillenform, helle Ahornbank mit Korb und Handtüchern, Pflanztrog, dunkelrote Lamellenwand, Samtsessel mit Pouf und Marmortisch, grau gesprenkelter Boden, Tür und Schuhregal am Eingang, Einbauleuchten |
| Werkhalle | Werkstatt von Dave Rome (Escape Collective, „Dream workshop“) | anthrazitfarbene Werkzeugwand mit Werkzeug in Reihen, Arbeitsplatte Buche massiv, schwarze Schubladen- und Hängeschränke mit LED-Leiste, Fachbodenregal mit SCHÄFER-Sichtlagerkästen, links daneben ein Werkstatt-Schubladenschrank, Epoxid-Boden, weiß gestrichener Ziegel mit dunklem Sockel, Pendelleuchten |
| Personalraum | AJ Products „Quiet & Natural“ (Pausenraum) | helle Eichendielen, salbeigrüne Wände, dunkelgrünes Filzpaneel im Eichenrahmen, Pflanztrog, weißer runder Tisch mit Schalenstühlen, schwarze Trommelleuchte, Fenster mit zartgrünen Gardinen, Sideboard mit Deko |
| Sichtbeton | Loft St John's Street (Emil Eve Architects) | Sichtbeton mit Fugen, Betondecke mit Unterzug, großes schwarzes Stahlfenster, Fischgrätparkett, große Pflanzen, Nussbaum-Sideboard mit Büchern und Vasen, Ledersessel auf Teppich, Papier-Stehleuchte, Bouclé-Sofa |

**Überarbeitung 08.12.2026 (Jakob):** Farben schlicht und modern, damit das blaue SCHÄFER-Logo überall passt (Umkleide hellgrauer Putz, hellgraue Filzpaneele, Eichenlamellen, blaugrauer Samtsessel; Personalraum warmweiß mit hellgrauen Stühlen; kein Tiefschwarz). SCHÄFER-Logo in 3D (`logo()`; Umrisse aus `tools/schaefer-logo-vektor.py` → `tools/vorlagen/`, Schriftzug und Band getrennt extrudiert, das Band trägt vorn das Originalbild bzw. dessen Helligkeit): Umkleide farbig auf der Lamellenwand, Werkhalle farbig über dem Spind, Sichtbeton farbig über dem Sideboard, Personalraum nur die Coils (`nur_band`) in gebürstetem Edelstahl, wo das grüne Filzpaneel hing. Pflanzen ohne Terrakotta-Topf – in modernen Töpfen (Zylinder, konisch, Schale) mit Erde, in Pflanztrögen direkt in der Erde. Sichtbeton: Sitzgruppe aus zwei Sesseln (Poly Haven „Modern Arm Chair 01“) um einen runden Tisch auf dem Teppich, Stehleuchte in der Ecke. Personalraum: Trommelleuchte höher (verdeckt die Coils nicht). Hängeleuchten sind je ein Teil.

**Logos (Stand 08.12.2026, später):** alle Wandlogos freistehend ausgeschnitten, 1 cm dick, 2,5 cm vor der Wand auf zwei kleinen Abstandhaltern aus Edelstahl (`abstandhalter()`: Strahltest, sie sitzen nur hinter dem Logo). Umkleide: statt der Filzpaneele die Coils (Kreisform) im Original-Blau. Personalraum: auf dem Sideboard ein 3D-Aufsteller (`coils_aufsteller()`): zwei gerollte Bänder, die wie im Logo ineinandergreifen (Zylinderschalen mit Lücke dort, wo das andere Band hindurchläuft, Enden schräg spitz), außen Blau, innen Silber, 30 cm hoch, wie im Logo geneigt, auf dem tiefsten Punkt auf einem flachen Edelstahlsockel stehend und zum Blick der Perspektive gedreht.

**Raumgröße:** Boden, Rückwand, Decke, Unterzug und Wandanstrich reichen genau von Seitenwand zu Seitenwand (vorher ±8 m). Sie tragen `extras.dehnen` und `extras.kachel`; `szenen.js` zieht ihre Ecken links und rechts des Spinds mit den Seitenwänden mit und führt die Texturkoordinaten nach (kein Verzerren). Das Fensterloch in der Rückwand rückt so mit dem Fensterrahmen (Gruppe „links“) – vorher klaffte bei breiten Spinden ein Spalt.

**Sichtregeln:** Was an einer Wand oder an der Decke hängt, trägt `extras.sicht` = `links`, `rechts`, `hinten` oder `decke` (im Skript `with haengt(…)`), der Außenraum hinter Fenstern `aussen`. `szenen.js` blendet ein Teil weich aus, sobald seine Wand bzw. Decke aus der Kamera nicht zu sehen ist (es fiele sonst „in der Luft“). Auf dem Boden stehende Teile bleiben, außer sie verdecken ≥ 28 % des Spinds oder füllen vor ihm ≥ 40 % des Bildes. Die Bühne ruft dafür je Bild `blick()` auf (auch bei Renderings).

**Überarbeitung 09.12.2026 (Jakob, für die Bewertung):** Werkhalle ohne Rolltor; in den Regalen Sichtlagerkästen wie im SCHÄFER-Shop (`sichtlagerkasten()`: konisch, Seitenwände vorn im Bogen abfallend, Griffleiste, Etikettenhalter; Form nach Shopfotos geschätzt, überwiegend SCHÄFER-Blau, einzelne grau). Links daneben der Arbeitstisch **AST31** (SCHÄFER-Shop pure, 1500 × 800 mm, Buche-Multiplex, mit Aufbauportal, Lochwand und Verstellboden) aus dem fotobasierten Modell `3D Modelle/AST31_1500_Multiplex_mit_Aufbau.glb` (Pfad über `AST31_GLB`); für das Web ohne Schrauben/Kabel und ohne Lochwände, Lochbleche flach schattiert, Pulverlack seidenmatt (≈ 107 000 Dreiecke, Werkhalle 5,7 MB). **Ein Teil = was zusammen steht:** Regal mit seinen Kästen, Pflanze mit Topf und Erde, Trog mit Erde und Pflanzen sind je ein Teil (`zusammen()`, `trog_fertig()`) – die Sichtregel blendet nie nur die Hälfte aus (keine schwebenden Kästen, kein leerer Topf). Edelstahl-Logo halbmetallisch (voll metallisch spiegelte es fast schwarz).

**AST31 wieder entfernt (09.12.2026, Jakob):** Die Werkhalle zeigt keinen Arbeitstisch AST31 mehr; `ast31()` bleibt im Skript für später (Werkhalle 4,2 MB).

**Schubladenschrank und Coils-Skulptur (09.12.2026, Jakob):** Links neben dem Regal steht wieder etwas: ein Werkstatt-Schubladenschrank wie unter der Werkbank (Korpus RAL 7035, sechs Schubladen RAL 5010, Buche-Platte, darauf drei Sichtlagerkästen; Maße geschätzt). Im Personalraum ersetzt eine **Coils-Skulptur** den alten Aufsteller („muss so gekippt sein, damit es passt“): `tools/schaefer-coils-anpassen.py` rekonstruiert die beiden Bänder des Emblems in 3D, indem es zwei gerollte Bänder samt Blickrichtung an das Logobild anpasst (≈ 96 % Übereinstimmung, Ergebnis `tools/vorlagen/schaefer-coils-3d.json`); `coils_skulptur()` dreht sie so, dass sie aus der Startansicht der Seite wie im Logo erscheint – Silber links, SCHÄFER-Blau rechts, Blech 2,5 mm mit gerundeten Kanten, auf einem Edelstahlstab über einer Bodenplatte. Wird die Startansicht der Seite geändert, in `buero()` den Parameter `kamera` mitziehen.

**Nach der Prüfung durch drei unabhängige Agenten (09.12.2026):** Werkhalle mit eigenem **Fachbodenregal** in Lichtgrau RAL 7035 (`fachbodenregal()`: Winkelstützen, Fachböden mit Abkantung, Kreuzverband) statt des fremden Stahl-Holz-Regals; Werkbank-Schränke in SCHÄFER-Werkstattausführung (Korpus RAL 7035, Fronten RAL 5010) statt Schwarz; Wandsockel mittelgrau bis 1,0 m (schwarze Spinde gehen nicht mehr unter); Karton und zweites Maßband entfernt. Umkleide: **Garderobe** (Eichenleiste mit Haken, Hutablage mit Handtüchern) statt der grauen Filzpillen an der Seitenwand. Personalraum: Platzhalter-Bilderrahmen entfernt, Aufsteller auf größerem Sockel (Ø 13 cm). Sichtbeton: schlanke Stehleuchte (Papierschirm auf Stahlrohr), ruhigeres Bouclé am Sofa. Fenster weniger überstrahlt (Außenbild sichtbar). Schalenstühle und runde Tische sind je ein Teil (Sichtregel). Pflanzen ragen nicht mehr in Wände. **Texturen:** Der Packer verkleinerte versehentlich alle Raumtexturen auf 512 px (Muster traf die leere URI eingebetteter Bilder); jetzt Wände, Böden und Logo 1024 px, geladene Texturen unter eindeutigem Namen.

**Stühle, Handtücher, Kontaktschatten (09.12.2026, Jakob: „wieso schweben die Stühle … die Handtücher“):** Personalraum mit **Eichenstühlen** (`eichenstuhl()`: massive Eiche geölt, konisch gedrechselte Beine, die hinteren laufen nach hinten geneigt bis zur gebogenen Formholzlehne, Polstersitz in greigem Bouclé auf einer Zarge, Filzgleiter; Maße wie ein üblicher Esszimmerstuhl) statt der Kunststoff-Schalenstühle. Umkleide: **Handtuchrollen** mit sichtbarer Spirale an den Stirnseiten, leicht unrund und abgeflacht; `ablegen()` senkt jede Rolle per Strahltest, bis sie auf dem Korbboden bzw. auf den beiden Rollen darunter aufliegt (vorher hing die obere Rolle 1,7 cm in der Luft). **Kontaktschatten** (`kontaktschatten()`): vorberechnetes Alphabild 1 mm über dem Boden unter Stühlen, Tischen, Bank, Korb, Sessel, Pouf und Sideboard – dunkel an den Füßen, weich unter Sitz und Platte; ohne ihn zeichnet die Schattenkarte die dünnen Beine nicht und alles wirkt schwebend. Er ist Teil des Möbels (Sichtregel), Werkstoff „Kontaktschatten …“ (`szenen.js`: wirft und empfängt keinen Schatten, schreibt keine Tiefe). Neu erzeugt: nur Umkleide (6,0 MB) und Personalraum (4,5 MB).

**Werkstoffe:** Texturen von Poly Haven (CC0; Farbe, Normalen, Rauheit), in der Farbe an die Vorlage angepasst – der Helligkeitsverlauf der Textur bleibt, der Farbton kommt aus dem Skript (`getoent()`). Kachelgröße aus der Poly-Haven-Angabe in cm, also im echten Maßstab. **Modelle von Poly Haven (CC0):** Topfpflanzen (vereinfacht auf ≤ 16 000 Dreiecke, ausgerichtet am Topf), Vasen, Ledersessel, Sideboard, Pendelleuchte, Stahlregale, Wanduhr, Bilderrahmen, Korb, Werkzeug, Karton. Glas dieser Modelle wird weggelassen (es erschiene schwarz). Klare, moderne Stücke (Filzpaneele, Lamellen, Bänke, Tische, Schalenstühle, Schränke, Werkzeugwand, Fenster, Tür, Gardinen, Pouf) baut `tools/ba26-raeume.py` selbst; Schuhe im Schuhregal kommen aus der Beispielbestückung.

Aufbau jeder Datei:

```
raum-<name>      extras: wandZ (−0,30 = Vorderfläche der Rückwand), hoehe, spindTiefe, gespeichertFuerSpindbreite (0,9)
├─ feststehend   Boden („boden“), Rückwand, Decke – bleiben stehen
├─ links         Seitenwand und Ausstattung links; extras { anker: 'links', abstand } – Ursprung = rechte Kante der Gruppe
└─ rechts        Seitenwand und Ausstattung rechts; extras { anker: 'rechts', abstand } – Ursprung = linke Kante der Gruppe
```

Wände, Decke und Boden sind **einseitige Flächen** (nur von innen sichtbar, die Kamera sieht von außen hindurch) und tragen `extras.schatten = false` – `szenen.js` lässt sie keinen Schatten werfen. Die Seitenwände gehören zu den Gruppen links/rechts und rücken mit der Spindbreite mit. Vor dem Spind bleibt der Boden frei (Türen öffnen bis 100°).

Größe (gepackt, Texturen WebP: Flächen und Logo 1024 px, Möbel 512 px): Umkleide 5,7 MB, Werkhalle 4,2 MB, Personalraum 4,0 MB, Sichtbeton 4,4 MB – geladen erst, wenn der Raum gewählt wird.

## 5. Neu erzeugen

Voraussetzungen: Blender 4.5, `npm install`. Arbeitsordner frei wählbar.

```bash
node tools/ba26-zubehoer.mjs entpacken /tmp/ba26
Blender -b --python tools/ba26-tuermuster.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/tuermuster-roh.glb
Blender -b --python tools/ba26-unterbau.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/unterbau-roh.glb
node tools/ba26-polyhaven.mjs /tmp/ba26          # Poly-Haven-Texturen und -Modelle (CC0) für die Räume
python3 tools/schaefer-logo-vektor.py             # nur wenn sich das Logo ändert (braucht Pillow und potrace)
Blender -b --python tools/ba26-raeume.py -- /tmp/ba26
Blender -b --python tools/ba26-ablage.py -- /tmp/ba26/ablage-roh.glb
node tools/ba26-zubehoer.mjs packen /tmp/ba26
```

`Blender` = `/Applications/Blender.app/Contents/MacOS/Blender` (Mac) bzw. `blender.exe` (Windows). Nach einem neuen CAD-Export erst `node tools/ba26-bausatz.mjs`, dann diese Schritte. Maße der Muster stehen oben in `tools/ba26-tuermuster.py` (`muster_felder`), die Räume in `tools/ba26-raeume.py` (je Raum eine Funktion). Beim Einbinden `?v=` an den Adressen hochzählen.

**Vorschaubilder im Menü „Szene“** (`public/assets/img/umgebungen/<raum>.webp`, 168 × 120 im Format der Kacheln, eingebunden in `UMGEBUNGEN` in `seite/js/app.js`): nach Änderungen an einem Raum neu aufnehmen. Lokal den Konfigurator öffnen (Standardspind, Türen zu), je Raum `__ks.Stage.setEnvironment('<raum>')`, den Spind ausblenden (`__ks.Stage.root.visible = false`; nur im Studio bleibt er sichtbar, sonst wäre die Kachel leer) und `await __ks.Stage.renderShot('hero', 700, 500, { samples: 24 })`, das Bild verkleinert als WebP (Qualität 80) speichern und `?v=` in `UMGEBUNGEN` hochzählen.

## 6. Im Produkt (Merkmal „Türlüftung“)

Merkmal `tuermuster` (SAP-Name `KLEID_TUERLUEFTUNG`, bitte mit dem SAP-Team abstimmen) in der Gruppe „Ausstattung“ hinter „Unterbau“: `s-lochung` (Standard), `kiemen`, `lochung` („Gelocht“). Codes für den Typenschlüssel: SLOCH, KIEMEN, GELOCH.

In ein schon veröffentlichtes Produkt übernimmt es `npm run merkmal -- --produkt kleiderspind-ba26 --merkmal tuermuster --nach unterbau` (zeigt nur an) bzw. mit `--ausfuehren` (neue Version, alles andere bleibt); ein schon vorhandenes Merkmal ersetzt `--ersetzen`. Gegen die Cloud-Datenbank mit `DATABASE_URL=…` davor. Solange das Merkmal fehlt, zeigt die Seite keine Auswahl und baut die S-Lochung.

## 7. Füße und Sockel (01.12.2026)

- **Füße:** nur an den vier Ecken (Foto „Füße, 3 Abteile“), quadratisch und konisch, schwarz; 100 mm hoch (Schäfer Shop „Pure Kleiderspind … Füße“: H 1850 mm bei 1750 mm Korpus), oben 55 × 55 mm, unten 33 × 33 mm (Proportionen aus dem Foto geschätzt). In `bausatz.js` (`FUSS`), bis Katalogmaße vorliegen.
- **Sockel:** geschlossener schwarzer Kasten, 100 mm, vorn und seitlich bündig mit dem Korpus (Fotos „Sockel 2/3/4 Abteile“).
- **Sitzbank:** CAD-Gestell in Schwarz mit Buchenlatten, wie auf dem Foto.
