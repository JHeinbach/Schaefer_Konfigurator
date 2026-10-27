# Produkte und 3D-Modelle pflegen

Stand: 09.10.2026. Für Verwaltung und Produktmanagement. Die Anleitung ist zusätzlich unter „Hilfe & Anleitung“ verfügbar.

## Bestehendes Produkt bearbeiten

1. Mitarbeiterbereich öffnen → **Produkte pflegen**. Nach Name, Kennung, Bereich oder Status filtern.
2. **Bearbeiten** öffnet den Entwurf. Änderungen speichern automatisch; **Speichern** wartet auf alle laufenden Speichervorgänge. Kunden sehen bis zur Freigabe ihre bestehende Version.
3. Die acht Schritte führen durch Grunddaten, Bilder/3D, Auswahl, Regeln, Artikel/Preise, Vorlagen, Prüfung und Freigabe. Rote Zahlen zeigen Fehler im betreffenden Schritt.
4. Vorschau und Prüfergebnis kontrollieren, anschließend freigeben. Eine geplante Veröffentlichung ersetzt den bisherigen Kundenstand erst zum Termin.

## Neues Produkt mit eigenem Modell

**Produkt anlegen → Eigenes 3D-Modell hochladen → Name/Bereich → Entwurf anlegen**. Alternativ eine ähnliche Familie kopieren: Auswahl und Regeln können anschließend unabhängig bearbeitet werden.

- **Dateiformat:** GLB/glTF 2.0 mit eingebetteter Geometrie und Texturen, höchstens 80 MB. Einzelne glTF-Dateien, externe Ressourcen und derzeit nicht unterstützte Pflicht-Erweiterungen wie Draco/Meshopt/KTX2 werden mit verständlicher Meldung abgelehnt.
- **Maßstab:** Meter = 1; Millimeter = 0,001. Der Export muss korrekte Einheiten und benannte, separat steuerbare Bauteile enthalten. Ein Foto kann keine fehlende Innenkonstruktion beweisen.
- **Prüfung:** Der Khronos glTF-Validator prüft die Datei vor dem Speichern. Der Editor erkennt Bauteile, Materialien und Clips und zeigt Namenskonflikte. Bei Freigabe müssen die benannten Zuordnungen genau einmal im Modell existieren.
- **Sichtbarkeit:** Bauteilnamen auswählen, Bedingungen anhand der Produktauswahl ergänzen. Beispielobjekte erhalten ein eigenes Merkmal „nur Darstellung“, Standard Aus; sie beeinflussen keine Produktionsnummer.
- **Farben:** Benanntes Material mit Farbmerkmal oder RAL-Farbe verbinden. Alle Meshes dieses Materials erhalten dieselbe Auswahlfarbe; andere Materialinstanzen bleiben unabhängig.
- **Bewegung:** Verständlicher Funktionsname, Bauteil, Funktion (Tür, Auszug, Höhenverstellung oder andere Bewegung), Drehen/Verschieben, lokale Achse, Anfang und Ende. Höhenverstellung und andere Bewegungen werden nicht durch „Alle Türen öffnen“ verändert. Winkel in Grad, Wege und lokale Drehpunkte in mm. Türgruppen sollten Blech, Griff und Scharniere enthalten, damit alle Teile gemeinsam bewegt werden.
- **Animation:** Vorhandenen Clip zuordnen und benennen. Ein Clip muss die mechanisch korrekte Bewegung bereits enthalten. Animation und zusätzliche Gelenke nicht auf denselben Transformationskanal legen.
- **Kontrolle:** „… testen“ unter der Vorschau. Danach Kunden-Vorschau öffnen, alle Farben/Optionen und Anschläge prüfen. Regelsystem und Stückliste separat prüfen; ein technisch gültiges GLB bestätigt weder Fertigungsmaße noch Kollisionsfreiheit.

## Arbeit erhalten und freigeben

Bei einem Bearbeitungskonflikt wird der neuere Entwurf nicht überschrieben. Eigene Eingaben bleiben erhalten. **Stand vergleichen**, **Eingaben sichern** oder als getrenntes Produkt kopieren. Der Seitenwechsel wird bei einem fehlgeschlagenen Speichern angehalten.

Schritt 8 enthält veröffentlichte Versionen und die letzten 50 gespeicherten Arbeitsstände (weitere bleiben in der Datenbank). Zurückholen erzeugt einen neuen Entwurf; es veröffentlicht nichts automatisch. Auch ein verworfener Entwurf bleibt in der Arbeitsstandhistorie erhalten.

**Veröffentlichen ab / Sichtbar bis** verwendet die lokale Browserzeit und übermittelt eine Zeitzone. „Veröffentlichungen“ zeigt Termine; Planung kann aufgehoben werden. Bei Serverausfall werden fällige, noch gültige Termine nachgeholt; bereits vollständig abgelaufene Zeitfenster werden nicht nachträglich veröffentlicht. Ein Ablauf nimmt keine neuere Version offline.

## Schulungsmodell

`public/assets/beispiele/cms-schrank.glb` wird mit `node tools/model-fixture.mjs` reproduzierbar erzeugt. Es enthält getrennte Türgruppen, Griff- und Scharnierdarstellung, Materialien und leere Fachböden. Beispielbewegung: `Tuer_links`, Y, 0 bis −100°, Drehpunkt 0/0/0; rechte Tür umgekehrt. Das Modell ist ausschließlich ein Schulungs-/Testmodell, keine freigegebene SCHÄFER-Produktgeometrie.
