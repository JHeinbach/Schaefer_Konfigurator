# Wettbewerb: Planungswerkzeuge für Schränke, Serverräume und Rechenzentren

Stand der Recherche: 27.12.2026. Alle Quellen am 27.12.2026 abgerufen.

**So sind die Belege gekennzeichnet**

| Zeichen | Bedeutung |
|---|---|
| **G** | Seite selbst gelesen, unabhängige Quelle oder Dokumentation |
| **H** | Seite selbst gelesen, aber Angabe des Herstellers über sich selbst |
| **S** | nur Auszug aus der Suche, Seite war gesperrt oder wurde nicht geladen. Vor Weitergabe prüfen |
| **E** | eigene Einschätzung aus diesen Belegen |

**Grenzen:** Kein Werkzeug wurde selbst ausprobiert. Zu den Konfiguratoren der Schrankhersteller gibt es fast keine unabhängigen Bewertungen. Die großen Bewertungsportale sperren automatische Abrufe, deren Noten sind daher alle **S**.

## 1. Ergebnis in Kürze

1. **Die Lücke liegt zwischen den Gruppen (E).** Konfiguratoren liefern Stücklisten, aber in den gelesenen Beschreibungen keine Luftberechnung für den Raum. Simulationswerkzeuge liefern Luft, aber keine Stückliste mit Artikelnummern. DCIM verwaltet den Bestand, verkauft aber nichts. Ein Anbieter von Konfigurator und Raum verweist für Luftberechnungen und gerenderte Bilder auf sein Fachteam [2, H].
2. **Tempo ist kein Alleinstellungsmerkmal mehr.** Ein großer Hersteller rechnet Raumluft im Browser meist in unter einer Minute, allerdings auf Servern in der Cloud und als eigenes Produkt [23, H].
3. **Schwierige Bedienung ist die häufigste Kritik**, bei DCIM [13, 14, 15] wie bei Simulation [27].
4. **3D überzeugt im Gespräch.** Ein Anwender nennt die 3D-Ansicht hilfreich für die Platzsuche und in Präsentationen einen „Wow-Effekt“ [13, H].
5. **Datenpflege von Hand ist der Schwachpunkt von DCIM** [22, S]. Wer saubere Daten aus der Planung übergibt, hat einen Verkaufsgrund (E).

## 2. Konfiguratoren der Hersteller

| Werkzeug | Kernfunktionen | Bedienkonzept | Lob | Kritik und Grenzen | Quelle |
|---|---|---|---|---|---|
| **Rittal RiMatrix Data Center Configurator** (2025) | Schränke, Strom, Kühlung, Überwachung, Sicherheit gemeinsam; Machbarkeit wird geprüft; 3D-Bild; vollständige Teileliste; Angebot anfragen; Rückruf | geführte Schritte im Browser, ohne tiefes Fachwissen | keine Bewertung gefunden | laut Hersteller kein Ersatz für Beratung, sondern plausibler erster Überblick; Luftberechnung und Rendering macht das Fachteam | [1, H] [2, H] |
| **Rittal Configuration System** | geprüfte Auswahl, Ausschnitte in 3D, Preise, CAD, Übergabe an Schaltschrankplanung, Montageanleitungen | Schritt für Schritt am einzelnen Schrank | keine gefunden | Schwerpunkt Schaltschrank (E) | [3, S] |
| **Schneider/APC Local Edge Configurator** | USV, PDU, Kühlung, Sicherheit im Schrank; fremde Geräte nach HE und Leistung; Hinweise und Warnungen nach Regeln; Vorlagen; Stückliste; fertig bestückte Lieferung | Ziehen und Ablegen, Filter | einfach auch ohne Vorwissen, Warnungen geben Sicherheit (Beitrag einer Praktikumskraft des Herstellers) | nur für Partner ab einer Stufe, nur Schrank | [4, H] |
| **Vertiv Rack Configurator** | 3D-Schrank, Stückliste zum Teilen, geprüfte Kombination | online, für Partner | keine gefunden | nur Partner | [5, S] |
| **Vertiv Modular Designer Lite** (2024) | modulare Rechenzentren bis 200 kW in 2D und 3D; Standort, Wetterdaten, IT-Last, Schränke, Batterie, Stromaufbau; Unterlagen; Kontakt zu Fachleuten | ohne Anmeldung, ohne Installation | ein Vertriebsspezialist nutzt es im Kundengespräch zum Vergleichen von Varianten (Zitat vom Hersteller) | nur eigene Modulserien, mehr Funktionen nur in der internen Fassung | [6, H] |
| **Vertiv XR** (2023) | Schrank, USV, Kühlgerät per Handy im echten Raum zeigen | Kamera, Gerät hinstellen | – | zeigt nur, plant nicht (E) | [7, G] |
| **Lanberg Konfigurator** | Schrank bestücken; prüft Tiefe und Traglast laufend; schlägt passenden Ersatz vor; PDF mit Preis, Kontaktdaten und eigenem Logo; auf fremden Seiten einbindbar | Ziehen und Ablegen | keine gefunden | nur Schrank | [8, H] |
| **Chatsworth Product Designer** | Größe, Merkmale, Zubehör wählen; danach Zeichnung, 3D-Modell und Stückliste mit Preis per Mail, 3D meist in 15 Minuten; dazu Revit-, CAD- und Visio-Teile | Auswahlliste | keine gefunden | Wartezeit; bei der Recherche wegen Wartung elf Tage abgeschaltet | [9, H] [10, H] |
| **ABB, Dätwyler** | Konfiguratoren für Unterverteilung bzw. Rechenzentrum | nicht geprüft | – | – | [11, S] [12, S] |

Eaton, Legrand/Minkels und Panduit: kein eigener Raum- oder Schrankkonfigurator gefunden. Das heißt nicht, dass es keinen gibt.

**Was wir daraus lernen (E):** Führung in Schritten, laufende Prüfung, Stückliste und Kontakt zum Fachberater sind Standard. Eine Anmeldung vor dem ersten Bild schreckt ab, zwei Anbieter verzichten bewusst darauf [6, 35].

## 3. DCIM mit 3D

| Werkzeug | Kernfunktionen | Lob | Kritik | Quelle |
|---|---|---|---|---|
| **Sunbird DCIM** | Bestand, Kapazität, Strom, Verbindungen, 3D-Raum, über 40.000 Gerätemodelle | 3D-Ansicht, Suche, Kapazität je Schrank, schnelle Hilfe | Einarbeitung, viele Klicks, Verbindungsregeln zu kompliziert und auf US-Stecker ausgerichtet, keine Vorschläge für Kabelwege, falsches Modell muss stillgelegt und neu angelegt werden, Grundriss einlesen mühsam, Lizenz je Schrank, Berichte und Kostenauswertung zu dünn | [13, H: vom Hersteller veröffentlichte Capterra-Bewertungen] |
| **Nlyte** | Bestand, Abläufe, Automatisierung | Automatisierung | Komplexität, schwierige Einrichtung; ein Wechsler nennt Anpassung, Berichte und Preis | [14, S] [13, H] |
| **Device42** | Erfassung, Abhängigkeiten, Bestand | gute Noten | Komplexität, Wartezeiten; ein Anwender nennt die Darstellung des Rechenzentrums begrenzt | [15, S] [13, H] |
| **FNT Command** | Kabel, Bestand, digitaler Zwilling, in Deutschland verbreitet angeboten | wenige Bewertungen, Note gut | keine belastbaren Aussagen gefunden | [16, S] [17, S] |
| **Schneider EcoStruxure IT Advisor** | „Was wäre wenn“ für Strom, Kühlung, Platz | – | keine unabhängige Bewertung gefunden | [18, S] |
| **EkkoSense** | 3D-Zwilling mit Messwerten, spart nach eigener Angabe Kühlenergie | – | keine unabhängige Bewertung gefunden | [19, S] |

**Kritik an DCIM allgemein**
- Ein Hersteller schreibt selbst, dass anfangs etwa jede vierte Einführung als gescheitert galt [20, H].
- Gründe laut Fachpresse: fehlende Planung, zu große Versprechen, Missverständnisse [21, G].
- Aufwand für Datenpflege wird unterschätzt, vieles wird von Hand eingegeben [22, S].

## 4. Simulation für Rechenzentren (CFD)

| Werkzeug | Kernfunktionen | Bedienkonzept | Lob | Kritik und Grenzen | Quelle |
|---|---|---|---|---|---|
| **Schneider IT Advisor CFD** | Luft, Druck, Temperatur; Farbe je Schrank („Cooling Check“); Capture Index; Ausfall von Kühlgeräten; Einhausung vergleichen | ganz im Browser, Rechnung in der Cloud, meist unter 1 Minute | – | keine unabhängige Bewertung gefunden | [23, H] |
| **Cadence Reality DC Design** (früher 6SigmaRoom) | vom Entwurf bis zum Detail, Außenbereich, Strom- und Netzwerk, große Gerätebibliothek, Schulungen | Desktop für Fachleute | ein Berater nutzt es für Variantenvergleich und Ausfallrechnung (2008) | in einem Forum 2010: Preis ist das größte Ärgernis, ein anderes Paket brauchte rund 60 % weniger Arbeitsstunden (Einzelmeinung, alt) | [24, S] [31, G] [29, S] |
| **SimScale** | Import von CAD und BIM, Eintrittstemperaturen, Vergleich mit ASHRAE, Flüssigkühlung, KI-Agenten für Aufbau und Auswertung | Browser, geführter Ablauf | gute Hilfe, kein eigener Rechner nötig | Rechenzeit, Netzaufbau, für Einsteiger steil | [25, H] [27, S] |
| **TileFlow** | Rechnung über und unter dem Doppelboden, Undichtheiten, Zeit bis zur kritischen Temperatur bei Ausfall | eigene Anwendung nur für Rechenzentren | – | keine Preise, keine Bewertung gefunden | [28, S] |

- **Grundsätzliche Kritik:** Ein Fachbeitrag zweifelt an der Genauigkeit im Raummaßstab, weil ein Modell nur eine Momentaufnahme zeigt [30, S]. Wir sollten Ergebnisse deshalb als Vorhersage mit Bandbreite zeigen (E).
- **Belegter Nutzen:** Ein deutscher Entwickler ließ rechnen, wie sich die Temperaturen in 16 Minuten nach Ausfall der Wasserversorgung einer Reihe entwickeln [26, H]. Genau diese Frage stellen Kunden (E).
- **Technik:** Uptime sieht Echtzeit-Simulation durch schnellere Grafikkarten näher rücken, also noch nicht als Alltag [42, G, Kurzfassung].

## 5. Freie Werkzeuge

| Werkzeug | Kernfunktionen | Lob | Kritik | Quelle |
|---|---|---|---|---|
| **NetBox** | Bestand, Schrankansicht, Verbindungen, Schnittstelle | gilt als verlässliche Datenquelle | Einarbeitung, Daten müssen erst hinein; maßstäblicher Grundriss in 2D/3D nur in der höchsten Cloud-Stufe oder als Zusatz; Ziehen und Ablegen in der Schrankansicht wird gewünscht | [32, G] [33, S] [34, S] |
| **Rackula** | Schrank zeichnen, echte Gerätebilder, vorn und hinten, halbe Tiefe, Rückgängig, Bild, PDF, SVG, Teilen per Link oder QR | sofort nutzbar, kein Konto | nur am Schreibtisch, Anmeldung noch im Aufbau, keine Strom- oder Kühlrechnung beschrieben | [35, G] [36, G] |
| **openDCIM** | Bestand, Ausfälle durchspielen | funktionsreich, leichter als RackTables (Blogmeinung) | Darstellung zu wenig realistisch | [38, G] [39, S] |
| **RackTables** | Bestand, Platz, Netzwerkadressen, Rechte | genau in der Dokumentation | eher Dokumentation als DCIM | [37, H] [38, G] |
| **RackPad** | Schrank, Kabel, Dokumente, Protokoll, Ausgabe | schneller Start, gute Übersicht | Daten müssen teils von Hand übertragen werden | [40, G] |

Tabellen und Zeichenprogramme bleiben üblich: Ein Anwender lobt, dass sein DCIM die Pflege von Tabellen ablöst [13, H], ein anderer schreibt, kein einzelnes Werkzeug könne alles, was er braucht [41, S].

## 6. 40 Funktionen nach Priorität

**Stufe 1** braucht es für das erste Kundengespräch, **Stufe 2** hebt uns im Angebot ab, **Stufe 3** folgt danach. Reihenfolge und Nutzen sind eigene Einschätzung (E), die Zahl nennt Vorbild oder Anlass. **V** = Vertrieb, **P** = Planung.

### Stufe 1

| Nr. | Funktion | Modul | Nutzen | Anlass |
|---|---|---|---|---|
| 1 | Ein Datenstand für Raum, Schrank, Strom, Kühlung und Angebot | alle | V+P: keine doppelte Eingabe, Angebot passt immer zum Plan | [1] |
| 2 | Geführter Start: Fläche, Leistung, Ausfallsicherheit, Kühlart, fertiger Vorschlag | Projekt, Assistent | V: erstes Bild im ersten Gespräch | [2] [6] |
| 3 | Ziehen, Ablegen, Einrasten, Rückgängig ohne Grenze | Raum, Schränke | P: schnell und ohne Angst vor Fehlern | [4] [35] |
| 4 | Laufende Prüfung mit Sprung zur Stelle | Prüfung | P: Fehler fallen vor dem Angebot auf | [4] [8] |
| 5 | Hinweise in drei Stufen, mit Begründung übersteuerbar | Prüfung | P: Regeln helfen, blockieren aber nicht | [13] Kritik an starren Regeln |
| 6 | 3D-Raum aus denselben Maßen wie der Grundriss | Raum | V: überzeugt; P: Kollisionen sichtbar | [13] |
| 7 | Stückliste mit Artikelnummern, rechnet sofort mit | Angebot | V: schneller zum Preis | [1] [8] |
| 8 | Preise und Rabatte nur nach Anmeldung | Angebot | V: Kunde sieht nur, was er sehen soll | [4] [9] |
| 9 | Angebot als PDF mit Logo, Bildern, Annahmen | Angebot | V: fertige Unterlage ohne Nacharbeit | [8] |
| 10 | Kundenlink ohne Konto, mit Ablaufdatum | Präsentation | V: Kunde zeigt den Plan intern weiter | [6] [35] |
| 11 | Geräte nach HE, Tiefe, Leistung, Gewicht, neutral ohne Marke | Schränke | P: jede Kundenhardware planbar | [4] |
| 12 | Strompfade A und B, Phasen, Ausfall eines Pfads, IEC-Stecker | Strom | P: häufiger Planungsfehler wird sichtbar | [13] Kritik US-Stecker, [38] |
| 13 | Eintrittstemperatur je Schrank als Farbe, dazu Luftbild | Klima | V+P: Kühlung wird verständlich | [23] |
| 14 | Kühlgerät ausfallen lassen | Klima | V: begründet Reservegeräte | [23] [31] |
| 15 | Varianten nebeneinander: Preis, Leistung, Energie, Fläche | Projekt | V: Entscheidung statt Diskussion | [6] [18] |
| 16 | Ohne Schulung nutzbar: Befehlssuche, Erklärung direkt am Wert | Hülle | V+P: gegen die häufigste Kritik | [13] [14] [27] |

### Stufe 2

| Nr. | Funktion | Modul | Nutzen | Anlass |
|---|---|---|---|---|
| 17 | Grundriss einlesen (PDF, Bild, DXF), Maßstab über zwei Punkte | Raum | P: spart das Abzeichnen | [13] [32] |
| 18 | Geräteliste aus Excel oder CSV mit Zuordnung und Fehlerliste | Schränke | P: Kunden liefern Tabellen | [13] |
| 19 | Vorlagen für typische Räume, eigene Vorlagen speichern | Projekt | V: gleiche Qualität im ganzen Team | [4] |
| 20 | Verbrauch, PUE, CO₂ und Stromkosten mit offenen Annahmen | Strom | V: Betriebskosten als Argument | [13] Wunsch Kosten |
| 21 | „Was passt noch?“: freie HE, kW, kg, Anschlüsse | Schränke, Strom | P: Reserve sofort sichtbar | [13] |
| 22 | Kabelwege vorschlagen, Längen und Kabelliste | Strom | P: richtige Längen bestellen | [13] Wunsch Wege |
| 23 | Schrank vorn und hinten, halbe Tiefe, Blindplatten automatisch | Schränke | P: weniger warme Luft zurück nach vorn | [36] |
| 24 | Einhausung ein, aus, warm, kalt direkt vergleichen | Klima | V: zeigt den Wert der Einhausung | [23] |
| 25 | USV auslegen: Leistung, Wirkungsgrad, Laufzeit | Strom | P: Reserve ohne Überdimensionierung | [4] [6] |
| 26 | Gänge, Türen, Fluchtwege prüfen | Prüfung | P: spart Umplanung, Werte in `NORMEN-UND-RECHENWERTE.md` | eigene Normrecherche |
| 27 | Boden- und Schranklast, Lasten auf Stützen | Prüfung | P: Statikfrage früh stellen | [8] Traglast |
| 28 | Mappe als PDF und PowerPoint | Präsentation | V: Unterlage für die Geschäftsleitung | [4] Berichte |
| 29 | Rundgang in 3D mit festen Blickpunkten | Präsentation | V: Kunde erkennt seinen Raum | [13] |
| 30 | Frage an Fachberater direkt aus dem Plan | Angebot | V: Kontakt mit vollem Zusammenhang | [1] [6] |

### Stufe 3

| Nr. | Funktion | Modul | Nutzen | Anlass |
|---|---|---|---|---|
| 31 | CAD und BIM: DXF, STEP, GLB, später IFC | Präsentation | P: Übergabe an Architekt und TGA | [10] [25] |
| 32 | Verlauf: wer hat wann was geändert, zurückholen | Projekt | P: Nachweis und Sicherheit | [40] |
| 33 | Rollen und Freigaben im Team | Projekt | V: Vier-Augen-Prinzip vor dem Angebot | [13] |
| 34 | Zeit bis zur Grenztemperatur nach Ausfall | Klima | V: beantwortet „wie lange haben wir?“ | [26] [28] |
| 35 | Klima am Standort für freie Kühlung | Klima, Strom | P: ehrliche Jahreswerte | [6] |
| 36 | Flüssigkühlung mit Wassermengen und Temperaturen | Klima | V: Projekte mit hoher Leistung je Schrank | [25] |
| 37 | Assistent im Chat, jede Änderung als sichtbarer Befehl | Assistent | V+P: schneller, aber nachvollziehbar | [25] |
| 38 | Übergabe an DCIM als Tabelle oder Datei | Angebot | V: Kunde startet mit sauberen Daten | [22] [33] |
| 39 | Etiketten mit QR-Code je Schrank und Kabel | Strom | P: weniger Verwechslung vor Ort | [35] |
| 40 | Ansicht im echten Raum und Bedienung am Tablet | Präsentation | V: Wirkung beim Ortstermin | [7] [36] |

## 7. Zehn Ideen ohne gefundenes Vorbild

„Kein anderes Werkzeug hat das“ lässt sich nicht beweisen. Hier steht: **In der Recherche in keinem Planungs- oder Vertriebswerkzeug für Serverräume gefunden**, dazu das Nächstliegende.

| Nr. | Idee | Warum sie hilft (E) | Nächstliegendes | Was wir dafür brauchen |
|---|---|---|---|---|
| 1 | **Luftbild lebt beim Ziehen mit.** Beim Verschieben eines Schranks ändert sich die Temperatur sofort, gerechnet auf dem Gerät des Nutzers. Danach folgt die genaue Rechnung. | Kunde versteht Kühlung durch Ausprobieren, Daten bleiben im Haus | Cloud-Rechnung unter 1 Minute [23]; Browser-Simulation für Gebäude, nicht für Rechenzentren [43, S] | grobe und feine Rechnung in `kern/luft/`, Anzeige „Vorschau“ |
| 2 | **Gesetz als Zeitschieber.** Datum der Inbetriebnahme und Leistung wählen, das Werkzeug zeigt Pflichten nach heutigem Recht und nach Novelle und was am Plan zu ändern wäre. | Beratung zu einem Thema, das viele verunsichert | Leitfäden und Kanzleibeiträge, kein Werkzeug gefunden | Kapitel 5 in `NORMEN-UND-RECHENWERTE.md`, Rechtsstand mit Datum, Hinweis „keine Rechtsberatung“ |
| 3 | **Einbringweg prüfen.** Vom LKW bis zum Stellplatz: Türen, Aufzug, Kurven, Kippmaß, Bodenlast. | verhindert den teuersten Fehler am Liefertag | nur Prüflisten zum Abhaken [45, G] | Transportmaße und Gewichte unserer Schränke, einfache Eingabe des Wegs |
| 4 | **Geräuschkarte.** Schallpegel im Raum und am Arbeitsplatz nebenan. | wichtig bei Büro, Filiale und Produktion | Tabellen für einen Servertyp, ohne Aufstellung im Raum [46, G]; allgemeine Schallprogramme | Schalldaten aus Datenblättern. Ohne Daten nichts anzeigen |
| 5 | **Jede Zahl mit Beleg.** Klick auf einen Wert zeigt Formel, Quelle und ob er Katalog, Norm oder Annahme ist. Das Angebot enthält ein Annahmenblatt. | schafft Vertrauen, verkürzt Rückfragen | nicht gefunden | Belegklassen aus `NORMEN-UND-RECHENWERTE.md` als Daten |
| 6 | **Hinweis mit durchgerechneten Auswegen.** Zu jedem Fehler bis zu drei Lösungen mit Folgen für Preis, Leistung und Platz, per Klick übernehmen. | macht aus einem Problem eine Entscheidung | Ersatzteil wird vorgeschlagen, aber nur im Schrank und ohne Vergleich der Folgen [8, H] | `kern/pruefung.js` liefert Befehlslisten, `kennzahlen.js` rechnet sie zur Probe |
| 7 | **Kunde plant im Link mit.** Er darf freigegebene Werte ändern. Der Vertrieb sieht die Änderung als Liste und übernimmt sie einzeln. | bindet den Kunden ein, ohne Kontrolle zu verlieren | Angebotssysteme erlauben das für Positionslisten, nicht für einen 3D-Raum [47, S] | Befehle als Vorschlagsliste, Freigabe je Feld in `server/freigabe.js` |
| 8 | **Umzug in geprüften Schritten.** Vom alten zum neuen Raum, jeder Zwischenstand wird auf Strom, Kühlung und Last geprüft. | größter Kummer bei Erneuerung im laufenden Betrieb | einzelne Zustände lassen sich in digitalen Zwillingen prüfen [50, S], eine geprüfte Abfolge wurde nicht gefunden | Projektstände als Folge, Prüfung je Stand |
| 9 | **Aufbaufilm aus dem Plan.** Reihenfolge, Teile, Gewichte und Personenzahl je Schritt für genau dieses Projekt. | Montage läuft ruhiger, wirkt im Verkaufsgespräch | allgemeine Forschung zu Anleitungen aus CAD [49, S]; Anleitungen je Produkt [3, S] | Montagefolge je Baugruppe vom Fachbereich |
| 10 | **Versprochen und gemessen.** Nach Inbetriebnahme per QR-Code Messwerte eintragen, Vergleich mit der Vorhersage. | Beweis für unsere Rechnung, Anlass für Service | Forschung und Betriebssoftware mit Dauermessung [48, S] [19, S] | gespeicherte Vorhersage je Angebot, einfache Eingabe |

**Empfohlene Reihenfolge (E):** 5 und 6 zuerst, sie bauen auf Vorhandenem auf. Dann 1 und 3 wegen der Wirkung. 4 erst, wenn Schalldaten vorliegen.

## 8. Vor dem Umsetzen klären

- **Patente:** Schneider hält in den USA zwei erteilte Patente, voraussichtlich bis Dezember 2040. Anspruch 1 beschreibt ein **Strömungsnetz durch den Schrank** (Widerstände im Schrank, Lüfterkennwerte, äußerer Druck und Temperatur) mit Ausgabe von Geschwindigkeit und Ablufttemperatur für den Raum. Eine europäische Anmeldung EP3839797A1 ist veröffentlicht, ihr Stand wurde nicht geprüft [44, G]. In `SIMULATION-VERGLEICHSFAELLE.md` wird der Schrank als einfacher Kasten mit fester Luftmenge und Wärme empfohlen, nicht als Strömungsnetz. Wer davon abweicht, sollte es vorher rechtlich prüfen lassen. Das ist keine Rechtsauskunft.
- **Schall:** Grenzwerte für Arbeitsplätze in Deutschland sind hier nicht recherchiert. Quelle [46] nennt nur US-Werte.
- **Bewertungen:** Noten und Zitate mit S vor einer Verwendung nach außen an der Originalseite prüfen.
- **Selbst ausprobieren:** Rittal RiMatrix [2], Lanberg [8] und Rackula [35] sind frei zugänglich. Eine Stunde je Werkzeug bringt mehr als weitere Suche.

## 9. Quellen

Alle abgerufen am 27.12.2026.

1. Rittal, „RiMatrix Configurator“, Pressemitteilung vom 26.8.2025 (H): https://www.rittal.com/au-en/Company/Press-releases/RiMatrix-Configurator
2. Rittal, „RiMatrix Data Center Configurator“ (H): https://www.rittal.com/com-en/Configuration/RiMatrix-Configurator
3. Rittal, „Rittal Configuration System“ (S): https://rittal.com/us-en_US/Rittal-Configuration-System
4. Schneider Electric Blog, „Discover the Local Edge Configurator (LEC) tool“, 22.4.2021 (H): https://blog.se.com/datacenter/architecture/2021/04/22/discover-the-local-edge-configurator-lec-tool-which-is-simplifying-infrastructure-planning/
5. Vertiv, „Vertiv Rack Configurator“ (S): https://www.vertiv.com/en-ca/new-partner-portal-dashboard/vertiv-rack-configurator
6. Data Center Frontier, „Vertiv's Free Online Configurator Eases Prefabricated Modular Data Center Design, Planning“, 7.3.2024 (gibt Herstellerangaben wieder, H): https://www.datacenterfrontier.com/design/article/33038386/vertivs-free-online-configurator-eases-prefabricated-modular-data-center-design-planning
7. Data Center Frontier, „Vertiv Gets Immersive With XR App Displaying Virtual Data Center Equipment“, 13.3.2023 (G): https://www.datacenterfrontier.com/virtual-reality/article/33001073/vertiv-gets-immersive-with-xr-app-displaying-virtual-data-center-equipment
8. Lanberg, „Configurator“ (H): https://lanberg.eu/configurador?ir=1
9. Chatsworth Products, „Chatsworth Product Designer: Enclosure Configurator“ (H): https://chatsworth.com/configurator
10. Chatsworth Products, „Free Design Tools to Simplify Your Next Data Center Project“, 2024 (H): https://www.chatsworth.com/en-us/resources/blogs/2024/free-design-tools-simplify-data-center-planning/
11. Dätwyler IT Infra, „Data centre online configuration“ (S): https://itinfra.datwyler.com/en/news/data-centre-online-configuration
12. DatacenterDynamics, „Piece of cake: ABB's latest RPP configurator app …“ (S): https://datacenterdynamics.com/en/marketwatch/piece-of-cake-abbs-latest-rpp-configurator-app-means-almost-anyone-can-easily-spec-out-server-room-power
13. Sunbird, „Reviews“, vom Hersteller veröffentlichte Capterra-Bewertungen (H): https://www.sunbirddcim.com/reviews
14. G2, „Nlyte vs. Sunbird DCIM“ (S): https://www.g2.com/compare/nlyte-vs-sunbird-dcim
15. G2, „Device42 vs. Sunbird DCIM“ (S): https://www.g2.com/compare/device42-a-freshworks-company-vs-sunbird-dcim
16. Capterra, „FNT Command Platform“ (S): https://www.capterra.com.de/software/1015311/fnt-command-platform
17. Siemens, „FNT Data Center Management“ (S): https://www.siemens.com/de-de/products/fnt-data-center-management/
18. Schneider Electric, „Planning and Modelling“ (S): https://www.se.com/uk/en/product-subcategory/89227-planning-and-modelling
19. Legrand, „EkkoSense“ (S): https://www.legrand.com/datacenter/en/ekkosense
20. Schneider Electric Blog, „The Multi-Billion Dollar Success that Wasn't: DCIM“, 24.9.2019 (H): https://blog.se.com/datacenter/dcim/2019/09/24/the-multi-billion-dollar-success-that-wasnt-dcim/
21. Cabling Installation & Maintenance, „5 ways a DCIM install can fail“ (G): https://www.cablinginstall.com/data-center/article/16478104/5-ways-a-dcim-install-can-fail
22. DatacenterDynamics, „Why DCIM won't solve all your problems“ (S): https://datacenterdynamics.com/en/marketwatch/why-dcim-wont-solve-all-your-problems
23. Schneider Electric Blog, „EcoStruxure IT Advisor CFD: Simpler, Faster Data Center Cooling Design“, 21.9.2021 (H): https://blog.se.com/datacenter/2021/09/21/ecostruxure-it-advisor-cfd-simpler-faster-data-center-cooling-design
24. Cadence, „Reality DC Design“, Datenblatt (S): https://www.cadence.com/en_US/home/resources/datasheets/datacenter-design-software-ds.html
25. SimScale, „Data Center Cooling Simulation“ (H): https://www.simscale.com/data-center-cooling-cfd
26. SimScale Blog, „Data Center Cooling: Four Lessons from Teams That Simulate Before They Build“ (H): https://www.simscale.com/blog/data-center-cooling-simulation-lessons/
27. G2, „SimScale Reviews“ (S): https://www.g2.com/products/simscale/reviews
28. DatacenterDynamics, Firmenprofil „TileFlow“ (S): https://www.datacenterdynamics.com/company/tileflow
29. CFD Online, Forum „Data center simulation“, 2010 (S): https://www.cfd-online.com/Forums/main/80153-data-center-simulation.html
30. DatacenterDynamics, „How useful is CFD for data centers?“ (S): https://datacenterdynamics.com/opinions/how-useful-is-cfd-for-data-centers
31. Data Center Knowledge, „CFD Modeling: Cool Tool for Hot Spots“, 24.3.2008 (G): https://www.datacenterknowledge.com/business/cfd-modeling-cool-tool-for-hot-spots
32. NetBox Labs, „Floorplans“, Dokumentation (G): https://netboxlabs.com/docs/visual-explorer/floorplans.md
33. TrustRadius, „NetBox Reviews“ (S): https://www.trustradius.com/products/netbox/reviews/all
34. NetBox Plugin Ideas, Idee I-15 (S): https://plugin-ideas.netbox.dev/ideas/PLUGINS-I-15
35. GitHub, „RackulaLives/Rackula“ (G): https://github.com/RackulaLives/Rackula
36. unsubbed, „Rackula“, Stand 20.4.2026 (G): https://unsubbed.pages.dev/tools/rackula/
37. RackTables, Startseite (H): https://www.racktables.org/
38. Data Center Knowledge, „Open Source DCIM Guide: Choosing the Right Tool for Your Data Center“ (G): https://www.datacenterknowledge.com/data-center-infrastructure-management/open-source-dcim-guide-choosing-the-right-tool-for-your-data-center
39. G2, „openDCIM Reviews“ (S): https://www.g2.com/products/opendcim/reviews
40. Virtualization Howto, „This New Open Source Tool Completely Changed How I Manage My Home Lab“, Juli 2026 (G): https://www.virtualizationhowto.com/2026/07/this-new-open-source-tool-completely-changed-how-i-manage-my-home-lab/
41. GitHub-Wiki „dhop90/homelab“ (S): https://github.com/dhop90/homelab/wiki
42. Uptime Intelligence, „GPU breakthroughs bring real-time CFD analysis closer“, 5.8.2025 (G, frei lesbare Kurzfassung): https://intelligence.uptimeinstitute.com/resource/gpu-breakthroughs-bring-real-time-cfd-analysis-closer
43. McNeel Forum, „Real-time WebGPU CFD & Thermal Simulator. Feedback wanted!“ (S): https://discourse.mcneel.com/t/real-time-webgpu-cfd-thermal-simulator-feedback-wanted/216120
44. Google Patents, US11246240B2 und US11570934B2 (G; Rechtsstand dort ohne Gewähr): https://patents.google.com/patent/US11246240B2/en und https://patents.google.com/patent/US11570934B2/en
45. Oracle, „Access Route Checklist“ (G): https://docs.oracle.com/en/engineered-systems/exadata-database-machine/dbmin/access-route-checklist.html
46. NVIDIA, „Sound Mitigation“, DGX SuperPOD Data Center Design (G): https://docs.nvidia.com/dgx-superpod/design-guides/dgx-superpod-data-center-design-h100/latest/sound.html
47. Conga, „Collaborating on Quote Reviews“ (S): https://documentation.conga.com/en/partner-commerce-for-advantage-platform/current/partner-commerce-for-users/quotes-management/collaborating-on-quote-reviews
48. Wang u. a., „Kalibre: Knowledge-based Neural Surrogate Model Calibration for Data Center Digital Twins“ (S): https://arxiv.org/abs/2001.10681v3
49. Fachbeitrag von 2020 zu digitalen Montageanleitungen aus CAD-Modellen, Universität Hasselt (S, Titel nicht geprüft): https://documentserver.uhasselt.be/bitstream/1942/33430/1/1-s2_0-S2212827120314190-main.pdf
50. Cadence, „Reality DC Digital Twin“, Datenblatt (S): https://www.cadence.com/en_US/home/resources/datasheets/datacenter-insight-platform-digital-twin-ds.html
