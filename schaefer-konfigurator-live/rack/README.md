# Rack-Konfigurator im Live-Konfigurator (Bereich IT-Racks)

Eine Infrastruktur, zwei Bereiche: **Betriebseinrichtung** (Konfigurator `/`, Mitarbeiterbereich `/intern`) und **IT-Racks** (Rack-Konfigurator `/rack`, Mitarbeiterbereich `/rack/intern`). Konten (Mitarbeiter und Kunden), Kunden, Team, Protokoll und Papierkorb sind gemeinsam; Produkte und Konfigurationen gehören je zu einem Bereich (`products.area`, Migration 0009).

## Zugang

| Adresse | Wer | Was |
|---|---|---|
| `/rack` | Mitarbeiter- **oder** Kundenkonto (ohne Konto: Anmeldeseite) | Rack-Konfigurator; Speichern, Senden, Teilen über das Konto |
| `/rack/intern` | Mitarbeiter (Anmeldung mit Zwei-Faktor wie in `/intern`) | Mitarbeiterbereich IT-Racks: Übersicht, Konfigurationen, Kunden, Rack-Produkte, Verwaltung |

- Immer hinter dem Entwicklerpasswort. Kein Link im Konfigurator Betriebseinrichtung; Einstieg über das Konto-Menü im Mitarbeiterbereich („Zum Bereich IT-Racks“) oder die Adresse.
- `RACK_OEFFENTLICH=1` öffnet `/rack` für Gäste (unverbindliche Anfrage ohne Konto). Standard: aus.
- Ausgeliefert nur von `server/lib/rack.js` (Vercel: Umleitung auf die Funktion, `includeFiles rack/**`), deshalb nichts unter `public/`.

## Daten und Berechnung

- **Rack-Produkte** sind echte Produktversionen (`definition.engine = 'rack'`): Grundmodell, Name, Beschreibung, erlaubte Breiten/Höhen/Tiefen/Farben (NT Box: Varianten), Vorlagen und Netto-Listenpreise je Bestellnummer. Startprodukte: die sechs Grundmodelle (`data/seed/products/2N-rack-*.json`, erzeugt mit `node tools/rack/startprodukte.mjs`).
- **Rack-Engine** (`server/lib/rack-engine.js`): lädt `rack/src/10, 11, 12, 13, 20` – denselben Code wie der Browser – in einem abgeschotteten `node:vm`-Kontext. Beim Speichern rechnet der Server Ausführung, Stückliste, Preise (Cent), Endproduktnummer und Merkmalsbewertung neu; unbekannte Felder aus dem Browser werden verworfen. Gespeichert wird wie im Bereich Betriebseinrichtung über `quoteService.save()` → `save_quote_atomic`.
- Preise: nur, was in der Preisliste des Produkts steht (Startwerte = öffentliche Shop-Preise); sonst „auf Anfrage“. Gespeicherte Vorgänge behalten ihren Preis.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/00-head.html` | Seitenkopf, Designsystem (dasselbe wie im Konfigurator Betriebseinrichtung, Hausschrift Open Sans), Rack-spezifische Bausteine, Seitengerüst |
| `src/05-imports.js` | Three.js, Ansichtsführung (`view-guidance.js`), Serveranfragen (`request.js`) |
| `src/10…20` | Katalog, Artikel, Regeln, **Produkte aus der Datenbank (`13-produkte.js`)**, Prüfbericht und Stückliste |
| `src/30…60` | 3D-Modelle, Bühne, Vorschaubilder, Exporte, Projekte auf diesem Gerät |
| `src/70…79` | Oberfläche, **Konto (`75-konto.js`)**, Start |
| `src/76-bearbeiten.js`, `src/02-bearbeiten.css` | **Konfigurator direkt bearbeiten**: Verbindung zum Bearbeiten-Modus (`public/assets/js/bearbeiten/`), der erst für Mitarbeiter mit Produktrechten nachgeladen wird. Die Anordnung des Produkts (`definition.anordnung`: Reihenfolge, Namen, Ausgeblendetes, Hinweise) wendet `public/assets/js/anordnung.js` in `renderAcc()` an – Bedienung: `docs/BEDIENUNG.md` Abschnitt 17 |
| `src/01-schaefer-linie.css`, `src/77-design.js` | Zwei Ansichten mit derselben Schrift und Logik: **„Schritt für Schritt“** (Standard, Schrittführung wie auf schaefer-it-systems.de, `data-design="schaefer"`) und **„Alles untereinander“** (alle Abschnitte zum Durchscrollen, wie der Konfigurator Betriebseinrichtung). Umschalter unten im Footer, Wahl je Gerät (`localStorage rk-design`), Adresse `?design=schaefer` bzw. `?design=klassisch`. `server/lib/rack.js` setzt alle `src/NN-*.css` in den Seitenkopf |
| `assets/` | Laufzeitbilder (Ansichten, freigestellte Modelle/Vorlagen, Optionsbilder) |

Mitarbeiterbereich: `public/assets/js/intern/app.js` (Bereich aus `data-bereich`). Beide Bereiche verwenden dieselbe Produktliste (`produkte.js`), denselben Erstellungsdialog und denselben sechs Schritte umfassenden Assistenten (`assistent.js`). `rack-produkt.js` liefert ausschließlich Rack-Fachfelder (Ausführungen, Vorlagen, Preise); es hat keinen eigenen Speicher- oder Freigabeablauf.

## Bedienung im Überblick

- Konfigurator: Bühne immer frei drehbar (kein „3D-Ansicht“-Knopf mehr); feste Ansichten in der Bildleiste sind Kamerafahrten; Abschnitte rechts führen die Kamera mit.
- Speichern: Kunde → „Meine Konfigurationen“ (auch im Kundenportal); Mitarbeiter → Vorgang für einen Kunden. „Unverbindlich anfragen“ sendet an SCHÄFER (Kunde) bzw. speichert (Mitarbeiter).
- Mitarbeiter im Konfigurator: Konto-Menü → „Als Vorlage für dieses Produkt speichern“ (landet im Entwurf), Produktpflege, Konfigurationen.
- Mitarbeiter mit Produktrechten: Knopf „Konfigurator bearbeiten“ unten rechts – Abschnitte, Gruppen, Optionen und Zubehör direkt in der Kundenansicht anordnen, umbenennen, ausblenden; Entwurf → Veröffentlichen.
- Produktpflege (`/rack/intern/produkte`): neues Produkt auf Basis eines Grundmodells oder als Kopie; Schritte Grunddaten, 3D-Darstellung, Auswahlmöglichkeiten, Regeln, Artikel & Preise, Prüfen & Veröffentlichen; „Im Konfigurator testen“ öffnet den Entwurfsstand (`/rack?entwurf=<Produkt>`).

## Ändern und prüfen

1. Bausteine in `src/` bearbeiten; lokal `npm start`, `/rack` neu laden (Server-Module nach Änderung neu starten).
2. Kein wörtliches `</script>` in Bausteinen.
3. `npm test` (u. a. `tests/rack.test.mjs`, `tests/rack-db.test.mjs`, `tests/rack-katalog.test.mjs`), `npm run check`, `npm run typecheck`.
4. Nach Änderungen an Modell, Licht oder Kamera: `SHOT_VERSION` in `src/73-ui-shell.js` erhöhen und die Vorlagenbilder neu erzeugen: `RACK_OEFFENTLICH=1 PORT=5202 node server/local.js`, dann `node tools/rack/vorlagenbilder.mjs --url http://localhost:5202/rack` (Headless-Chrome, schreibt `assets/views/`, `assets/thumbs/cut-preset-*`, das Manifest und mit `--teil optionen` die Optionsbilder `assets/options/`).

Katalogtreue: `docs/rack-katalog/REFERENZATLAS.md` (welches Bauteil wie aussieht, Quelle, Umsetzung) und `docs/rack-katalog/schrank-bestellnummern.json` (alle Komplettschrank-Nummern des Katalogs IT-Rack, geprüft von `tests/rack-katalog.test.mjs`).

## Leistung

Die Nahansicht der Wabenlochung (echte Löcher, bis ~1 Mio. Dreiecke je Tür) entsteht erst, wenn eine Kamera so nah herankommt (`30-gfx.js`, `perfPanel`). Aus der Ferne zeichnet die Bühne eine Alphatextur. Batching und Instanzierung fassen gleiche Teile zusammen.

## Gemeinsame 3D-Bedienung und Kameraführung

- `view-guidance.js` steuert beide Produktwelten. Ein Wechsel des sichtbaren Merkmals rechts führt zur passenden Ansicht, auch beim Zurückscrollen. Eigene Drehung, Verschiebung und Zoom bleiben innerhalb desselben Merkmals bei Auswahländerungen erhalten. Ein ausdrücklich gewähltes Ansichtsbild bleibt jederzeit ansteuerbar.
- Türpunkte verwenden dieselbe Ebene `model-buttons.js` wie beim Spind. Sie folgen dem Türflügel und lassen sich mit Maus, Touch und Tastatur bedienen. `rack-presentation.js` verbindet die Rack-Kinematik mit der gemeinsamen Editorbühne.
- Im Schritt „3D-Darstellung“ schaltet „Ansehen“ auf die echte Kundenansicht des ungespeicherten Entwurfs, „Bearbeiten“ auf die gemeinsame 3D-Bühne. Beschriftung, Sichtbarkeit und Anker-Versatz je Front-/Rücktür sind unter `model.rackButtons` gespeichert. Türen behalten beim Modellwechsel ihren Öffnungsstand.
- `/rack/model-runtime.js` liefert den Rack-Baukasten aus denselben Quellen wie die Kundenansicht; weiterhin hinter Zugangsschutz und Kontoanmeldung. Es gibt keine zweite Kopie der Modellgeometrie. Die Entwurfsvorschau speichert keine Kundenkonfiguration und verändert keine Kundenprojekte.
- Produktspezifische Katalogregeln, HE-Planer und Einhausungen bleiben im Rack-Adapter. Die Kundenrouten `/` und `/rack` haben weiterhin eigene Produktinhalte. Die Rack-Prüfung unter `shared/rack-product-check.js` läuft im Assistenten und auf dem Server.
