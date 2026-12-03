# Konfigurator Betriebseinrichtung (produktreif)

Dieser Ordner ist **der** Konfigurator, der für SCHÄFER Betriebseinrichtungen produktreif wird – heute mit dem Kleiderspind BA26. Alles, was nur zu ihm gehört, liegt hier. Andere Bereiche (Raumplaner, IT-Racks, Kundenportal, Mitarbeiterbereich, allgemeiner Konfigurator) sind davon abgesetzt: Die Seite verlinkt sie nicht, sie sind nur per Direktlink erreichbar. Einzige Ausnahme ist der Raumplaner in der **Vertriebsansicht**.

## Adressen

`/` (Startseite), `/kleiderspind` und `/betriebseinrichtung` zeigen dieselbe Seite. Alte geteilte Links (`/?abteilbreite=…&innen=…`) gelten weiter.

## Inhalt

| Pfad | Was |
|---|---|
| `seite/index.html` | Die Seite |
| `seite/js/` | Ablauf und Anfrage (`app.js`), 3D-Aufbau aus dem CAD-Bausatz (`bausatz.js`), Rückgängig und Merkliste (`extras.js`), Warenkorb als Seitenleiste für mehrere Ausführungen in einer Anfrage (`warenkorb.js`), Innenausstattung (`innenausstattung.js`), Sonderausführung mit Farben je Tür und Schrägdach (`sonder.js`), Zubehör zum Dazukaufen mit Fotos (`zukauf.js`), Räume im Maßstab mit Person 1,75 m (`szenen.js`), Texte (`texte.js`), Bildausschnitt, schwebendes Fenster, Vorschau, Bodenlochung |
| `seite/css/` | Gestaltung (Desktop, Telefon) |
| `gemeinsam/spind-innen.js` | Datenform von Innenausstattung und Sonderausführung (Böden, Stangen, Schuhboden, Trennwand je Abteil, Farben je Tür, Schrägdach …; Kurzform `innen=`) |
| `gemeinsam/spind-zubehoer.js` | Zubehör zum Dazukaufen (nicht in 3D): Katalog mit Fotos und Shop-Nummern, Stückzahlen, Kurzform `zub=`, Klartext für die Anfrage (Wunsch an den Vertrieb, kein Produktmerkmal) |

Ausgeliefert wird statisch vom CDN: `npm run build` kopiert `seite/js`, `seite/css` und `gemeinsam/` nach `public/betriebseinrichtung/` und die Seite als `public/kleiderspind.html` (beides erzeugt, nicht im Repository). Der lokale Server liest direkt aus diesem Ordner.

## Was er mitbenutzt (Fundament – Änderungen dort auch hier prüfen)

- 3D-Bühne und Materialien: `public/assets/js/product-stage.js`, `kit.js` (und deren Bausteine), `vendor/three`
- Regel-Engine und Farbkarte: `shared/engine.js`, `shared/surface-library.js`
- Schnittstellen für Produktdaten, Konfigurationscode und Anfrage: `server/api/public.js` (`/api/produkt`, `/api/nummer`, `/api/anfrage`) samt Datenbank- und Mail-Diensten
- 3D-Modelle: `public/assets/modelle/ba26-*.glb` (erzeugt mit `tools/ba26-*.mjs`)
- Türmotive (S-Lochung, Kiemen, gelocht) und Unterbau in Schwarz sind eingebunden; die vier Räume sind eingebunden (`seite/js/szenen.js`) – `docs/BA26-3D-ZUBEHOER.md`

## Regeln

- Nur Kundenansicht und „Schritt für Schritt“; keine KI, kein Raumplaner, keine Links zu anderen Bereichen außer zur Produktwelt (Jakob, 01.12.2026).
- 3D nur nach echten Vorlagen (CAD, SCHÄFER-Fotos, Katalog) – nichts erfinden.
- Ruhige Oberfläche: keine Beschreibungssätze unter Schritten, Merkmalen und Farben; Preise auf Anfrage.
- Sicherheit: siehe `docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md` – jede neue Schnittstelle bekommt Größenlimit, Drosselung und Eingabeprüfung, bevor sie live geht.
- Bedienung: `docs/BEDIENUNG.md` Abschnitt 18.
