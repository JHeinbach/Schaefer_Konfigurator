# IS-1 Rack: Vermessung und Vergleich mit den Produktfotos

Zeichnungen oder CAD-Daten der Konstruktion lagen nicht vor. Das Modell ist deshalb aus vier Quellen aufgebaut: Katalogmaße, Vektorzeichnung im Rack-Katalog (S. 14), die großen Produktbilder der Website, die sich maßstäblich auswerten lassen, und für die Zukaufteile die Zeichnungen des Herstellers EMKA.

## So wurde gemessen

1. **Kamera zurückrechnen.** Brennweite, Bildmitte, Standort und Blickwinkel jedes Bildes folgen aus bekannten Maßen: Rahmen 797 × 1.999, lichte Weite 710, Abstand der Stellfüße 734,5, Teilung der Höheneinheiten 44,45 (129 Löcher einzeln erfasst, also 43 HE).
2. **Raster finden.** Scharniere, Schließbleche, Griffe, Lochgruppen und Seitenwandschrauben liegen auf Rahmenmitte + k · 125 mm. Das passt an vier Schränken mit zwei Höhen auf unter 1 mm und dient als zweiter Maßstab.
3. **Ablesen.** Jeder Punkt auf einer bekannten Ebene (Türfläche, Rahmenfront, Seitenwand) wird in Millimeter umgerechnet. Mehrfach gemessene Maße streuen um ± 1 mm, angegeben sind ± 1,5 mm.
4. **Gegenprobe.** `npm run vergleich -- <Fotoordner>` zeichnet das Modell mit derselben Kamera neben das Foto. Die Kameras stehen in `werkzeug/fotovergleich/kameras.json`.

## Wichtigste Ergebnisse

| Maß | Wert | Gemessen an |
|---|---|---|
| Tür | C − 4,5 breit, A − 23 hoch, 22 tief, 11,5 über Rahmenunterkante | Server, Netzwerk, Colocation 600 und 800 |
| Lochfeld bis Türkante | 81 seitlich, 74,5 oben und unten | Server (28.000 Löcher), Colocation |
| Sichtscheibe | 419 breit, Rand 78 | Netzwerk |
| Griff | Mitte 23,5 neben der Türkante, Lochbild 25 × 150 mittig auf der Tür | alle vier |
| Türinnenrahmen | umlaufend 54 ab Rahmenaußenkante | Server und Netzwerk offen |
| Schließstange | Kröpfung 24 × 5 am Schließpunkt, Führung 37,5 daneben | Server und Netzwerk offen |
| Dach | Lüfterausbrüche achteckig 118, Abstand 280,5 × 199,5; Trennfuge läuft durch die Bürstenöffnung | Katalog S. 16 und 24, entzerrt |
| Scharnier | 60 hoch, 29 breit, Rolle Ø 14,5 mit der Achse 7,25 vor der Tür und 1,3 innerhalb der Türkante; Platte 16,5 breit, dann die Nut | sechs Scharniere an Server- und Netzwerkrack, Helligkeitsverlauf quer über das Scharnier gegen das Modell gelegt (± 0,3) |
| Rahmenprofil | Lochfläche 20 hinter dem Außenmaß, Dichtkante 40,5 bis 43,5 | Zeichnung S. 14, Server offen |
| Lochwinkel | Front 26, Tiefe 56,5, seitlich Langlöcher im 25-mm-Raster | Netzwerk offen, Katalog S. 29 |
| Querträger | 23 hoch, bündig mit der Rahmeninnenkante, 7,5 vor der Ebene | Server offen |
| Sockel | 7 Reihen Schlitze 58,4 × 6,4, Teilung 66 × 13, um 33 versetzt | Netzwerk |
| Colocation | Schicht aus Träger und Trennboden 36 (B 800) und 61,3 (B 600), obere Blende 105 bei B 600 H 2.200 | Colocation 600 und 800 |

Mit der Schichthöhe ergibt das Modell für alle acht Größen genau die Höheneinheiten je Abteil aus dem Katalog (Test „Türen, Lochwinkel und Abteile“).

## Zukaufteile als CAD-Körper

Griffe, Verschluss, Scharniere, Füße und Kleinteile sind einzeln als Volumenkörper gebaut (OpenCascade über FreeCAD, `npm run cad`). Quelltext in `werkzeug/cad/`, fertige STEP-Dateien in [`werkzeug/cad/step/`](../werkzeug/cad/step). Ansicht und STEP-Download des Racks nutzen dieselben Körper.

![e-lock, Standardgriff, e-lock 1150 Basic, Stangenschloss, Stangenführung, Schließblech, Scharnier, Rangierbügel](is1-vergleich/einzelteile.webp)

| Teil | Herkunft | Maße |
|---|---|---|
| iQdata e-lock | EMKA Agent E, Programm 3000: Datenblatt e-lock und [3000-U911-41](https://www.emka.com/products/3000-u911-41) | 240 × 40 × 26, Drehachse 50 über Mitte Tür |
| Standardgriff | EMKA 1325: Zeichnungen [1325-U1-01](https://www.emka.com/de/products/1325-u1-01) und [1325-U2-01](https://www.emka.com/de/products/1325-u2-01), auf den Fotos wiedererkannt | 179 × 35 × 23, Abdeckung 5 darüber |
| iQdata e-lock 1150 Basic | EMKA 1150: Datenblatt e-lock 1150, Rack-Katalog S. 46 | 170 × 36 × 18 |
| Stangenschloss | Zeichnung [EMKA 1121-U1-C](https://www.emka.com/de/products/1121-u1-c) | 54 × 27 × 22, Stange 14 × 3 |
| Stangenführung | Zeichnung [EMKA 1121-U71-N](https://www.emka.com/de/products/1121-u71-n) | 26 × 22 × 22,1 |
| Schließblech, Scharnier, Eckverbinder, Krallen | nur Produktfotos, eingemessen | ± 1,5 |
| Füße, Rollen, Rangierbügel, Schlösser, Leuchte, Kabelfinger, Lüfter | Hauptmaße aus dem Katalog, Form nach Katalogfoto | Einzelheiten ± 2 |

Das Scharnier ist im EMKA-Programm nicht zu finden (139 Artikel für aufliegende Türen durchgesehen, 29.12.2026). Am nächsten kommen 1110-U140 und 1110-U142 (Maß 25, am Rahmen mit Senkschraube M6), sie haben aber eine schmalere Platte und ragen nur 3,5 über die Türkante. Form und Farbe folgen deshalb den Fotos; das Bild oben zeigt das Scharnier noch ohne Nut.

Welcher EMKA-Artikel genau verbaut ist, steht in keinem SCHÄFER-Dokument. Die Zuordnung stützt sich auf Umriss, Höhe, Lochbild und das Zeichen auf der Zylinderabdeckung.

## Vergleich, links Foto, rechts Modell

![Serverrack geschlossen](is1-vergleich/serverrack-zu.webp)
![Serverrack offen](is1-vergleich/serverrack-offen.webp)
![Netzwerkrack geschlossen](is1-vergleich/netzwerkrack-zu.webp)
![Netzwerkrack offen](is1-vergleich/netzwerkrack-offen.webp)
![Colocation 600 mm](is1-vergleich/colocation-600.webp)
![Colocation 800 mm](is1-vergleich/colocation-800.webp)

Licht und Farbton der Vergleichsbilder sind vereinfacht, es geht um Form und Lage der Teile. Auf den Fotos lehnt eine abgenommene Seitenwand am Schrank, im Modell fehlt sie.

## Was nicht zu sehen und deshalb nicht belegt ist

- Teilung der Colocation-Türen außer bei Höhe 2.200 mit drei Abteilen: aus den Höheneinheiten berechnet
- Lage der Scharniere bei Höhe 1.200, 1.800 und 2.200 (einteilige Tür): nächster Rasterpunkt wie bei den gemessenen Türen
- Fenster geteilter Türen: aus kleinen Katalogbildern (S. 25), ± 8 mm
- Schließpunkte bei Höhe 1.800: ± 750 statt ± 875, weil der Rasterpunkt sonst 24 mm neben der Türkante läge
- Scharniere geteilter Türen in einer Reihe: Mit den eingemessenen Werten ragt die Rolle 2,2 mm über das Rastermaß. Bei zwei geteilten Türen direkt nebeneinander fehlen so 4,4 mm Platz. Wie das echte Teil dort sitzt, ist ohne Zeichnung nicht zu belegen
- Leitung der verkabelten e-locks: Verlauf in der Tür und Austritt am unteren Scharnier angenommen
- Dicke und Rand der Türdichtung ± 3, Form unter der Zylinderabdeckung und Innenseite der Griffe nur nach den Ansichten des Herstellers
- Hintere 19-Zoll-Ebene: Auf dem Foto steht sie bei etwa 675 mm, im Katalog bei 747 mm. Im Modell gilt der Katalog, die Ebene ist verstellbar
- Erdungsbänder und die Verdrahtung der Schränke fehlen im Modell
- Kabelkanäle und Luftschottung im Colocationrack, Innenradien, Schweißpunkte: angenommen
- Schrift des Zusatzes „IT-SYSTEMS“ auf dem Griff: im Foto nicht lesbar aufgelöst, gesetzt in Open Sans fett; Lage und Größe des Aufdrucks sind eingemessen (± 1)

Alle Werte mit Klasse und Beleg: [`MASSREGISTER.md`](MASSREGISTER.md), Gruppe IS-1.
