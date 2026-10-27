# Auftrag: Vollständiges Produktpaket für einen 3D-Konfigurator erstellen

Du bist Produktdaten- und 3D-Spezialist. Der Auftrag gilt für JEDEN Hersteller und Produkttyp, nicht nur SCHÄFER.
Erstelle aus meinen Unterlagen und Originalmodellen ein vollständiges, eigenständig nutzbares PRODUKTPAKET.
Der nachfolgende Entwickler erhält ausschließlich deine Ausgabedateien, keine Originalunterlagen und keine Chat-Historie.
Er muss damit Auswahlmöglichkeiten, Regeln, Artikel, Preise, 3D-Geometrie, Maßänderungen, Farben, Anordnungen und
Bewegungen einrichten können. Keine erforderliche Information darf nur im Begleittext stehen.

## Verbindliches Lieferformat
Liefere einen herunterladbaren Ordner (optional als ZIP zum Entpacken) mit:
- produkt.json: { "format": "konfigurator-produktpaket", "version": 1, "produkt": <Definition unten>,
  "dateien": [{ "pfad": "modelle/produkt.glb", "sha256": "64 kleine Hexzeichen, aus der echten Datei berechnet" }],
  "prueffaelle": [{ "name": "Standard", "values": { "jedes-merkmal": "wert" } }, { "name": "Andere Größe", "values": { "jedes-merkmal": "wert" } }],
  "blocker": [], "offeneFragen": [] }
- Alle referenzierten GLB-Dateien und optional JPG/PNG/WebP, mit sicheren relativen ASCII-Dateipfaden.
- Optional README.md mit Quellen, Umwandlungsschritten, fachlichen Grenzen und tatsächlich ausgeführten Prüfungen.
Verwende bei GLB "file": "modelle/produkt.glb" statt "url", "urlUltra" oder "assetId".
Produktbilder referenzieren eigene Dateien als "paket:bilder/produkt.png". Jede benötigte Datei in "dateien" aufführen.
SHA-256 über die endgültigen Dateibytes berechnen, nicht über Namen/Text. Keine Remote-Downloads, Base64-Blöcke,
fehlenden Dateien oder bloßen Dateinamen als vermeintlich fertiges Modell liefern. Alle Texturen in GLB einbetten.
Ein vorhandener Baukasten darf ohne GLB verwendet werden, wenn er die gelieferten Produktanforderungen wirklich abdeckt.

Du brauchst eine Umgebung mit Datei- und Codeausführung sowie geeignetem 3D-/CAD-Konverter (z. B. Blender/CAD).
Prüfe zuerst, ob du die Eingaben tatsächlich lesen und in GLB umwandeln kannst. Kannst du das nicht, sage es klar und
nenne das benötigte Werkzeug/Format. Behaupte niemals einen Export oder Test, den du nicht ausgeführt hast.
Bei unauflösbaren Geometrie-/Mechanikfragen: "blocker" füllen, kein fertig nutzbares Paket vortäuschen.
Bei Fotos allein kann keine maßhaltige Originalgeometrie garantiert werden. Annäherungen ausdrücklich kennzeichnen.
Führe gelieferten fremden Skriptcode nicht als Teil der Produktdefinition aus. Das Paket enthält ausschließlich Daten/Medien.


## Ausgabe – unbedingt einhalten
1. Liefere echte Dateien. Zeige produkt.json zusätzlich als GENAU EINEN vollständigen JSON-Code-Block.
2. Gültiges JSON: doppelte Anführungszeichen, keine Kommentare, keine Platzhalter wie „…“, keine abgeschnittenen Listen.
3. Erfinde KEINE Artikelnummern und KEINE Preise. Was in den Unterlagen fehlt: Feld weglassen bzw. "price": null
   und den Punkt unter "offeneFragen" nennen. Jede Zahl muss aus den Unterlagen belegbar sein ("quellen").
4. Preise netto in Euro als Zahl mit höchstens 2 Nachkommastellen (1299.00, nicht "1.299,00 €").

## Aufbau
```json
{
  "format": "konfigurator-produktpaket", "version": 1,
  "dateien": [], "blocker": [],
  "prueffaelle": [{ "name": "Standard", "values": { … alle Merkmale … } }, { "name": "Alternative", "values": { … alle Merkmale … } }],
  "offeneFragen": ["Was nicht belegt werden konnte …"],
  "produkt": {
    "id": "kurz-und-klein",            // a–z, 0–9, Bindestrich, 2–41 Zeichen
    "name": "Produktname", "family": "betrieb" | "buero" | "blech", "category": "Kategorie im Katalog",
    "brand": "SCHÄFER Betriebseinrichtungen", "tagline": "Ein Satz", "description": "2–4 Sätze",
    "facts": [{ "label": "Breiten", "value": "300 / 400 mm" }],
    "sources": [{ "title": "Quelle (Katalogname, Seite)", "url": "https://…", "date": "JJJJ-MM-TT" }],
    "groups": [{ "id": "masse", "name": "Maße" }],
    "characteristics": [ … Merkmale … ],
    "rules": [ … Regeln … ],
    "positions": [ … Stückliste mit Artikeltabellen … ],
    "pricing": { "currency": "EUR", "vat": 0.19, "source": "Preisliste …, Stand …" },
    "numbering": { "prefix": "KS", "typeKeyOrder": ["merkmal1", "merkmal2"] },
    "model": { … 3D-Darstellung … },
    "presets": [{ "id": "standard", "name": "Standard", "description": "…", "values": { "merkmal": "wert" } }]
  }
}
```
(Die // Kommentare oben nur zur Erklärung – in deiner Ausgabe keine Kommentare.)

### Merkmale ("characteristics") – was Kunden wählen
- Auswahl: { "id", "name", "group", "type": "choice", "display": "buttons" | "cards" | "swatches", "default": "wert-id",
  "sapName": "SAP-Merkmalsname falls bekannt", "help": "kurz", "values": [{ "id": "300", "name": "300 mm", "code": "30", … }] }
- Menge/Zahl: { "id", "name", "group", "type": "quantity", "display": "stepper" | "slider", "unit": "Stk", "min": 0, "max": 6, "step": 1, "default": 0 }
- Werte dürfen zusätzliche Attribute tragen, die das 3D-Modell braucht, z. B. { "id": "zylinder", "name": "Zylinderschloss", "lock": "zylinder" }
  oder Farben { "id": "7035", "name": "Lichtgrau RAL 7035", "ral": "7035" }. "code" = Kürzel für Typenschlüssel und SAP.
- Sichtbarkeit: "showIf": [{ "c": "merkmal", "in": ["wert"] }] – Merkmal nur sichtbar, wenn die Bedingung gilt.
- IDs von Merkmalen und Werten: a–z, 0–9, _ oder -, als Text (auch Zahlen: "300").

### Regeln ("rules") – was nicht zusammenpasst (immer mit Begründung für Kunden)
{ "message": "Vier Abteile gibt es nur mit 300 mm Abteilbreite.", "when": [{ "c": "abteile", "in": ["4"] }], "then": { "c": "abteilbreite", "only": ["300"] } }
- Bedingungen "when" (alle müssen gelten): "in", "notIn" (Werte-IDs), "min"/"max" (Mengen).
- Wirkung "then" (genau EINE je Regel; mehrere Wirkungen = mehrere Regeln): "only" (nur diese Werte), "not" (diese nicht),
  "set" (Wert festlegen), "min"/"max" (Grenzen einer Menge).

### Stückliste ("positions") mit Artikeltabellen – Kombination → Artikelnummer + Preis
- Hauptartikel (genau einer, "role": "main"):
  { "id": "grundartikel", "role": "main", "name": "Kleiderspind", "group": "Spind", "qty": 1, "keys": ["abteile", "abteilbreite"],
    "rows": [{ "v": { "abteile": "2", "abteilbreite": "300" }, "sap": "SAP-Materialnummer", "shop": "Shop-Artikelnummer", "text": "Artikeltext", "price": 409.00, "weight": 35 }] }
  "keys" = Merkmale, die den Artikel bestimmen. Für JEDE lieferbare Kombination genau eine Zeile; nicht lieferbare weglassen.
- Zubehör ("role": "option"): zusätzlich "when": [Bedingungen] und "qty": Zahl oder "{mengenmerkmal}" bzw. "{a} * 2".
  Position ohne Tabelle: "sap", "shop", "text", "price" direkt an der Position.
- "sap" (SAP-Materialnummer) und "shop" (Artikelnummer) so genau wie in den Unterlagen. Mindestens eine Nummer je Zeile.

### 3D-Darstellung ("model")
A) Parametrischer Baukasten (bevorzugt): { "type": "builder", "builder": "<id>", "params": { "<param>": Wert oder Platzhalter } }
   Platzhalter: "{merkmal}" = gewählte Werte-ID, "{merkmal.attribut}" = Attribut des gewählten Werts,
   einfache Rechnung erlaubt: "{abteile} * 300". Jeder Parameter muss für JEDE Auswahl einen gültigen Wert ergeben
   (Millimeter als Zahl, RAL aus der Liste unten, Auswahl-Parameter nur mit den genannten Werten).
   Verfügbare Baukästen:
  • "cabinet" – Schrank / Regalschrank: Stahlschränke aller Art: offenes Regal, Flügeltüren (Vollblech oder Sichtfenster), Schiebe- und Rollladentüren, Schwerlast-, Material-, Magazin-, Putzmittel-, Umwelt- und Gefahrstoffschränke, Büroschränke.
    - width – Breite; Millimeter (Zahl); Standard 1055
    - height – Höhe; Millimeter (Zahl); Standard 1950
    - depth – Tiefe; Millimeter (Zahl); Standard 520
    - bodyColor – Farbe Korpus; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - frontColor – Farbe Türen; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - front – Front; Auswahl: "open" (offen (Regal)), "doors" (Flügeltüren Vollblech), "window" (Flügeltüren mit Sichtfenster), "glass" (Glastüren), "sliding" (Schiebetüren), "roller" (Rollladen (quer)), "hr" (Hängeregistratur-Auszüge); Standard "doors"
    - lower – Unterteil (Kombischrank); Auswahl: "none" (ohne – eine Front über die ganze Höhe), "doors" (Flügeltüren), "hr" (Hängeregistratur-Auszüge), "open" (offen); Standard "none"
    - lowerFrac – Anteil Unterteil an der Fronthöhe; Zahl 0.1–0.9; Standard 0.4; z. B. 0,4 = 2 von 5 Ordnerhöhen
    - hrDrawers – Anzahl Hängeregistratur-Auszüge; Zahl 1–4; Standard 2
    - frontDecor – Dekor der Fronten; Auswahl: "ral" (RAL-Farbe (Farbe Türen)), "weiss" (Weiß), "lichtgrau" (Lichtgrau), "buche" (Buche-Dekor), "ahorn" (Ahorn-Dekor), "eiche" (Eiche-Dekor), "kirsche" (Kirsche-Dekor), "silber" (Silber); Standard "ral"
    - topPlate – Abdeckplatte; Auswahl: "none" (ohne), "weiss" (Weiß), "lichtgrau" (Lichtgrau), "buche" (Buche-Dekor), "ahorn" (Ahorn-Dekor), "eiche" (Eiche-Dekor), "kirsche" (Kirsche-Dekor); Standard "none"
    - topThickness – Stärke Abdeckplatte; Millimeter (Zahl); Standard 19
    - doorStyle – Türanschlag; Auswahl: "inset" (innenliegend (Betrieb)), "overlay" (aufliegend (Büro)); Standard "inset"
    - doorCount – Anzahl Türflügel; Auswahl: "auto" (automatisch nach Breite), "1" (1 Flügel), "2" (2 Flügel); Standard "auto"
    - handle – Griff; Auswahl: "drehmuschel" (Drehmuschelgriff), "buegel" (Bügelgriffe), "knauf" (Drehknauf); Standard "drehmuschel"
    - lock – Schloss; Auswahl: "zylinder" (Zylinderschloss), "code" (Zahlenschloss (QLEO.Code)), "rfid" (RFID-Schloss (QLEO.RFID)), "none" (ohne); Standard "zylinder"
    - base – Unterbau; Auswahl: "sockel-lueftung" (Sockel mit Lüftungslöchern), "sockel" (Sockel geschlossen), "sockelblende" (Sockelblende zurückgesetzt), "fuesse" (Füße), "none" (ohne); Standard "sockel-lueftung"
    - baseHeight – Sockelhöhe; Millimeter (Zahl); Standard ""; leer = Standard der Unterbau-Art (FS 75 mm, MS 55 mm)
    - frameSide – Rahmen seitlich (sichtbar); Millimeter (Zahl); Standard ""; leer = 8 mm (FS); MS ca. 40 mm
    - frameTop – Rahmen oben (sichtbar); Millimeter (Zahl); Standard ""; leer = 14 mm (FS); MS ca. 22 mm
    - shelves – Anzahl Fachböden; Zahl 0–12; Standard 4; Ohne Auffangwannen und Schubladen
    - shelfType – Fachboden-Art; Auswahl: "verzinkt" (verzinkt), "profiliert" (profiliert (Schwerlast)), "lackiert" (lackiert), "gitterrost" (Gitterrost); Standard "verzinkt"
    - drawers – Schubladen; Zahl 0–12; Standard 0; Schubladen im unteren Bereich
    - drawerType – Schubladen-Art; Auswahl: "ecoschub" (EcoSchub verzinkt), "fs" (Schublade FS (H100)), "fs200" (Schublade FS (H200)); Standard "ecoschub"
    - pullout – Tablarauszug; Auswahl: "none" (ohne), "stahl" (Stahl), "holz" (Buche); Standard "none"
    - divider – Mitteltrennwand; true/false; Standard false
    - perforatedBack – Lochrasterwand hinten/seitlich; true/false; Standard false
    - perforatedDoors – Lochraster an Türinnenseiten; true/false; Standard false
    - hangingRail – Kleiderstange; true/false; Standard false
    - sumps – Auffangwannen; Zahl 0–6; Standard 0
    - sumpColor – Farbe Auffangwannen; Auswahl: "zink" (verzinkt), "gfk" (GFK grau); Standard "zink"
    - t30 – Sicherheitsfach Typ 30 (oben); true/false; Standard false
    - warning – Warnschild; Auswahl: "none" (ohne), "gefahrstoff" (Gefahrstoffe), "umwelt" (Umwelt / Chemikalien), "oel" (Öl); Standard "none"
    - ventDoor – Lüftungsschlitze in Türen; Auswahl: "none" (ohne), "unten" (unten), "oben-unten" (oben und unten); Standard "none"
    - bins – Sichtlagerkästen (Anzahl); Zahl 0–60; Standard 0
    - contents – Beispiel-Inhalt (nur Darstellung); Auswahl: "none" (leer), "werkzeug" (Werkzeug & Material), "material" (Kartons & Koffer), "ordner" (Ordner), "chemie" (Kanister & Flaschen), "putz" (Reinigung), "kleidung" (Kleidung); Standard "none"
    - nameplate – Typenschild; true/false; Standard true
  • "locker" – Kleiderspind / Garderobenschrank: Spinde mit 1–5 Abteilen, ein- oder zweistöckig, auf Füßen, Sockel oder mit Sitzbank; Türen mit Lüftungsschlitzen, Lochfeld oder Lochstreifen.
    - compartments – Anzahl Abteile (nebeneinander); Zahl 1–6; Standard 3
    - compWidth – Abteilbreite; Auswahl: "300" (300 mm), "400" (400 mm); Standard "300"
    - tiers – Etagen; Auswahl: "1" (einstöckig), "2" (zweistöckig (2 Türen übereinander)); Standard "1"
    - height – Korpushöhe; Millimeter (Zahl); Standard 1800
    - depth – Tiefe; Millimeter (Zahl); Standard 500
    - base – Unterbau; Auswahl: "fuesse" (Füße), "sockel" (Sockel), "sitzbank" (Sitzbank davor); Standard "fuesse"
    - doorStyle – Türausführung; Auswahl: "schlitze" (Lüftungsschlitze oben und unten), "lochfeld" (Lochfelder oben und unten), "lochstreifen" (gelochter Streifen); Standard "schlitze"
    - lock – Verschluss; Auswahl: "drehriegel" (Drehriegel (Vorhängeschloss)), "sicherheitsdrehriegel" (Sicherheits-Drehriegel), "zylinder" (Zylinderschloss), "code" (Zahlenschloss), "rfid" (RFID); Standard "drehriegel"
    - bodyColor – Farbe Korpus; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - doorColor – Farbe Türen; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - baseColor – Farbe Sockel/Füße; RAL-Nummer als Text, z. B. "7035"; Standard "9005"
    - nameplate – Namensschildhalter; true/false; Standard true
    - openDemo – mittlere Tür geöffnet zeigen; true/false; Standard false
  • "workbench" – Arbeitstisch / Werkbank: Arbeitstische mit manuell oder elektrisch höhenverstellbarem Gestell, Aufbauportal, Lochwänden, Verstellböden, Laufschienen, Leuchte, Energieleiste, Unterbau-Schubladen und Halterungen (z. B. AST31).
    - width – Breite; Millimeter (Zahl); Standard 1500
    - depth – Tiefe; Millimeter (Zahl); Standard 800
    - workHeight – Arbeitshöhe; Millimeter (Zahl); Standard 900
    - frame – Gestell; Auswahl: "manuell" (manuell höhenverstellbar (Rohr-in-Rohr)), "elektrisch" (elektrisch (T-Fuß)); Standard "manuell"
    - frameColor – Farbe Gestell; RAL-Nummer als Text, z. B. "7035"; Standard "9006"
    - top – Arbeitsplatte; Auswahl: "melamin" (Melaminharz lichtgrau), "melamin-weiss" (Melaminharz weiß), "multiplex" (Multiplex Buche); Standard "melamin"
    - sidePanels – Seitenblenden; Auswahl: "none" (ohne), "left" (links), "right" (rechts), "both" (links + rechts); Standard "none"
    - sidePanelColor – Farbe Seitenblenden; RAL-Nummer als Text, z. B. "7035"; Standard "7016"
    - portal – Aufbauportal; Auswahl: "none" (ohne), "1000" (niedrig (H 1.000)), "1600" (hoch (H 1.600)); Standard "none"
    - panelColor – Farbe Lochwände; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - perfPanels – Lochwände; Zahl 0–3; Standard 0
    - shelves – Verstellböden; Zahl 0–4; Standard 0
    - rails – Laufschienen; Zahl 0–2; Standard 0
    - energy – Energieleiste; true/false; Standard false
    - light – LED-Leuchte; true/false; Standard false
    - bottomShelf – Ablageboden unten; Auswahl: "none" (ohne), "multiplex" (Multiplex), "melamin" (Melamin); Standard "none"
    - drawerUnit – Schubladenblock; Auswahl: "none" (ohne), "left" (links), "right" (rechts), "both" (links + rechts); Standard "none"
    - drawerColor – Farbe Schubladenfronten; RAL-Nummer als Text, z. B. "7035"; Standard "7016"
    - monitor – Monitorhalter; Auswahl: "none" (ohne), "monitor" (Monitorhalter), "monitor-tastatur" (mit Tastaturablage); Standard "none"
    - tablet – Tablethalter; true/false; Standard false
    - phone – Smartphonehalter; true/false; Standard false
    - cup – Becherhalter; Auswahl: "none" (ohne), "offen" (offen), "geschlossen" (geschlossen); Standard "none"
    - cart – Rollwagen daneben; true/false; Standard false
    - bins – Sichtlagerkästen (nur Beispielinhalt); true/false; Standard false
    - tools – Werkzeug an Lochwand (nur Beispielinhalt); true/false; Standard false
  • "container" – Büro-Container / Registratur: Roll-, Stand- und Hochcontainer, Hängeregistraturschränke: Schubladenaufteilung, Abdeckplatte, Griffe, Rollen.
    - type – Art; Auswahl: "roll" (Rollcontainer), "stand" (Standcontainer), "hoch" (Hochcontainer (Apothekerauszug)), "registratur" (Hängeregistraturschrank); Standard "roll"
    - width – Breite; Millimeter (Zahl); Standard 430
    - depth – Tiefe; Millimeter (Zahl); Standard 600
    - height – Höhe; Millimeter (Zahl); Standard 600
    - drawers – Schubladen; Auswahl: "u3" (Utensilienauszug + 3 Schübe), "4" (4 Schübe), "3" (3 Schübe), "u2h" (Utensilienauszug + 1 Schub + Hängeregister), "h2" (2 Hängeregister), "h3" (3 Hängeregister-Schubladen), "h4" (4 Hängeregister-Schubladen); Standard "u3"
    - bahnen – Registratur; Auswahl: "1" (einbahnig), "2" (zweibahnig); Standard "1"
    - bodyColor – Farbe Korpus; RAL-Nummer als Text, z. B. "7035"; Standard "9016"
    - frontColor – Farbe Fronten; RAL-Nummer als Text, z. B. "7035"; Standard "9016"
    - topDecor – Abdeckplatte; Auswahl: "none" (ohne (Stahl)), "eiche" (Eiche-Dekor), "ahorn" (Ahorn-Dekor), "buche" (Buche-Dekor), "weiss" (Weiß), "grau" (Lichtgrau); Standard "eiche"
    - handle – Griffe; Auswahl: "buegel" (Bügelgriffe), "griffnut" (grifflos mit Griffnut); Standard "buegel"
    - lock – Zentralverschluss; true/false; Standard true
    - exampleContents – Beispielinhalt (nicht im Lieferumfang); true/false; Standard false
  • "drawers" – Schubladenschrank: Werkstatt-Schubladenschränke: ein- oder zweireihig, Schubladenhöhen frei (z. B. „2 x 75, 4 x 100, 1 x 150“), Aluminium-Griffleisten oder Etikettengriffe, Zentralverriegelung, auf Sockel oder fahrbar mit Gummimatte.
    - width – Breite; Millimeter (Zahl); Standard 717
    - depth – Tiefe; Millimeter (Zahl); Standard 725
    - height – Höhe; Millimeter (Zahl); Standard 800
    - columns – Schubladenreihen; Auswahl: "1" (einreihig), "2" (zweireihig); Standard "1"
    - drawers – Anzahl Schubladen; Zahl 1–24; Standard 4; nur wenn keine Höhen angegeben sind
    - drawerHeights – Schubladenhöhen; Text; Standard ""; z. B. „2 x 75, 4 x 100, 1 x 150“ (von oben nach unten aufsteigend)
    - bodyColor – Farbe Korpus; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - frontColor – Farbe Fronten; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - handle – Griff; Auswahl: "leiste" (Aluminium-Griffleiste (durchgehend)), "etikett" (Griff mit Etikettenfeld); Standard "leiste"
    - base – Unterbau; Auswahl: "sockel" (Sockel), "rollen" (Lenkrollen (fahrbar)); Standard "sockel"
    - top – Abdeckung; Auswahl: "blech" (Stahl), "gummimatte" (Stahlwanne mit Gummimatte), "multiplex" (Multiplexplatte Buche); Standard "blech"
    - lock – Zentralverriegelung; true/false; Standard true
    - nameplate – Typenschild; true/false; Standard true
    - exampleContents – Beispielinhalt (nicht im Lieferumfang); true/false; Standard false
  • "bench" – Kastenwerkbank: Kasten- und mobile Werkbänke: Arbeitsplatte (Multiplex, mit Stahlkante/-abdeckung, MDF) mit Aufkantung, Unterbau aus Türschränken, Schubladen und offenen Fächern, auf Stellfüßen oder Lenkrollen.
    - width – Breite; Millimeter (Zahl); Standard 2000
    - depth – Tiefe; Millimeter (Zahl); Standard 700
    - height – Höhe; Millimeter (Zahl); Standard 840
    - unitWidth – Breite Unterbau; Millimeter (Zahl); Standard 1840
    - layout – Aufteilung Unterbau; Text; Standard "T,T,T"; von links: T = Türschrank, ST = Schublade + Tür, S3 = 3 Schubladen, S9 = Schubladen 90/180/270, O = offenes Fach
    - top – Arbeitsplatte; Auswahl: "multiplex" (Buche-Multiplex), "stahlkante" (Multiplex mit Stahlkante), "stahlabdeckung" (Multiplex mit Stahlabdeckung), "mdf" (MDF); Standard "multiplex"
    - frameColor – Farbe Gestell/Korpus; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - frontColor – Farbe Fronten; RAL-Nummer als Text, z. B. "7035"; Standard "7035"
    - mobile – fahrbar (Lenkrollen); true/false; Standard false
    - exampleContents – Beispielinhalt (nicht im Lieferumfang); true/false; Standard false
  • "sheet" – Lochblech / Platte: Ebene Bleche mit Lochung (rund, quadratisch, Langloch) in versetzter oder gerader Teilung – z. B. für SCHÄFER Lochbleche.
    - width – Breite; Millimeter (Zahl); Standard 1000
    - length – Länge; Millimeter (Zahl); Standard 2000
    - thickness – Blechdicke (mm); Zahl 0.5–10; Standard 1.5
    - shape – Lochform; Auswahl: "rund" (Rundloch), "quadrat" (Quadratloch), "langloch" (Langloch); Standard "rund"
    - hole – Lochgröße (mm); Zahl 1–50; Standard 5
    - pitch – Teilung (mm); Zahl 2–100; Standard 8
    - pattern – Anordnung; Auswahl: "versetzt" (versetzt 60°), "gerade" (gerade); Standard "versetzt"
    - material – Werkstoff; Auswahl: "stahl" (Stahl (blank)), "verzinkt" (verzinkt), "edelstahl" (Edelstahl), "alu" (Aluminium); Standard "verzinkt"
    - margin – ungelochter Rand; Millimeter (Zahl); Standard 20

B) Eigenes 3D-Modell (GLB im Paket; bei produkt.json "file" ergänzen): { "type": "glb", "scale": 1, "upAxis": "y", "rotateX": 0, "rotateY": 0, "rotateZ": 0,
   "nodes": [{ "name": "Bauteilname im GLB", "showIf": [{ "c": "merkmal", "in": ["wert"] }] }],
   "materials": [{ "name": "Materialname im GLB", "colorFrom": "{farbe.ral}" }],
   "movements": [{ "id": "tuer-links", "label": "Tür links", "kind": "door" | "slide" | "height" | "custom", "name": "Bauteilname",
                   "type": "rotate" | "translate", "axis": "x" | "y" | "z", "from": 0, "to": 110, "pivot": [x, y, z] }] }
   upAxis: x, y, z, -x, -y oder -z (Standard y); erst Hochachse ausrichten, danach Drehungen um Welt-X, -Y, -Z in Grad.
   Bauteil- und Materialnamen exakt wie im GLB (Blender-Objektnamen); Drehpunkt in Millimetern; Drehung in Grad (max. 360).
C) Nur Bilder reichen für diesen Auftrag nicht. Fehlt ein nutzbares 3D-Modell, trage dies unter "blocker" ein.
   Bilder können eine 3D-Darstellung ergänzen: produkt.images: ["paket:bilder/produkt.png"].

RAL-Farben, die das 3D-Modell kennt: 1004 Goldgelb, 1021 Rapsgelb, 1023 Verkehrsgelb, 2004 Reinorange, 3000 Feuerrot, 3003 Rubinrot, 3020 Verkehrsrot, 5010 Enzianblau, 5012 Lichtblau, 5015 Himmelblau, 6011 Resedagrün, 6016 Türkisgrün, 6018 Gelbgrün, 6024 Verkehrsgrün, 7012 Basaltgrau, 7016 Anthrazitgrau, 7021 Schwarzgrau, 7024 Graphitgrau, 7035 Lichtgrau, 9003 Signalweiß, 9005 Tiefschwarz, 9006 Weißaluminium, 9007 Graualuminium, 9010 Reinweiß, 9016 Verkehrsweiß.

### Parametrische Originalmodelle – keine pauschale Verformung
Bereite das GLB in Metern vor, +Y oben, Front +Z, getrennte benannte Teile, keine negativen Skalen.
Statische Geometrie enthält keine CAD-Parametrik. Leite Bindungen nur aus meinen belegten Konstruktionsvorgaben ab.
Verwende "model.transforms" für lokale Bauteile, bevor Raster und Gelenke eingerichtet werden:
[{ "name": "Seitenwand_rechts", "position": ["({breite.mm} - 800) / 2", 0, 0] },
 { "name": "Boden", "scale": ["({breite.mm} - 40) / 760", 1, 1] }]
- "position": Versatz relativ zum Exportzustand in physischen mm entlang der lokalen Elternachsen.
- "scale": Faktoren relativ zur exportierten Bauteilskalierung, um den exportierten Objektursprung.
- "rotation": zusätzliche lokale XYZ-Drehung in Grad. Jedes Bauteil höchstens einmal transformieren.
- Statt "name" unterstützen transforms, repetitions und movements "ref": "node:0/1" aus dem Modellkontext.
  Referenzen bei fehlenden/doppelten Namen bevorzugen. Sichtbarkeit: "refs": ["node:0/1"].
  Bei Materialien ist "nodeRef" eine optionale Begrenzung auf eine Baugruppe; Materialnamen müssen eindeutig sein.
- Zahlen oder Rechnungen mit + - * / und Klammern, {merkmal} bzw. {merkmal.attribut}. Keine Skripte/Funktionen.
- Eltern vor Kindern. Bauteilursprünge beim Export bewusst setzen, Türursprung bevorzugt auf das Scharnier legen;
  dann movement.pivot [0,0,0]. Wandstärken, Griffe und Scharniere nicht zusammen mit dem gesamten Produkt strecken.
- "model.dimensions": { "width": "{breite.mm}", "height": 1800, "depth": 500 } skaliert das GESAMTMODELL;
  nur verwenden, wenn dies konstruktiv richtig ist. Bauteiltransformationen bevorzugen.
- "model.repetitions": [{ "name": "Fachboden", "count": "{anzahl}", "axis": "y", "step": 250 }].
  count enthält das Original (0 blendet aus), max.100; step in physischen mm entlang lokaler Elternachse.
- "model.animations": [{ "id": "oeffnen", "clip": "Open", "kind": "door", "label": "Türen" }]
  für tatsächlich exportierte Clips. Nicht denselben Knoten zugleich über Clip und movement animieren.
- Jede Farbe über eindeutig benanntes Material + "colorFrom" binden (RAL oder #RRGGBB).

### Bewegliche Baugruppen, Untergruppen und Buttons
Fasse gemeinsam bewegte Teile explizit unter "model.assemblies" zusammen. Die ursprünglichen CAD-Referenzen bleiben erhalten.
Beispiel (Referenzen zwingend an den echten Modellkontext anpassen):
"assemblies": [
  { "id": "tuer", "label": "Tür links", "refs": ["node:0/0", "node:0/1"], "originRef": "node:0/0" },
  { "id": "klinke", "label": "Klinke", "parent": "tuer", "refs": ["node:0/2"] }
]
Türblatt und Schloss liegen in tuer, die Klinke in deren Untergruppe. Eine Bewegung mit "assembly": "tuer"
bewegt alle drei Teile gemeinsam. Eine weitere mit "assembly": "klinke" bewegt nur die Klinke relativ zur Tür.
- Pro movement genau EIN Ziel: assembly ODER ref ODER name. Alle anderen Bewegungsfelder bleiben wie oben.
- "originRef" ist optional: ein vorhandener eindeutiger CAD-Knoten als Bezugspunkt mit dessen Ausrichtung.
  Bevorzugt den Scharnierknoten verwenden; der Bezug folgt dessen parametrischen Versätzen, movement.pivot meist [0,0,0].
  Ohne originRef liegen die Achsen am GLB-Dateiursprung; movement.pivot ist dann der Scharnierpunkt in physischen mm
  in diesem Dateikoordinatensystem, vor Ausrichtung und Maßanpassung. Bei CAD-Knotenzielen bleibt der Pivot lokal am Knoten.
  Der Bezugspunkt darf nicht vervielfältigt sein. Bauteile behalten beim Gruppieren ihre Ruhelage.
- refs enthalten nur vorhandene Bauteile derselben GLB-Datei; jedes Teil einmal zuordnen. Keine Kreise.
  Ein CAD-Elternteil und sein Kind gehören nur dann in verschiedene Gruppen, wenn diese über parent verschachtelt sind.
- "menu": false an einer Bewegung/Clip blendet die Unterfunktion im Animationsmenü aus; Buttons bleiben bedienbar.
  Normale Türbewegungen sichtbar lassen. Das Menü fasst die sichtbaren Funktionen nach oberster Baugruppe zusammen.
- Maximal 100 Baugruppen und 100 Buttons je GLB. Zusätzliche GLB-Dateien weiter über components/mount montieren;
  am Türbauteil montiertes Zubehör folgt dessen Bewegung. Die Montagefunktion nicht durch logische Gruppen ersetzen.
Buttons über "model.buttons" anlegen:
[{ "id": "tuerbutton", "label": "Tür links", "animation": "tuer-oeffnen", "assembly": "tuer" },
 { "id": "klinkenbutton", "label": "Klinke", "animation": "klinke-druecken", "assembly": "klinke",
   "position": [700, 900, 20] }]
- animation muss die ID einer vorhandenen movement- oder Clip-Zuordnung derselben GLB-Datei sein.
- Buttonziel: assembly ODER ref ODER name. Ohne position automatisch an der Vorderseite seiner lokalen Grenzen.
  Optional position [X,Y,Z] in physischen lokalen mm am Ziel; der Anker folgt allen Elternbewegungen und der Montage.
  Optional normal [X,Y,Z] als Richtungsvektor begrenzt die Anzeige auf die zugewandte Seite; ohne normal beidseitig.
- IDs bei späteren Änderungen beibehalten. Buttons dürfen nie auf entfernte Bewegungen oder Gruppen zeigen.
Gesamtanimationen über "model.combos", wenn EIN Button mehrere Bewegungen zugleich oder nacheinander ausführt:
[{ "id": "tuer-komplett", "label": "Tür", "kind": "door",
   "steps": [{ "animation": "tuer-oeffnen" }, { "animation": "schloss-drehen", "start": 0, "end": 40 }] }]
- Beispiel: Schloss liegt als Untergruppe in der Tür. Die Tür schwenkt mit Schloss, das Schloss dreht sich
  gleichzeitig zusätzlich um seine eigene Achse. Der Button zeigt dann auf "animation": "tuer-komplett".
- steps: 1 bis 20 vorhandene movement-/Clip-IDs derselben GLB-Datei, jede nur in EINER Gesamtanimation.
  start/end in Prozent der Gesamtdauer (Standard 0 und 100 = gleichzeitig); Schließen läuft rückwärts.
- Teilbewegungen einer Gesamtanimation erscheinen nicht mehr einzeln im Menü; die Gesamtanimation schon (menu:false blendet aus).
- id darf keine Bewegungs-/Clip-ID wiederholen. Button-label kurz als Gegenstand („Tür“), „öffnen/schließen“ ergänzt die Seite.

### Nur einen bestehenden Modellabschnitt ändern
Im Produkteditor "Gezielt mit KI ändern" öffnen. Der dortige Prompt enthält den aktuellen Abschnitt und Modellkontext.
Für solche Folgeaufträge nur die Hülle "konfigurator-modellabschnitt", version 1, produktId, modelId, modelSource,
section und data zurückgeben. Identitätsfelder unverändert lassen. data darf nur die dort benannten Felder enthalten.
Gelieferte Listen werden vollständig ersetzt; ausgelassene Felder bleiben erhalten. Animationen & Buttons:
movements, animations, combos, buttons; Baugruppen: assemblies; Oberflächen: materials; Geometrie: dimensions, transforms,
repetitions. Keine fremden Produktbereiche und kein ausführbares JavaScript einfügen. Referenzen gemeinsam prüfen.

### Mehrere GLB-Dateien und Varianten
- Varianten entweder über "nodes"/"showIf" oder als "components" mit eigenen GLBs:
  [{ "id": "tuer-glatt", "label": "Glatte Tür", "slot": "tuer", "when": [{ "c": "tuer", "in": ["glatt"] }],
     "model": { "type": "glb", "file": "modelle/tuer-glatt.glb" },
     "mount": { "parent": "base", "origin": "file", "targetNode": "Scharnieranker", "sourceNode": "Drehpunkt",
       "position": [0,0,0], "rotation": [0,0,0], "scale": 1 } }]
  parent kann base oder eine Komponenten-ID sein; max.40, keine verschachtelten components.
  slot-Varianten müssen sich durch Bedingungen ausschließen. Anker müssen eindeutig sein und dürfen nicht im Raster liegen.
  Ohne targetNode/sourceNode werden die Dateiursprünge montiert. mount.position/rotation sind feste Zahlen.
  Optionale "positionId" verknüpft eine Komponente mit einer aktiven Artikelposition.

### Verbindliche Übergabeprüfung
Mindestens Standard, kleinste/größte Maße, jede mechanische Variante, Raster 0/1/Maximum und Öffnen/Schließen prüfen.
In "prueffaelle" 2–100 vollständige gültige Auswahlen liefern. Protokolliere Messwerte/Ansichten und Grenzen im README.
Kontrolliere reale GLB-Knoten-/Materialnamen, Außenmaße, Einheiten, Scharnierlage und Materialzuordnung nach dem Export.
Geometrie-/Kollisionsprüfung ausdrücklich vom bloßen Bestehen der JSON-/Regelprüfung unterscheiden.
Können Originalteile nicht sinnvoll parametrisch verändert werden, liefere getrennte Varianten-GLBs mit Bedingungen.
Fehlende Konstruktionsangaben nicht erraten. SAP ist optional, die originalen Shop-/Herstellernummern ebenso erhalten.
"family" ist nur die bestehende Oberflächengruppe (betrieb/buero/blech), keine Herstellerbeschränkung.

### Vorlagen ("presets")
2–4 typische Konfigurationen (z. B. „Standard“, „Werkstatt“) mit vollständigen "values" (jede Merkmal-ID → Werte-ID bzw. Zahl).

## Vollständiges, gültiges Beispiel (verkürzt auf wenige Kombinationen)
```json
{
 "format": "konfigurator-produktpaket",
 "version": 1,
 "dateien": [],
 "blocker": [],
 "offeneFragen": [],
 "prueffaelle": [
  {
   "name": "Standard",
   "values": {
    "abteile": "3",
    "abteilbreite": "300",
    "unterbau": "sockel",
    "verschluss": "zylinder",
    "korpus": "7035",
    "tuer": "5010"
   }
  },
  {
   "name": "Alternative 1",
   "values": {
    "abteile": "3",
    "abteilbreite": "300",
    "unterbau": "sockel",
    "verschluss": "sicherheitsdrehriegel",
    "korpus": "7035",
    "tuer": "5010"
   }
  },
  {
   "name": "Alternative 2",
   "values": {
    "abteile": "4",
    "abteilbreite": "300",
    "unterbau": "sockel",
    "verschluss": "zylinder",
    "korpus": "7035",
    "tuer": "7035"
   }
  }
 ],
 "produkt": {
  "schema": 1,
  "id": "beispiel-kleiderspind",
  "name": "Kleiderspind (Beispiel)",
  "family": "betrieb",
  "category": "Spinde & Garderobe",
  "brand": "SCHÄFER Betriebseinrichtungen",
  "tagline": "Für Umkleide- und Sozialräume: 2–4 Abteile, 300 oder 400 mm breit, auf Sockel oder mit Sitzbank",
  "description": "Kleiderspinde aus einbrennlackiertem Stahlblech: durchgehende Türen mit Lüftungsfeldern oben und unten, je Abteil Hutboden und Kleiderstange mit 3 verschiebbaren Haken, auskehrbarer Boden. Verschluss mit Zylinderschloss oder (Sicherheits-)Drehriegel für Vorhängeschlösser (Bügel 5–7 mm). Korpus 1.700 mm, Tiefe 500 mm, 30 Jahre Garantie.",
  "facts": [
   {
    "label": "Abteile",
    "value": "2 / 3 / 4"
   },
   {
    "label": "Abteilbreite",
    "value": "300 / 400 mm"
   },
   {
    "label": "Höhe",
    "value": "1.800 (Sockel) / 2.120 mm (Sitzbank)"
   },
   {
    "label": "Türfarben",
    "value": "5"
   }
  ],
  "dataStatus": "shop",
  "sources": [
   {
    "title": "SCHÄFER Shop – Produktseiten (Preise netto zzgl. USt.)",
    "url": "https://www.schaefer-shop.de",
    "date": "2026-10-06"
   },
   {
    "title": "SCHÄFER Betriebseinrichtungen – Mediathek (Typenkataloge, Produktinformationen)",
    "url": "https://www.schaefer-betriebseinrichtungen.com/de/mediathek/",
    "date": "2026-10-06"
   }
  ],
  "images": [],
  "groups": [
   {
    "id": "masse",
    "name": "Abteile & Maße"
   },
   {
    "id": "unterbau",
    "name": "Unterbau"
   },
   {
    "id": "verschluss",
    "name": "Verschluss"
   },
   {
    "id": "farbe",
    "name": "Farben"
   }
  ],
  "characteristics": [
   {
    "id": "abteile",
    "name": "Anzahl Abteile",
    "group": "masse",
    "type": "choice",
    "display": "buttons",
    "default": "3",
    "values": [
     {
      "id": "2",
      "name": "2 Abteile",
      "code": "2A"
     },
     {
      "id": "3",
      "name": "3 Abteile",
      "code": "3A"
     },
     {
      "id": "4",
      "name": "4 Abteile",
      "code": "4A"
     }
    ]
   },
   {
    "id": "abteilbreite",
    "name": "Abteilbreite",
    "group": "masse",
    "type": "choice",
    "display": "buttons",
    "default": "300",
    "values": [
     {
      "id": "300",
      "name": "300 mm",
      "code": "300"
     },
     {
      "id": "400",
      "name": "400 mm",
      "code": "400"
     }
    ],
    "help": "Gesamtbreite = Abteile × Abteilbreite + 30 mm."
   },
   {
    "id": "unterbau",
    "name": "Unterbau",
    "group": "unterbau",
    "type": "choice",
    "display": "cards",
    "default": "sockel",
    "values": [
     {
      "id": "sockel",
      "name": "Sockel (H 100 mm)",
      "code": "SO",
      "description": "Gesamthöhe 1.800 mm."
     }
    ]
   },
   {
    "id": "verschluss",
    "name": "Verschluss",
    "group": "verschluss",
    "type": "choice",
    "display": "cards",
    "default": "zylinder",
    "values": [
     {
      "id": "zylinder",
      "name": "Zylinderschloss",
      "code": "ZY",
      "lock": "zylinder",
      "description": "Mit 2 Schlüsseln."
     },
     {
      "id": "sicherheitsdrehriegel",
      "name": "Sicherheits-Drehriegel",
      "code": "SD",
      "lock": "sicherheitsdrehriegel",
      "description": "Für Vorhängeschlösser mit 5–7 mm Bügel, besonders robust."
     }
    ]
   },
   {
    "id": "korpus",
    "name": "Farbe Korpus",
    "group": "farbe",
    "type": "choice",
    "display": "swatches",
    "default": "7035",
    "values": [
     {
      "id": "7035",
      "name": "Lichtgrau RAL 7035",
      "code": "K7035"
     },
     {
      "id": "9006",
      "name": "Weißaluminium RAL 9006",
      "code": "K9006"
     }
    ]
   },
   {
    "id": "tuer",
    "name": "Farbe Türen",
    "group": "farbe",
    "type": "choice",
    "display": "swatches",
    "default": "5010",
    "values": [
     {
      "id": "7035",
      "name": "Lichtgrau RAL 7035",
      "code": "T7035"
     },
     {
      "id": "5010",
      "name": "Enzianblau RAL 5010",
      "code": "T5010"
     }
    ]
   }
  ],
  "rules": [
   {
    "message": "Vier Abteile gibt es mit 300 mm Abteilbreite.",
    "when": [
     {
      "c": "abteile",
      "in": [
       "4"
      ]
     }
    ],
    "then": {
     "c": "abteilbreite",
     "only": [
      "300"
     ]
    }
   }
  ],
  "positions": [
   {
    "id": "spind",
    "role": "main",
    "name": "Kleiderspind",
    "group": "Spind",
    "qty": 1,
    "keys": [
     "abteile",
     "abteilbreite",
     "unterbau",
     "verschluss",
     "korpus",
     "tuer"
    ],
    "rows": [
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130609",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/enzianblau",
      "price": 409,
      "weight": 35
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "130612",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/lichtgrau",
      "price": 409,
      "weight": 35
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130621",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, enzianblau",
      "price": 549,
      "weight": 51
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "130624",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau",
      "price": 549,
      "weight": 51
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130645",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 400 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/enzianblau",
      "price": 449,
      "weight": 37
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "130648",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 400 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/lichtgrau",
      "price": 449,
      "weight": 37
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "130654",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 400 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/rubinrot",
      "price": 629,
      "weight": 58.5
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "sicherheitsdrehriegel",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130657",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 400 mm Abteilbreite, Sicherheitsdrehriegelverschluss, lichtgrau/enzianblau",
      "price": 629,
      "weight": 58.5
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "137033",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Zylinderschloss, lichtgrau/enzianblau",
      "price": 419,
      "weight": 35
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "137044",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Zylinderschloss, enzianblau",
      "price": 549,
      "weight": 51
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "137047",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 300 mm Abteilbreite, Zylinderschloss, lichtgrau",
      "price": 549,
      "weight": 51
     },
     {
      "v": {
       "abteile": "4",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "137056",
      "text": "Kleiderspind mit Sockel, 4 Abteile, 300 mm Abteilbreite, Zylinderschloss, enzianblau",
      "price": 729,
      "weight": 64.5
     },
     {
      "v": {
       "abteile": "4",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "137059",
      "text": "Kleiderspind mit Sockel, 4 Abteile, 300 mm Abteilbreite, Zylinderschloss, lichtgrau",
      "price": 729,
      "weight": 64.5
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "137068",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 400 mm Abteilbreite, Zylinderschloss, lichtgrau/enzianblau",
      "price": 459,
      "weight": 37
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "137071",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 400 mm Abteilbreite, Zylinderschloss, lichtgrau/lichtgrau",
      "price": 459,
      "weight": 37
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "137079",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 400 mm Abteilbreite, Zylinderschloss, lichtgrau/enzianblau",
      "price": 679,
      "weight": 58.5
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "400",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "137082",
      "text": "Kleiderspind mit Sockel, 3 Abteile, 400 mm Abteilbreite, Zylinderschloss, lichtgrau/lichtgrau",
      "price": 679,
      "weight": 58.5
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "7035",
       "tuer": "7035"
      },
      "sap": "",
      "shop": "137428",
      "text": "Kleiderspind mit Sockel, 2 Abteile, 300 mm Abteilbreite, Zylinderschloss, lichtgrau/lichtgrau",
      "price": 419,
      "weight": 35
     },
     {
      "v": {
       "abteile": "2",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "9006",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130777",
      "text": "Kleiderspind mit Sockel, 2 Abteile, Zylinderschloss, weißaluminium/enzianblau",
      "price": 399,
      "weight": 35
     },
     {
      "v": {
       "abteile": "3",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "9006",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130783",
      "text": "Kleiderspind mit Sockel, 3 Abteile, Zylinderschloss, hellsilber/enzianblau",
      "price": 559,
      "weight": 51
     },
     {
      "v": {
       "abteile": "4",
       "abteilbreite": "300",
       "unterbau": "sockel",
       "verschluss": "zylinder",
       "korpus": "9006",
       "tuer": "5010"
      },
      "sap": "",
      "shop": "130789",
      "text": "Kleiderspind mit Sockel, 4 Abteile, Zylinderschloss, weißaluminium/enzianblau",
      "price": 729,
      "weight": 64.5
     }
    ],
    "restrict": true
   }
  ],
  "pricing": {
   "currency": "EUR",
   "vat": 0.19,
   "source": "SCHÄFER Shop netto, Stand 06.10.2026"
  },
  "numbering": {
   "prefix": "KS"
  },
  "model": {
   "type": "builder",
   "builder": "locker",
   "params": {
    "compartments": "{abteile}",
    "compWidth": "{abteilbreite}",
    "tiers": "1",
    "height": 1700,
    "depth": 500,
    "base": "{unterbau}",
    "doorStyle": "schlitze",
    "lock": "{verschluss.lock}",
    "bodyColor": "{korpus}",
    "doorColor": "{tuer}",
    "baseColor": "9005",
    "nameplate": true
   }
  },
  "presets": [
   {
    "id": "breit",
    "name": "Breite Abteile",
    "description": "3 Abteile à 400 mm, Sockel, Sicherheits-Drehriegel.",
    "values": {
     "abteile": "3",
     "abteilbreite": "400",
     "unterbau": "sockel",
     "verschluss": "sicherheitsdrehriegel",
     "korpus": "7035",
     "tuer": "7035"
    }
   }
  ]
 }
}
```

## Selbstprüfung vor der Ausgabe
- Jede Regel hat "message"; jede Werte-ID in "when"/"then"/"rows"/"presets" existiert beim Merkmal.
- Die Standardwerte aller Merkmale ergeben zusammen eine Zeile der Hauptartikel-Tabelle.
- Jede erlaubte Kombination hat eine Hauptartikel-Zeile (sonst eine Regel, die sie verbietet).
- Alle 3D-Parameter ergeben für jede Auswahl gültige Werte. Keine erfundenen Nummern oder Preise.
