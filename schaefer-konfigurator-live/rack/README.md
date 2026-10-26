# Rack-Konfigurator im Live-Konfigurator (Bereich `/rack`)

Der 3D-Rack-Konfigurator von SCHÄFER IT-Systems (sechs Grundmodelle, Kühlung, Strom, Monitoring, Zubehör, Prüfbericht, Exporte) läuft als **eigener, versteckter Bereich** in `schaefer-konfigurator-live`.

## Zugang

- Adresse `/rack` – kein Link im Kundenkonfigurator. Einstieg im Mitarbeiterbereich über das Konto-Menü („Rack-Konfigurator (intern)“).
- Immer hinter dem Entwicklerpasswort **und** der Mitarbeiteranmeldung. Ohne Anmeldung: Weiterleitung zur Anmeldung, danach zurück zu `/rack`.
- Ausgeliefert ausschließlich von `server/lib/rack.js` (lokal über `server/local.js`, auf Vercel über die Funktion `api/index.js`). Deshalb liegt hier nichts unter `public/`.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/00-head.html` | Seitenkopf, Designsystem „Werkstattlicht“ des Kundenkonfigurators, Rack-spezifische Bausteine, Seitengerüst |
| `src/05-imports.js` | Three.js-Module aus `/vendor` |
| `src/10-…79-*.js` | Katalog, Regeln, Engine, 3D-Modelle, Bühne, Exporte, Projekte, Oberfläche (aus `SCHAEFER Rack-Konfigurator/src2`) |
| `assets/` | Laufzeitbilder: Ansichten der Vorlagen (`views/`), freigestellte Modell-/Vorlagenbilder (`thumbs/`), Optionsbilder (`options/`) |

Der Server setzt `00-head.html` und alle `NN-*.js` zu einer Seite mit **einem** Modul zusammen (lokal bei jedem Aufruf, auf Vercel einmal je Instanz). Bildpfade sind absolut (`/rack/assets/…`), Three.js und die Schrift kommen aus `/vendor` des Live-Konfigurators.

## Ändern

1. Bausteine in `src/` bearbeiten; lokal `npm start` und `/rack` neu laden.
2. Kein wörtliches `</script>` in Bausteinen (würde das eingebettete Modul beenden).
3. Prüfen: `npm test` (u. a. `tests/rack.test.mjs`), `npm run check`.

## Stand und nächste Schritte (26.10.2026)

- Design an den Kundenkonfigurator angeglichen (Kopfzeile mit Wortmarke, Konfigurationsleiste, Vorlagen-Karten, nummerierte Ausstattungskategorien, Werkzeugleiste, Zusammenfassung, Fußzeile).
- Projekte weiterhin im Browser (IndexedDB) und als Datei; **noch nicht** in der Datenbank. Speichern/Teilen über Konten wie im Kundenkonfigurator braucht eine neue Migration und ist der nächste Schritt.
- Anfragen öffnen weiterhin das E-Mail-Programm (`RK_CONFIG.requestEndpoint` leer).
