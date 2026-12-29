# PX Rack und NT-Familie: woher die Maße kommen

Alle Werte stehen mit Klasse und Beleg in `werkzeug/bau/masse.js`, Gruppen `px` und `nt`. Hier steht, wie sie entstanden sind und was offen ist.

## Quellen

| Quelle | wofür |
| --- | --- |
| Rack-Katalog S. 52 bis 61 | PX Rack: Maße, Ebenenabstand, Lüfterzahl, Artikel, Zubehör |
| Rack-Katalog S. 62 bis 77 | NT Box, Mini Rack, Slimline: Maße, Artikel, Zubehör |
| Datenblätter PX Netzwerkschrank, Rückwand, Serverschrank (05/2019) | Zeichnung der Fronttür, Traglast 7.500 N |
| Datenblatt NT Box Flat-Pack (05/2019) | Blechdicken, nutzbare Tiefe, 30 N je HE |
| Montageanleitung NT Box (01/2012) | Bohrbild, Kabeleinführung |
| Produktfotos PX Rack, PX Zubehör, NT Boxen | Umkantungen, Schlitze, Griff, Scharniere |

Netzadressen (abgerufen im Dezember 2026):

- Produktseiten: `https://www.schaefer-it-systems.de/de/netzwerktechnik/netzwerkschraenke/px-rack/`, `…/nt-box/`, `https://www.schaefer-it-systems.de/de/netzwerktechnik/netzwerktechnik-systemzubehoer/`
- Datenblätter: `https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Netzwerktechnik/` mit den Dateien `px-netzwerkschrank_pdb201905.pdf`, `px-netzwerkschrank-rueckwand_pdb201905.pdf`, `px-serverschrank_pdb201905.pdf`, `nt-box-flat-pack_pdb201905.pdf`, `montageanleitung-nt-box-it-201201de.pdf`

## Messverfahren

Klasse F: Das Foto wird über vier bekannte Punkte einer ebenen Fläche entzerrt (Tür oder Seite mit Katalogmaß), danach wird im entzerrten Bild gemessen. Die Genauigkeit steht hinter jedem Wert. Klasse Z: Maß aus einer Zeichnung, über ein bekanntes Maß derselben Zeichnung umgerechnet.

## Druckfehler im Katalog

- S. 57: 600 × 2.000 mit zwei Lochwinkeln trägt die Nummern der Breite 800. Im Konfigurator ohne Nummer.
- S. 59: 800 × 2.000 × 800 nennt 747 mm Ebenenabstand. Das passt nicht in 800 mm Tiefe, gebaut wird 547 mm wie auf S. 55.
- Datenblatt NT Box: Nummer 7312500 bei 21 HE, richtig ist 7321500.

## Abgeleitete Werte für den Planer

| Wert | Herleitung |
| --- | --- |
| Einbautiefe PX | Tiefe − 115 bis zur vorderen Ebene − 22 für die Rücktür − 60 für Stecker |
| Einbautiefe NT Box, Mini Rack | nutzbare Tiefe (Tiefe − 55, 3-teilig 445) − 60 für Stecker |
| Einbautiefe Slimline | 480 − 60 für Stecker |
| Traglast | PX 750 kg, NT Box und Mini Rack 3 kg je HE, Slimline 5 kg je HE |
| Luft | offene Fläche geteilt durch die ganze Fläche der Seite. Lochtür PX: Lochfeld 404 breit, davon 64,7 % frei |

## Offen und angenommen

- Leergewicht: nicht veröffentlicht.
- Rücksprung der innenliegenden PX-Türen (22 mm), Querschnitt der C-Profilschiene, Vertikalstrebe der NT Box: Annahme.
- Lüfter der NT-Flanschplatte: Größe nach dem Volumenstrom angenommen.
- Durchlass der Bürstenleisten: 10 % der Öffnung angenommen.
- Leistung des PX-Lüftermoduls 7719300: nicht gefunden.
- Traglast NT Box 30 N je HE stammt vom Datenblatt der Flat-Pack-Box und gilt hier auch für die vormontierte Box, die 3-teilige Box und das Mini Rack.
- Klemmscharnier der NT-Glastür: Breite, Höhe, Endkappe, Klemmschrauben und Lagerblech aus dem Produktfoto (± 2), Lage des Drehstifts 9 mm ab Türkante (± 2), Innenseite angenommen.
