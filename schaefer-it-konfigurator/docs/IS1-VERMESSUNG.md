# IS-1 Rack: Vermessung und Vergleich mit den Produktfotos

Zeichnungen oder CAD-Daten der Konstruktion lagen nicht vor. Das Modell ist deshalb aus drei Quellen aufgebaut: Katalogmaße, Vektorzeichnung im Rack-Katalog (S. 14) und die großen Produktbilder der Website, die sich maßstäblich auswerten lassen.

## So wurde gemessen

1. **Kamera zurückrechnen.** Brennweite, Bildmitte, Standort und Blickwinkel jedes Bildes folgen aus bekannten Maßen: Rahmen 797 × 1.999, lichte Weite 710, Abstand der Stellfüße 734,5, Teilung der Höheneinheiten 44,45 (129 Löcher einzeln erfasst, also 43 HE).
2. **Raster finden.** Scharniere, Schließbleche, Griffe, Lochgruppen und Seitenwandschrauben liegen auf Rahmenmitte + k · 125 mm. Das passt an vier Schränken mit zwei Höhen auf unter 1 mm und dient als zweiter Maßstab.
3. **Ablesen.** Jeder Punkt auf einer bekannten Ebene (Türfläche, Rahmenfront, Seitenwand) wird in Millimeter umgerechnet. Mehrfach gemessene Maße streuen um ± 1 mm, angegeben sind ± 1,5 mm.
4. **Gegenprobe.** `npm run vergleich -- <Fotoordner>` zeichnet das Modell mit derselben Kamera neben das Foto. Die Kameras stehen in `werkzeug/fotovergleich/kameras.json`.

## Wichtigste Ergebnisse

| Maß | Wert | Gemessen an |
|---|---|---|
| Tür | C − 4,5 breit, A − 23 hoch, 20 tief, 11,5 über Rahmenunterkante | Server, Netzwerk, Colocation 600 und 800 |
| Lochfeld bis Türkante | 81 seitlich, 74,5 oben und unten | Server (28.000 Löcher), Colocation |
| Sichtscheibe | 419 breit, Rand 78 | Netzwerk |
| Griffmulde | 37,5 × 179, Mitte 23,5 neben der Türkante | alle vier |
| Scharnier | 60 hoch, 30,5 breit, Achse 7 vor der Tür | alle vier |
| Rahmenprofil | Lochfläche 20 hinter dem Außenmaß, Dichtkante 40,5 bis 43,5 | Zeichnung S. 14, Server offen |
| Lochwinkel | Front 26, Tiefe 56,5, seitlich Langlöcher im 25-mm-Raster | Netzwerk offen, Katalog S. 29 |
| Querträger | 23 hoch, bündig mit der Rahmeninnenkante, 7,5 vor der Ebene | Server offen |
| Sockel | 7 Reihen Schlitze 58,4 × 6,4, Teilung 66 × 13, um 33 versetzt | Netzwerk |
| Colocation | Schicht aus Träger und Trennboden 36 (B 800) und 61,3 (B 600), obere Blende 105 bei B 600 H 2.200 | Colocation 600 und 800 |

Mit der Schichthöhe ergibt das Modell für alle acht Größen genau die Höheneinheiten je Abteil aus dem Katalog (Test „Türen, Lochwinkel und Abteile“).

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
- Kabelkanäle und Luftschottung im Colocationrack, Innenradien, Schweißpunkte: angenommen
- Schrift des Zusatzes „IT-SYSTEMS“ auf dem Griff: im Foto nicht lesbar aufgelöst, gesetzt in Open Sans fett; Lage und Größe des Aufdrucks sind eingemessen (± 1)

Alle Werte mit Klasse und Beleg: [`MASSREGISTER.md`](MASSREGISTER.md), Gruppe IS-1.
