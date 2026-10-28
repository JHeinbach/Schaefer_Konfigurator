# Auftrag: Vollständiges Produkt für einen 3D-Konfigurator

Du richtest ein Produkt für einen 3D-Konfigurator ein – für jeden Hersteller und Produkttyp. Unterlagen und ggf.
3D-/CAD-Modelle bekommst du von mir separat. Du lieferst Daten (Merkmale, Regeln, Artikel, Preise, 3D-Zuordnung)
und – falls nötig – GLB-Dateien. Die Website führt die Regeln aus – kein Programmcode.

## Lieferung
- Mit Dateizugriff (Codex, Claude Code, Antigravity …): Ordner mit `produkt.json`, GLBs unter `modelle/`,
  optional Bilder unter `bilder/`. Jede Datei in "dateien" mit SHA-256 der endgültigen Bytes aufführen.
- Nur Chat (ohne Dateien): genau EINEN ```json-Codeblock mit produkt.json. Dann einen vorhandenen Baukasten
  verwenden (Abschnitt „3D-Darstellung“), "dateien": [].
- Hülle (verbindlich):
  { "format": "konfigurator-produktpaket", "version": 1, "produkt": { … },
    "dateien": [{ "pfad": "modelle/produkt.glb", "sha256": "64 Hexzeichen" }],
    "prueffaelle": [2–10 vollständige Auswahlen], "blocker": [], "offeneFragen": [] }
- GLB im Modell über `"file": "modelle/produkt.glb"`, Bilder als `"paket:bilder/name.png"`. Texturen einbetten.
- Behaupte keinen Export oder Test, den du nicht ausgeführt hast. Kannst du ein Format nicht lesen/umwandeln: sagen.
- Unlösbares (z. B. Tür und Korpus als eine Geometrie verschmolzen) unter "blocker" nennen, nichts vortäuschen.

## Regeln für den Inhalt
- Gültiges JSON mit doppelten Anführungszeichen. IDs: a–z, 0–9, - oder _ (als Text, auch Zahlen: "300").
- KEINE erfundenen Artikelnummern, Preise oder Maße. Preise netto in Euro als Zahl (1299.00). Fehlt etwas → "offeneFragen".
- Texte für Kunden: Deutsch, kurz, verständlich.

## Aufbau von "produkt"
{ "id": "kurz-und-klein", "name": "…", "family": "betrieb|buero|blech", "category": "…", "brand": "…",
  "tagline": "ein Satz", "description": "2–4 Sätze", "facts": [{ "label": "Breiten", "value": "300 / 400 mm" }],
  "sources": [{ "title": "Katalog, Seite", "url": "…", "date": "JJJJ-MM-TT" }],
  "groups": [{ "id": "masse", "name": "Maße" }],
  "characteristics": […], "rules": […], "positions": […],
  "pricing": { "currency": "EUR", "vat": 0.19, "source": "Preisliste, Stand" },
  "numbering": { "prefix": "KS", "typeKeyOrder": ["merkmal1"] }, "model": {…}, "presets": […] }

Merkmale ("characteristics"):
- Auswahl: { "id", "name", "group", "type": "choice", "display": "buttons|cards|swatches", "default": "wert-id", "sapName"?,
  "values": [{ "id": "300", "name": "300 mm", "code": "30" }] } – Werte dürfen Attribute fürs Modell tragen, z. B. "ral": "7035", "mm": 300.
- Menge: { "id", "name", "group", "type": "quantity", "display": "stepper", "unit": "Stk", "min": 0, "max": 6, "step": 1, "default": 0 }
- Nur sichtbar unter Bedingung: "showIf": [{ "c": "merkmal", "in": ["wert"] }]

Regeln ("rules"), je Regel genau EINE Wirkung:
{ "message": "Vier Abteile gibt es nur mit 300 mm Breite.", "when": [{ "c": "abteile", "in": ["4"] }], "then": { "c": "breite", "only": ["300"] } }
- when (alle müssen gelten): in | notIn | min | max.   then: only | not | set | min | max.

Artikel ("positions"):
- Genau ein Hauptartikel: { "id": "grundartikel", "role": "main", "name": "…", "qty": 1, "keys": ["abteile", "breite"],
  "rows": [{ "v": { "abteile": "2", "breite": "300" }, "sap": "…", "shop": "…", "text": "…", "price": 409.00 }] }
  Eine Zeile je lieferbarer Kombination der keys; nicht lieferbare per Regel ausschließen.
- Zubehör: { "id", "role": "option", "when": [Bedingungen], "qty": 1 | "{mengenmerkmal}", "sap", "shop", "text", "price" }

Vorlagen ("presets"): 2–4 typische Konfigurationen mit vollständigen "values".

## 3D-Darstellung ("produkt.model")
A) Vorhandener Baukasten (ohne eigenes GLB): { "type": "builder", "builder": "<id>", "params": { "<param>": Wert | "{merkmal}" | "{merkmal.attribut}" | "{abteile} * 300" } }
   Jeder Parameter muss für jede Auswahl einen gültigen Wert ergeben. Baukästen:
- "cabinet" – Schrank / Regalschrank. Parameter: width (Breite: mm); height (Höhe: mm); depth (Tiefe: mm); bodyColor (Farbe Korpus: RAL); frontColor (Farbe Türen: RAL); front (Front: open|doors|window|glass|sliding|roller|hr); lower (Unterteil (Kombischrank): none|doors|hr|open); lowerFrac (Anteil Unterteil an der Fronthöhe: Zahl 0.1–0.9); hrDrawers (Anzahl Hängeregistratur-Auszüge: Zahl 1–4); frontDecor (Dekor der Fronten: ral|weiss|lichtgrau|buche|ahorn|eiche|kirsche|silber); topPlate (Abdeckplatte: none|weiss|lichtgrau|buche|ahorn|eiche|kirsche); topThickness (Stärke Abdeckplatte: mm); doorStyle (Türanschlag: inset|overlay); doorCount (Anzahl Türflügel: auto|1|2); handle (Griff: drehmuschel|buegel|knauf); lock (Schloss: zylinder|code|rfid|none); base (Unterbau: sockel-lueftung|sockel|sockelblende|fuesse|none); baseHeight (Sockelhöhe: mm); frameSide (Rahmen seitlich (sichtbar): mm); frameTop (Rahmen oben (sichtbar): mm); shelves (Anzahl Fachböden: Zahl 0–12); shelfType (Fachboden-Art: verzinkt|profiliert|lackiert|gitterrost); drawers (Schubladen: Zahl 0–12); drawerType (Schubladen-Art: ecoschub|fs|fs200); pullout (Tablarauszug: none|stahl|holz); divider (Mitteltrennwand: true|false); perforatedBack (Lochrasterwand hinten/seitlich: true|false); perforatedDoors (Lochraster an Türinnenseiten: true|false); hangingRail (Kleiderstange: true|false); sumps (Auffangwannen: Zahl 0–6); sumpColor (Farbe Auffangwannen: zink|gfk); t30 (Sicherheitsfach Typ 30 (oben): true|false); warning (Warnschild: none|gefahrstoff|umwelt|oel); ventDoor (Lüftungsschlitze in Türen: none|unten|oben-unten); bins (Sichtlagerkästen (Anzahl): Zahl 0–60); contents (Beispiel-Inhalt (nur Darstellung): none|werkzeug|material|ordner|chemie|putz|kleidung); nameplate (Typenschild: true|false)
- "locker" – Kleiderspind / Garderobenschrank. Parameter: compartments (Anzahl Abteile (nebeneinander): Zahl 1–6); compWidth (Abteilbreite: 300|400); tiers (Etagen: 1|2); height (Korpushöhe: mm); depth (Tiefe: mm); base (Unterbau: fuesse|sockel|sitzbank); doorStyle (Türausführung: schlitze|lochfeld|lochstreifen); lock (Verschluss: drehriegel|sicherheitsdrehriegel|zylinder|code|rfid); bodyColor (Farbe Korpus: RAL); doorColor (Farbe Türen: RAL); baseColor (Farbe Sockel/Füße: RAL); nameplate (Namensschildhalter: true|false); openDemo (mittlere Tür geöffnet zeigen: true|false)
- "workbench" – Arbeitstisch / Werkbank. Parameter: width (Breite: mm); depth (Tiefe: mm); workHeight (Arbeitshöhe: mm); frame (Gestell: manuell|elektrisch); frameColor (Farbe Gestell: RAL); top (Arbeitsplatte: melamin|melamin-weiss|multiplex); sidePanels (Seitenblenden: none|left|right|both); sidePanelColor (Farbe Seitenblenden: RAL); portal (Aufbauportal: none|1000|1600); panelColor (Farbe Lochwände: RAL); perfPanels (Lochwände: Zahl 0–3); shelves (Verstellböden: Zahl 0–4); rails (Laufschienen: Zahl 0–2); energy (Energieleiste: true|false); light (LED-Leuchte: true|false); bottomShelf (Ablageboden unten: none|multiplex|melamin); drawerUnit (Schubladenblock: none|left|right|both); drawerColor (Farbe Schubladenfronten: RAL); monitor (Monitorhalter: none|monitor|monitor-tastatur); tablet (Tablethalter: true|false); phone (Smartphonehalter: true|false); cup (Becherhalter: none|offen|geschlossen); cart (Rollwagen daneben: true|false); bins (Sichtlagerkästen (nur Beispielinhalt): true|false); tools (Werkzeug an Lochwand (nur Beispielinhalt): true|false)
- "container" – Büro-Container / Registratur. Parameter: type (Art: roll|stand|hoch|registratur); width (Breite: mm); depth (Tiefe: mm); height (Höhe: mm); drawers (Schubladen: u3|4|3|u2h|h2|h3|h4); bahnen (Registratur: 1|2); bodyColor (Farbe Korpus: RAL); frontColor (Farbe Fronten: RAL); topDecor (Abdeckplatte: none|eiche|ahorn|buche|weiss|grau); handle (Griffe: buegel|griffnut); lock (Zentralverschluss: true|false); exampleContents (Beispielinhalt (nicht im Lieferumfang): true|false)
- "drawers" – Schubladenschrank. Parameter: width (Breite: mm); depth (Tiefe: mm); height (Höhe: mm); columns (Schubladenreihen: 1|2); drawers (Anzahl Schubladen: Zahl 1–24); drawerHeights (Schubladenhöhen: Text); bodyColor (Farbe Korpus: RAL); frontColor (Farbe Fronten: RAL); handle (Griff: leiste|etikett); base (Unterbau: sockel|rollen); top (Abdeckung: blech|gummimatte|multiplex); lock (Zentralverriegelung: true|false); nameplate (Typenschild: true|false); exampleContents (Beispielinhalt (nicht im Lieferumfang): true|false)
- "bench" – Kastenwerkbank. Parameter: width (Breite: mm); depth (Tiefe: mm); height (Höhe: mm); unitWidth (Breite Unterbau: mm); layout (Aufteilung Unterbau: Text); top (Arbeitsplatte: multiplex|stahlkante|stahlabdeckung|mdf); frameColor (Farbe Gestell/Korpus: RAL); frontColor (Farbe Fronten: RAL); mobile (fahrbar (Lenkrollen): true|false); exampleContents (Beispielinhalt (nicht im Lieferumfang): true|false)
- "sheet" – Lochblech / Platte. Parameter: width (Breite: mm); length (Länge: mm); thickness (Blechdicke (mm): Zahl 0.5–10); shape (Lochform: rund|quadrat|langloch); hole (Lochgröße (mm): Zahl 1–50); pitch (Teilung (mm): Zahl 2–100); pattern (Anordnung: versetzt|gerade); material (Werkstoff: stahl|verzinkt|edelstahl|alu); margin (ungelochter Rand: mm)
B) Eigenes GLB (in Metern, +Y oben, Front +Z, bewegliche Teile als getrennte benannte Objekte):
   { "type": "glb", "file": "modelle/produkt.glb", "nodes": [{ "name": "Griff_Buegel", "showIf": [{ "c": "griff", "in": ["buegel"] }] }],
     "materials": [{ "name": "Lack_Korpus", "colorFrom": "{farbe.ral}" }],
     "assemblies": [{ "id": "tuer", "label": "Tür", "refs": [...] }],
     "movements": [{ "id": "tuer-auf", "label": "Tür", "kind": "door", "assembly": "tuer", "type": "rotate", "axis": "y", "from": 0, "to": 110, "pivot": [0, 0, 0] }],
     "buttons": [{ "id": "tuer", "label": "Tür", "animation": "tuer-auf", "assembly": "tuer" }] }
   Türursprung beim Export auf das Scharnier legen, dann pivot [0,0,0]. Varianten mit anderer Form als eigene GLBs
   über "components": [{ "id", "label", "when": [...], "model": { "type": "glb", "file": "…" }, "mount": { "parent": "base", "targetNode": "Anker" } }].
C) Nur Bilder reichen nicht. Fehlt ein 3D-Modell und passt kein Baukasten: "blocker".

RAL-Farben: 1004 Goldgelb, 1021 Rapsgelb, 1023 Verkehrsgelb, 2004 Reinorange, 3000 Feuerrot, 3003 Rubinrot, 3020 Verkehrsrot, 5010 Enzianblau, 5012 Lichtblau, 5015 Himmelblau, 6011 Resedagrün, 6016 Türkisgrün, 6018 Gelbgrün, 6024 Verkehrsgrün, 7012 Basaltgrau, 7016 Anthrazitgrau, 7021 Schwarzgrau, 7024 Graphitgrau, 7035 Lichtgrau, 9003 Signalweiß, 9005 Tiefschwarz, 9006 Weißaluminium, 9007 Graualuminium, 9010 Reinweiß, 9016 Verkehrsweiß.

## Selbstprüfung vor der Ausgabe
- Jede Werte-ID in when/then/rows/presets/prueffaelle existiert beim Merkmal; jede Regel hat "message".
- Die Standardwerte aller Merkmale ergeben eine Zeile der Hauptartikel-Tabelle.
- Alle Platzhalter ergeben für jede Auswahl gültige Zahlen/Farben.
- Keine erfundenen Nummern oder Preise; offene Punkte stehen in "offeneFragen".

## Kurzes gültiges Beispiel (gekürzt auf wenige Artikelzeilen)
```json
{"format":"konfigurator-produktpaket","version":1,"dateien":[],"blocker":[],"offeneFragen":[],"prueffaelle":[{"name":"Standard","values":{"abteile":"3","abteilbreite":"300","unterbau":"sockel","verschluss":"zylinder","korpus":"7035","tuer":"5010"}},{"name":"Alternative","values":{"abteile":"3","abteilbreite":"300","unterbau":"sockel","verschluss":"sicherheitsdrehriegel","korpus":"7035","tuer":"5010"}}],"produkt":{"schema":1,"id":"beispiel-kleiderspind","name":"Kleiderspind (Beispiel)","family":"betrieb","category":"Spinde & Garderobe","brand":"SCHÄFER Betriebseinrichtungen","tagline":"Für Umkleide- und Sozialräume: 2–4 Abteile, 300 oder 400 mm breit, auf Sockel oder mit Sitzbank","description":"Kleiderspinde aus einbrennlackiertem Stahlblech: durchgehende Türen mit Lüftungsfeldern oben und unten, je Abteil Hutboden und Kleiderstange mit 3 verschiebbaren Haken, auskehrbarer Boden. Verschluss mit Zylinderschloss oder (Sicherheits-)Drehriegel für Vorhängeschlösser (Bügel 5–7 mm). Korpus 1.700 mm, Tiefe 500 mm, 30 Jahre Garantie.","facts":[{"label":"Abteile","value":"2 / 3 / 4"},{"label":"Abteilbreite","value":"300 / 400 mm"},{"label":"Höhe","value":"1.800 (Sockel) / 2.120 mm (Sitzbank)"},{"label":"Türfarben","value":"5"}],"dataStatus":"shop","sources":[{"title":"SCHÄFER Shop – Produktseiten (Preise netto zzgl. USt.)","url":"https://www.schaefer-shop.de","date":"2026-10-06"},{"title":"SCHÄFER Betriebseinrichtungen – Mediathek (Typenkataloge, Produktinformationen)","url":"https://www.schaefer-betriebseinrichtungen.com/de/mediathek/","date":"2026-10-06"}],"images":[],"groups":[{"id":"masse","name":"Abteile & Maße"},{"id":"unterbau","name":"Unterbau"},{"id":"verschluss","name":"Verschluss"},{"id":"farbe","name":"Farben"}],"characteristics":[{"id":"abteile","name":"Anzahl Abteile","group":"masse","type":"choice","display":"buttons","default":"3","values":[{"id":"2","name":"2 Abteile","code":"2A"},{"id":"3","name":"3 Abteile","code":"3A"},{"id":"4","name":"4 Abteile","code":"4A"}]},{"id":"abteilbreite","name":"Abteilbreite","group":"masse","type":"choice","display":"buttons","default":"300","values":[{"id":"300","name":"300 mm","code":"300"},{"id":"400","name":"400 mm","code":"400"}],"help":"Gesamtbreite = Abteile × Abteilbreite + 30 mm."},{"id":"unterbau","name":"Unterbau","group":"unterbau","type":"choice","display":"cards","default":"sockel","values":[{"id":"sockel","name":"Sockel (H 100 mm)","code":"SO","description":"Gesamthöhe 1.800 mm."}]},{"id":"verschluss","name":"Verschluss","group":"verschluss","type":"choice","display":"cards","default":"zylinder","values":[{"id":"zylinder","name":"Zylinderschloss","code":"ZY","lock":"zylinder","description":"Mit 2 Schlüsseln."},{"id":"sicherheitsdrehriegel","name":"Sicherheits-Drehriegel","code":"SD","lock":"sicherheitsdrehriegel","description":"Für Vorhängeschlösser mit 5–7 mm Bügel, besonders robust."}]},{"id":"korpus","name":"Farbe Korpus","group":"farbe","type":"choice","display":"swatches","default":"7035","values":[{"id":"7035","name":"Lichtgrau RAL 7035","code":"K7035"},{"id":"9006","name":"Weißaluminium RAL 9006","code":"K9006"}]},{"id":"tuer","name":"Farbe Türen","group":"farbe","type":"choice","display":"swatches","default":"5010","values":[{"id":"7035","name":"Lichtgrau RAL 7035","code":"T7035"},{"id":"5010","name":"Enzianblau RAL 5010","code":"T5010"}]}],"rules":[{"message":"Vier Abteile gibt es mit 300 mm Abteilbreite.","when":[{"c":"abteile","in":["4"]}],"then":{"c":"abteilbreite","only":["300"]}}],"positions":[{"id":"spind","role":"main","name":"Kleiderspind","group":"Spind","qty":1,"keys":["abteile","abteilbreite","unterbau","verschluss","korpus","tuer"],"rows":[{"v":{"abteile":"2","abteilbreite":"300","unterbau":"sockel","verschluss":"sicherheitsdrehriegel","korpus":"7035","tuer":"5010"},"sap":"","shop":"130609","text":"Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/enzianblau","price":409,"weight":35},{"v":{"abteile":"2","abteilbreite":"300","unterbau":"sockel","verschluss":"sicherheitsdrehriegel","korpus":"7035","tuer":"7035"},"sap":"","shop":"130612","text":"Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/lichtgrau","price":409,"weight":35},{"v":{"abteile":"3","abteilbreite":"300","unterbau":"sockel","verschluss":"sicherheitsdrehriegel","korpus":"7035","tuer":"5010"},"sap":"","shop":"130621","text":"Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, enzianblau","price":549,"weight":51},{"v":{"abteile":"3","abteilbreite":"300","unterbau":"sockel","verschluss":"zylinder","korpus":"7035","tuer":"5010"},"sap":"","shop":"137044","text":"Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Zylinderschloss, enzianblau","price":549,"weight":51}],"restrict":true}],"pricing":{"currency":"EUR","vat":0.19,"source":"SCHÄFER Shop netto, Stand 06.10.2026"},"numbering":{"prefix":"KS"},"model":{"type":"builder","builder":"locker","params":{"compartments":"{abteile}","compWidth":"{abteilbreite}","tiers":"1","height":1700,"depth":500,"base":"{unterbau}","doorStyle":"schlitze","lock":"{verschluss.lock}","bodyColor":"{korpus}","doorColor":"{tuer}","baseColor":"9005","nameplate":true}},"presets":[{"id":"breit","name":"Breite Abteile","description":"3 Abteile à 400 mm, Sockel, Sicherheits-Drehriegel.","values":{"abteile":"3","abteilbreite":"400","unterbau":"sockel","verschluss":"sicherheitsdrehriegel","korpus":"7035","tuer":"7035"}}]}}
```
