# Parametrischer Demoschrank

Herstellerneutrales, fiktives Beispiel für das portable Produktpaket. Keine Herstellerdaten und kein bestellbares Produkt.

- Quelle: `tools/catalog/beispiel-produktpaket.mjs`; Geometrie vollständig daraus generiert, Einheiten Meter.
- Außenmaße Korpus: Breite 800/1000/1200 mm, Höhe 1800 mm, Tiefe 500 mm; Griff ragt vorne darüber hinaus.
- Wandstärke 20 mm; Scharnier links, Griff und Seitenwand bleiben bei Breitenänderung unverformt.
- Raster: 0–3 Fachböden, alternativ senkrechte Trennwand; Tür optional, drei Türfarben.
- Artikel `DEMO-*` sind fiktiv, keine Preise. Das Paket darf ausschließlich als Demonstration verwendet werden.
- `npm run ki -- pruefen data/ki-import/produktpaket/produkt.json` prüft echte GLB-Datei, SHA-256 und Konfigurationsfälle.
- Die automatisierte Paketprüfung ersetzt keine fachliche Kollisions-/Herstellerfreigabe.
