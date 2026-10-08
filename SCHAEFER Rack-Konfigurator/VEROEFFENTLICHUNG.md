# Veröffentlichung als Unterseite von schaefer-it-systems.de

Der Rack-Konfigurator ist eine rein statische Web-Anwendung: eine HTML-Datei, Bilder und lokal mitgelieferte
Bibliotheken. Er braucht keinen eigenen Server, keine Datenbank und lädt nichts von fremden Servern.
Er läuft in jedem Unterverzeichnis, weil alle Pfade relativ sind (z. B. `https://www.schaefer-it-systems.de/de/rack-konfigurator/`).

## 1. Paket erstellen

```bash
./build2.sh dist
```

Ergebnis: Ordner `dist/` (≈ 25 MB) mit `index.html`, `vendor/` (Three.js 0.169, Schrift Inter) und `assets/`
(nur die tatsächlich benötigten Bilder). Den **Inhalt** von `dist/` in das Zielverzeichnis des Webservers kopieren – fertig.

Bibliotheken aktualisieren (nur bei Bedarf): `python3 tools/vendor.py` lädt Three.js und Inter per `npm pack`
aus der npm-Registry und kopiert nur die benötigten Dateien nach `vendor/` (Lizenzen liegen bei).

## 2. Einbindung in die Website

**Variante A – eigene Unterseite (empfohlen):** `dist/` unter z. B. `/de/rack-konfigurator/` ablegen und im TYPO3-Menü
verlinken. Der Konfigurator bringt eine schlanke eigene Kopfzeile (Logo, Menü) und eine Fußzeile mit Impressum,
Datenschutz und Kontakt mit – wie der Porsche Car Configurator als eigenständige Anwendung.

**Variante B – innerhalb einer TYPO3-Seite (iFrame):** Die Website liefert Kopf- und Fußzeile, der Konfigurator
blendet seine eigenen mit `?embed=1` aus:

```html
<iframe src="/de/rack-konfigurator/?embed=1" title="Rack-Konfigurator"
        style="display:block;width:100%;height:calc(100vh - 90px);border:0"
        allow="fullscreen; clipboard-write"></iframe>
```

Links zu Impressum, Datenschutz und Kontakt öffnen immer im Hauptfenster (`target="_top"`).

## 3. Einstellungen (`window.RK_CONFIG`)

Optional in einem eigenen Skript **vor** dem App-Skript in `index.html` (oder per TYPO3-Template):

```js
window.RK_CONFIG = {
  embed: false,                         // true = ohne eigene Kopf-/Fußzeile (entspricht ?embed=1)
  internal: false,                      // Vertriebsfunktionen: Preisliste einlesen, CAD-Abgleich (entspricht ?intern=1)
  requestEndpoint: '/api/rack-anfrage', // Anfragen per POST an die Website statt ins E-Mail-Programm
  site: 'https://www.schaefer-it-systems.de',
  legal: { imprint: '/de/impressum/', privacy: '/de/datenschutz/', contact: '/de/kontakt/' },
};
```

Ohne Angabe gilt: öffentlicher Modus, Anfragen über das E-Mail-Programm an `beratung@schaefer-it-systems.de`.
Auf `localhost` sind die Vertriebsfunktionen automatisch eingeschaltet.

## 4. Anfrage-Schnittstelle

Ist `requestEndpoint` gesetzt, sendet „Unverbindlich anfragen“ nach Zustimmung zur Datenschutzerklärung
(Pflichthäkchen erscheint automatisch) ein JSON per `POST`:

```json
{
  "kontakt": { "name": "…", "unternehmen": "…", "email": "…", "telefon": "…", "standort": "…", "wunschtermin": "2026-11", "anmerkungen": "…" },
  "titel": "Serverrack IS-1 · 800 × 2.200 × 1.200 mm · 47 HE",
  "bestellnummer": "B50822126625",
  "zustand": { "…vollständige Konfiguration…": "" },
  "stueckliste": [{ "gruppe": "Schrank", "bestellnummer": "B50822126625", "bezeichnung": "…", "menge": 1, "einzelpreis": null, "quelle": null }],
  "summeNetto": null,
  "erstellt": "2026-10-01T12:00:00.000Z"
}
```

Erwartet wird ein HTTP-Status 2xx. Bei einem Fehler bereitet der Konfigurator die Anfrage automatisch im
E-Mail-Programm vor – es geht keine Anfrage verloren. Serverseitig zu ergänzen: Weiterleitung an Vertrieb/CRM,
Spam-Schutz (z. B. Honeypot oder Zeitsperre), Eingangsbestätigung per E-Mail.

## 5. Webserver

- HTTPS; MIME-Typen: `.js` → `text/javascript`, `.webp` → `image/webp`, `.woff2` → `font/woff2`, `.json` → `application/json`.
- Komprimierung (gzip/Brotli) für `.html`, `.js`, `.css`, `.json`.
- Zwischenspeicher: `index.html` und `assets/views/manifest.json` mit `Cache-Control: no-cache`; `vendor/` und
  `assets/` dürfen lange zwischengespeichert werden (bei Bildänderungen erhöht `SHOT_VERSION` die Schlüssel).
- Content-Security-Policy (Vorschlag):
  `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'self' https://www.schaefer-it-systems.de`
  (`'unsafe-inline'` wegen des eingebetteten App-Skripts und der Import-Map; alternativ Hashes eintragen.)

## 6. Datenschutz

- Keine Cookies, keine Analyse- oder Werbedienste, keine Anfragen an Dritte (auch keine Schrift- oder Skript-CDNs).
- Im Browser des Besuchers gespeichert (nur lokal, nie übertragen): Projekte und Vorschaubilder in IndexedDB,
  Einstellungen in `localStorage` (Darstellungsqualität, Szene, Hotspots). Löschen über die Browserdaten oder „Projekte“.
- Übertragen werden Daten nur, wenn der Besucher eine Anfrage absendet (siehe 4.). Diesen Zweck in der
  Datenschutzerklärung ergänzen; Bewertung der lokalen Speicherung (§ 25 TDDDG) durch den Datenschutzbeauftragten.

## 7. Verhalten im Fehlerfall

- Ohne WebGL 2 (sehr alte Browser, abgeschaltete Hardwarebeschleunigung) erscheint ein Hinweis mit Kontakt statt
  einer leeren Seite; ebenso, wenn die Anwendung nicht vollständig geladen werden kann (sofort bei Ladefehlern,
  spätestens nach 25 s).
- Verliert der Browser die Grafikkarte (Treiber-Neustart), stellt sich die 3D-Ansicht selbst wieder her.

## 8. Checkliste der Restarbeiten bis zum Livegang

| Bereich | Aufgabe | Verantwortlich |
|---|---|---|
| Inhalte | Fachliche Freigabe der Grundmodelle, Vorlagen, Regeln und Texte durch das Produktmanagement | Produktmanagement |
| Inhalte | Prozess für Aktualisierungen (neuer Katalog, Shop-Preise; Datenstand steht in `BRAND.dataDate`) | Produktmanagement |
| Anfrage | `requestEndpoint` auf der Website bereitstellen (TYPO3-Formular-Finisher oder CRM), Spam-Schutz | Web/IT |
| Recht | Datenschutzerklärung um den Konfigurator ergänzen; Impressum-Verlinkung prüfen | Datenschutz/Recht |
| Barrierefreiheit | Prüfung nach BFSG/WCAG 2.1 AA (Tastatur, Kontraste, Screenreader); 3D-Ansicht hat Bildergalerie und Textdaten als Alternative | Web/QA |
| Betrieb | Pfad festlegen, Paket hochladen, Webserver-Einstellungen aus Abschnitt 5, Test auf Zielserver | Web/IT |
| Optional | Englische Fassung (Texte liegen zentral in `src2/`), Webanalyse nur mit Einwilligung | Marketing |
| Optional | Offizielle CAD-Daten zum Abgleich (Menü Export › CAD-Modell einblenden, Modus `?intern=1`) | Konstruktion |
