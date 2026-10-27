# SCHÄFER Konfigurator – Umsetzungsplan

**Stand:** 09.10.2026, Europe/Berlin · **Version:** 1.0 · **Verfasser:** Codex für Jakob Heinbach.

**Einordnung:** Ausgearbeiteter Vorschlag für die nächste Umsetzung. Jakobs Anforderungen sind festgehalten; Architekturentscheidungen, Aufwände und Zielwerte sind Empfehlungen. SAP-Verfügbarkeit, interne Freigaben, Shop-Verträge und Maßhaltigkeit der Produktmodelle sind noch nicht nachgewiesen. Dieser Plan ist keine Konstruktions- oder Produktionsfreigabe.

**Repository:** [JHeinbach/Schaefer_Konfigurator](https://github.com/JHeinbach/Schaefer_Konfigurator), privat. Geprüfter Ausgangsstand: `main`, `c9f6f920e87b3ff01124635cff5110c91c50c15b`.

**Lokaler Checkout:** `/Users/jakobheinbach/Documents/Codex/2026-10-09/k/work/Schaefer_Konfigurator`.

**Gemeinsamer aktueller Status:** Obsidian, `/Users/jakobheinbach/Documents/Obsidian Vault/01 Projekte/SCHÄFER Konfigurator.md`. Die weiterbearbeitbare Plandatei liegt im Repository unter `SCHAEFER Konfigurator-Plattform/docs/UMSETZUNGSPLAN-2026-10-09.md`; der datierte Export liegt im Arbeitsordner `outputs/SCHAEFER_Umsetzungsplan_2026-10-09.md`. Nachfolgende Änderungen am Plan müssen eine neue Version erhalten. Für den laufenden Arbeitsstand zuerst die Obsidian-Notiz lesen.

## 1. Empfohlene Richtung

Die vorhandene Plattform bleibt die Basis. Wir ergänzen einen kontrollierten Produktbaukasten, eine reproduzierbare CAD- und Renderstrecke und eine echte SAP-Verbindung. Ein vollständiger Neubau würde bereits vorhandene Produktpflege, Kundenabläufe und 3D-Interaktionen entwerten.

Die zentrale Entscheidung: **Eine freigegebene Konfiguration verbindet Produktregeln, genaue Bauteile, Geometrie, SAP und Dokumente.** Der Browser zeichnet diese Konfiguration, bestimmt aber weder den verbindlichen Preis noch den Produktionsauftrag.

Empfohlener Kern:

| Aufgabe | Empfehlung | Warum |
|---|---|---|
| Bestehende Anwendung | Node.js und Three.js weiterführen, Module schrittweise vereinheitlichen | Schnellster Weg zum überprüfbaren Pilot |
| Exakte Geometrie | Hersteller-CAD bevorzugen; fehlende Teile mit Python/CadQuery parametrisch erzeugen | Von Codex und Claude bearbeitbar, versionierbar und messbar |
| Visuelle CAD-Kontrolle/Zeichnung | FreeCAD als ergänzendes Werkzeug; vorhandenes Hersteller-CAD-System für Freigaben erhalten | Menschen können Teile prüfen, statt nur Code zu lesen |
| Interaktive Darstellung | Aus freigegebenem CAD abgeleitete GLB-Dateien, Three.js, gemeinsame Bauteil-IDs | Browser bleibt schnell, technische Grundlage bleibt erhalten |
| Angebotsbilder | Blender im Hintergrund, feste Materialien, Kameras und Modellversionen | Reproduzierbare Bilder der tatsächlichen Konfiguration |
| Fertigung | S/4HANA: konfigurierbares Material, Merkmale, Variantenstückliste und Arbeitsplan | Keine Materialanlage für jede Kombination |
| Nummern | Dauerhafte Konfigurations-ID, lesbare Referenz und SAP-Beleg/Position getrennt | Eindeutigkeit und Wiederherstellung ohne Artikelinflation |
| Dokumente | Server erzeugt Angebot und technisches Datenblatt aus einem eingefrorenen Stand | Bild, Preis und Stückliste passen zusammen |
| Betrieb | Zunächst lokal/intern; später kontrollierte Worker und optional Azure | Hardware und Cloud erst anhand echter Messungen entscheiden |
| Zusammenarbeit | Kleine Aufgaben, getrennte Git-Arbeitsstände, gegenseitiges Review, Obsidian-Übergabe | Codex und Claude können ohne widersprüchliche Änderungen arbeiten |

Der erste Pilot muss die gesamte Kette demonstrieren: ein reales Produkt konfigurieren, maßhaltig darstellen, gegen SAP prüfen, ein Angebot erstellen und die richtige Produktionsstückliste nachweisen. Erst danach skalieren wir auf die Produktfamilie und weitere Familien.

## 2. Jakobs Anforderungen und prüfbare Abnahme

| ID | Anforderung | Abnahmekriterium |
|---|---|---|
| R01 | Detailgetreue Modelle aus Katalogen, Zeichnungen, Bildern oder CAD | Kritische Maße, sichtbare Bauteile und Anschlüsse stimmen mit freigegebenen Quellen überein; Unbekanntes ist dokumentiert |
| R02 | Zulässige Konfigurationen statt beliebiger Kombinationen | Jede bestellbare Auswahl ist vollständig, regelkonform und dem freigegebenen SAP-Modell zugeordnet |
| R03 | Baukasten bei Millionen/Milliarden Kombinationen | Pilot erzeugt korrekte SAP-Konfiguration und Produktionsauflösung ohne Materialanlage je Variante |
| R04 | Klare Nummer für Produktion und Wiederbestellung | Referenz führt auf unveränderlichen Konfigurationsstand, SAP-Belegposition und freigegebene Bauteile |
| R05 | Beispielinhalte standardmäßig aus | Neuer Einstieg, Vorschau, Produktkarte und Standarddokument zeigen keine nicht mitgelieferten Werkzeuge, Ordner oder Kundengeräte |
| R06 | Beispiele optional sichtbar | Gesonderter Schalter mit Kennzeichnung; ohne Einfluss auf Preis, Lieferumfang, SAP und Produktidentität |
| R07 | Schönes Angebot | Konfigurationsgenaue Renderbilder, sauberes Layout, Lieferumfang, Preisstatus und nachvollziehbare Referenzen |
| R08 | Technisches Produktdatenblatt | Echte orthografische Ansichten und belegte Maße aus dem Modell; gleiche Revision wie Angebot und SAP-Konfiguration |
| R09 | Physikalisch plausibel | Bewegungen, Anschläge, Freiräume und Kabelwege entsprechen definierten Grenzen; keine unzulässigen Durchdringungen |
| R10 | Einheitlicher Stil | Produktauswahl, Konfigurator und Folgeabläufe verwenden den von Jakob bevorzugten Konfiguratorstil |
| R11 | Trio Jakob/Codex/Claude | Ein Agent kann mit Statusnotiz, konkreter Aufgabe und Checkout ohne Chat-Erinnerung weiterarbeiten |
| R12 | Obsidian nach Änderungen | Vor Abschluss sind Änderungen, Tests, Commit/Branch, offene Punkte und nächster Schritt dokumentiert |
| R13 | SAP und Schäfer Shop | Beide haben getrennte Nummern-/Datenverträge; echte Übergaben werden im Testsystem bestätigt |

Die Vorgabe aus dem Vault lautet außerdem: Claude darf bei der Entwicklung helfen, wird bei SCHÄFER aber nicht als Bestandteil des laufenden Produkts/Prozesses eingesetzt; Lösungen orientieren sich am Microsoft-Ökosystem. Der Plan setzt deshalb zur Laufzeit auf normale CAD-, Regel-, Render- und SAP-Dienste. Externe KI-Dienste für vertrauliche Zeichnungen sind keine vorausgesetzte Freigabe.

## 3. Was das Projekt bereits bietet

Untersucht wurden beide Projektteile, die bestehenden Anforderungs- und Technikdokumente, Produktdefinitionen, zentrale Regel-/Nummern-/Exportpfade, wesentliche 3D-Bauer und Oberflächen. Das ist eine Architektur- und Anforderungsprüfung, kein vollständiger Sicherheits-, Fertigungs- oder Einzelzeilenaudit.

### 3.1 Vorhandene Basis

- Plattform für Betriebs- und Büroeinrichtung mit Produkteditor, veröffentlichten Produktversionen, Kundenportal, Mitarbeiterbereich und Anfrageworkflow.
- Node.js mit ES-Modulen, eingebautem SQLite und lokal mitgeliefertem Three.js. Das Paketmanifest benötigt bisher keine npm-Abhängigkeiten.
- Gemeinsame Regel-Engine für Plattform-Browser und Server in `shared/engine.js`.
- Elf Produktdefinitionen: acht veröffentlichte Betriebs-/Bürofamilien, die veröffentlichte IT-Rack-Anbindung und zwei Entwürfe.
- Eigenständiger Rack-Konfigurator mit bereits umfangreichen Ausstattungen, Bewegungen, Raum-/Abstandslogik und Exportfunktionen.
- Artikel-/Zubehörtabellen, Preise, einfache Stücklisten, Produktschlüssel und Import-/Exportfunktionen.
- Lokale Vorschau unter `http://localhost:5180/`, getrennte Demo-Datenbank außerhalb des Checkouts.

**Belegte Prüfungen am Ausgangsstand:** `npm test`: 12/12 bestanden; `npm run smoke`: 33/33 bestanden. Der Smoke-Test verändert ausschließlich die gesonderte lokale Demo-Datenbank. Es fand kein SAP-Roundtrip statt. Die Tests bestätigen ihre geprüften Abläufe, nicht alle Kombinationen oder CAD-Genauigkeit.

### 3.2 Wesentliche Lücken

Pfade in der folgenden Tabelle sind relativ zu `SCHAEFER Konfigurator-Plattform/`, soweit nicht anders angegeben.

| Befund im Ausgangsstand | Auswirkung | Geplante Maßnahme |
|---|---|---|
| `server/lib/exporters.js`: IDoc ausdrücklich Vorlage; `COMPLETE`/`CONSISTENT` werden auf T gesetzt | SAP-Konsistenz ist nicht nachgewiesen | Konnektor am realen Testsystem entwickeln; SAP-Rückmeldung bestimmt Status |
| Export fällt von SAP- auf Shop-Nummer zurück | Eine Shop-ID kann fälschlich als SAP-Material erscheinen | Nummern getrennt; fehlendes Mapping blockiert verbindliche Übernahme |
| Jede Stücklistenzeile wird als SD-Position ausgegeben | KMAT und Bestandteile können falsche Belegstruktur oder Doppelberechnung ergeben | Vertriebspositionen und Fertigungsauflösung getrennt modellieren |
| `server/api/public.js`, Rack-Anfrage: übernimmt Stückliste und Nettosumme vom Browser | Rack-Anfrage ist keine verbindlich servergeprüfte Konfiguration | Rack-Regeln und Preise serverseitig neu berechnen |
| Rack-Exportzweig liefert JSON unabhängig vom sonst gewünschten Exportformat | Plattform-SAP-Exportdeckung gilt nicht automatisch für Racks | Einheitlichen Snapshot und explizite Formatunterstützung schaffen |
| `shared/engine.js`: Nummer basiert auf 40-Bit-Hash; Produktrevision fehlt im kanonischen Schlüssel | Kollisionen und Veränderungen alter Konfigurationen bei Regelrevisionen | Dauerhafte IDs und revisionsgebundene Snapshots |
| `server/lib/services.js`: Kollision bekommt einmal ein X; keine sichere weitere Auflösung | Eindeutigkeit bei wiederholten Kollisionen nicht gewährleistet | Transaktionale Vergabe und Eindeutigkeitsprüfung |
| `konfigurator/72-ui-pages.js`: technische Zeichnung besteht wesentlich aus Außenrechtecken | Kein bauteilgenauer technischer Zeichnungssatz | Projektionen und Maße aus geprüftem CAD ableiten |
| Seeds und mehrere Builder aktivieren Beispielinhalte unterschiedlich | Ein globaler Schalter allein löst das Problem nicht | Szenenklassifikation durch Daten, Builder und Exporte ziehen |
| Geometrie weitgehend prozedural ohne dokumentierte Freigabe gegen Hersteller-CAD | Optisch plausibel ist noch nicht maßhaltig freigegeben | Teilebibliothek mit Quellen, Revisions- und Maßprüfungen |
| `docs/ANALYSE-PRODUKTE.md`: zwölf offene Quellenwidersprüche | SAP-Zuordnung, Längen, Zubehör und Preise teilweise unklar | Jeden Widerspruch mit Produktmanagement/SAP klären |
| Unterschiedliche Oberflächen trotz ähnlicher Farbwerte | Stilbruch zwischen Produktauswahl und Konfigurator | Gemeinsame Komponenten und Gestaltungsvorgaben |

Die vorhandene AST31-Analyse nennt rechnerisch 2.866.544.640 Kombinationen. Das ist ein kombinatorischer Ausgangsraum, keine Bestätigung, dass jede Kombination herstellbar ist. Wir prüfen Regeln und konkrete Bestellungen, statt Milliarden fertige Artikel oder Modelle anzulegen.

## 4. Gemeinsames Datenmodell als Verbindung aller Bereiche

### 4.1 Führende Quellen

| Information | Führende Quelle | Rolle der Plattform |
|---|---|---|
| Material, Fertigungsstückliste, Arbeitsplan | Verantwortliches SAP-/Engineering-System | Zuordnen, darstellen, Rückmeldung dokumentieren |
| Technische Geometrie und zulässige Maße | Freigegebene Hersteller-CAD-/Zeichnungsdaten | Reproduzierbare Ableitung und Anzeige |
| Lieferbare Varianten | Freigegebenes Konfigurationsmodell; SAP für Fertigungsentscheidung | Sofortige UI-Prüfung, abschließende SAP-Prüfung |
| Verbindliche Preise/Konditionen | Je Verkaufskanal festgelegtes führendes System | Preis mit Herkunft, Gültigkeit und Kundenkontext verwenden |
| Shop-Texte/Bilder/Kategorien | Vereinbarter Shop-/PIM-Datenvertrag | Import, Zuordnung und Darstellung |
| Konfigurationsreferenz und Bearbeitungsstand | Konfigurator-Datenbank | Unveränderliche Revisionen, Zugriff und Historie |

Keine zweite, unabhängig gepflegte Fertigungswahrheit im JavaScript. Falls UI-Regeln separat benötigt werden, erhalten sie eine Zuordnung zum SAP-Modell und automatisierte Vergleichstests.

### 4.2 Datensätze

1. **Quelle:** Originaldatei, Hash, Dokumentnummer, Revision, Datum, Seite/Ansicht, Eigentümer, Freigabestatus und erlaubte Nutzung.
2. **Teil:** interne `partId`, technische Revision, Material, Oberfläche, Maße, Bezugssystem, Quellen und SAP-Zuordnung.
3. **Baugruppe:** Vorkommen von Teilen, Mengen, Transformationen, Befestigungen, Gelenke, Anschluss-/Montagepunkte und zulässige Paarungen.
4. **Produktfamilie:** Merkmale, Wertebereiche, Standardwerte, Module, Grenzregeln, SAP-Merkmalsmapping und gültige Releases.
5. **Produktrelease:** zusammengehörige Regel-, Bauteil-, Geometrie-, Dokumentvorlagen- und SAP-Modellstände; freigegeben und anschließend unveränderlich.
6. **Konfigurationsrevision:** konkrete normalisierte Werte, Menge, Kontext und abgeleiteter Lieferumfang für genau ein Produktrelease.
7. **Preisstand:** Währung, Mengeneinheiten, Konditionen, Kunde/Kanal, Gültigkeit, Herkunft und gegebenenfalls SAP-Referenz.
8. **Artefakt:** GLB, Renderbild, Datenblatt oder Angebot mit Quellen-Snapshot, Werkzeugversion, Prüfergebnis und Hash.

**Identitäten trennen:** `partId` bezeichnet eine technische Definition; `instanceId` bezeichnet ein konkretes Vorkommen in der Baugruppe. Vier gleiche Schrauben sind vier Vorkommen desselben Teils. Beide dürfen nicht mit SAP-Belegpositionen verwechselt werden.

### 4.3 Vier verbundene Sichten auf Bauteile

- **Vertriebssicht:** tatsächlich verkaufte Positionen, Pakete, Menge und Konditionen.
- **Engineering-Sicht:** vollständige technische Baugruppe einschließlich Verbindungselementen.
- **Fertigungssicht:** SAP-Auflösung mit Arbeitsgängen, Mengen und gegebenenfalls Halbzeugen.
- **Visualisierung:** sichtbare Bauteile, Detailstufen und optionale Ansichten.

Diese Sichten sind zugeordnet, aber nicht zwingend identisch. Ein Scharnier kann sichtbar und im Gesamtprodukt enthalten sein, ohne eigene Angebotsposition zu werden. Eine Box kann ein echtes bestelltes Zubehörteil sein; dann darf sie nicht als Dekoration behandelt werden. Ein Halbzeug kann in der Fertigungsliste stehen, während die fertige Blechform angezeigt wird.

### 4.4 Vorschlag für einen eingefrorenen Konfigurationsstand

```json
{
  "schemaVersion": 1,
  "configurationId": "UUID",
  "revision": 3,
  "reference": "SK-2026-00001234-CHECK",
  "productRelease": "ast31/r1",
  "geometryRelease": "ast31-cad/r1",
  "values": {"widthMm": 1500, "depthMm": 750},
  "quantity": 1,
  "salesContext": {"channel": "direct", "currency": "EUR"},
  "sapContext": {
    "systemAlias": "TEST",
    "engine": "to-be-confirmed",
    "modelVersion": "to-be-confirmed",
    "plant": "to-be-confirmed",
    "validOn": "2026-10-09"
  },
  "validation": {"engineering": "pending", "sap": "pending"},
  "scene": {"customerEquipment": false, "decor": false}
}
```

Dies ist ein Schemaentwurf, kein SAP-Payload. Tatsächliche Werte und SAP-Bezeichnungen werden im Pilot ermittelt. Ansicht, Kamera und Beispielinhalte haben keinen Einfluss auf die bestellte Produktidentität. Eine Ansichtsrevision wird separat gespeichert.

## 5. Detailgetreue Modelle aus Zeichnungen und Bildern

### 5.1 Was „perfekt“ überprüfbar bedeutet

Vollständige bemaßte Zeichnungen oder freigegebenes CAD ermöglichen exakt definierte Geometrie. Ein Foto mit Außenmaßen reicht nicht, um verdeckte Bohrungen, Blechstärken, Scharniere oder Toleranzen eindeutig zu rekonstruieren. Codex und Claude können daraus einen Entwurf erstellen; fehlende technische Angaben dürfen sie nicht als gesichert ausgeben.

Deshalb führen wir jedes relevante Maß als **bestätigt**, **aus bestätigten Angaben abgeleitet** oder **ungeklärt**. Ungeklärte Passungs-, Anschluss-, Bewegungs- oder Fertigungsmaße verhindern eine technische Freigabe. Für eine reine Illustration kann ein begrenzter, eindeutig dokumentierter Entwurf früher nutzbar sein; ein bestellbares Modell muss die Produktfreigabe erfüllen.

Die Genauigkeit wird in drei getrennten Bereichen abgenommen:

| Bereich | Zu prüfen |
|---|---|
| Konstruktion | Maße, Lochbilder, Stärken, Anschlüsse, Teileidentität und Revision |
| Darstellung | Silhouette, sichtbare Details, Oberflächen, Beschriftungen und Farben |
| Verhalten | Bewegungsachsen, Anschläge, Freiräume, Kabel und zulässige Montage |

Maßtoleranzen stammen aus Zeichnung/Produktspezifikation. Als vorläufiges **Mesh-Ableitungsziel** für wichtige sichtbare Flächen können wir maximal 0,1 mm Abweichung vom CAD testen. Das ist keine universelle Fertigungstoleranz; feine Passungen benötigen gegebenenfalls strengere Ableitung oder CAD-Prüfung direkt.

### 5.2 Quellenreihenfolge

1. Freigegebenes natives Hersteller-CAD einschließlich Baugruppenstruktur und Zeichnungen.
2. STEP-Dateien mit Revision und zugehörigen Zeichnungen; fehlende Feature-Historie nicht behaupten.
3. Mehransichtenzeichnungen, Schnitte, Detailzeichnungen, DXF mit belastbaren Einheiten.
4. Vollständig bemaßte Katalogzeichnungen und Montageanleitungen.
5. Fotos für Oberfläche, sichtbare Details und Gegenprüfung.
6. KI-abgeleitete Entwürfe ausschließlich mit kenntlich gemachten Unsicherheiten.

Vorhandenes Hersteller-CAD wird nicht unnötig neu konstruiert. Wir bereinigen und parametrisieren geeignete Module, sichern das Original und prüfen die Ableitung. Native parametrische Abhängigkeiten bleiben gegebenenfalls im Hersteller-CAD-System; STEP allein erhält sie nicht.

### 5.3 Empfohlene Werkzeugkette

**CadQuery als primäre Ergänzung für fehlende Geometrie.** Es beschreibt parametrische Körper in Python und verwendet einen CAD-Kernel für B-Rep-Geometrie. Das passt zu bearbeitbarem Quellcode, automatisierten Builds und Maßtests. [CadQuery: Einführung](https://cadquery.readthedocs.io/en/stable/intro.html)

CadQuery unterstützt unter anderem STEP-/DXF-Verarbeitung sowie Exporte für Baugruppen und Darstellungen. Wir testen konkret, ob Bauteilnamen, Hierarchie, Einheiten und benötigte Zeichnungsansichten in der gepinnten Version erhalten bleiben. [CadQuery: Import und Export](https://cadquery.readthedocs.io/en/latest/importexport.html)

**FreeCAD ergänzend:** visuelle Kontrolle, manuelle Korrektur und technische Zeichnungsabläufe. Die Python-API ist dokumentiert. Die konkrete unbeaufsichtigte Zeichnungserzeugung einschließlich Schriftarten und Qt-Umgebung wird im Pilot geprüft. [FreeCAD API](https://www.freecad.org/api/), [FreeCAD TechDraw](https://blog.freecad.org/2025/10/10/tutorial-getting-started-with-techdraw/)

**Blender für Darstellung:** verarbeitet die abgeleitete Geometrie mit kontrollierten Materialien und Szenen. Es ersetzt nicht die führende Maß-/Bauteildefinition.

### 5.4 Ablauf je Teil/Baugruppe

1. Originale unverändert ablegen; Dateihash und Revision registrieren.
2. Maße und Anforderungen erfassen; jede kritische Angabe auf Quelle/Seite beziehen.
3. Widersprüche und Lücken vor dem Modellieren kennzeichnen.
4. Teil in Hersteller-CAD importieren oder parametrischen CAD-Code erstellen.
5. CAD-Kernel prüft gültige Körper; Referenzmaße, Lochabstände, Stärken und Symmetrien werden geprüft.
6. Baugruppe aus Teilen mit dokumentierten Montagepunkten aufbauen.
7. Unabhängiger Review gegen Originalquellen, nicht bloß gegen die vom Ersteller erzeugte Maßliste.
8. Kritische Schnittstellen durch zuständige Konstruktion freigeben lassen.
9. STEP und hochauflösende Geometrie archivieren; GLB/Detailstufen ableiten.
10. Einheiten-/Achsentransformation und Mesh-Abweichung prüfen.
11. Referenzbilder und technische Ansichten erzeugen; Optik und Vollständigkeit abnehmen.
12. Release einfrieren. Jede Änderung erzeugt eine neue technische Revision.

Bei CAD rechnen wir explizit in Millimetern. Web-/glTF-Dateien verwenden Meter; die Achsenkonvention und Transformation werden einmal definiert und getestet. Eine 1.500-mm-Platte muss nach dem Export 1,5 m lang sein. Einheitenfehler können optisch unauffällig bleiben, bis Zubehör falsch sitzt.

### 5.5 Wiederverwendbare Teilebibliothek

Erster Umfang: Profile, Blechseiten, Böden, Platten, Füße/Rollen, Schubladen, Auszüge, Griffe, Schlösser, Scharniere, Schrauben, Lochraster, Kabelkanäle und für IT-Racks 19-Zoll-Träger, Türen, Seitenwände, Dach-/Bodenteile und tatsächlich lieferbare Zubehörmodule.

Jedes Teil bekommt lokale Koordinaten, maßhaltige Geometrie, Material-/Oberflächenreferenz, SAP-Zuordnung oder begründete Nichtzuordnung, Montagepunkte und Prüffälle. Variabilität nur dort einführen, wo sie wirklich konstruktiv vorgesehen ist. Ein 600-mm-Bauteil wird nicht durch Skalieren eines 400-mm-Teils erzeugt, wenn Wandstärken, Lochbilder oder Auszüge gleich bleiben müssen.

Für jedes Bauteil unterscheiden wir CAD-Detail, hochwertige Rendergeometrie und schnelle Browserdarstellung. Sichtbare funktionale Merkmale erhalten echte Geometrie; Mikrostruktur kann über Materialkarten dargestellt werden. Kunden erhalten nur den freigegebenen Außen-/Planungsumfang, nicht automatisch interne Fertigungsgeheimnisse.

### 5.6 Vergleich alternativer Infrastruktur

| Weg | Sinnvoll für | Entscheidung |
|---|---|---|
| Hersteller-CAD plus Skript-/Exportstrecke | Bereits konstruierte Teile | Beste Startquelle, vorhandenes System nutzen |
| Codex/Claude plus CadQuery | Parametrische Rekonstruktion anhand belastbarer Maße | Bevorzugte Ergänzung für den Pilot |
| FreeCAD plus Python | Visuelle Kontrolle, ergänzende Konstruktion und Zeichnungen | Ergänzend erproben |
| Zoo/Zookeeper | Vergleichstest für Zeichnung/PDF/STEP zu editierbarem CAD | Optionaler Challenger; Datenschutz, Kosten, Automatisierbarkeit und Genauigkeit vorher prüfen |
| Bild-zu-Mesh, z. B. Hunyuan3D | Visuelle Entwürfe oder unkritische Beispielobjekte | Kein führendes Produktmodell für Fertigungsmaße |

Zoo dokumentiert die Verarbeitung von Bildern, technischen PDFs/DXF und STEP für CAD-Erstellung. Daraus folgt keine garantierte Maßhaltigkeit oder vollständige Rekonstruktion; das wäre mit denselben Referenzteilen zu messen. [Zoo, März 2026](https://docs.zoo.dev/blog/whats-new-mar-2026)

Hunyuan3D-2.1 erzeugt Geometrie und PBR-Texturen aus Bildern und nennt erhebliche GPU-Anforderungen. Der dokumentierte Einsatz ist Mesh-Erzeugung, kein Nachweis exakter Industriemaße. Dafür kaufen wir im Pilot keine spezielle KI-GPU. [Offizielles Hunyuan3D-2.1-Repository](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1)

**Vergleichstest:** fünf Teile unterschiedlicher Komplexität, gleiche Quellen, keine Nachreichung beim einen Werkzeug ohne Dokumentation. Messen: kritische Maßfehler, fehlende Details, Baugruppenhierarchie, Änderbarkeit, Zeit bis zur geprüften Freigabe und Datenverwendung. Ein schneller schöner Entwurf gewinnt nicht, wenn die Prüf-/Korrekturzeit höher ist.

## 6. Konfigurationsregeln und tatsächlicher Lieferumfang

Regeln erhalten IDs, Quelle, verständliche Begründung und Testfälle. Typen: Voraussetzungen, Ausschlüsse, Wertebereiche, Mengenformeln, Positionierungsgrenzen, Lasten, Freiräume und logistische Beschränkungen.

Beispielhafte Struktur, **keine bestätigte Produktregel**:

```yaml
id: RULE-EXAMPLE-001
productRelease: pilot/r1
when: drawer_module_selected
requires: compatible_cabinet_depth
message: Dieser Auszug passt nur zu den freigegebenen Schranktiefen.
source: technical-document-id/page
approvedBy: pending
tests:
  - compatible_configuration
  - incompatible_depth
```

Widersprüche zwischen Katalog, Shop und SAP landen in einer offenen Klärliste. Sie werden nicht per Mehrheit oder vermeintlich neuerem Webpreis entschieden. Die schon dokumentierten zwölf Widersprüche müssen für betroffene Produkte geschlossen werden, bevor diese verbindlich bestellbar werden.

Im Frontend führen wir Kunden zur erlaubten Auswahl: unzulässige Optionen erklären, Abhängigkeiten zeigen, automatische Änderungen sichtbar machen. Keine stille Änderung einer bereits bestätigten Auswahl. Bei großen Änderungsfolgen eine verständliche Zusammenfassung anbieten.

Die serverseitige Auswertung erzeugt den Lieferumfang neu aus normalisierten Merkmalen. Browserpreise und Browserstücklisten werden nicht übernommen. Dieselbe Anforderung gilt für IT-Racks, deren bestehender Anfragepfad dafür angepasst werden muss.

SAP-Modellversion, Werk, Gültigkeitsdatum und erforderlicher Stücklistenkontext gehören zum Prüfkontext. Bei getrennten UI-Regeln gleichen wir Referenzkonfigurationen regelmäßig mit SAP ab. Neue Modellstände bleiben Entwürfe, bis Vergleich und Bauteilprüfung erfolgreich sind.

## 7. S/4HANA: Baukasten statt Milliarden Materialstämme

### 7.1 Zielmodell

Ein konfigurierbares Material – üblicherweise KMAT bzw. ein passend konfigurierter Materialtyp – repräsentiert die Familie. Merkmale in Klasse 300 beschreiben beispielsweise Breite, Tiefe, Oberfläche, Türtyp und Ausstattung. Eine Variantenstückliste enthält mögliche Komponenten; Selektionsbedingungen und Mengenregeln bestimmen die konkrete Auflösung. Ein Variantenarbeitsplan wählt passende Arbeitsgänge. Das konkrete SAP-Modell wird vom zuständigen SAP-/Produktteam verantwortet. [SAP: AVC-Begriffe](https://help.sap.com/docs/SAP_S4HANA_CLOUD/f369b2eff700401494ba6e7c9a573288/345026495c524716ba74e5f202e737cd.html), [SAP: Super BOM](https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/36802406aebb4b96b1598246e1d316ee/0efac40bc6384547b6e046e5c223ee8a.html)

Beispielhafter Prozess:

```text
Produktfamilie / konfigurierbares Material
  + konkrete Merkmalsbewertung
  + Verkaufs-/Werk-/Gültigkeitskontext
  → SAP-Angebot bzw. Kundenauftrag mit Konfigurationsinstanz
  → auftragsbezogene Stücklisten-/Arbeitsplanauflösung
  → Planung und Fertigungsauftrag
  → eindeutige Rückverfolgung zur Konfigurationsrevision
```

Die tatsächliche Planung hängt vom vorhandenen Make-to-Order-/Bestandsprozess ab. SAP beschreibt einen entsprechenden AVC-Prozess von Verkaufsbeleg über Materialbedarfsplanung bis Fertigung; das muss in eurem Customizing erprobt werden. [SAP: Make-to-Order mit AVC](https://help.sap.com/docs/SAP_S4HANA_CLOUD_BEST_PRACTICES/38468103482b54ef08a4327eb0e32b32/3801b4378be544f5b2c62a25e014f8f4.html?locale=en-US)

Für häufig lagerhaltige Standardausführungen können bestehende Materialvarianten erhalten und über exaktes Variantenmatching verwendet werden. Dadurch muss nicht jede mögliche kundenspezifische Kombination zum eigenen Lagerartikel werden. [SAP: Materialvariantenmatching](https://help.sap.com/docs/PRODUCT_ID/7b24a64d9d0941bda1afa753263d9e39/3e1db853dcfcb44ce10000000a174cb4.html)

### 7.2 Was die grüne Oberfläche aussagt

Die alte SAP-GUI bestimmt nicht, ob LO-VC oder AVC genutzt wird und welche APIs installiert/freigegeben sind. Wir benötigen Release/FPS, Deployment, aktiven Konfigurationsmotor und ein echtes Pilotmaterial. Die Wahl des Konnektors folgt diesen Fakten; ein AVC-Neuaufbau ist keine Voraussetzung, wenn eure vorhandene LO-VC-Lösung geeignet ist.

### 7.3 Klare Nummern für Produktion und Kunden

Vier Referenzen erfüllen unterschiedliche Zwecke:

| Referenz | Zweck |
|---|---|
| SAP-Materialnummer | Identität des Grundmaterials oder Standardartikels |
| Konfigurations-ID plus Revision | Exakter, dauerhaft gespeicherter Produktstand |
| Lesbare Referenz mit Prüfzeichen | Kommunikation, QR-Code, Suche und Wiederbestellung |
| SAP-Belegnummer/Position plus Konfigurationsbezug | Vertriebs- und Produktionsprozess |

Die Produktion sieht eine verständliche Referenz plus die im SAP-Auftrag aufgelösten Bauteile und Arbeitsgänge. Ein QR-Code kann zum freigegebenen internen Montage-/Datenpaket führen. Eine Fantasienummer allein reicht nicht; die SAP-Verknüpfung und Revision müssen nachgewiesen sein.

Vorschlag: transaktional zugeteilte lesbare Nummer mit Namespace und Prüfzeichen, interne 128-Bit-ID mit Datenbank-Eindeutigkeit und voller kanonischer Hash zur Erkennung identischer Stände. Die Konfigurations-ID bleibt stabil, Änderungen erhalten neue Revisionen. Ein identischer technischer Stand kann wiederverwendet werden, während Preis und Kundenbeleg gesondert sind.

Der aktuelle 40-Bit-Hash ist für große gespeicherte Bestände zu kurz: bei 100.000 verschiedenen gespeicherten Konfigurationen beträgt die ungefähre Wahrscheinlichkeit mindestens einer Kollision 0,45 %, bei einer Million rund 36,5 %. Berechnung: `1 − exp(−n(n−1)/(2·2^40))`. Das bezieht sich auf tatsächlich gespeicherte Konfigurationen, nicht auf theoretisch mögliche Varianten. Alt-Referenzen bleiben auflösbar; Migration darf bestehende Vorgänge nicht umnummerieren oder überschreiben.

### 7.4 Schnittstellenwahl nach nachgewiesener Fähigkeit

| Option | Wann sinnvoll | Nachweis im Pilot |
|---|---|---|
| Freigegebene OData-/SOAP-API | Euer Release unterstützt den benötigten Beleg mit Konfiguration | Merkmalswerte und Baugruppen schreiben, Rücklesen, Belegfluss und Produktion prüfen |
| IDoc | Basis-/SD-Team unterstützt Nachricht, Belegart und Variantenstruktur | Partnerprofil, Zuordnung, Monitoring, Fehler und Wiederholung prüfen |
| Kontrollierter RFC/ABAP-Adapter | Standard-API deckt euren Prozess nicht ab | Unterstützte Schnittstellen, Transaktionen und Upgradeverhalten mit SAP-Team festlegen |
| SAP Variant Configuration and Pricing | Externe Konfiguration/Preisfindung fachlich und kommerziell passend | Motor, Replikation, Modellkontext, Lizenz und Preisgenauigkeit prüfen |

SAP dokumentiert Variantenentitäten in Sales Order A2X V4; die Erweiterung für AVC ist releaseabhängig, unter anderem für S/4HANA 2025 FPS01 beschrieben. Das beweist nicht, dass eure Version dieselben Fähigkeiten hat oder dass die Angebots-API identisch funktioniert. [SAP: Sales Order A2X V4](https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/19d48293097f4a2589433856b034dfa5/10ec8998a151440795e797cb098321bb.html), [SAP: AVC-Erweiterung 2025 FPS01](https://help.sap.com/docs/PRODUCTS/f5d3e1005efd4e86acf9a65abf428082/dd733bcb384b4e8180b414bb84bdf98c.html)

SAP Variant Configuration and Pricing ist ein eigener Cloud-Service mit Replikation und Subscription. Er ist eine Option, keine kostenlose Grundfunktion des vorhandenen Konfigurators. [SAP: Variant Configuration and Pricing](https://help.sap.com/docs/variant-configuration-and-pricing/what-is-sap-variant-configuration-and-pricing/ecd742bef6044a868226483633d7e764.html)

SAP Cloud Connector kann bei einer BTP-Anbindung den kontrollierten Zugang zu On-Premise-Systemen herstellen. Er ersetzt nicht den fachlichen Konnektor. Bei einer rein internen Anwendung kann eine andere freigegebene interne Verbindung ausreichen. [SAP BTP Connectivity](https://help.sap.com/docs/connectivity/sap-btp-connectivity-cf/connectivity)

### 7.5 Bestehenden Export gezielt korrigieren

- `ORDERS05.xml` derzeit als Prototyp kennzeichnen; nicht als getestete SAP-Schnittstelle verkaufen.
- SAP-Materialmapping zwingend prüfen; keine Shop-ID als Ersatzmaterial.
- Belegart, Nachrichtenart, Organisationsdaten und Mengen-/Einheitenabbildung mit SAP-Team vereinbaren.
- Hauptposition/KMAT, optionale separate Vertriebspositionen und Fertigungskomponenten unterscheiden.
- Konfigurationsinstanzen und ihre Zuordnung zu Belegpositionen vollständig abbilden. SAP beschreibt unter anderem `E1CUREF` für diese Zuordnung; im bestehenden Generator fehlt dieses Segment. Ob und wie es im gewählten Nachrichtenprozess nötig ist, prüft SAP-Basis/SD am konkreten Schema. [SAP: Konfiguration in ORDERSxx](https://help.sap.com/docs/SAP_S4HANA_CLOUD/f369b2eff700401494ba6e7c9a573288/9ca1268ba48f42f38328f4fbcff444dc.html?locale=fr-FR&version=2602.500)
- Vollständig/konsistent erst nach echter fachlicher Prüfung melden.
- Angebotsanlage und Auftragsanlage separat nachweisen. Der Import einer CSV/XLSX in SAP ist nicht automatisch vorhanden; SAPs dokumentierter Tabellenimport für Sales Quotations unterstützt konfigurierbare Produkte ausdrücklich nicht. [SAP: Tabellenimport Angebote](https://help.sap.com/docs/SAP_S4HANA_CLOUD/a376cd9ea00d476b96f18dea1247e6a5/1b1cc38034ba48ed8abc5b86da79b259.html)

### 7.6 Mindestumfang des SAP-Pilots

Zehn gültige, mindestens fünf ungültige und mehrere Grenzkonfigurationen werden gemeinsam definiert. Je gültigem Fall: Merkmale übertragen, Ergebnis zurücklesen, korrekte Vertriebspositionen und Preise prüfen, Stückliste und Arbeitsgänge vergleichen, im geeigneten Testprozess Fertigungsauflösung nachweisen. Zusätzlich: wiederholte Übertragung erzeugt keinen doppelten Auftrag; Fehler/Timeout bleiben nachvollziehbar; eine Änderung erzeugt kontrollierten neuen Stand.

SAP-Basis, SD/VC und PP/Konstruktion müssen die jeweils verantwortlichen Ergebnisse prüfen. Jakob koordiniert; Codex und Claude können Konnektoren, Prüfpakete und Vergleichsberichte vorbereiten, ersetzen aber diese fachlichen Zuständigkeiten nicht.

## 8. Schäfer Shop und Nummern-/Datenvertrag

Die offizielle Shop-Seite nennt OCI-Unterstützung und elektronische Kataloge unter anderem als BMEcat, Excel und individuelle Formate. Das ist ein belegbarer Ansatz für Katalogdaten und Beschaffungsintegration. Eine interne REST-API, PIM-Technologie oder ein Warenkorbanschluss für unseren Konfigurator ist damit noch nicht nachgewiesen. [Schäfer Shop: eProcurement](https://www.schaefer-shop.de/eprocurement)

Wir klären drei getrennte Aufgaben:

1. **Katalogimport:** Texte, Bildrechte, Kategorien, Standardvarianten, Artikel-/GTIN-Mapping und gegebenenfalls Preise über vereinbarten Feed.
2. **Kundenspezifische Preise:** führendes System je Kanal; keine Mischung aus öffentlichem Shoppreis und direktem SAP-Kundenrabatt ohne abgestimmte Regel.
3. **Übergabe:** Konfigurationsreferenz, konkrete Merkmale, Menge und bestätigter Preis in Warenkorb/Anfrage/Bestellung; Rückverweis und Änderungen.

Konfigurierbare Sonderausführungen müssen nicht wie ein vorhandener Shop-Standardartikel behandelt werden. Der Shopbetreiber muss festlegen, ob er einen KMAT-/Konfigurationsartikel, eine Angebotsposition oder einen anderen unterstützten Vorgang annimmt. Für OCI ist eigens zu prüfen, wie zusätzliche Konfigurationsreferenzen und Dokumente unterstützt werden.

**Mapping-Datensatz:** `partId`, technische Revision, SAP-System/Material/Werk, Shopkanal/Artikel, GTIN falls vorhanden, Mengeneinheit, Packmenge, gültig von/bis, freigegebene Quelle. Führende Nullen bleiben erhalten; Nummern sind Zeichenketten. Unterschiedliche Firmen-/Systemnummernräume dürfen nicht gleichgesetzt werden.

Das vorhandene `tools/shop-abruf.mjs` ist für Recherche und initiale Datengewinnung nützlich. HTML-/Sitemap-Abruf ist keine stabile vertragliche Produktionsschnittstelle. Regelmäßige Aktualisierungen sollten einen vereinbarten Feed mit Versions-/Änderungskennung, Quellnachweis und Fehlerreport verwenden. Unbekannte IDs oder Einheiten werden quarantänisiert, nicht automatisch veröffentlicht.

Noch offen: Shop-Ansprechpartner, PIM-/Shop-System, gewünschter Verkaufskanal, Feed-Zugang, Testumgebung und tatsächlicher Übergabevertrag.

## 9. Darstellung: Lieferumfang eindeutig, Beispiele freiwillig

### 9.1 Szenenklassifikation

| Gruppe | Beispiele | Standard | Auswirkung |
|---|---|---|---|
| Produktkörper | Gehäuse, Tischplatte, Beine, Türen | Sichtbar | Bestandteil des Produkts |
| Bestellte Ausstattung | Auszüge, Fachböden, PDU, Kabelkanal, tatsächlich bestellte Boxen | Sichtbar | Bestandteil des Lieferumfangs |
| Kundengeräte | Fremdserver, Monitor, vorhandenes Gerät | Aus | Planung/Beispiel; separat bezeichnet |
| Dekoration/Beispielinhalt | Hammer, Ordner, lose Kisten, Chemikalienbehälter | Aus | Keine Preis-/SAP-/Produktnummerwirkung |
| Darstellungshilfen | Raster, Maße, Achsen, Freiraumvolumen | Nach Ansicht | Keine Lieferumfangwirkung |

Jakobs Wunsch, Rack-Innenausstattung ausblenden zu können, erhält zusätzlich eine **Ansicht „Innenraum frei betrachten“**. Diese kann auch gewählte Ausstattung visuell ausblenden; die UI muss erklären, dass sich der Lieferumfang dabei nicht ändert. Der Standard zeigt das tatsächlich konfigurierte SCHÄFER-Produkt ohne beispielhafte Kundengeräte. Eine gewählte PDU oder ein Fachboden darf im normalen Angebotsbild nicht unbemerkt verschwinden.

### 9.2 Durchgängige Umsetzung

- Neuer Einstieg und Zurücksetzen: Beispiele aus.
- Produktkarten, Vorschaubilder, Standard-GLB und Angebotsbilder: Produkt/Lieferumfang ohne Dekoration.
- Separater Schalter „Beispielausstattung anzeigen“, verständliche Kennzeichnung „nicht im Lieferumfang“.
- Keine Aufnahme von Beispielteilen in Vertriebs-/Fertigungsstücklisten oder Konfigurationsnummern.
- Beispielansichten dürfen optional als gesondert beschriftete Zusatzbilder exportiert werden.
- Bestehende gespeicherte Szenenzustände migrieren: Lieferkonfiguration erhalten, Darstellung klar neu klassifizieren; keine stillschweigende Veränderung bestellter Ausstattung.

Zu bearbeiten sind nicht nur Seed-Werte wie `tools: true` oder Szenenvorgaben für Ordner/Werkzeuge. In `bench.js`, `drawers.js` und `container.js` entstehen Inhalte teilweise direkt im Builder. Umwelt- und Materialschränke brauchen dieselbe Systematik wie die Werkbank und das Rack. Ein zentraler Szenenfilter schützt zusätzlich sämtliche Exportpfade.

## 10. Bewegungen, Kabel und physikalische Plausibilität

### 10.1 Physik gezielt einsetzen

Ein korrekter Konfigurator braucht vor allem exakte Montagebedingungen und erlaubte Bewegungen. Echtzeitsimulation für jedes Teil wäre teuer und kann zusätzliche Fehler erzeugen. Wir kombinieren definierte Gelenke, konstruktive Grenzen und überprüfte Kollisionskörper mit Simulation dort, wo sie einen erkennbaren Nutzen hat.

| Bereich | Verfahren | Abnahme |
|---|---|---|
| Türen | Reale Scharnierachse, Winkelgrenzen, Öffnungsraum | Geschlossen, halboffen, Anschlag; Nachbartüren/Wand geprüft |
| Schubladen/Auszüge | Schienenachse, Hub, definierte Verriegelung | Kein Durchtritt durch Korpus; korrekte Endlagen |
| Hubtisch | Definierte Führung, freigegebener Höhenbereich | Platte, Kabel und Zubehör bewegen sich konsistent |
| Anbauteile | Montagepunkte, Lochraster, zulässige Orientierungen | Geometrie und Regelmodell bestätigen Passung |
| Kabel | Anschlüsse, Wegpunkte, Länge, Biegeradius und Service-Schlaufe | Kein schwebender Anschluss, kein Knick/Clipping, Öffnung möglich |
| Mehrere Produkte | Bodenbezug und erforderliche Bedien-/Montagefreiräume | Kollisionen und Öffnungsbereiche berücksichtigt |

Rapier bietet beispielsweise feste, drehbare und verschiebbare Gelenke. Es ist eine mögliche Ergänzung für starre Körper; daraus folgt keine fertige Lösung für flexible Kabel. [Rapier: Gelenke](https://rapier.rs/docs/user_guides/javascript/joints/)

### 10.2 Kabelalgorithmus

1. Kabeltyp mit Durchmesser, Länge, Minimalbiegeradius und zulässigen Anschlüssen bestimmen.
2. Start-/Endpunkt, Halter, Kanalverlauf und Steckerausrichtung aus Bauteilankern verwenden.
3. Führung als zusammenhängenden Weg planen; in Kanälen geordnet und mit definierter Bündelkapazität.
4. Freie Bereiche als hängende Kurve mit ausreichender Länge berechnen, z. B. Kettenlinie oder elastischer Kurvenlöser.
5. An beweglichen Türen/Tischen Service-Schlaufe für den gesamten Bewegungsbereich prüfen.
6. Abstand zu Blechkanten, Türen und anderen Bauteilen sowie Mindestbiegeradius prüfen.
7. Weg deterministisch speichern; Browser zeigt diesen Weg als Kurve/Schlauch. Bewegungen verwenden vorgeprüfte Zustände oder einen begrenzten Laufzeitlöser.

Fehlende Anschlussdaten führen zu einer nicht freigegebenen Darstellung, nicht zu frei erfundenen Kabeln. Kundengeräte und deren Beispielkabel sind aus, bis der Kunde sie freiwillig einblendet. Mitgelieferte Kabel benötigen dieselbe Bauteil-/Lieferumfangzuordnung wie andere Teile.

### 10.3 Kollisionsprüfung und technische Grenzen

Wir definieren erlaubte Kontakte: Schraube im Schraubloch, aufliegende Platte oder zusammengesteckte Profile sind kein Fehler. Andere Überlappungen werden über einfache Kollisionskörper und bei kritischen Stellen durch genauere CAD-Prüfung untersucht. Öffnungs-/Verfahrbereiche werden als überstrichene Volumen geprüft; nur Endlagen zu betrachten reicht nicht.

Last, Standfestigkeit, elektrische Sicherheit, Wärme und Kühlung werden nur mit belegten Herstellerwerten und freigegebenen Regeln ausgewiesen. Vorhandene Schätzwerte für Kundengeräte sind Planungsannahmen. Eine schön laufende Simulation ist keine statische, thermische oder sicherheitstechnische Zertifizierung. FEM/CFD oder Labornachweise werden als eigene Engineering-Aufgabe beauftragt, wenn Produktanforderungen sie benötigen.

## 11. Produktgrafiken, Angebotsbilder und technische Ansichten

### 11.1 Eine Geometrie, mehrere Darstellungen

Katalogbild, interaktive Szene, Angebot und technisches Datenblatt verwenden denselben freigegebenen Bauteilstand. Stil und Kamera ändern sich, nicht die Geometrie. Produktfotografie dient als Material-/Optikreferenz und als Gegenprüfung.

Für die Grafikbibliothek erstellen wir pro Familie:

- Einheitliche Produktkarte, ohne Beispielinhalte.
- Standardansichten vorne schräg, hinten schräg und relevante Detailansicht.
- Optionsbilder: nur die betroffene Eigenschaft gut erkennbar, sonst konstante Perspektive und Beleuchtung.
- Material-/Farbfelder mit Bezeichnung und freigegebenen Oberflächenreferenzen.
- Montage-/Funktionsgrafiken aus echten Baugruppen, keine freihändig erfundenen Anschlussbilder.

RAL-Bezeichnung und Oberflächenart werden korrekt genannt. Ein Bildschirmbild kann keine verbindliche reale Farbwiedergabe garantieren; die technische Farbe stammt aus der Produktdefinition, die Materialdarstellung wird gegen Muster/Fotos unter definierter Beleuchtung abgestimmt.

### 11.2 Renderstrecke

Blender kann im Hintergrund über die Kommandozeile rendern und Python-Skripte ausführen. Wir pinnen Version, Szene, Kamera, Beleuchtung und Zufallsparameter. [Blender: Kommandozeilenargumente](https://docs.blender.org/manual/en/4.1/advanced/command_line/arguments.html)

Ein Renderauftrag enthält Geometrie-/Konfigurationsrelease, Darstellungsmodus, Kameravorlage, Auflösung, Materialrelease und Renderer-Version. Für Angebote empfehlen sich zwei bis drei sinnvolle Perspektiven statt beliebiger Mengen nahezu gleicher Bilder. Automatische Kameraplatzierung berücksichtigt tatsächliche Außenmaße, Türen und wichtige Details.

**Vorläufige Leistungsziele:** Browser zuerst eine schnelle Vorschau; hochwertige Bilder asynchron. Beispielsweise 2K-Bilder für Angebotsseiten und 4K nur für Detail-/Marketingbedarf. Renderlaufzeit und GPU-Bedarf werden am Pilot mit mehreren Konfigurationen gemessen; keine Zusage „jede Variante in Sekunden“ ohne Benchmark.

Render-Caches verwenden technische Geometrie, Material, Szene und Renderer-Version. Kundennamen, Konditionen und Preise gehören nicht in gemeinsam wiederverwendete Renderbilder. Private Geräte-/Raumkonfigurationen bleiben privat; Cache-Rechte müssen das berücksichtigen.

### 11.3 Technische Ansichten

Zu erzeugen sind echte orthografische Front-, Seiten-, Rück- und Draufsicht, gegebenenfalls Schnitt-/Detail-/Explosionsansichten. Sichtbare und verdeckte Kanten werden aus CAD abgeleitet. Bemaßung wird an benannte geometrische Bezugspunkte gebunden, nicht aus beliebigen Pixelpositionen geschätzt.

Pro Familie legen wir eine Zeichnungsvorlage fest: Außenmaße, Innen-/Nutzmaße, Montage-/Anschlussmaße, Tür-/Schubladenfreiraum und relevante Lochraster. Automatisches Layout vermeidet überlagerte Maßlinien und lesbare Mindestschriftgrößen müssen auch bei A4-Druck eingehalten werden.

Technische Exportformate: PDF/SVG für Ansichten, optional DXF für vereinbarten Planungsumfang und STEP für freigegebene Kunden-CAD. Ein GLB ist ein Darstellungsmodell. Ein generiertes Konfigurationsdatenblatt ist nicht automatisch eine freigegebene Fertigungszeichnung; deren Freigabe und Zeichnungsnummern folgen dem Engineering-Prozess.

## 12. Automatische Angebotserstellung und Datenblatt

### 12.1 Drei Dokumentarten

| Dokument | Inhalt | Zielgruppe |
|---|---|---|
| Angebotsentwurf / freigegebenes Angebot | Konfiguration, Renderbilder, Lieferumfang, Preise, Konditionen, Referenz | Kunde/Vertrieb |
| Technisches Produktdatenblatt | Technische Daten, echte Ansichten, relevante Maße, Anschlüsse, Oberfläche und freigegebene Grenzwerte | Kunde/Planung |
| Internes Fertigungs-/Montagepaket | SAP-Beleg-/Konfigurationsbezug, Bauteile, Arbeitsgänge, Engineering-Unterlagen und Prüfstand | Produktion |

Kunden sehen keine internen Kalkulationsdaten oder unnötigen Fertigungsdetails. Ob eine Kundenstückliste Einzelteile oder nur bestellte Module ausweist, wird pro Familie festgelegt.

### 12.2 Dokumentablauf

1. Server erhält Merkmale und gewünschte Menge; prüft Benutzer, Release und Werte.
2. Server normalisiert und bewertet die Konfiguration; erzeugt einen unveränderlichen Snapshot.
3. SAP bzw. führendes Konditionssystem prüft und liefert die maßgeblichen Preise, Konfigurationsreferenzen und Meldungen.
4. Fehlende Preise/Prüfungen führen zu Anfrage oder klar gekennzeichnetem Entwurf. Kein verbindliches Angebot mit ersatzweise angenommenen Nullpreisen.
5. Render-/CAD-Worker erzeugen passende Bilder und Ansichten.
6. Dokumentdienst setzt freigegebene Vorlagen, Daten und Bilder zusammen.
7. Technische Prüfung und gegebenenfalls Vertriebsfreigabe setzen den Dokumentstatus.
8. Dokument erhält Version/Hash, Erstellzeit, Konfigurationsrevision und SAP-Angebotsreferenz, soweit vorhanden.
9. Kunde kann seinen Stand herunterladen; spätere Produkt- oder Preisänderungen verändern das alte Dokument nicht.

Ein normaler Dokumentgenerator rendert die freigegebenen Daten; ein Sprachmodell schreibt keine ungeprüften technischen Aussagen oder Vertragskonditionen in Angebote. Texte stammen aus kontrollierten Vorlagen/Produktfeldern.

**Layoutvorschlag:** prägnante Titelseite mit Produktbild und Referenz; Konfiguration/Lieferumfang; weitere Perspektive und Detail; technische Daten und Ansichten; Konditionen/Kontakt. Kurze Angebote bleiben kurz, technische Anhänge werden bedarfsabhängig angefügt. Firmenvorlage, Mehrsprachigkeit, A4-Druck und PDF-Textsuche werden im Pilot überprüft.

Eine praktikable technische Wahl ist HTML/CSS mit serverseitig gepinntem Chromium für die Angebots-PDFs sowie CAD-/SVG-Ansichten als eigene Artefakte. Diese Bibliotheks-/Betriebsentscheidung wird bei der Dokumentprobe bestätigt; die heutige Browser-Druckfunktion bleibt während der Migration als Vorschau nutzbar.

## 13. Einheitlicher Stil auf Grundlage des Konfigurators

Der von Jakob bevorzugte Konfigurator ist das gestalterische Referenzsystem. Wir übernehmen konkrete, dokumentierte Eigenschaften: Typografie, Farben, Abstände, Rundungen, Rahmen, Schatten, Informationshierarchie, Optionskarten, aktive Zustände, Buttons, Dialoge und Bildsprache.

Vorgehen:

1. Referenzscreens des bevorzugten Konfigurators für Desktop und Mobil erfassen; gewollte Komponenten mit Jakob festlegen.
2. Gemeinsame CSS-Tokens aus bisherigen Duplikaten in `public/assets/css/base.css` und Konfiguratorquellen ziehen.
3. Gemeinsame Navigation, Produktkarte, Auswahlgruppe, Formular, Dialog, Statusanzeige und Datenübersicht modularisieren.
4. Zuerst Produktauswahl und Übergang zum Konfigurator angleichen; danach Portal und Mitarbeiterbereich soweit passend.
5. Einheitliches Verhalten für Laden, Fehler, leere Zustände, deaktivierte Optionen und Rückfragen.
6. Tastaturbedienung, Fokus, Kontrast und responsive Darstellung überprüfen. Das 3D-Modell ergänzt eine vollständig verständliche textliche Konfiguration.

Die beiden Konfiguratoren werden zunächst über gemeinsame Datenverträge und Oberflächenbausteine zusammengeführt. Eine sofortige Migration auf React oder ein anderes Framework ist nicht erforderlich. Der Maßstab ist weniger doppelte Logik und einheitliche Nutzung, nicht die Zahl verwendeter Technologien.

## 14. Infrastruktur und Betrieb

### 14.1 Zielarchitektur

```mermaid
flowchart TD
  SOURCES[Freigegebene CAD- und Produktquellen] --> RELEASE[Versionierte Produkt- und Teilebibliothek]
  RELEASE --> APP[Node-Anwendung und serverseitige Regeln]
  CUSTOMER[Kunde im Three.js-Konfigurator] --> APP
  APP --> SNAPSHOT[Unveränderliche Konfigurationsrevision]
  APP --> ADAPTER[SAP- und Shop-Adapter]
  ADAPTER <--> SAP[S/4HANA im freigegebenen Netz]
  ADAPTER <--> SHOP[Vereinbarte Shop-Schnittstelle]
  SNAPSHOT --> QUEUE[Jobwarteschlange]
  QUEUE --> CAD[CAD- und Prüfworker]
  CAD --> RENDER[Blender-Renderworker]
  CAD --> STORE[Artefaktspeicher]
  RENDER --> STORE
  SNAPSHOT --> DOC[Dokumentdienst]
  STORE --> DOC
  DOC --> PORTAL[Geschützter Download und Vorgangsportal]
```

### 14.2 Drei Ausbaustufen

| Stufe | Infrastruktur | Entscheidungskriterium |
|---|---|---|
| Lokaler Machbarkeitspilot | Vorhandener Mac, lokale Node-Anwendung, separate Datenbank, Python/CAD, Blender | Kann ein Referenzprodukt exakt gebaut und dokumentiert werden? |
| Interner gemeinsamer Pilot | Interner App-Server, private Daten-/Artefaktspeicher, begrenzte CAD-/Renderworker | Mehrere Bearbeiter, automatisierte Jobs, SAP-Testanschluss |
| Produktivbetrieb | Getrennte Umgebungen, belastbare Datenbank, skalierende Worker, Monitoring und Backups; optional Azure | Gemessene Last, Kundenprozess, Freigaben und Betriebsverantwortung |

Der vorhandene M3-Max-Rechner kann für erste CAD-/Renderproben verwendet werden. Blender unterstützt Metal auf geeigneten Apple-Systemen; Version und Szenenleistung werden konkret gemessen. Ein Linux/NVIDIA-Worker kann später sinnvoll sein, wird aber nicht allein für ein theoretisches KI-Verfahren beschafft. [Blender: Cycles GPU Rendering](https://docs.blender.org/manual/fr/5.0/render/cycles/gpu_rendering.html)

**Vorläufige Dimensionierung zur Messung, keine Einkaufsliste:** App 4–8 vCPU und 16 GB RAM; CAD-/Renderworker 8–16 CPU-Kerne und 32–64 GB RAM, GPU erst bei nachgewiesenem Vorteil und passend zur gemessenen Szenengröße. Große Baugruppen können diese Werte überschreiten. Entscheidend sind maximale Speichernutzung, Laufzeit und Anzahl gleichzeitiger Jobs.

Azure Batch bietet Jobs, CPU-/GPU-Pools und Renderbetrieb mit selbst verwalteten Anwendungen/Images. Es ist eine mögliche Microsoft-konforme spätere Infrastruktur. Gepinnte CAD-/Blender-Images und private Blob-Speicher wären ein passendes Konzept, falls der Betrieb in Azure freigegeben wird. [Microsoft: Rendering mit Azure Batch](https://learn.microsoft.com/en-us/azure/batch/batch-rendering-functionality)

### 14.3 Datenbank, Warteschlange und Speicher

- SQLite für den lokalen Pilot erhalten. Sobald mehrere Worker, parallele Bearbeiter und Produktionsprozesse hinzukommen, PostgreSQL mit Migrationen und transaktionalem Outbox-/Jobmodell prüfen.
- Ein SQL-basierter Jobdienst genügt zunächst; Redis, Kubernetes oder viele Microservices sind keine Startvoraussetzung.
- Jobs erhalten Idempotenzschlüssel, feste Eingangsrevision, Status, Versuche, Timeout, Fehlercode und Artefaktnachweise.
- Original-CAD und vertrauliche Zeichnungen privat speichern. Öffentliche Produktassets nur aus freigegebenen Releases; kundenspezifische Dokumente über kontrollierte Downloads.
- Dateien nach Hash und Release organisieren. Gleiche Teilgeometrie wiederverwenden; Milliarden komplette Modelle nicht vorab rendern.
- Erst häufige Standards vorberechnen; konkrete neue Konfigurationen bedarfsgesteuert erzeugen.
- Entwicklungs-, Test- und Produktivsystem getrennt. Demo-Zugänge und Demopreise gehören nicht in Produktion.

### 14.4 Zuverlässige externe Übergaben

Zustände beispielsweise: `Entwurf → lokal geprüft → SAP-Prüfung offen → SAP bestätigt → Angebot erstellt → freigegeben → bestellt`. Geometriefreigabe und Artefaktstatus laufen ergänzend, damit ein fehlendes Bild nicht als fehlgeschlagener SAP-Auftrag erscheint.

SAP-Timeout ist kein Beweis, dass nichts angelegt wurde. Vor Wiederholung anhand externer Referenz/Übertragungs-ID den Zustand prüfen. Eine dauerhafte Outbox, Rücklese-/Abgleichjobs und fachliche Fehlerliste verhindern doppelte Belege. Kunden erhalten ehrliche Zwischenstände, ohne technische Infrastrukturdetails durch den Kaufablauf tragen zu müssen.

### 14.5 Betriebsabnahme

Prüfen: Wiederherstellung einer gesicherten Konfiguration, Reproduktion eines Dokuments, SAP-Fehler ohne Doppelbeleg, Worker-Ausfall mit Wiederaufnahme, Release-Rollback, Zugriffsschutz für fremde Kundenunterlagen und Überwachung von Jobs/Speicher/Fehlern. Verantwortlichkeiten für SAP, Server, Datenpflege und Freigaben müssen benannt sein.

Kosten werden aus tatsächlichen Pilotwerten abgeleitet: CAD-/Renderzeit je Auftrag, Parallelität, gespeicherte Artefakte, Betrieb/Lizenzen und fachliche Pflege. Ohne diese Werte ist eine verbindliche monatliche Zahl nicht seriös. Die Architektur ermöglicht einen günstigen internen Anfang und vermeidet eine große Vorabplattform.

## 15. Qualitätsnachweise und Freigaben

### 15.1 Prüfschichten

| Ebene | Nachweis |
|---|---|
| Quelldaten | Dokumentrevisionen, Einheiten, fehlende Angaben und Widersprüche vollständig erfasst |
| Regeln | Gültige/ungültige Fälle, Grenzen, Abhängigkeiten und Mengenformeln reproduzierbar getestet |
| SAP | Referenzfälle mit denselben Werten, richtigen Belegen, Preisen und Produktionsauflösung |
| CAD | Gültige Körper, kritische Maße, Lochbilder und Anschlussgeometrie gegen Quellen |
| Mesh | Skalierung, Achsen, Bauteil-IDs, begrenzte Abweichung, korrekte Normalen und Materialien |
| Bewegung | Anschläge, Öffnungsräume, Auszüge und Kabelwege geprüft |
| Dokumente | Derselbe Snapshot in Bild, Datenblatt, Preis und Stückliste; lesbarer Druck |
| Oberfläche | Einheitlicher Stil, Tastatur/Mobil, verständliche Änderungen und Fehler |
| Betrieb | Idempotenz, Berechtigungen, Wiederherstellung und Wiederaufnahme |

### 15.2 Milliarden Kombinationen effizient prüfen

Keine Vollaufzählung des gesamten Raums. Stattdessen:

- Jede Regel mit erlaubtem und verbotenem Referenzfall.
- Unter-/Obergrenzen und knapp außerhalb liegende Werte.
- Paarweise Kombinationen für breite Abdeckung; Dreiwegkombinationen bei kritischen Wechselwirkungen.
- Eigenschaftsprüfungen: keine negative Menge, keine Beispielteile in BOM, kein bestellbares Produkt ohne SAP-Mapping, jede gewählte reale Ausstattung hat eine nachvollziehbare Bauteilzuordnung.
- Deterministisch erzeugte Zufallskonfigurationen mit gespeichertem Seed, statt nicht reproduzierbarer `Math.random`-Stichproben.
- SAP-Vergleich für fachlich ausgewählte Grenz- und Referenzfälle.
- Geometrieprüfungen für gemeinsame Module und extreme Baugruppenmaße; dokumentierte Risikoabdeckung für nicht einzeln geprüfte Zwischenvarianten.

Bei kritischer Modelländerung erneut prüfen, welche Varianten davon betroffen sind. Gleiche Teilrevision kann Prüfungen wiederverwenden; Änderungen am Lochbild oder Gelenk dürfen nicht nur einen beliebigen Produkt-Screenshot aktualisieren.

glTF-Optimierung ist nachgelagert. Kompression und Quantisierung können Geometrie beeinflussen; relevante Abweichungen müssen gemessen und Teilehierarchie/IDs erhalten werden. Ursprüngliches CAD bleibt unverändert archiviert. [glTF Transform](https://gltf-transform.dev/), [Quantisierung](https://gltf-transform.dev/modules/functions/functions/quantize)

### 15.3 Release-Tore

**T0 Daten bereit:** Pilotquellen, Rechte, Maße und SAP-Kontext geklärt; offene Angaben sichtbar.

**T1 Technisch geprüft:** Geometrie und Regeln gegen Quellen geprüft; keine ungeklärten kritischen Maße.

**T2 SAP bestätigt:** Beleganlage/Rücklesen und Produktionsauflösung stimmen im Testprozess.

**T3 Kundendarstellung bestätigt:** Lieferumfang eindeutig, Beispiele aus, Grafiken/Datenblätter korrekt, Stil abgestimmt.

**T4 Betrieb bereit:** Zugänge, Fehlerpfade, Backup und Verantwortlichkeiten getestet.

Ein Produkt kann als Entwurf vor T2 demonstriert werden, erhält aber erst nach den erforderlichen Toren den vereinbarten Bestell-/Angebotsstatus. Prüfprotokoll, verantwortliche Freigabe und Revision gehören zum Release.

## 16. Zusammenarbeit im Trio

### 16.1 Verantwortungen

| Rolle | Hauptaufgabe |
|---|---|
| Jakob | Zielentscheidungen, Kataloge/CAD/Regeldaten beschaffen, Ansprechpartner verbinden, Produkt-/Stilabnahme organisieren |
| Codex | Umsetzung eines abgegrenzten Pakets, Architektur/Integration, automatisierte Prüfungen und dokumentierte Übergabe |
| Claude Code | Umsetzung eines anderen abgegrenzten Pakets oder unabhängiger Review; Rollen können mit Codex wechseln |
| Konstruktion/Produktmanagement/SAP-Team | Fachliche Quellen, zulässige Produkte, Fertigungsmodell und technische Freigaben |

Kein Agent erhält ungeprüft die Rolle „besser für CAD“ oder „besser für Oberfläche“. Für jedes Paket gibt es einen Ersteller und einen Prüfer. Der Prüfer nutzt Originalquellen und Abnahmekriterien; bloßes Zustimmen zur Ersteller-Zusammenfassung genügt nicht.

### 16.2 Praktischer Ablauf

1. Vor Arbeit Obsidian-Projektnotiz lesen, tatsächlichen Checkout/Branch/Commit prüfen.
2. Kleine Aufgabe mit ID, Ziel, erlaubten Dateien, benötigten Quellen und Abnahme festhalten.
3. Bei paralleler Arbeit getrennte Worktrees/Branches verwenden; keine gleichzeitigen Änderungen derselben Dateien.
4. Ein Agent bearbeitet das Paket. Der andere arbeitet an einem unabhängigen Paket oder prüft anschließend.
5. Ergebnisse mit Quellen, Tests und verbleibenden Unsicherheiten bereitstellen.
6. Gemeinsame Review; technische Fachfreigaben bei zuständigen Personen.
7. Integration in den gemeinsamen Stand; passende Tests ausführen.
8. Repo-Status und Obsidian aktualisieren; einen konkreten nächsten Schritt hinterlassen.

Für den Pilot wäre eine sinnvolle Aufteilung: ein Paket CAD/Teilemanifest, ein Paket SAP-/Snapshotvertrag, Jakob beschafft/klärt Quellen. Sobald die Verträge stehen, können Oberfläche und Dokumentvorlagen unabhängig bearbeitet werden. Tatsächliche parallele Agentenarbeit wird eigens gestartet; dieser Plan hat keine anderen Chats beauftragt.

### 16.3 Gemeinsamer Einstieg im Repository

Empfohlene spätere Struktur, **noch kein vollständig implementiertes Dateisystem**:

```text
AGENTS.md                  Arbeitsregeln und Verweis auf gemeinsamen Status
STATUS.md                  kurzer Übergabestand, nicht zweite widersprüchliche Wahrheit
docs/requirements.md       IDs und Abnahmebedingungen
docs/decisions/            Architekturentscheidungen und Alternativen
docs/tasks/                abgegrenzte Pakete und Reviewnachweise
engineering/sources/      Quellenmanifest; vertrauliche Originale ggf. nur Referenzen
engineering/parts/        parametrischer CAD-Code und Teildefinitionen
engineering/tests/        Maß- und Baugruppenprüfungen
products/                 veröffentlichte Produkt-/Merkmalsverträge
workers/                  CAD-, Render- und Dokumentjobs
```

Die bestehende Ordnerstruktur wird schrittweise ergänzt, nicht sofort umgebaut. Große CAD-Binärdateien gehören je nach Firmenvorgabe in PDM/privaten Artefaktspeicher oder passend verwalteten Git-LFS-Speicher; nicht ungeprüft in einen persönlichen GitHub-Checkout.

### 16.4 Gemeinsame Werkzeuge

CLI zuerst: Quellen prüfen, CAD bauen, Tests ausführen, Ansichten rendern, Artefakte registrieren. Optional später ein kleiner interner MCP-Server mit denselben Operationen, damit Codex/Claude identisch arbeiten können. Beispiele: `inspect_source`, `validate_spec`, `build_part`, `test_assembly`, `render_configuration`, `prepare_release`.

Diese Werkzeuge erhalten feste Eingabeschemata und begrenzte Projekt-/Dateibereiche. Sie führen deterministische Tools aus. Releasefreigaben, SAP-Produktivänderungen, Pushes und Deployments folgen dem jeweils beauftragten Prozess. Gemeinsame Obsidian-Dokumentation bedeutet nicht automatisch, dass alle Agenten bereits technische Zugriffsrechte auf alle Systeme besitzen.

### 16.5 Übergabevorlage

```markdown
Aufgabe: TASK-...
Zeit: ... Europe/Berlin
Ziel / Anforderung: R...
Repository / Pfad:
Branch / Ausgangscommit / aktueller Commit:
Uncommittete Änderungen:
Quellen und Produkt-/CAD-/SAP-Revision:
Konkrete Änderungen:
Prüfungen mit Ergebnissen:
Noch ungeprüft / blockierende Angaben:
Fachliche Freigabe:
Lokal / committed / gepusht / veröffentlicht:
Nächster Schritt:
Bearbeitet von / geprüft von:
```

Nach jedem abgeschlossenen Änderungsschritt und vor Abschlussantwort erfolgt die Obsidian-Aktualisierung. Frühere Stände bleiben im Verlauf. In längerer Arbeit Zwischenstände aktualisieren; fremde Änderungen erhalten. Keine Zugangsdaten in Notizen. Bei fehlendem Vault-Zugriff im Projekt zwischenspeichern und ausstehende Übertragung ausdrücklich melden.

## 17. Umsetzung in Etappen und konkreter Einstieg

### 17.1 Pilotwahl

**Vorschlag bis zu Jakobs Auswahl:** AST31-Arbeitstisch/Werkbank mit begrenztem Modulumfang. Er demonstriert variable Maße, Ausstattung, Bewegung, Material, Kabel und SAP-Baukasten. Der eigenständige IT-Rack-Konfigurator bleibt nutzbar und wird anschließend über denselben Datenvertrag integriert.

Wenn vollständiges Hersteller-CAD und SAP-Modell zuerst für einen Schrank oder ein Rack vorliegen, ist diese Familie der effizientere Pilot. Datenverfügbarkeit hat Vorrang vor einem künstlich festgelegten Produkt. Ein Pilot umfasst zuerst eine reale, gut dokumentierte Referenzausführung sowie zwei bis drei Varianten, anschließend die ausgewählte Familie. Nicht sofort alle Kombinationen aller Produkte.

### 17.2 Phasen

Die Aufwände sind **grobe fachliche Schätzungen in Personentagen**, keine belegten Leistungswerte oder Kalendertermine. Agentenhilfe reduziert wiederholbare Arbeit; Quellenbeschaffung, Review, SAP-Customizing und fachliche Freigaben bleiben. Wartezeit auf Daten/Firmenzugriffe ist nicht enthalten. Zeilen können teilweise überlappen, ihre unteren Werte dürfen nicht als Zusage addiert werden.

| Phase | Konkretes Ergebnis | Voraussetzungen | Grober Aufwand |
|---|---|---|---|
| P0 Quellen und technische Klärung | Pilot, Dateninventar, fehlende Maße, SAP-/Shop-Vertrag und referenzierte Anforderungen | Jakob und Ansprechpartner verfügbar | 3–6 PT, plus externe Wartezeit |
| P1 Machbarkeitsnachweis | Ein exaktes Referenzprodukt, kleine Variantenmenge, SAP-Testbeleg/-Auflösung, Musterangebot | CAD/Zeichnungen und SAP-Testzugriff | 10–18 PT, SAP-Facharbeit zusätzlich nach Bestand |
| P2 Produktfamilie | Versionierte Teilebibliothek, Parameter/Regeln, Tests, Lieferumfang und Bewegungen | P1 bestätigt | 12–24 PT, abhängig von Teilzahl/Quellen |
| P3 Kundenerlebnis | Einheitliche Produktauswahl, gute Renderbilder, Angebot/Datenblatt, Beispielschalter | Verlässliche Daten-/Geometrieverträge | 8–15 PT |
| P4 Produktionsfähige Kette | Rückmeldungen, Idempotenz, Freigaben, Wiederherstellung, Betriebsübergabe | SAP-/Shop-Prozess bestätigt | 10–20 PT; größere SAP-Neumodellierung nicht enthalten |
| P5 Weitere Familien | Zusätzliche geprüfte Familien auf gleichem Baukasten | P4 und jeweilige Quellen | Je Familie separat nach CAD-/Regelumfang schätzen |

Für die erste vollständige Familie liegt die vorläufige Größenordnung damit bei etwa **43–83 PT** über Entwicklung/Prüfung/Betrieb, zuzüglich nicht abschätzbarer SAP-Neumodellierung und Beschaffung. Nach P1 schätzen wir mit echten Messwerten neu. Bei Jakobs begrenzter verfügbarer Arbeitszeit darf das nicht als wenige Kalenderwochen interpretiert werden. Ein früher anschaulicher Prototyp ist deutlich vorher möglich; Produktivfreigabe folgt den Prüftoren.

### 17.3 Erste ausführbare Arbeitspakete

| ID | Priorität | Paket | Ergebnis / Abnahme |
|---|---|---|---|
| TASK-01 | P0 | Pilot und Quelleninventar | Originale, Revisionen, fehlende Angaben und verantwortliche Kontakte erfasst |
| TASK-02 | P0 | SAP-Fähigkeitstest | Release/Motor/Pilotmaterial bekannt; Beleg mit Konfiguration im Testsystem zurückgelesen |
| TASK-03 | P0 | Snapshot-/Teilevertrag | Geometrie, Regeln und SAP-Mapping verbinden dieselbe Produktrevision |
| TASK-04 | P0 | Quellenwidersprüche klären | Betroffene Pilotnummern, Maße und Preise bestätigt |
| TASK-05 | P0 | Referenz-CAD bauen/importieren | Kritische Maße, Schnittstellen und sichtbare Details geprüft |
| TASK-06 | P0 | Referenz-SAP-Auflösung vergleichen | Vertriebs- und Produktionssicht korrekt, kein Doppelzählen |
| TASK-07 | P1 | Szenenklassifikation | Beispiele aus in Szene, Karten, GLB und Dokumenten; echte Ausstattung erhalten |
| TASK-08 | P1 | Rack-Serverprüfung | Browsermanipulation verändert keinen bestätigten Preis/Lieferumfang |
| TASK-09 | P1 | Dauerhafte Nummern/Revisionen | Eindeutige Vergabe, Alt-Referenzen auflösbar, alter Stand bleibt unverändert |
| TASK-10 | P1 | Render-/Zeichnungsprobe | Maßhaltige Ansichten und gute Produktbilder derselben Referenzkonfiguration |
| TASK-11 | P1 | Angebotsmuster | Bild, Maße, Lieferumfang, Preisstand und Referenz stimmen überein |
| TASK-12 | P1 | Gemeinsame Gestaltung | Produktauswahl und Konfigurator wirken und bedienen sich konsistent |
| TASK-13 | P1 | Gelenke/Kabel prüfen | Öffnungs-/Hubbewegung mit korrekten Anschlägen und Kabelreserve |
| TASK-14 | P2 | Familie erweitern | Regeln und wiederverwendbare Teile decken freigegebenen Pilotumfang ab |
| TASK-15 | P2 | Shop-Testübergabe | Vereinbarte Konfigurationsreferenz und Konditionen korrekt übernommen |
| TASK-16 | P2 | Betriebs-/Freigabekette | Ausfall-, Wiederholungs- und Wiederherstellungsfälle bestehen |

Abhängigkeiten: TASK-01/02 starten früh; TASK-03 richtet sich nach den SAP-Erkenntnissen; TASK-05/06 liefern das entscheidende Ende-zu-Ende-Ergebnis. TASK-12 kann parallel nach stabilen Komponentenvereinbarungen erfolgen. Viel Detailmodellierung vor TASK-02/03 birgt vermeidbares Nacharbeitsrisiko.

### 17.4 Änderungen am vorhandenen Code

| Bereich | Ansatz |
|---|---|
| `shared/engine.js` | Merkmalsnormalisierung und Prüfungen erhalten; revisionsgebundene Identität, Mengen-/Teilezuordnung ergänzen |
| `server/lib/services.js` / Datenbank | Snapshot statt Neuinterpretation alter Vorgänge; transaktionale Nummern, Prüf-/Artefaktstatus |
| `server/lib/exporters.js` | Datenexport erhalten, SAP-spezifische Belegbildung in getesteten Adapter verlagern |
| `server/api/public.js` | Rack-Eingaben serverseitig auswerten; einheitliche Konfigurationsrevisionen verwenden |
| `shared/builders-meta.js` / `public/assets/js/builders/` | Teile-/Instanzmanifest und Szenenklassifikation; geprüfte CAD-Ableitungen statt unbelegter Details |
| Rack `src2/` | Bestehende Auswahl-/Bewegungslogik adaptieren; Material-/Bauteil-/Snapshotvertrag vereinheitlichen |
| `konfigurator/40-stage.js` / Rack-Stage | Freigegebene Assets, gemeinsame Szenengruppen, skalierte Detailstufen |
| `konfigurator/72-ui-pages.js` | Browservorschau erhalten, technische Dokumente aus Server-Artefakten beziehen |
| CSS und UI-Module | Gemeinsame Tokens/Komponenten schrittweise extrahieren |
| Neue Worker/Tests | CAD-/Render-/Dokumentstrecke, Quellen- und Maßprüfungen, SAP-Vertragstests |

Bestehende erzeugte HTML-Dateien werden aus ihren Quellmodulen gebaut; keine dauerhaften Änderungen nur an zusammengebauten Ausgaben. Bestehende Kundenvorgänge und Nummern erhalten eine kontrollierte Migration mit Rücklesetests.

## 18. Was Jakob beschaffen sollte

Die separate Datei **[DATENBESCHAFFUNG-2026-10-09.md](DATENBESCHAFFUNG-2026-10-09.md)** ist die ausfüllbare Arbeitsliste. Die wichtigsten Pakete:

### 18.1 Produkt-/CAD-Paket je Familie

- Freigegebener Katalog, technische Zeichnungen mit Revision, Montageanleitung und Sicherheits-/Lastangaben.
- Native CAD-Baugruppen plus STEP-Export; Teileliste und Zuordnung zu Zeichnungs-/Materialnummern.
- Front/Seite/Rückseite/oben, relevante Schnitte und Details; Blechstärken, Radien, Lochbilder, Griffe, Scharniere und Auszüge.
- Exakte Außen-, Nutz-, Montage- und Freiraummaße; Variantenunterschiede.
- Fotos ohne Perspektivverwechslung, Detailfotos, Oberflächen-/Farbmuster und Rechte für Web-/Angebotsnutzung.
- Was gehört standardmäßig zum Lieferumfang, was ist optional, was ist nur abgebildetes Beispiel?
- Freigabeverantwortliche Person und Umgang mit technischen Änderungen.

### 18.2 Konfigurationspaket

Merkmalsname und Einheit, erlaubte Werte, Standardwert, Quellenbeleg, Ausschlüsse/Voraussetzungen, Mengeneffekt, Montageposition, Preis-/SAP-Effekt und Beispiel gültig/ungültig. Freitext-Sonderwünsche als Anfrage behandeln, bis eine technische Regel/Freigabe vorliegt.

### 18.3 SAP-Paket

Release/FPS, Deployment, LO-VC/AVC, Pilot-KMAT und Klasse, Merkmale/Werte, Konfigurationsprofil, Stückliste/Arbeitsplan, Werk und Gültigkeit, Verkaufsorganisation/Vertriebsweg/Sparte, Belegarten, Preis-/Konditionsprozess und Testberechtigungen. Dazu eine bereits erfolgreich in SAP angelegte Referenzkonfiguration mit Produktionsauflösung.

### 18.4 Shop-/Betriebspaket

Ansprechpartner, Shop-/PIM-System, Feeds und API-/OCI-Möglichkeiten, Preisführerschaft, Artikelmapping, Dokument-/Bildrechte, Testsystem und gewünschter Kaufprozess. Für Betrieb: interne Server/Azure-Vorgaben, erlaubte Datenverarbeitung, Verantwortliche und Budgetrahmen.

## 19. Offene Entscheidungen und Annahmen

| ID | Entscheidung | Arbeitsannahme bis zur Antwort | Was davon abhängt |
|---|---|---|---|
| D01 | Pilotfamilie | AST31 nur vorgeschlagen; bessere Datenlage kann Entscheidung ändern | Erste Teilebibliothek und Abnahmesatz |
| D02 | S/4HANA-Version/Motor | Unbekannt, grüne GUI kein Hinweis auf Motor | API/IDoc/VCP und Modellierung |
| D03 | Vorhandenes KMAT-/VC-Modell | Nicht nachgewiesen | Integrationsaufwand vs. SAP-Neumodellierung |
| D04 | Cloud-/KI-Datennutzung | Interne CAD-/Renderstrecke; keine neue KI-Laufzeit | Zoo-Test, Cloudworker, Quellenverarbeitung |
| D05 | Shop-System/-Übergabe | Nur öffentliche eProcurement-Möglichkeiten belegt | Feed/Warenkorb/Konditionen |
| D06 | Verbindliches Angebot oder zunächst Anfrage | Anfrage/Entwurf bis Preis-/SAP-Prozess bestätigt | Freigaben und Dokumentstatus |
| D07 | Zugängliche technische Details | Freigegebener Planungsumfang; interne Fertigungsdaten privat | Kunden-CAD und Datenblatt |
| D08 | Kapazität/Budget | Vorhandene Hardware für Probe, messen vor Beschaffung | Produktionsbetrieb und Kalenderplan |
| D09 | Zeichnungs-/Modellfreigabe | Zuständige Konstruktion/Produktmanagement nötig | Behauptbare technische Genauigkeit |

Diese Entscheidungen blockieren nicht die gesamte Planung. Abhängige Umsetzung wartet auf die jeweiligen Fakten; unabhängige Spezifikation, Quelleninventar und Proben können weiterlaufen.

## 20. Risiken und wie wir Nacharbeit vermeiden

| Risiko | Frühe Gegenmaßnahme |
|---|---|
| Unvollständige Zeichnungen erzeugen erfundene Details | Kritische Maße mit Quellenstatus, fehlende Angaben vor Freigabe klären |
| Falscher SAP-Ansatz wird spät entdeckt | SAP-Fähigkeitstest vor breitem Modellbau |
| Modell, Stückliste und Angebot entwickeln sich auseinander | Gemeinsamer Release/Snapshot und Vergleichstests |
| Milliarden Varianten überfordern Artikel-/Assetpflege | Parametrische Module, nur reale Konfigurationen speichern, bedarfsgesteuert rendern |
| Dekoration wird als Lieferumfang verstanden | Klassifikation, Standard aus, separate Beispielansicht |
| Neuer Produktstand verändert alte Angebote | Unveränderliche Revisionen und archivierte Artefakte |
| Schöne Animation kaschiert falsche Montage | CAD-/Freiraum-/Gelenkprüfung gegen Quellen |
| Webpreise und Kundensonderpreise werden vermischt | Führendes System je Kanal und Preisstand mit Gültigkeit |
| Agenten überschreiben sich | Abgegrenzte Aufgaben, getrennte Worktrees, Review und Übergabe |
| Infrastruktur wird vor Bedarf überdimensioniert | Lokaler Pilot, Messwerte, schrittweise Worker |

## 21. Nächster gemeinsamer Schritt

Jakob entscheidet die Pilotfamilie und organisiert dafür ein vollständiges Referenzpaket. Parallel ermitteln wir mit dem SAP-Ansprechpartner die Fähigkeiten des Systems. Danach erstellen wir **ein einziges vollständig nachprüfbares Produktpaket**: CAD, Variantenregeln, servergeprüfte Konfiguration, SAP-Übernahme und Musterangebot.

Dieses Paket beantwortet die größten Fragen mit Belegen: Können wir anhand eurer Quellen detailgetreu modellieren? Kommt die konfigurierte Bestellung korrekt in die Produktion? Sind Kunde, Bild, Maße und Lieferumfang eindeutig? Wie viel Aufwand benötigt die nächste Variante wirklich?

Danach werden Architektur und Aufwand anhand der Ergebnisse angepasst. Die in diesem Dokument beschriebenen Funktionen sind bis zu ihrer Umsetzung und Prüfung geplante Arbeit.

## 22. Quellen und Prüfstand

Recherchestand: 09.10.2026. Primärquellen sind direkt in den zugehörigen Abschnitten verlinkt. SAP-Dokumente stammen teilweise aus unterschiedlichen Releases und Deploymentvarianten; sie belegen die beschriebenen Konzepte/Fähigkeiten, nicht die Verfügbarkeit im konkreten SCHÄFER-System. Es wurden keine SAP-/Shop-Zugangsdaten verwendet und keine externen Ansprechpartner kontaktiert.

Interne Ausgangsquellen: `docs/PLAN.md`, `docs/TECHNIK.md`, `docs/ANALYSE-PRODUKTE.md`, Handbuchdateien, Produktseeds und die in Abschnitt 3/17 genannten Codepfade; im Rack-Projekt außerdem `README.md`, `RECHERCHE.md`, `VEROEFFENTLICHUNG.md`, Regel-/Katalog-/Export-/Stage-Module. Die alten Dokumente bleiben als historischer Stand erhalten; behauptete Produktionsreife wurde nicht ungeprüft übernommen.

**In dieser Planungsrunde umgesetzt:** dieser Plan, Datenbeschaffungs-Checkliste, Repo-Übergabestatus und Obsidian-Aktualisierung. **Nicht umgesetzt:** neue Produktgeometrie, SAP-/Shop-Konnektoren, neue Angebotsstrecke oder UI-Umbau. Kein Commit, Push oder Deployment durch diese Planungsrunde.
