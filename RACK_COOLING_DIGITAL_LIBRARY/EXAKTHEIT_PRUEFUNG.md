# Exaktheitsprüfung Rack / Cooling – 27.10.2026

**Ergebnis: Die vorhandene Bibliothek v0.1 erfüllt den geforderten Grad „bis zur Schraube exakt, ohne Ausnahmen“ nicht. Kein bestehendes Modul ist dafür freigegeben. Es wurde bei dieser Prüfung kein neues, exakt nachgewiesenes 3D-Modell hergestellt.**

## Belegte Stichproben

1. **Stellfuß 504000150:** `sources/originals/IT_Rack_D.pdf`, PDF-Seite 28 nennt Tellerdurchmesser 60 mm und Gewinde M12 × 25 mm, aber keine vollständige bemaßte Fertigungszeichnung von Teller, Schutzkappe, Gewindeauslauf oder Übergang. Aus diesen Angaben allein lassen sich verschiedene physisch unterschiedliche Teile mit denselben Nennmaßen erstellen. `data/modules.json` kennzeichnet `foot_m12` deshalb als Rekonstruktion; die Kontur der Kappe ist nicht belegt.
2. **Schraube in der CW-Steuerungsabdeckung:** `sources/originals/manual-sidecooler_cw-20220909.pdf`, PDF-Seite 29 nennt Torx 25, 5,5 × 13 und Artikel 30006220. Daraus allein ergeben sich weder eine vollständige Fertigungsgeometrie noch alle eindeutigen Einbaukoordinaten für die gesamte Baugruppe. Das vorhandene Hilfsobjekt `screw()` in `scripts/build_blender.py` erzeugt lediglich einen zwölfseitigen zylindrischen Kopf `Fastener_M6_head` und keinen vollständig spezifizierten Schraubenschaft mit Gewinde und Antrieb. Es wird unter anderem für die Lüftermodule verwendet; eine Gleichsetzung mit der Schraube der Steuerungsabdeckung wäre nicht belegt.
3. **Ventilator:** Das Skript erzeugt in `fan()` vereinfachte Schaufeln als abgeschrägte Quader und legt für den Radiallüfter neun Schaufeln fest; der Herstellerkörper und seine Schaufelgeometrie sind nicht nachgewiesen. Der Code kennzeichnet diesen Punkt selbst als ungesichert.
4. **SideCooler-Anschlusszeichnung:** Die Zeichnung in der CW-Bedienungsanleitung, PDF-Seite 20, enthält Anschluss-/Deckel-/Öffnungsangaben, aber keine vollständigen Detailzeichnungen aller Baugruppen und Schrauben. Daraus lässt sich keine vollständige, schraubengenaue Baugruppe eindeutig ableiten.

## Bestand und Suche

`data/modules.json` enthält 517 Module, sämtlich mit `geometry_status: reconstructed` und `release: visualization_only_pending_manufacturer_CAD`. Die 13 STEP-Dateien in `cad/interfaces/` sind selbst erstellte Schnittstellenreferenzen für das 19-Zoll-Raster, keine vollständigen SCHÄFER-Originalbauteile. Format-, Maß- und Topologieprüfungen der v0.1 sind keine Prüfung auf Übereinstimmung mit jedem Originalteil.

Gesucht wurde nach relevanten CAD-Dateien in Downloads und den lokalen Dokumenten einschließlich des Projektordners; passende Originalbaugruppen wurden dort nicht identifiziert. Die öffentliche Produktseite des Herstellers für den SideCooler Economy nennt Hauptabmessungen und verlinkt einen Cooling-Prospekt, aber auf der geprüften Seite keinen CAD-Download: https://www.schaefer-it-systems.de/de/angebot/cooling/sidecooler-economy/ . Dies ist keine Aussage, dass es nirgendwo CAD oder Fertigungsunterlagen gibt. Der Nutzer hat klargestellt, dass keine vorhandenen CAD-Modelle bereitstehen und die Modelle neu erstellt werden sollen.

## Was zum exakten Neubau fehlt

- Versions- und artikelnummernspezifische Fertigungszeichnungen und Stücklisten: Einzelteile mit allen Abmessungen, Materialstärken, Falzen, Radien, Toleranzen, Gewinden, Lochbildern sowie Baugruppen mit Stückzahlen, Koordinaten und Orientierung jeder Schraube, Mutter und Unterlegscheibe.
- Vollständige Varianten-/Optionszuordnung und die Freigabe, welche Generationen und Konfigurationen nachzubilden sind; Zuliefererzeichnungen für gekaufte Teile wie Ventilatoren, Scharniere, Griffe, Kupplungen und Sensoren.
- Wenn diese Unterlagen nicht existieren: Zugang zu sämtlichen relevanten realen Baugruppen und Einzelteilen für dokumentierte Vermessung einschließlich Innengeometrie, Demontage und Variantenabgleich. Auch dann begrenzen Messzugänglichkeit, Messunsicherheit und nicht sichtbare Geometrien die nachweisbare Genauigkeit.

Erst nach ausreichender Quellenlage pro Artikel: parametrisches CAD pro Einzelteil, versionierte Baugruppen mit nachgewiesenen Platzierungen, technische Maß-/Stücklistenprüfung und daraus Blender-/GLB-Exporte. Bis zur Prüfung bleibt jedes einzelne fehlende Maß offen; kein Schätzwert gilt als bestätigt. Die vorhandene v0.1 bleibt unverändert als grobe Visualisierung erhalten, nicht als schraubengenaue Referenz.
