# Recherche: Schranksysteme von SCHÄFER IT-Systems

Stand: September 2026. Grundlage sind die Herstellerseiten und Datenblätter von Fachhändlern (Quellen unten). Die Werte bilden die Datenbasis des 3D-Konfigurators (`src/02-data.js`).

## Unternehmen

- **SCHÄFER IT-Systems** gehört zur familiengeführten **SCHÄFER WERKE Gruppe** (Sitz Neunkirchen/Siegerland, über 85 Jahre Stahlverarbeitung, mehr als 1.100 Mitarbeitende in Deutschland, Tschechien und den USA).
- Server- und Netzwerkschränke werden in **Betzdorf/Sieg** entwickelt und gefertigt (Industriestr. 41, 57518 Betzdorf).
- Das Portfolio läuft unter der Dachmarke **iQdata** und umfasst Racks, Kühlung, Stromverteilung, Monitoring, Sicherheit sowie Edge-Rechenzentren (Micro DC, Mini DC).
- Im Juli 2026 wurde ein Partnerprogramm für Systemintegratoren gestartet.

## Baureihen im Überblick

| | **IS-1 Serverschrank** | **IS-1 IP54** | **PX Rack** | **NT Box** |
|---|---|---|---|---|
| Einsatz | Serverraum, Rechenzentrum | Industrie, Produktion | Netzwerk/Server, preissensibel | Etagen-/Wandverteiler |
| Höhe | 25 / 38 / 43 / 47 HE, 56 HE als Projekt | 25 / 43 / 47 HE | 25 / 43 HE | 6 / 9 / 12 / 15 / 18 / 21 HE |
| Außenhöhe | 1.200 / 1.800 / 2.000 / 2.200 mm | wie IS-1 | 1.200 / 2.000 mm | z. B. 12 HE = 625 mm |
| Breite | 600 / 800 mm | 600 / 800 mm | 600 / 800 mm | 570 mm |
| Tiefe | 600 / 800 / 1.000 / 1.200 mm | 600–1.200 mm | 600 / 800 / 1.000 mm | 400 / 500 / 600 mm |
| Statische Last | bis 18.000 N (1.800 kg) | bis 18.000 N | 750 kg (7.500 N) | Wand/Befestigung maßgeblich |
| Schutzart | IP20 (IP54 optional) | IP54 | nur IP20 | nur IP20 |
| Farben | RAL 7035, RAL 9005 | RAL 7035, RAL 9005 | RAL 7035 | RAL 7035 |
| Türen | perforiert (81 % offen), Glas, Stahl; einflügelig 25–47 HE, geteilt 43/47 HE | Glas/Stahl, einflügelig | einflügelig, Glas/Stahl/perforiert, auf allen 4 Seiten möglich | Glastür, Öffnungswinkel 110° |
| Öffnungswinkel | 240°, angereiht 180° | 240° / 180° | – | 110° |
| Frontrahmenabstand | 112 mm | 112 mm | 115 mm | – |
| Lieferform | aufrecht, montiert auf Palette | aufrecht, montiert | montiert, kein Flat-Pack | montiert, Flat-Pack oder 3-teilig |

### IS-1 im Detail (Händlerdatenblatt 600 × 2.200 × 1.200 mm, 47 HE)

- Rahmen 1,5 mm Stahlblech, Türen und Dach 1,5 mm, Seitenwände 0,75 mm, 19"-Winkel 2,0 mm.
- Pulverbeschichtet, Innenausbau verzinkt, durchgehendes 25-mm-Lochraster.
- Fronttür und Rücktür mit Sechskantlochung SW 6–6,7 und **81 % freiem Querschnitt**.
- Schließung EK333 mit 4-Punkt-Verriegelung (2-Punkt bei 1,2 m), tauschbar gegen Profilhalbzylinder DIN 18252 / EN 1303.
- Seitenwände vertikal geteilt und verschraubt, Dach zweiteilig mit Kabeleinführungen.
- Erdungsset mit zentralem Erdungspunkt (DIN VDE 0100-540), 4 Nivellierfüße, Bürstenleiste.
- Einbau nach IEC 60297 / EIA-310-D.
- Varianten: *silenced* (bis 30 dB(A) Dämpfung, 4 Silent-Lüfter) und *Colocation* (2 Abteile je 23 HE, 250 N/HE).

### Artikelnummern-Schema (abgeleitet aus Händlerdaten)

`B5 06 22 12 33 20`: IS-1 (B5), Breite 600 (06), Höhe 2.200 (22), Tiefe 1.200 (12), Tür-/Ausstattungscode (33), Farbcode (20 = RAL 7035). Der PX Rack beginnt mit `B7…`. Der Konfigurator erzeugt deshalb nur einen eigenen **Konfigurationscode**. Verbindliche Artikelnummern kommen erst mit dem Angebot.

## Systemkomponenten

- **Kühlung:** Filterlüfter-Einheiten (IP54, < 4 kW), Einhausungen zur Trennung von Kalt- und Warmluft (< 10 kW/Rack), Direct Liquid Cooling, **ProtectaCool Rack** (All-in-One-Hydraulik mit Entgasung, Schlammabscheider, Druckhaltung, Monitoring via GLT/IP, bis 150 kW/Rack), Kaltwassersätze. Dachlüfter mit 162 m³/h je Lüfter (Händlerdaten).
- **Strom (xFlex Rack PDU):** Basic, Metered, Monitored, Switched, Managed. Steckdosen C13, C19 und Schuko, 16 A oder 32 A. Basic/Metered bis 108 Abgänge, sonst bis 60. Die Kommunikationskarte ist hot-swap-fähig, bis zu 32 Sensoren lassen sich anschließen (AdaptiveSensors). Außerdem gibt es EasyNet und iFlex.
- **Monitoring:** RMS 442, RMS 842+, Erweiterungseinheit, RMS 64DI. Sensoren für Temperatur, Feuchte, Tür, Leckage (punktuell und als Kabel), Rauch, Vibration und PIR.
- **Sicherheit:** iQdata e-lock in den Varianten Basic, Stand-Alone, Wired und Wireless, dazu Control Unit und Access Units, Zugriffsprotokoll und Web-Verwaltung. Brandfrüherkennung mit Ansaugrauchmelder und gezielter Gaslöschung.
- **Edge:** Micro DC 2 / 6 / 10 / 50 (kW) als Einzelschranklösungen mit USV, A/B-PDUs und Kühlung. Mini DC 10–30 als Mehrschranklösung.

## Lieferzeiten (Hersteller)

- Standard: 5–10 Arbeitstage
- Konfiguriert: 10–15 Arbeitstage
- Projektspezifisch: 30–40 Arbeitstage

## Preisniveau (Händler, Stand der Recherche)

| Artikel | Preis |
|---|---|
| IS-1 600×2200×1200, 47 HE, perforiert, RAL 7035 | 2.046 € brutto (≈ 1.720 € netto) |
| IS-1 800×2100×1200, 43 HE, Glas/Stahl, 2 Lüfter, Sockel, RAL 9005 | 2.238 € brutto |
| IS-1 Colocation 600×2200×1200, 2 Abteile | 3.248 € netto |
| IS-1 silenced 600×1000, 43 HE | 2.222 € netto |
| PX 800×2000×1000, 43 HE, Glas/Stahl | 1.001 € brutto |
| PX 800×1200×800, 25 HE | 910 € brutto |
| NT Box 12 HE, T 500, Glastür | ca. 208–248 € |
| Sockel 100 mm | 92–109 € brutto |
| Lenkrollen-Set | 80 € brutto |

Der Konfigurator rechnet mit daraus abgeleiteten **Netto-Richtpreisen** und zeigt sie überall als unverbindlich an.

## Annahmen im Konfigurator (keine Herstellerangaben)

- Die Kühlleistung passiver und lüfterbasierter Lösungen ist ein Richtwert (Raumklima ≈ 22 °C, ΔT ≈ 10 K).
- Leergewichte der Schränke sind geschätzt. Leistung, Gewicht und Tiefe der Kundengeräte sind typische Planungswerte.
- Die nutzbare Einbautiefe ist näherungsweise Tiefe − 170/200 mm.
- Bei der Brandfrüherkennung ist eine Einbauhöhe von 2 HE angenommen. Die RMS-Einheiten sind mit 1 HE angesetzt.

## Quellen

- https://www.schaefer-it-systems.com/en/
- https://www.schaefer-it-systems.com/en/offer/rack/server-cabinets/
- https://www.schaefer-it-systems.com/en/offer/rack/server-rack-is-1/
- https://www.schaefer-it-systems.com/en/offer/rack/enclosure-ip54/
- https://www.schaefer-it-systems.com/en/offer/rack/network-cabinets/
- https://www.schaefer-it-systems.com/en/offer/network-technology/px-rack/
- https://www.schaefer-it-systems.com/en/offer/network-technology/nt-box/
- https://www.schaefer-it-systems.com/en/offer/it-power/xflex-rack-pdu/
- https://www.schaefer-it-systems.com/en/offer/cooling/protectacool-rack/
- https://www.schaefer-it-systems.com/en/offer/cooling/air-cooling/
- https://www.schaefer-it-systems.com/en/offer/monitoring/rack-and-room-monitoring-system/
- https://www.schaefer-it-systems.com/en/offer/security/intelligent-door-locking-systems/
- https://www.schaefer-it-systems.com/en/offer/security/early-fire-detection/
- https://www.schaefer-it-systems.com/en/edge-computing/micro-data-centre/
- https://www.it-budget.de/IS-1-High-End-Serverrack-von-SCHAeFER-perforierte-Tueren-47-HE-BxT-600x1200-mm-lichtgrau
- https://www.it-budget.de/IS-1-High-End-Serverschrank-von-SCHAeFER-Sichttuer-Vollblechtuer-43-HE-Doppel-Aktiv-Luefter-800x1200-mm-Sockel-schwarz
- https://www.it-budget.de/19-Serverschrank-PX-Rack-SCHAeFER-BxT-800x1000-mm-43-HE-Sichttuer-Vollblechtuer-lichtgrau
- https://www.it-budget.de/IS-1-Rack-Sockel-Rollen
- https://www.serverschrank.de/Schaefer-IS-1-19-Colocationrack-BHT-600x2200x1200mm-2-Abteile-je-23-HE-schwarz
- https://www.serverschrank.de/Schallgedaemmter-Serverschrank-SCHAeFER-IS-1-silenced-43-HE-BxT-600x1000-mm-Sichttuer-Vollblechtuer-Sockel-4-Silent-Ventilatoren-schwarz
- https://www.eibabo.de/schaefer-it-systems/px-netzwerkschrank-80x120x80-b75812081222-eb13908781
- https://www.gc-gruppe.de/ueber-uns/lieferanten/schaefer-it-systems
