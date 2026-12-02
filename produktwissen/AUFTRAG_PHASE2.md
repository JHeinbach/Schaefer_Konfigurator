# Auftrag Phase 2: Produktwissen je Familie (offline, Linux-VM)

Inhalt: gemeinsamer Auftrag für alle Familien-Agenten der Phase 2 – Umgebung, Quellen, Ergebnisdateien, Datenschema,
Qualitätsregeln. Stand 02.12.2026. Ergänzt `PLAN.md` und `ARBEITSWEISE.md` (beide zuerst lesen, sie gelten weiter).

## 1. Umgebung

- Repository (Teil-Checkout): `/home/cl-arbeit/work/sit`, Produktwissen: `$PW = /home/cl-arbeit/work/sit/produktwissen`.
  Mac-Pfade in `ARBEITSWEISE.md` (`/Users/jakobheinbach/…/produktwissen`) entsprechen `$PW`.
- **Kein Internet zu SCHÄFER**: Der Proxy der VM sperrt schaefer-shop.de, schaefer-it-systems.de, schaefer-betriebseinrichtungen.com
  (auch WebFetch). Gearbeitet wird **nur mit lokalen Quellen**. Was fehlt, kommt in `offen` (mit URL aus den Registern), damit es
  nachgeladen werden kann, sobald das Netz frei ist.
- Nicht vorhanden auf der VM: `quellen/roh/`, `quellen/seiten/`, `quellen/pdfbilder/` (liegen nur auf dem Mac). Vorhanden:
  `quellen/text/<dok>/seite-NNN.txt`, `quellen/register/*.jsonl` (URL, Titel, Bemerkung je Datei), `quellen/berichte/`.
- 2 CPU-Kerne, 3 GB RAM: **kein Blender starten**, keine großen Downloads, Python nur mit `python3 -I`.
- Bilder (PNG/JPG/WEBP) kannst du mit dem Read-Werkzeug ansehen – Zeichnungen und Tabellen **ansehen**, nicht nur Text lesen.

## 2. Lokale Quellen (nur lesen)

| Pfad (relativ zu `/home/cl-arbeit/work/sit`) | Inhalt |
|---|---|
| `produktwissen/quellen/text/` | PDF-Texte je Seite: `be-*` Betriebseinrichtung (Typenkataloge MS/FS/AST31 sind dort Bildseiten → Archivauswertung nutzen), `it-*` IT-Systems (Gesamtkatalog 217 S., Rack, Cooling, Power, Monitoring, Security, Edge, Handbücher) |
| `produktwissen/quellen/register/*.jsonl`, `quellen/berichte/*.md` | was wo geladen wurde (URLs, Bildbeschreibungen) |
| `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/` | Auswertung der BE-Kataloge (Artikelnummern, Maße, Zubehör, AST-Konfiguratorregeln): `NOTIZEN-ROHDATEN.md`, `Typen_*.txt`, `Info_*.txt` |
| `archiv/SCHAEFER Rack-Konfigurator/research/A-…D-*.md`, `quellen-2026-10/` | IT-Rechercheberichte A (Racks/Zubehör), B (Kühlung/Edge), C (Power/Monitoring/Security), D (Katalog/CI) |
| `RACK_COOLING_DIGITAL_LIBRARY/` | IT: `sources/pages/<dok>/` Katalogseiten als Bilder, `sources/drawings/` Maßzeichnungen, `sources/images/` Produktbilder, `sources/text/`, `data/*.json` (Rack-/Cooling-/NT-Konfigurationen, Parameter, Konflikte), `OFFENE_MASSE.md`, `EXAKTHEIT_PRUEFUNG.md` |
| `schaefer-konfigurator-live/data/seed/`, `…/data/cad/ba26/`, `…/betriebseinrichtung/`, `…/rack/data/`, `…/public/assets/img/fotos/`, `…/shared/` | Live-Konfigurator: Produktdaten, BA26-CAD (GLB), Fotos, Regeln, Modellvertrag (`shared/model-contract.js`) |

## 3. Ergebnis je Familie

Ordner `produktwissen/<bereich>/<familie>/` (`bereich` = `betriebseinrichtung` oder `it-systems`). Nur dort schreiben.

1. `wissen.md` – lesbare Wissensseite: Überblick, Produktaufbau (Baukasten), alle Varianten/Maße/Farben/Artikelnummern als
   Tabellen, Zubehör, Konfigurationsregeln, **Konstruktion** (wie es gebaut ist und funktioniert: Korpus, Blechteile, Lochungen
   mit Teilung, Scharniere, Schloss/Griff mit Funktionsweise, Türbegrenzer, Puffer, Wannen, Auszüge, Füße/Stellfüße, Schrauben,
   Verbinder, Antriebe, Displays, Steckdosen …), Belege, Konflikte, offene Punkte. Deutsch, einfach, Fachbegriffe kurz erklärt.
2. `daten.json` – maschinenlesbar nach Schema unten (Grundlage für Konfigurator und 3D-Generatoren).
3. `bilder.json` – `{"vorhanden": [{"pfad","zeigt","produkt","variante","ansicht","nutzbar_fuer"}], "fehlend": [{"was","warum","url_oder_quelle"}]}`.

## 4. Schema `daten.json`

```json
{
  "familie": "ms-serie", "bereich": "betriebseinrichtung", "stand": "2026-12-02",
  "quellen": [{"id": "Q1", "titel": "Typenkatalog MS Betrieb (Archivauswertung)", "pfad": "archiv/…/NOTIZEN-ROHDATEN.md", "url": "…"}],
  "farben": [{"schluessel": "120", "korpus_ral": "7035", "front_ral": "7016", "shop_ziffer": "5", "beleg": "Q1, A"}],
  "produkte": [{
    "id": "ms-fluegeltuer-t400-h1935-b950", "name": "…", "typ": "Flügeltürschrank",
    "masse_mm": {"b": 950, "t": 400, "h": 1935}, "beleg_masse": "Q1 S. 6, A",
    "artikel": [{"system": "SAS", "nummer": "842132001", "farbe": "+Farbschlüssel"}, {"system": "Shop", "nummer": "…"}],
    "farben": ["020", "111", "120", "023", "211", "210"],
    "ausstattung": [{"teil": "Fachboden", "anzahl": 4, "last_kg": 50, "beleg": "Q1, A"}],
    "varianten": {"tuer": ["Vollblech"], "schloss": ["Drehmuschel Zylinder", "QLEO.Code", "QLEO.RFID"]},
    "hinweise": []
  }],
  "zubehoer": [{"id": "…", "name": "…", "artikel": [], "passt_zu": ["…"], "masse_mm": {}, "beleg": "…"}],
  "regeln": [{"wenn": "…", "dann": "…", "beleg": "…"}],
  "konstruktion": [{"bauteil": "Türscharnier", "beschreibung": "innenliegend, 110°", "masse_mm": {}, "anzahl": "…",
                    "belegklasse": "A", "quelle": "Q2 S. 3", "fuer_3d": "Drehachse innen, Anschlag 110° über Türbegrenzer"}],
  "konflikte": [{"thema": "…", "angaben": [{"wert": "…", "quelle": "…"}]}],
  "offen": [{"frage": "…", "warum": "für 3D/Konfigurator nötig, weil …", "moegliche_quelle": "URL/Dokument"}]
}
```

Felder dürfen ergänzt werden (z. B. `steckdosen` bei PDUs, `hoehenbereich_mm` bei Hubtischen, `he` bei Racks), aber die
obigen Schlüssel bleiben gleich. Jede Zahl trägt einen Beleg mit Belegklasse A–D (`ARBEITSWEISE.md` §6).

## 5. Qualität

- **Nichts erfinden.** Lieber `offen` als geraten. Widersprüche unter `konflikte`.
- **Vollständig**: alle Varianten, Farben, Größen, Artikelnummern und alles Zubehör, das die Quellen nennen.
- Konstruktion so genau, dass ein 3D-Generator daraus bauen kann (Maßketten, Teilungen, Lochbilder, Drehachsen, Anschläge,
  Bewegungswege). Bildvermessung (Klasse B) mit Bezugsmaß und Unsicherheit angeben.
- Zum Schluss selbst prüfen: Ist jede Zahl in der Quelle auffindbar? JSON gültig (`python3 -I -m json.tool`)?
- **Kein git commit/push**, nichts außerhalb des eigenen Ordners ändern, keine Personendaten.
- Abschlussmeldung (kurz): Dateien, Anzahl Produkte/Zubehör/Regeln, wichtigste Lücken für 3D.
