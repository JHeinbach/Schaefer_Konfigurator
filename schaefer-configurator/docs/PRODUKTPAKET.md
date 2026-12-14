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

- **Farben:** Sind alle Werte-IDs eines Merkmals RAL-Nummern aus `gemeinsam/farben.js`, erscheint es als Farbfelder.
- **Zahlen:** `{ "id": "boeden", "name": "Geräteböden", "group": "innen", "type": "quantity", "min": 0, "max": 6, "step": 1, "default": 2, "unit": "Stück" }`. Grenzen je Auswahl: Regel mit `then: { "c": "boeden", "max": 4 }`. Auch für Maße in mm.
- **Freier Text:** `"type": "text"`, dazu `maxLength`, `placeholder`; mit `"affectsNumber": true` gehört er zum Code.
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

### Damit sich Teile später einzeln austauschen lassen

Im Admin-Bereich unter „Verwalten“ → „Bauteile“ lässt sich jedes Teil eines GLB herunterladen, bearbeiten und wieder einsetzen (Abschnitt 4). Das klappt ohne Eingriff in den Code, wenn das Paket so gebaut ist:

- **Ein Teil, ein benannter Knoten.** Tür, Fuß, Sockel und Griff getrennt, mit sprechenden Namen. Teile, die niemand sieht, gehören nicht in die Datei.
- **Form ins GLB, nicht in `aufbau.js`.** Was in `aufbau.js` aus Kästen entsteht, erscheint nicht unter „Bauteile“.
- **Nullpunkt = Befestigungspunkt** (Scharnierkante, Korpusecke). Dort wird ein neues Teil angelegt, auch wenn es kleiner oder größer ist.
- **Werkstoffe beim Namen nennen** („Lack“, „Kunststoff“). Über den Namen greift die Farbwahl auch beim neuen Teil.
- **Maße aus dem Teil lesen**, zum Beispiel mit `modell.umriss('Fuss')`, statt sie im Code zu wiederholen. Wer die Außenmaße als Eigenschaft (`extras`) `min` und `max` am Knoten speichert: Sie ziehen beim Austausch mit. Alle anderen Eigenschaften bleiben unverändert.

Verweise sind nur auf eigene Dateien (`./…`), `three`, `three/addons/…`, `konfigurator/kit` und `konfigurator/farben` möglich. Kein Netzwerk, kein Browser-Speicher.

## 3. Prüfen und hochladen

```bash
npm run paket -- modell ~/Downloads/schrank.glb
```

```bash
npm run paket -- pruefen pfad/zum/ordner
```

Weitere Befehle: `neu <ordner>` (Gerüst aus `beispiele/materialschrank`), `verkleinern <ein.glb> <aus.glb>` (Modell fürs Web, ab etwa 12 MB), `packen <ordner>` (prüfen und als ZIP neben den Ordner legen).

Im Admin-Bereich den Ordner auf „Produkte“ ziehen → Entwurf ansehen → veröffentlichen. Für Änderungen genügt es, `produkt.json` und die geänderten Dateien hochzuladen; der Rest kommt aus der letzten Version. Jede ältere Version lässt sich wieder veröffentlichen.

## 4. Ein einzelnes 3D-Teil ändern

1. Admin-Bereich → Produkte → „Verwalten“ → „Bauteile“. Links stehen alle Teile, rechts die 3D-Ansicht.
2. Teil wählen, „Teil herunterladen“. Die GLB enthält nur dieses Teil in seiner echten Lage und Größe.
3. In Blender oder einem anderen Programm ändern und als GLB (glTF Binary) exportieren. Name und Nullpunkt am besten lassen.
4. Dieselbe Ansicht: „Geändertes Teil hochladen“ oder die Datei auf das 3D-Bild ziehen. „Bisher“ und „Neu“ zeigen den Unterschied.
5. „Als Entwurf speichern und ansehen“, danach wie gewohnt veröffentlichen. Die alte Version bleibt erhalten.

**Was sich ändert:** nur die Form dieses Teils. Name, Eigenschaften (Scharnierseite, Schlosslage …), Regeln und alle anderen Teile bleiben gleich. Enthält die Datei mehrere Teile, zählt nur das gleichnamige. Ein ungefragt mitgeliefertes neues Dach wird nicht übernommen.

**Was der Konfigurator selbst anpasst** (und was sich umstellen lässt): Millimeter und Zentimeter rechnet er um. Teile in völlig anderem Maßstab bringt er auf die bisherige Höhe und an die bisherige Stelle. Oberflächen ordnet er nach ihrem Namen zu.

**Grenzen:** Wird ein Teil im Konfigurator gestreckt, etwa ein Boden für breitere Abteile, dürfen in der Streckzone keine Löcher oder Kanten liegen. Ändern sich Außenmaße deutlich, im Entwurf prüfen, ob die Nachbarteile noch passen.
