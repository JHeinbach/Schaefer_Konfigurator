# SCHÄFER Konfigurator – Datenbeschaffung für den Pilot

Stand 09.10.2026, Europe/Berlin. Arbeitsvorlage zum [Umsetzungsplan](UMSETZUNGSPLAN-2026-10-09.md). Noch keine bestätigten Produktdaten eingetragen. Originale unverändert aufbewahren; Zugangsdaten gehören nicht in diese Liste.

## 1. Pilot festlegen

| Feld | Eintrag |
|---|---|
| Familie / genaue Referenzausführung | offen |
| Variantenumfang für erste Probe | offen |
| Produktmanagement/Konstruktion | offen |
| SAP SD/VC/PP und Basis | offen |
| Shop-/PIM-Ansprechpartner | offen |
| Gewünschter Prozess: Anfrage / Angebot / Bestellung | offen |
| Darf CAD an Entwicklungs-KI-Dienste übermittelt werden? | ungeklärt; Freigabe je Dienst/Datensatz nötig |
| Verfügbarer interner/Azure-Betrieb | offen |

Eine Referenzausführung mit vollständigen Unterlagen ist für den ersten Nachweis wertvoller als viele unvollständige Katalogbilder.

## 2. Originalquellen sammeln

- [ ] Aktueller Produktkatalog mit Dokumentnummer, Datum/Revision und relevanten Seiten.
- [ ] Technische Gesamtzeichnung und Detail-/Schnittzeichnungen mit Bemaßung.
- [ ] Native CAD-Dateien inklusive referenzierter Teile; kompatibler STEP-Baugruppenexport.
- [ ] DXF/2D-Unterlagen mit Einheiten, Maßstab und Versionsangabe.
- [ ] Freigegebene Stückliste; Teil-, Zeichnungs- und SAP-Materialnummern zugeordnet.
- [ ] Montageanleitung und Vorgaben zu Befestigung, Kabeln und Bewegungen.
- [ ] Last-/Sicherheits-/Anschlussdaten und zugehörige freigegebene Nachweise.
- [ ] Fotos: geschlossen/geöffnet, vorne/hinten/seitlich, Detailansichten.
- [ ] Oberflächen-/Farbmuster, Logos und Beschriftungspositionen.
- [ ] Nutzungsrechte für Konfigurator, Angebote, Kundendownloads und Entwicklungswerkzeuge.

Pro Datei erfassen:

```yaml
sourceId: SRC-...
file: original-file-name
documentNumber: ...
revision: ...
validFrom: ...
productFamily: ...
sourceOwner: ...
approvedFor: [internal-development]
sha256: generated-on-import
notes: ...
```

## 3. Teile und Maße

Je Teil einen Datensatz anlegen:

| Feld | Benötigte Angabe |
|---|---|
| Identität | Teilname, `partId`, Zeichnungsnummer, technische Revision |
| Material | Werkstoff, Stärke, Oberflächenbehandlung/Farbe |
| Form | Länge/Breite/Höhe, Radien, Abkantungen, Schnitte |
| Montage | Lochbild, Gewinde, Befestigung, Bezugspunkte und Orientierung |
| Bewegung | Achse, Hub/Winkel, Anschläge, Freiraum |
| Funktion | Anschluss, Belastung, zulässige Paarungen |
| Lieferumfang | Standard, Option, Kundengerät oder bloßes Beispiel |
| Systeme | SAP-Material/Werk, Shop-ID/Kanal; fehlendes Mapping ausdrücklich offen |
| Quelle | Dokument/Revision/Seite oder CAD-Element |
| Status | bestätigt / abgeleitet / ungeklärt; verantwortlicher Prüfer |

**Nicht vergessen:** Blechstärken, nutzbare Innenmaße, Fuß-/Sockelhöhen, Griffform, Scharnierposition, Öffnungswinkel, Auszugslänge und Steckerverlängerung. Außenmaße allein reichen nicht.

Produktfamilienspezifisch:

- Werkbank: Plattenaufbau, Kanten, Untergestell, Hubmechanik, Lochraster, Portalmodule, Kabel-/Steckdosenlage.
- Schrank: Korpus-/Türbleche, Türspalt, Scharniere, Griff/Schloss, Bodenraster, Auszüge, nutzbare Innenbreite/-tiefe.
- IT-Rack: Außen-/Nutzmaße, HE, 19-Zoll-Ebenen, Verstellwege, Türen/Seitenwände, Luftführung, Dach/Boden, Traglasten und Erdung; konkret angebotene Ausstattung getrennt von Beispielservern.

## 4. Konfigurationsregeln erfassen

Für jedes Merkmal: ID, Bezeichnung, Einheit, zulässige Werte/Bereich, Standardwert und Quelle. Für jede Regel:

```yaml
ruleId: RULE-...
plainLanguage: Was darf wann gewählt werden?
condition: ...
requires: ...
excludes: ...
quantityEffect: ...
positionEffect: ...
priceEffect: ...
sapCharacteristicAndValue: ...
source: document/revision/page
validExample: ...
invalidExample: ...
approval: pending
```

- [ ] Welche Module sind serienmäßig enthalten?
- [ ] Welche Optionen ersetzen ein Standardteil, welche kommen hinzu?
- [ ] Welche Kombinationen schließen sich aus und warum?
- [ ] Welche Tiefe/Breite/Höhe braucht jedes Modul?
- [ ] Welche Mengen werden automatisch berechnet?
- [ ] Welche Farb-/Materialkombinationen sind tatsächlich lieferbar?
- [ ] Welche Montage-/Bedienfreiräume werden benötigt?
- [ ] Welche Eigenschaften wirken nur auf die Darstellung?
- [ ] Welche Sonderwünsche brauchen eine technische Anfrage?

## 5. SAP-Gespräch: konkrete Fragen

1. Welche S/4HANA-Version mit FPS, welches Deployment und welcher VC-Motor sind im Einsatz?
2. Gibt es für die Pilotfamilie ein konfigurierbares Material und ein freigegebenes VC-Modell?
3. Welche Klasse, Merkmale/Werte, Profile und mehrstufigen Baugruppen werden verwendet?
4. Welche Stückliste/Arbeitspläne, Werke, Gültigkeiten und Änderungsstände gelten?
5. Wie wird heute eine echte Kundenvariante bis in den Fertigungsauftrag verarbeitet?
6. Können wir eine funktionierende Referenz mit Merkmalsbewertung, Beleg und Produktionsauflösung sehen?
7. Welche unterstützte Schnittstelle schreibt genau diesen Angebots-/Auftragsprozess inklusive Variantenkonfiguration?
8. Wie werden Preise, Lieferzeit, Menge, Einheiten und Kundenkonditionen ermittelt?
9. Wo darf unsere Konfigurationsreferenz revisionsgebunden gespeichert werden?
10. Wie erkennen wir Wiederholungen/Timeouts und verhindern doppelte Belege?
11. Welche Testumgebung und eingeschränkten technischen Berechtigungen stehen zur Verfügung?
12. Wer prüft SD-, VC- und PP-Ergebnis und wer betreibt den Anschluss?

Keine generische API-Zusage reicht als Antwort; ein im Testsystem funktionierender Referenzprozess ist das Ziel.

## 6. Shop-Gespräch

- [ ] Tatsächliches Shop-/PIM-System und Ansprechpartner.
- [ ] Verfügbarer vereinbarter Katalogfeed: BMEcat, Excel oder anderes Format; Änderungs-/Gültigkeitsinformationen.
- [ ] Bestätigtes Mapping Shop-ID ↔ SAP-Material ↔ konkrete Produktrevision.
- [ ] Führende Preise je Verkaufskanal, Kundengruppe und Währung.
- [ ] Unterstützt der Warenkorb eine konfigurierbare Position mit Referenz/Merkmalen?
- [ ] Alternativ: kontrollierter Angebots-/Anfrageprozess mit Rückverweis.
- [ ] Sind OCI-Zusatzfelder, Datenblätter und Konfigurationsreferenzen unterstützt?
- [ ] Bild-/Text-/CAD-Rechte, Testsystem, Rückmeldungen und Fehlerverhalten.

## 7. Abnahmepaket der ersten Probe

- [ ] Eine reale Referenzkonfiguration und zwei bis drei Varianten festlegen.
- [ ] Liste aller kritischen Maße und der freigegebenen Quellen erstellen.
- [ ] Gültige, ungültige und Grenzfälle gemeinsam festlegen.
- [ ] Tatsächlichen Lieferumfang inklusive Standardteilen bestätigen.
- [ ] SAP-Referenzauflösung und Arbeitsgänge bereitstellen.
- [ ] Gewünschte Ansichten, Angebotslayout und Kundendatenblatt auswählen.
- [ ] Technischen Prüfer und Stil-/Vertriebsfreigabe benennen.

## 8. Fehlende Angaben verfolgen

| ID | Fehlende Angabe / Widerspruch | Quelle | Zuständig | Wirkung | Stand |
|---|---|---|---|---|---|
| OPEN-001 | Pilotfamilie und Referenzausführung | Jakob | offen | Bestimmt erstes Paket | offen |
| OPEN-002 | SAP-Version/Motor/Pilotmaterial | SAP-Team | offen | Bestimmt Integration | offen |
| OPEN-003 | CAD-/Zeichnungsfreigabe und Nutzungsumfang | Konstruktion | offen | Bestimmt exakte Modellierung | offen |
| OPEN-004 | Shop-Übergabe und Preisführerschaft | Shop/Vertrieb | offen | Bestimmt Kauf-/Angebotsprozess | offen |

Fortschritt und Ergebnisse nach jeder Bearbeitung im gemeinsamen Obsidian-Projektstatus dokumentieren. Diese Liste ist die Vorlage; bestätigte Daten erhalten eigene revisionsgebundene Datensätze.
