# Kleiderspind BA26 – parametrisches 3D-Modell

**Quelle (Belegklasse A):** Hersteller-CAD `schaefer-konfigurator-live/data/cad/ba26/KL 3-300 S-Loch Sitzbank BA26.glb`.
Das Original habe ich nicht nachgezeichnet, sondern **vermessen**. Jedes Blechteil wurde mehrfach geschnitten (Werkzeuge in
`../werkzeuge/cad/`). Für jedes Teil sind Mittellinie, Blechdicke, Biegeradius und das vollständige Lochbild je Schenkel
abgelesen. Der Generator baut daraus beliebige Abteilzahlen und -breiten.

```bash
~/.venv-pw/bin/python generator.py --abteile 3 --breite 300 --unterbau sitzbank --korpus 7035 --tuer 5010 --render
~/.venv-pw/bin/python cad_vergleich.py          # Abgleich 3 × 300 Sitzbank gegen das CAD
```

Renderserie (14 Perspektiven, Details Schloss/Zapfen/Lochung/Sitzbank, speichert auch `.blend` und `.glb`):

```bash
~/.venv-pw/bin/python ansichten.py --gpu --proben 128            # Linux/macOS
powershell -ExecutionPolicy Bypass -File windows_rendern.ps1      # Windows: richtet alles in E:\claude ein
```

Ausgabe in `ausgabe/`:
- `<name>.glb`: Modellvertrag (Y oben, Vorderseite +Z, Farbzonen ZONE_BODY/ZONE_DOOR, Clips)
- `<name>.modell.json`: Maße, Bewegungen, Bedingungen, Teileliste mit Belegklassen
- `<name>.pruefung.json`: Netz, Maße und Kollisionen über den ganzen Bewegungsweg
- Renderbilder
- `ba26_cad_vergleich.json`

## Funktionen im Modell

| Bewegung | Art | Weg | Bedingung |
|---|---|---|---|
| `schloss_<n>` Drehverschluss (Knauf + Vorreiber) | Drehung um die Türnormale | 0° zu → 90° auf | – |
| `tuer_<n>` Tür an Zapfenband | Drehung um Z | 0 → 110° | nur bei `schloss_<n>` = 90° |

- **Zapfenband:** Zapfen Ø 5,8 stecken in Ø 6,1-Bohrungen von Grundboden-Stufe und Deckelrücken. Die Achse liegt 11 mm von der bandseitigen Türkante und 7,5 mm hinter der Türfront (A). Tür 1 bei 3 × 300: x = −183.
- **Drehverschluss SPS:** Rosette 25,6 × 46 mit Mulde, Knauf 22,2 × 22,3, Vorreiber 60,5 × 15,5 × 3 gekröpft. Der Vorreiber greift hinter die Rückkante des Seiten- bzw. Mittelwandprofils.
- **Clips im GLB:** `schloss_<n>_auf`, `tuer_<n>_auf`.

## Vermessene Konstruktion (Auszug, mm, Höhen über KU)

| Teil | Befund aus dem CAD |
|---|---|
| Seitenwand | 0,55; vorn geschlossenes Kastenprofil **19 × 28** (Rückkante mit 12-mm-Falz am Außenblech); hinten Kantung 26,7 + 45°-Kröpfung 8,45 + 11,5 als Anlage der Rückwand. Löcher: 145 Schlitze 1 × 9,95 (Teilung 11,4 ab 62,7) im Profil-Innenschenkel; 13 Paare 9 × 13 + Ø 3,4 an der Rückkante; 5 × Ø 10 außen; 4 × Ø 7 hinten |
| Mittelwand | 0,55; aus einem Blech gekantetes Frontprofil 38 × 26 (Front 1,6 hinter KV) + Steg + 9,7-Rückkantung; ab 53,05 |
| Grundboden | 0,75, ein Teil über die ganze Breite: Bodenblech oben 70,0, Stufe 55,6 (Zapfenlager), Sockelblende 1,5…54,5 mit 3 × 12 Ø 7 je Abteil, Fußkantungen vorn/hinten |
| Deckel | 0,75: Front 39,2 hoch, Rücken 26 tief mit Zapfenlager, hinten Doppelfalz als Führung der Rückwand; 4 × 12 Ø 7 je Abteil (420,5…465,5 hinter KV) |
| Rückwand | 0,6, 898,5 × 1736, sitzt 9 mm vor der Hinterkante |
| Tür | 0,55; 256 × 1649 bei 300er-Abteil (Abteil − 44), Front 0,55 hinter KV; Kantungen 19; Schlossseite mit 9-mm-Rückkantung, Bandseite als geschlossener Kasten 34 × 19. S-Lochung 2 Felder × 8 Reihen × 12, Teilung 15, Ø 7/7/7/7/6/5/4/3 von der Kante, erste Reihe 100 von der Kante |
| Hutboden | 0,75; 298 × 460; Kantung 25, seitlich mit Rückkantung 10,6 |
| Sitzbank | Quadratrohr 30 × 30 × 2: Fußrohre 360, Stirnrohre 725, Traversen 834; 3 Latten 898 × 94,4 × 24; M8 × 35 ISO 4762 |

## Abgleich mit dem CAD (3 × 300, Sitzbank)

Gemessen wird der Abstand der Oberflächenpunkte in beiden Richtungen (`cad_vergleich.py`). Die Werte sind in mm:

| Baugruppe | Median | 95 % | Bemerkung zum Maximum |
|---|---|---|---|
| Seitenwände | 0,00 | 0,16 | Ecklaschen/Freischnitte am Profilende |
| Mittelwände | 0,06 | 0,27 | Laschen oben/unten |
| Grundboden | 0,00 | 0,23 | seitliche Kantungen (25) nicht modelliert |
| Deckel | 0,00 | 0,17 | Laschenschlitze am Rücken |
| Rückwand | 0,00 | 0,11 | |
| Türen | 0,00 | 0,46 | Eckverstärkungen der Rückkantung |
| Hutböden, Stange, Halter, Haken, Schloss | 0,3…4 | 1,5…11 | Form vereinfacht (Klasse C im Teil vermerkt) |
| Sitzbank | 0,05…3 | 1…8 | Gleiter- und Lattenform vereinfacht |

Die vollständigen Werte stehen in `ausgabe/ba26_cad_vergleich.json`.

## Konflikte und Korrekturen

- **Kastenprofil 19 × 28 statt 19 × 26.** Die 26 aus den Notizen gilt nur für das Mittelwandprofil. Für die Seitenwand gilt laut CAD 28.
- **Vorreiber durchdringt im CAD die Profil-Rückkante um 1,45 mm.** Ein solcher Verschluss könnte nicht schließen. Im Modell liegt der Vorreiber deshalb 1,5 mm weiter innen (Kröpfung 7,5 statt 6, Klasse C). Bitte bei SCHÄFER prüfen.
- **Türfront 0,55 hinter KV** (bisher 0,5 notiert). Das CAD ist maßgebend.
- **Rechteckdurchbrüche 14,6 × 9 in Grundboden und Deckel sowie 13 × 13 in den Türkantungen** an der Schlossachse. Sie deuten auf die Stangenschloss-Variante hin. Im Modell sind sie vorhanden, die Stangen selbst nicht.

## Nicht modelliert

Diese Teile sind verdeckt oder beeinflussen weder Optik noch Funktion. Sie sind in `cad_vergleich.py` aufgeführt:
- Gewindeeinsätze, Klemmplatten, Verbinder und Schrauben zwischen Korpus und Sitzbank
- Ecklaschen der Türrückkantung (Ø 7,8)
- Laschenschlitze 14 × 1,5 im Deckelrücken
- Befestigungslöcher im Rückwandfalz des Deckels
- seitliche Kantungen des Grundbodens

## Belegklassen der Varianten

| Variante | Klasse |
|---|---|
| 3 × 300 Sitzbank | A |
| andere Abteilzahl | C (gleiche Teilung je Abteil) |
| 400er-Abteil | C (Tür = Abteil − 44, Hutboden und Stange angepasst) |
| Füße 150 | Form D (die Fotos zeigen konische Füße) |
| Sockel 100 | Höhe B, Rücksprung D |

**Offen:** Öffnungswinkel und Anschlag der Tür (im CAD nicht belegt, 110° gesetzt und auf Kollision geprüft). Außerdem fehlen Farbangaben für Stange und Haken; dafür werden Fotos gebraucht.
