/* Was in den Unterlagen fehlt oder sich widerspricht; erscheint in docs/MASSREGISTER.md */
export const FEHLT = [
  'Artikelnummern sind nicht veröffentlicht für: SideCooler Enterprise, HPC und DX (Grundgeräte), InRack DLC, ProtectaCool Rack, OCP Rack, IS-1 Sockelgestell, Filialschrank, Micro DC, Mini DC, xFlex PDU (Nummer je nach Bestückung). Diese Zeilen stehen ohne Nummer in der Anfrage.',
  'Mini DC mit 15 und 20 kW: Die Breiten 1.900 und 2.700 mm sind aus dem Aufbau abgeleitet, die übrigen Breiten stehen in der Bedienungsanleitung. Filialschrank mit Rammschutzpalette: Außenmaße nicht veröffentlicht, gebaut auf dem IS-1 Rahmen.',
  'Micro und Mini DC: Die freien Höheneinheiten stimmen mit der Produktseite überein. Angenommen sind die Löscheinheit mit 2 + 1 HE bei 20 und 30 kW, das Austrittsgitter in der Rücktür mit 2 kW, die Tiefe der Verteilung und die Maße des USV-Standgeräts. Gewicht ist nur für 6, 10 und 30 kW belegt.',
  'Wärmeübertragerstation (Heat Exchanger, bis 300 kW): Die Website nennt keine Abmessungen und keine Bauform, deshalb gibt es dafür kein Modell.',
  'Freikühler: Die Produktseite gibt es nicht mehr, deshalb nicht aufgenommen.',
  'AirTube und AirDuct sind Sonderteile je Switch „auf Anfrage“ ohne Maße, deshalb nicht aufgenommen.',
  'IS-1 Rack: Zeichnungen und CAD-Daten der Konstruktion liegen nicht vor. Nicht im Foto zu sehen und deshalb angenommen: Teilung der Colocation-Türen außer bei H 2.200 dreifach, Lage der Scharniere bei H 1.200 und 1.800, Kabelkanäle und Luftschottung im Colocationrack, innere Biegeradien.',
  'IS-1 Rack auf Anfrage, nicht im Konfigurator: Breiten 300, 1.000 und 1.200 mm, Tiefe 1.400 mm, 34, 52 und 56 HE, Sonderfarben.',
  'IS-1 Rack, Höhe 1.800 mm: in der Nummernsystematik und bei den Seitenwänden geführt, eigene Türnummern stehen nicht im Katalog.',
  'OCP Rack: SCHÄFER nennt keine Maße. Gebaut nach Open Rack V3 (600 × 2.286 × 1.068 mm, Raster 48 mm). Maße, Lochbild und Traglast muss die Konstruktion freigeben.',
];
export const WIDERSPRUECHE = [
  'IS-1 mit Höhe 2.200 mm und Tiefe 1.200 mm: An einer Stelle stehen 43 HE, sonst 47 HE. Gebaut mit 47 HE.',
  'IS-1 mit Tiefe 600 mm: Ebenenabstand 347 mm und an anderer Stelle 547 mm. Gebaut mit 347 mm, weil nur das in den Rahmen passt.',
  'IS-1 Serverrack 2.000 × 900 mm: Die acht Katalognummern tragen an der Stelle der Höhe 21 statt 20. Übernommen wie gedruckt.',
  'IS-1 Sockelhöhe: Netzwerk- und Schutzschränke stehen im Katalog mit 100 mm Sockel in der Höhe (2.100 = 2.000 + 100). Im Konfigurator zählt die Rahmenhöhe, der Sockel ist ein eigenes Merkmal.',
  'Colocationrack: Seitenwand 1,5 mm und an anderer Stelle 0,75 mm.',
  'IS-1 Schutzschrank: Auf Seite 22 des Gesamtkatalogs stehen für dieselben Artikel IP20 und IP54.',
  'PX Rack, letzter Tabellenblock auf Seite 57 (600 × 2.000 mm, eine Ebene): Die Nummern gehören laut Aufbau zu Breite 800. Diese Zeilen stehen ohne Nummer.',
  'PX Rack, Seiten 55 und 59: Die Ebenenabstände passen nicht zu den genannten Schranktiefen.',
  'EasyNet PDU: Profilbreite 44 und 44,4 mm, Profiltiefe 44 und 47 mm.',
  'Kaltwassersätze Inverter: Die Tabelle nennt vier Baugrößen für sechs Leistungen. Die Zuordnung ist nach der Tabellenlage gewählt.',
  'Slot-InCooler: Die Tiefe ist nur als Bereich 934 bis 1.134 mm genannt, zugeordnet zu Racktiefe 1.000 und 1.200 mm.',
  'RMS 442: Breite 179 mm ohne und 206 mm mit LTE; der Katalog zeigt nur eine Zeichnung.',
  'Bei einzelnen Artikeln steht dieselbe Nummer an zwei Ausführungen. Übernommen ist die Nummer aus der Produkttabelle.',
];
