---
name: neues-produkt
description: Aus einem 3D-Modell (GLB, STEP, STL, OBJ) oder Katalogunterlagen und kurzen Wünschen einen fertigen Produktordner für den SCHÄFER Konfigurator bauen (Schränke, Tische, Container, IT-Technik), der im Admin-Bereich hochgeladen wird. Verwenden bei „neues Produkt“, „mach daraus einen Konfigurator“, „Produktordner“, „Produktpaket“, Änderungen an einem Produktordner.
---

# Neues Produkt aus einem 3D-Modell

Ziel: ein Ordner, der sich ohne weitere Schritte im Admin-Bereich hochladen lässt. Am Programm (`server/`, `app/`, `gemeinsam/`) wird dafür **nichts** geändert. Alle Befehle im Ordner `schaefer-configurator/`.

1. `docs/PRODUKTPAKET.md` lesen und die nächstliegende Vorlage unter `beispiele/` ansehen (Schrank, Tisch, Rollcontainer, Serverschrank). Ohne 3D-Modell entsteht das Produkt maßgenau aus Kästen und Zylindern nach Fotos und Katalog.
2. **Modell verstehen:** kein GLB → zuerst umwandeln (z. B. mit Blender; Teilenamen erhalten). Dann `npm run paket -- modell <datei>`: Einheit, Hochachse, Front, Teile, Werkstoffe. Über 12 MB oder Draco-komprimiert: `npm run paket -- verkleinern <ein.glb> <aus.glb>`. Alles in einem Stück verschmolzen → bewegliche Teile vorher trennen.
3. **Auswahl festlegen:** aus dem Auftrag, dem Modell und vorliegenden Unterlagen. Maße, Farben, Varianten und Artikelnummern nie erfinden. Nur nachfragen, was sich nicht ableiten lässt, und zwar gesammelt in einer Frage.
4. **Bauen:** `npm run paket -- neu produktordner/<id>`, dann `produkt.json` und `aufbau.js` schreiben, Modelle und echte Fotos hineinlegen, Reste der Vorlage entfernen. Wenig Text, ruhige Oberfläche, Preise auf Anfrage.
5. **Prüfen:** `npm run paket -- pruefen produktordner/<id>` und `PAKET=produktordner/<id> npm test` (findet Sackgassen in der Auswahl), dann wirklich ansehen: Server mit eigenem Datenordner starten (`DATEN=<temporär> PORT=5299`), hochladen, Entwurf öffnen. Kleinste und größte Ausführung, jede Farbe, offene Türen, Front und Seite als Bildschirmfoto prüfen: keine Lücken, keine Durchdringungen, Türen drehen am Scharnier, steht auf dem Boden.
6. **Übergeben:** `npm run paket -- packen produktordner/<id>`; Ordner und ZIP nennen, dazu in zwei Sätzen, was wählbar ist und was angenommen wurde.
