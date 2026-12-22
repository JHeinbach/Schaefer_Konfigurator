# Produktordner – so entsteht ein neues Produkt

```
mein-schrank/
├─ produkt.json      was wählbar ist: Merkmale, Werte, Regeln, Nummern, Fotos der Startseite
├─ aufbau.js         wie daraus das 3D-Modell entsteht
├─ modelle/*.glb     3D-Modelle
└─ bilder/*.webp     Fotos (Startseite, Auswahl)
```

Erlaubt: `.json .js .css .md .txt .glb .webp .png .jpg .jpeg`. Namen ohne Leerzeichen und Umlaute. Höchstens 300 Dateien, 150 MB je Datei, 400 MB gesamt.

| Vorlage | Zeigt |
|---|---|
| `beispiele/materialschrank` | Schrank aus einem CAD-Modell, Breiten durch Strecken |
| `beispiele/arbeitstisch` | Tisch: Höhenverstellung, Holzplatte, Stückzahl, Detailansicht |
| `beispiele/rollcontainer` | Schubladenschrank: Auszüge, Rollen, freier Text |
| `beispiele/serverschrank` | IT-Technik: eigener Raum, Rückseite, Lochblech, Einbauten hinter der Tür |
| `produkte/kl26` | viele CAD-Teile, eigene Schritte, Zubehör |

## 1. produkt.json

```jsonc
{
  "format": 1,
  "id": "mein-schrank",            // fest, ändert sich nie
  "adresse": "mein-schrank",       // configurator…/mein-schrank
  "name": "Materialschrank MS10",
  "bereich": "betrieb",             // Geschäftsbereich: betrieb, it … (Admin → Team & Einstellungen); bestimmt Kontakt und Empfänger
  "category": "Werkstattschränke", "tagline": "Eine kurze Zeile für die Startseite",
  "start": { "breite": "1000" },   // Ausführung beim Öffnen
  "startseite": [                  // wechseln sich auf der Startseite ab; Klick öffnet genau diese Ausführung
    { "bild": "bilder/a.webp", "text": "Türen in Enzianblau", "werte": { "tuerfarbe": "5010" } }
  ],
  "umgebung": "werkstatt",         // bevorzugter Raum für Galeriebilder (umkleide, werkstatt, buero, beton oder ein eigener); geöffnet wird im Studio, außer der Besucher hatte zuletzt einen Raum gewählt
  "groups": [{ "id": "masse", "name": "Größe" }],           // je Gruppe ein Schritt; "ansicht": "open" öffnet dabei die Türen
  "characteristics": [{
    "id": "breite", "name": "Breite", "group": "masse", "default": "1000", "hilfe": "Text in der Vorschaublase",
    "values": [{ "id": "1000", "name": "1000 mm", "code": "100", "zusatz": "kleine Zeile", "hilfe": "…", "bild": "bilder/b.webp" }]
  }],
  "rules": [{ "when": [{ "c": "breite", "in": ["1200"] }], "then": { "c": "boeden", "not": ["2"] }, "message": "Begründung für Kunden (Pflicht)" }],
  "numbering": { "prefix": "MS", "typeKey": "MS {breite.code} T{tuerfarbe.code}" },
  "positions": [ … ]               // freiwillig: Artikeltabelle mit SAP-Nummern
}
```

- **Vorgaben:** `"vorgaben": { "vorn": "glas", "sockel": "100-luft" }` an einem Wert setzt beim Wählen andere Merkmale mit (z. B. die übliche Ausstattung einer Schrankart). Danach bleibt alles frei änderbar; Regeln gehen vor.
- **Farben:** Sind alle Werte-IDs eines Merkmals RAL-Nummern aus `gemeinsam/farben.js`, erscheint es als Farbfelder.
- **Zahlen:** `{ "id": "boeden", "name": "Geräteböden", "group": "innen", "type": "quantity", "min": 0, "max": 6, "step": 1, "default": 2, "unit": "Stück" }`. Grenzen je Auswahl: Regel mit `then: { "c": "boeden", "max": 4 }`. Auch für Maße in mm.
- **Freier Text:** `"type": "text"`, dazu `maxLength`, `placeholder`; mit `"affectsNumber": true` gehört er zum Code. `"internal": true` blendet ein Merkmal überall aus; ein eigener Schritt setzt es dann mit `k.waehlen({ merkmal: wert })`.
- **Nur manchmal sichtbar:** `"showIf": [{ "c": "front", "notIn": ["offen"] }]`, dazu `neutral` (Wert, solange ausgeblendet). Ein Schritt ohne sichtbare Merkmale entfällt.
- **Reihenfolge:** Wichtiges zuerst. Ein Schritt richtet sich nach allen früheren, nie umgekehrt.
- **Räume:** `umgebungen` schränkt die Auswahl ein. Eigene: `"raeume": [{ "id": "rechenzentrum", "name": "Rechenzentrum", "datei": "modelle/raum.glb", "farbe": "#C9CED3" }]`. Das Modell ist in Metern, Boden bei y = 0, Rückwand bei z = −0,3; Möbel in Gruppen `links` und `rechts` rücken mit der Produktbreite.
- **Startseite:** Ab fünf Produkten aus zwei Kategorien (`category`) erscheint dort eine Auswahl nach Kategorie.
- **Regeln** (`then`): `only: [...]`, `not: [...]`, `set: "wert"`. Was ein `set` fest vorgibt, wird ausgeblendet.
- **Artikeltabelle:** `{ "id": "grundartikel", "role": "main", "name": "…", "qty": 1, "keys": ["breite"], "rows": [{ "v": { "breite": "1000" }, "sap": "B84…", "price": null }] }`. Ohne Angabe gilt „auf Anfrage“ ohne Nummer.
- **Nichts erfinden:** Maße, Farben, Varianten und Nummern nur aus Unterlagen oder auf ausdrückliche Ansage.

## 2. aufbau.js

```js
export default function (k) {
  return {
    laden: () => k.modell('modelle/schrank.glb', { massstab: 0.001, oben: 'z' }),
    aufbauen(modell, werte) {
      const b = k.bau();
      b.teil(modell, 'Korpus', { farben: { Lack: k.lack(werte.farbe) } });
      return b.fertig();
    },
  };
}
```

Maße in **Millimetern**. Nullpunkt: Mitte des Produkts auf dem Boden, x nach rechts, y nach oben, **z nach vorn**.

| Werkzeug | Wirkung |
|---|---|
| `k.modell(datei, { massstab, oben, drehen })` | GLB laden. `massstab: 0.001`, wenn die Datei in mm ist; `oben: 'z'` bei CAD-Achsen; `drehen`: Grad um die Hochachse, falls die Front nicht nach vorn zeigt. Danach gelten die Achsen oben. `modell.umriss('Teil')` liefert die Lage in mm |
| `k.daten(datei)` | JSON-Datei aus dem Paket laden, z. B. `bau/koerper/griff.json`. Nur Pfade innerhalb des Pakets. |
| `k.lack(ral)`, `k.holz('buche')`, `k.lochblech(ral, {…})`, `k.kunststoff('#333')`, `k.stahl`, `k.verzinkt`, `k.alu`, `k.edelstahl`, `k.chrom`, `k.schwarz`, `k.gummi`, `k.glas` | Werkstoffe |
| `b.teil(modell, name, { x, y, z, dreh, spiegeln, farben, strecken, in })` | Teil einsetzen; `farben` ordnet Werkstoffnamen des GLB zu (`'*'` = alle übrigen); ohne Namen das ganze Modell |
| `strecken: [{ achse: 'x', ebene: 0, um: 200 }]` | länger ohne Verzerren: alles jenseits der Ebene rückt um `um` mm. Ebene in einen glatten Bereich legen, nie durch Griffe oder Löcher |
| `b.kasten(werkstoff, x0, x1, y0, y1, z0, z1, { radius, name, in })` | einfaches Blech oder Profil ohne Modell |
| `b.zylinder(werkstoff, radius, laenge, x, y, z, { achse, in })` | Rohr, Rolle, Fuß, Knopf; x, y, z = Mitte |
| `b.lochfeld(ral, breite, hoehe, x, y, z, { loch, teilung, form, versetzt, dreh, in })` | gelochte Fläche, Löcher im Maßstab |
| `b.gruppe(name, x, y, z, { in })` | Teile zusammenfassen; Nullpunkt = Drehpunkt |
| `b.tuer(gruppe, { id, name, winkel, achse })` | Tür: `winkel` positiv = Anschlag links, negativ = rechts |
| `b.auszug(gruppe, { id, name, weg, hinter })` | Schublade; `hinter: ['tuer1']`: fährt nur aus, wenn diese Türen offen sind |
| `b.hub(gruppe, { name, weg })` | Höhenverstellung |
| `b.fertig({ masse: { breite, hoehe, tiefe }, ansichten })` | abschließen; ohne `masse` wird gemessen. `ansichten: [{ id, name, richtung: [x, y, z], offen, ziel: [x, y, z], groesse }]` ergänzt Blickwinkel, z. B. die Rückseite oder ein Detail |

`werte` enthält alle gewählten Merkmale als Text (Zahlenmerkmale als Zahl). Weitere Möglichkeiten (Titel, eigene Bemaßung, eigene Schritte, Beispielbestückung, Piktogramme) stehen oben in `app/konfigurator/produkt.js`.

Verweise sind nur auf eigene Dateien (`./…`), `three`, `three/addons/…`, `konfigurator/kit` und `konfigurator/farben` möglich. Kein Netzwerk, kein Browser-Speicher, keine Navigation: Die Prüfung beim Hochladen lehnt Code mit `fetch`, `XMLHttpRequest`, `localStorage`, `sessionStorage`, `cookie`, `location`, `eval`, `import()` und ähnlichen Namen ab.

## 3. Prüfen und hochladen

```bash
npm run paket -- modell ~/Downloads/schrank.glb
```

```bash
npm run paket -- pruefen pfad/zum/ordner
```

Weitere Befehle: `neu <ordner>` (Gerüst aus `beispiele/materialschrank`), `verkleinern <ein.glb> <aus.glb>` (Modell fürs Web, ab etwa 12 MB), `packen <ordner>` (prüfen und als ZIP neben den Ordner legen).

Im Admin-Bereich den Ordner auf „Produkte“ ziehen → Entwurf ansehen → veröffentlichen. Für Änderungen genügt es, `produkt.json` und die geänderten Dateien hochzuladen; der Rest kommt aus der letzten Version. Jede ältere Version lässt sich wieder veröffentlichen.

## Ein Teil im Adminbereich ändern

1. Öffne unter **Produkte → Teile & Dateien** die neueste Version. Suche unter **3D-Teile** nach dem Namen des Bauteils oder öffne **Gesamtes Modell** und klicke doppelt auf das Teil.
2. Lade das Teil als GLB herunter. Der Export enthält den ausgewählten Knoten und dessen Unterteile in lokalen Koordinaten. Behalte beim Bearbeiten Einheit, Ursprung, Ausrichtung und Materialnamen bei. Bei einzelnen Netzen kannst du Größe und Versatz auch direkt im Editor ändern.
3. Über **Dateien hinzufügen** kannst du mehrere Alternativen für dasselbe Teil wählen. Prüfe jede Variante in der Vorschau. Die Maße beziehen sich auf die GLB vor der Montage und vor einer möglichen Streckung durch den Konfigurator.
4. Wähle eine Variante aus und klicke auf **Entwurf speichern**. Die Auswahl wird unter dem bisherigen Pfad eingesetzt. Das Original und die weiteren Varianten stehen nach dem erneuten Öffnen zur Auswahl. Du kannst direkt mit dem nächsten Teil fortfahren.
5. Öffne den gespeicherten Stand über **V… ansehen**. Prüfe am vollständigen Produkt unter anderem Breiten, Farben, Spaltmaße und bewegliche Teile. Erst **Veröffentlichen** auf der Produktübersicht ändert die Kundensicht. Unter **Verwalten** kannst du frühere Versionen als ZIP herunterladen oder wieder veröffentlichen.

**Was beim Austausch erhalten bleibt**

Der Editor ersetzt die Geometrie im bestehenden Knoten. Namen, Drehpunkte, hinterlegte Zusatzdaten, die anderen Teile sowie Produktregeln und Aufbaucode bleiben erhalten. Bei mehreren Netzen müssen die Namen eindeutig zugeordnet werden können. Eine einzelne Materialrolle übernimmt der Editor automatisch. Für mehrere Rollen müssen die Namen passen. Die Prüfung kann die mechanische Passung und beliebige Berechnungen in einem eigenen Produktaufbau nicht garantieren.

Pro Vorgang sind bis zu 30 neue Varianten mit zusammen höchstens 400 MB und bis zu 150 MB je Datei möglich. Je Teil können bis zu 60 Varianten vorliegen. Bilder lassen sich im selben Dateiformat austauschen. Unter **Code** können Änderungen die Regeln selbst verändern.

Die Produkt-ZIP enthält die im jeweiligen Stand eingesetzten Dateien. Die übrigen Varianten gehören zum Versionsverlauf in der Datenbank und zur Dateiablage. Bei einem neuen Paket-Upload werden Varianten für unveränderte Dateien übernommen. Für einen grundlegend anderen Aufbau, verformbare Netze, neue Animationen oder ausschließlich per Code erzeugte Geometrie bearbeite den Produktordner.

## Regeln im Admin-Bereich bearbeiten

Öffne **Produkte → Konfiguration**. Du bearbeitest immer die neueste Version. Unter **Regeln** kannst du bestehende Regeln aufklappen, ändern, deaktivieren oder löschen. Über **+ Regel hinzufügen** legst du eine neue an.

- **Wenn** verbindet mehrere Bedingungen mit „und“. Mehrere Werte in derselben Auswahl bedeuten „einer davon“. Ohne Bedingung gilt die Regel immer.
- **Dann** erlaubt oder sperrt Werte, legt einen Wert fest, blendet ein Merkmal aus oder begrenzt eine Zahl. Über **+ Wirkung** lassen sich mehrere Vorgaben kombinieren. Die Begründung erklärt die Änderung im Konfigurator.
- **Merkmale & Start** enthält Schrittfolge, Namen, Hilfetexte, Standardwerte, Sichtbarkeit und die Ausführungen für Startseite und Konfigurator. Wenn ein Startbild nach einer Regeländerung nicht mehr zur hinterlegten Auswahl passt, überprüfe das betreffende Beispiel und das Bild.
- **Auswahl testen** wertet die aktuellen Eingaben im Dialog aus. Die Testauswahl bleibt lokal. Nach **Entwurf speichern** kannst du den fertigen 3D-Aufbau über **Entwurf ansehen** prüfen. Erst **Veröffentlichen** schaltet die Version für Kunden frei.

### Teileregeln für den 3D-Aufbau

Wähle unter **Teile & Dateien** ein 3D-Teil und öffne **Teileregeln bearbeiten**. Die Liste enthält auch Regeln für das gesamte Modell und übergeordnete Baugruppen. Über **Konfiguration → Teileregeln** erreichst du alle Regeln des Produkts. Die Einzelvorschau zeigt die GLB vor der Montage. Die Regeln wirken nach der Montage im Konfigurator und in der Vorschaublase.

Mit **+ Regel hinzufügen** kannst du mehrere Bauteile ankreuzen. Die Suche behält bereits gesetzte Häkchen bei. Mit **Nur Auswahl** prüfst du alle markierten Teile. Klicke auf **Übernehmen** und lege die gemeinsamen Bedingungen und Änderungen fest. So kannst du etwa beide Stangenhalter und den Haken mit einer einzigen Regel in RAL 9005 färben.

Die Regel erscheint beim Filtern nach jedem betroffenen Teil. Über **Auswahl ändern** kannst du auch bei einer bestehenden Regel Teile hinzufügen oder entfernen. Änderungen gelten für die gesamte Auswahl.

Eine Regel kann für alle Ausführungen oder abhängig von Merkmalen gelten. Die folgenden Felder in `produkt.json` zeigen ein Beispiel für den Materialschrank. Wähle die Knotennummer immer aus dem jeweiligen Modell.

```json
"teilregeln": [{
  "pfad": "modelle/schrank.glb", "nr": 1, "name": "Fachboden",
  "when": [{ "c": "breite", "in": ["1200"] }],
  "skalierung": [100, 100, 95],
  "versatz": [0, 10, 0],
  "drehung": [0, 0, 0],
  "oberflaeche": { "merkmal": "korpusfarbe" }
}, {
  "ziele": [
    { "pfad": "modelle/schrank.glb", "nr": 2, "name": "Tuer_links" },
    { "pfad": "modelle/schrank.glb", "nr": 3, "name": "Tuer_rechts" }
  ],
  "oberflaeche": { "wert": "9005", "material": "Lack_Tuer" }
}]
```

- Pfad und GLB-Knotennummer identifizieren das Teil. Der Name dient zur Gegenprüfung. `nr: null` erfasst alle eingebauten Teile der Datei. `enabled: false` schaltet die Regel aus.
- Für mehrere Teile stehen die Verweise in `ziele`. Sie können aus verschiedenen Modelldateien stammen. Ist auch eine übergeordnete Baugruppe ausgewählt, wirkt die Regel über die Baugruppe nur einmal. Ein Materialfilter muss zu allen ausgewählten Teilen passen.
- Die drei Zahlen stehen für X, Y, Z in den lokalen Achsen am Einbauort. Prozentwerte skalieren um die Mitte, Gradwerte drehen um die Mitte, der Versatz verschiebt in Millimetern. Das gilt bei wiederholten Teilen für jede Instanz. Passende Regeln wirken in Listenreihenfolge.
- Als Oberfläche kannst du eine Farbe oder Holztextur (`wert`, etwa `"5010"`, `"#005A92"` oder `"eiche"`), ein Farbmerkmal (`merkmal`) oder ein Texturbild aus dem Produktpaket (`bild`) wählen. Optional beschränkt `material` die Oberfläche auf eine Materialrolle der GLB. Spätere Oberflächen überschreiben frühere auf den betroffenen Flächen.
- Der Aufbaucode liefert die Grundgeometrie. Eigene Pakete sollten beim Kopieren und Strecken von GLB-Netzen die Herkunft in `geometry.userData` erhalten. Frei programmierte Berechnungen und rein per Code erzeugte Teile bleiben unter **Teile & Dateien → Code** bearbeitbar. Die 3D-Regeln verändern weder Artikelnummern noch Katalogmaße. Prüfe Passung und bewegliche Teile vor der Freigabe.
