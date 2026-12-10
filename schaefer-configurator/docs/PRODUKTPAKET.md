# Produktordner – so entsteht ein neues Produkt

```
mein-schrank/
├─ produkt.json      was wählbar ist: Merkmale, Werte, Regeln, Nummern, Fotos der Startseite
├─ aufbau.js         wie daraus das 3D-Modell entsteht
├─ modelle/*.glb     3D-Modelle
└─ bilder/*.webp     Fotos (Startseite, Auswahl)
```

Erlaubt: `.json .js .css .md .txt .glb .webp .png .jpg`. Namen ohne Leerzeichen und Umlaute. Höchstens 150 MB je Datei, 400 MB gesamt. Vorlagen: `beispiele/materialschrank` (ein CAD-Modell, einfach), `produkte/kl26` (viele Teile, eigene Schritte).

## 1. produkt.json

```jsonc
{
  "format": 1,
  "id": "mein-schrank",            // fest, ändert sich nie
  "adresse": "mein-schrank",       // configurator…/mein-schrank
  "name": "Materialschrank MS10",
  "category": "Werkstattschränke", "tagline": "Eine kurze Zeile für die Startseite",
  "start": { "breite": "1000" },   // Ausführung beim Öffnen
  "startseite": [                  // wechseln sich auf der Startseite ab; Klick öffnet genau diese Ausführung
    { "bild": "bilder/a.webp", "text": "Türen in Enzianblau", "werte": { "tuerfarbe": "5010" } }
  ],
  "groups": [{ "id": "masse", "name": "Größe" }],           // je Gruppe ein Schritt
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
| `k.lack(ral)`, `k.holz('buche')`, `k.lochblech(ral, {…})`, `k.kunststoff('#333')`, `k.stahl`, `k.schwarz`, `k.gummi`, `k.glas` | Werkstoffe |
| `b.teil(modell, name, { x, y, z, dreh, spiegeln, farben, strecken, in })` | Teil einsetzen; `farben` ordnet Werkstoffnamen des GLB zu (`'*'` = alle übrigen); ohne Namen das ganze Modell |
| `strecken: [{ achse: 'x', ebene: 0, um: 200 }]` | länger ohne Verzerren: alles jenseits der Ebene rückt um `um` mm. Ebene in einen glatten Bereich legen, nie durch Griffe oder Löcher |
| `b.kasten(werkstoff, x0, x1, y0, y1, z0, z1, { radius, name, in })` | einfaches Blech oder Profil ohne Modell |
| `b.gruppe(name, x, y, z, { in })` | Teile zusammenfassen; Nullpunkt = Drehpunkt |
| `b.tuer(gruppe, { id, name, winkel, achse })` | Tür: `winkel` positiv = Anschlag links, negativ = rechts |
| `b.auszug(gruppe, { id, name, weg })` | Schublade |
| `b.fertig({ masse: { breite, hoehe, tiefe }, ansichten })` | abschließen; ohne `masse` wird gemessen |

`werte` enthält alle gewählten Merkmale als Text. Weitere Möglichkeiten (Titel, eigene Bemaßung, eigene Schritte, Beispielbestückung, Piktogramme) stehen oben in `app/konfigurator/produkt.js`.

Verweise sind nur auf eigene Dateien (`./…`), `three`, `three/addons/…`, `konfigurator/kit` und `konfigurator/farben` möglich. Kein Netzwerk, kein Browser-Speicher.

## 3. Prüfen und hochladen

```bash
npm run paket -- modell ~/Downloads/schrank.glb
```

```bash
npm run paket -- pruefen pfad/zum/ordner
```

Im Admin-Bereich den Ordner auf „Produkte“ ziehen → Entwurf ansehen → veröffentlichen. Für Änderungen genügt es, `produkt.json` und die geänderten Dateien hochzuladen; der Rest kommt aus der letzten Version. Jede ältere Version lässt sich wieder veröffentlichen.
