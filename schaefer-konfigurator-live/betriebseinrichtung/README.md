# Konfigurator Betriebseinrichtung (produktreif)

Dieser Ordner ist **der** Konfigurator, der für SCHÄFER Betriebseinrichtungen produktreif wird – heute mit dem Kleiderspind BA26. Alles, was nur zu ihm gehört, liegt hier. Andere Bereiche (Raumplaner, IT-Racks, Kundenportal, Mitarbeiterbereich, allgemeiner Konfigurator) sind davon abgesetzt: Die Seite verlinkt sie nicht, sie sind nur per Direktlink erreichbar. Einzige Ausnahme ist der Raumplaner in der **Vertriebsansicht**.

## Adressen

`/` (Startseite), `/kleiderspind` und `/betriebseinrichtung` zeigen dieselbe Seite. Alte geteilte Links (`/?abteilbreite=…&innen=…`) gelten weiter.

## Inhalt

| Pfad | Was |
|---|---|
| `seite/index.html` | Die Seite |
| `seite/js/` | Ablauf und Anfrage (`app.js`, schneller Start: erst einfache, dann gewählte Qualität), 3D-Aufbau aus dem CAD-Bausatz (`bausatz.js`), Sonderausführung mit Reitern, verknüpften Abteilen und Muster (`innen-ui.js`), KI im Browser (`ki.js`), Merkliste/Vorlagen (`extras.js`), Texte (`texte.js`), Bildausschnitt, schwebendes Fenster, Vorschau, Bodenlochung |
| `seite/css/` | Gestaltung (Desktop, Telefon) |
| `gemeinsam/spind-innen.js` | Datenform der Sonderausführung – im Browser **und** auf dem Server |
| `server/api.js` | Schnittstelle `/api/spind/ki` (in `server/app.js` eingebunden) |
| `server/ki.js` | KI-Auswertung (Gemini): Spind-Code, Antwortschema, Änderungen anwenden und prüfen |
| `server/vertrieb.js` | Vertriebsansicht freischalten (`/api/vertrieb`, Entwicklerpasswort, eigenes signiertes Cookie) |
| `server/csp.js` | Strenge Content-Security-Policy der Seite |

Ausgeliefert wird statisch vom CDN: `npm run build` kopiert `seite/js`, `seite/css` und `gemeinsam/` nach `public/betriebseinrichtung/` und die Seite als `public/kleiderspind.html` (beides erzeugt, nicht im Repository). Der lokale Server liest direkt aus diesem Ordner.

## Was er mitbenutzt (Fundament – Änderungen dort auch hier prüfen)

- 3D-Bühne und Materialien: `public/assets/js/product-stage.js`, `kit.js` (und deren Bausteine), `vendor/three`
- Regel-Engine und Farbkarte: `shared/engine.js`, `shared/surface-library.js`
- Schnittstellen für Produktdaten, Konfigurationscode und Anfrage: `server/api/public.js` (`/api/produkt`, `/api/nummer`, `/api/anfrage`) samt Datenbank- und Mail-Diensten
- 3D-Modelle: `public/assets/modelle/ba26-*.glb` (erzeugt mit `tools/ba26-*.mjs`)

## Regeln

- Keine Links zu anderen Bereichen in Kundenansicht und Fuß; Raumplaner und KI nur in der Vertriebsansicht (`html[data-modus="vertrieb"]`), die nur mit Passwort freigeschaltet wird. Ihr Knopf ist bewusst klein (Fuß unten rechts); die KI erscheint als schmale Pille, nicht als Karte.
- Auswahlmenüs nur über `/assets/js/auswahl.js` (kein Menü des Betriebssystems); Farben mit `<option data-farbe="#…">`. Sonderausführungen aus Link oder Code sehen auch Kunden – mit Warnung.
- Code der Sonderausführung: `/api/nummer` mit `innen` → `special_configurations` (Service `catalogService.registerSonderCode`).
- Ruhige Oberfläche: keine Beschreibungssätze unter Schritten, Merkmalen und Farben; Preise auf Anfrage.
- Sicherheit: siehe `docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md` – jede neue Schnittstelle bekommt Größenlimit, Drosselung und Eingabeprüfung, bevor sie live geht.
- Bedienung: `docs/BEDIENUNG.md` Abschnitt 18.
