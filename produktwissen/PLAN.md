# Plan: Wissensdatenbank und 3D-Modelle aller SCHÄFER-Produkte

Inhalt: Auftrag, Ziel, Vorgehen in Phasen, Qualitätstore, Iterationen und Fortschritt. Stand 01.12.2026, Claude Code.

## 1. Auftrag (Jakob, 01.12.2026)

1. Sehr ausführliche Recherche über **alle** Produkte von SCHÄFER Betriebseinrichtungen (MS, FS, Spinde, Arbeitstische, Container, Zubehör – alles).
2. Alle auffindbaren Bilder zu allen Produkten in allen Varianten sammeln, Broschüren und Kataloge auswerten.
3. Für jedes Produkt genau analysieren: wie es aussieht, wie es funktioniert, welche Varianten es gibt.
4. Hochwertige 3D-Modelle, so genau wie irgend belegbar: Lochung, Schrauben, alle Farben, Zubehör.
   Konstruktiv schlüssig: Türstopper, funktionierendes Schloss, Türen öffnen sich, Scharniere, Auffangwannen, Schubladen,
   Höhenverstellung mit sich änderndem Display.
5. Danach dasselbe für **alle** Produkte von SCHÄFER IT-Systems (bis zur Steckdosenleiste), passend für den Konfigurator.
6. Ziel: eine Wissensdatenbank als Grundlage für den Konfigurator.
7. Gründlich, mit Iterationen – nicht beim ersten Ergebnis stehen bleiben.

## 2. Grundsätze

- **Nichts erfinden.** Jede Angabe hat eine Quelle und eine Belegklasse A–D (siehe `ARBEITSWEISE.md`). Wo es keine Herstellerunterlage
  gibt, wird aus Fotos vermessen (Klasse B) oder abgeleitet (C); Annahmen (D) sind markiert und stehen in der Liste
  „Was für Klasse A fehlt“ – das ist die Anfrage an SCHÄFER (Fertigungszeichnungen, CAD).
- **Ehrlich über Genauigkeit.** „1:1 bis zur Schraube“ ist nur dort nachweisbar, wo Hersteller-CAD (BA26-Bausatz), Maßzeichnungen
  oder Normen (19-Zoll-Raster EIA-310, Schraubennormen) vorliegen. Alles andere ist bestmögliche, geprüfte Rekonstruktion.
- **Vorhandenes nutzen statt doppelt bauen:** BA26-CAD (`schaefer-konfigurator-live/data/cad/ba26`), AST31-Digital-Twin
  (`~/Documents/Documents/3D Modelle/AST31 Höhenverstellbar`), Rack-/Cooling-Bibliothek (`RACK_COOLING_DIGITAL_LIBRARY`),
  Typenkataloge (`archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10`), IT-Rechercheberichte A–D (ebenda),
  Seeds und Rack-Code im Live-Projekt, Spind-Bildreferenz (`Claude outputs/spinde-bildreferenz`).
- **Konfigurator-tauglich:** Modellvertrag `~/Documents/Documents/3D Modelle/_SCHAEFER_3D_KIT/CONTRACT.md` (Meter, Y oben,
  Vorderseite +Z, Farbzonen `ZONE_*`, eine Bewegung = ein Knoten, Anker, Extras je Teil mit Belegklasse).
- **Live bleibt unberührt.** Gearbeitet wird nur in `produktwissen/` (nicht im Vercel-Root). Kein Merge nach `main` ohne Ansage.

## 3. Phasen

| Phase | Inhalt | Ergebnis | Prüfung |
|---|---|---|---|
| 0 | Sichtung Projekt, Werkzeuge, Vorarbeiten | dieser Plan, `ARBEITSWEISE.md`, Werkzeuge | – |
| 1 | **Quellen**: beide Websites vollständig, Mediatheken, Web-Konfiguratoren (AST, Schrank, Edge, PDU), SCHÄFER Shop (Produkt-Sitemap), Händler/Partner, Zulieferer (Schlösser, Hubsäulen, Wannen), Webarchiv, lokale Vorarbeiten; PDFs digitalisieren | `quellen/` (Register mit SHA-256, Texte je Seite, Seitenbilder, Bilder in größter Auflösung), Berichte je Quelle | Vollständigkeitskritiker: welche Seite/Variante/Bildansicht fehlt? Nachlauf bis nichts Neues kommt |
| 2 | **Wissen je Produktfamilie**: Varianten, Maße, Farben, Artikelnummern (SAS/SAP, Shop), Regeln, Zubehör, Konstruktionsanalyse aus Bildern (Scharnier, Schloss, Türbegrenzer, Lochbild, Wanne, Auszüge, Füße) | `betriebseinrichtung/<familie>/`, `it-systems/<familie>/`: `wissen.md`, `daten.json`, `bilder.json` | Gegenprüfung gegen Quellen (jede Zahl auffindbar?), Kritiker „was fehlt?“ |
| 3 | **3D-Kern**: gemeinsame Blender-Bibliothek – Blech mit Kantung, Lochbilder (rund/sechseckig/Langloch/Kiemen) mit exakter Teilung, Scharniere, Schlösser und Griffe mit Drehbewegung, Schrauben nach Norm, Stellfüße, Gleiter, Auszüge, Materialien (RAL-Pulverlack, Zink, Kunststoff, Holz), Export nach Vertrag, Prüf-Renderer, Maß-/Kollisions-/Bewegungstests | `modelle/kern/` | Pilotmodell (MS-Flügeltürschrank) gegen Fotos, Validator 0 Fehler |
| 4 | **3D Betriebseinrichtung** je Familie: Generator → Renderings in Fotoperspektive → Abgleich mit Referenzfotos → Korrektur, mehrere Runden; danach unabhängige Gegenprüfung | `modelle/<familie>/` mit GLB je Variante/Baustein, Renderings, Prüfbericht | Kritiker vergleicht Render ↔ Foto, Bewegungen (Tür bis Begrenzer, Schloss sperrt, Schublade bis Anschlag), Maße ±0,5 mm gegen Klasse A |
| 5 | **IT-Systems**: Wissen (wie Phase 2) und 3D (wie Phase 4) – Racks IS-1/PX/NT, Sockel, Türen, Seitenwände, 19-Zoll-Ebene, Zubehör, PDUs mit exakter Steckdosenbelegung, Kühlung, Einhausung, Monitoring, Edge | `it-systems/…`, `modelle/…` | wie Phase 4, zusätzlich EIA-310-Raster exakt |
| 6 | **Betrachter**: eine Web-Seite für alle Modelle – Varianten/Farben wählen, Türen öffnen, Schlösser drehen, Schubladen ziehen, Tisch fahren (Display zeigt die Höhe) | `betrachter/` | Selbsttest im Browser |
| 7 | **Gesamtprüfung und Übergabe**: Validator über alle GLB, Querverweise, README, offene Punkte, Datenanforderung an SCHÄFER | `README.md`, `OFFEN.md` | Abschlussprüfung |

## 4. Iterationen

Jede Phase endet erst, wenn ein unabhängiger Prüfer nichts Wesentliches mehr findet:

1. Quellen: Nachlauf, bis zwei Runden hintereinander keine neue Produktseite, kein neues PDF und keine neue Bildansicht liefern.
2. Wissen: Prüfer suchen fehlende Varianten, Farben, Zubehör und Widersprüche; der Familienagent arbeitet nach.
3. 3D: mindestens zwei Abgleichrunden Render ↔ Foto je Familie, dann Gegenprüfung durch einen Prüfer, der Abweichungen sucht
   (Proportionen, Lochbild, Spaltmaße, Scharnierlage, Griffform, Farben); Korrektur; Bewegungstests.

## 5. Ablage

```
produktwissen/
  PLAN.md, ARBEITSWEISE.md, README.md (Einstieg), OFFEN.md (offene Punkte, Datenanforderung)
  quellen/        roh/ (nicht im Git), register/, text/, berichte/
  betriebseinrichtung/<familie>/   wissen.md, daten.json, bilder.json
  it-systems/<familie>/            wissen.md, daten.json, bilder.json
  modelle/kern/                    gemeinsame Blender-Bibliothek
  modelle/<familie>/               Generator, Parameter, GLB, Renderings, Prüfbericht
  betrachter/                      Web-Betrachter
  werkzeuge/                       Download, PDF-Digitalisierung, Prüfungen, Sicherung
```

Große Rohdaten (PDF, Fotos, Seitenbilder) bleiben lokal und lassen sich über das Register neu laden
(`werkzeuge/holen.py`); ins Git kommen Wissen, Daten, Code, Prüfberichte und die Web-GLBs.

## 6. Fortschritt

| Datum, Zeit | Schritt | Stand |
|---|---|---|
| 01.12.2026 | Phase 0: Sichtung, Plan, Arbeitsweise, Werkzeuge | erledigt |
| 02.12.2026 | Umzug auf Linux-VM (Blender 4.5.4 als Python-Modul), Kern lauffähig: Wabenlochung, dichte Lochbleche, Szene/Bewegungen/Clips, Export nach Modellvertrag, Prüfung, Render | erledigt |
| 02.12.2026 | Phase 2 Wissen: FS, MS, AST31, Spinde (Betriebseinrichtung); Racks, Power/Monitoring/Security, Kühlung/Edge (IT) | erledigt (ohne Fotos, Proxy blockt SCHÄFER-Seiten) |
| 03.12.2026 | Kern: `blech.kantteil` (mehrfach gekantete Profile mit Lochbild je Schenkel, wasserdicht), `vergleich` (Abstand Modell ↔ CAD), CAD-Schnittwerkzeuge `modelle/werkzeuge/cad/` | erledigt |
| 03.12.2026 | Pilot Kleiderspind BA26: Generator aus Hersteller-CAD vermessen, Blechteile Median 0,00 / 95 % ≤ 0,46 mm gegen CAD, Tür + Drehverschluss funktionsfähig | erledigt, siehe `modelle/spind-ba26/README.md` |
