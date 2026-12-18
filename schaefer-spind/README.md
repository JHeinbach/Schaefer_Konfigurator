# SCHÄFER Spind-Konfigurator (abgespeckt)

Nur der **Kleiderspind KL26** – sonst nichts: Produktauswahl, 3D-Konfigurator, Warenkorb und Anfrage. Es gibt **keinen Admin-Bereich**, keine Anmeldung, keine Datenbank und kein Hochladen von Produkten. Änderungen macht man direkt im Code.

## Starten

Node.js 24 oder neuer.

```bash
npm ci
npm start
```

Dann `http://localhost:5200` (Produktauswahl) bzw. `http://localhost:5200/kl26` (Spind). Beim Arbeiten am Code startet `npm run dev` den Server bei jeder Änderung in `server/`, `gemeinsam/` oder `produkt/` selbst neu.

## Den Spind ändern

Alles über den Spind steht im Ordner `produkt/`:

| Datei | Was |
|---|---|
| `produkt.json` | Merkmale, Werte, Regeln, Typenschlüssel, Fotos der Startseite |
| `aufbau.js`, `bausatz.js`, `spind-innen.js` … | wie daraus das 3D-Modell entsteht |
| `modelle/*.glb`, `bilder/`, `texturen/` | 3D-Modelle, Fotos, Holzoberfläche |

Format und Möglichkeiten: [`docs/PRODUKT.md`](docs/PRODUKT.md). Nach jeder Änderung `npm test` – das prüft `produkt.json`, Regeln, Code und 3D-Modelle und den ganzen Ablauf über den Server. Browser laden den neuen Stand von selbst: Die Dateien liegen unter einer Adresse mit der Prüfsumme des Ordners (`/pakete/kl26/<stand>/…`).

Telefonnummer und Name des Ansprechpartners stehen in `server/produkt.js` (`KONTAKT`).

## Adressen

| Adresse | Was |
|---|---|
| `/`, `/produkte` | Produktauswahl (nur der Spind) |
| `/kl26` | Konfigurator (Groß-/Kleinschreibung egal); `/kleiderspind` leitet dorthin |
| `/api/status` | Überwachung |

## Einstellungen

`.env` nach Vorlage `.env.example`, alles freiwillig:

| Variable | Wirkung |
|---|---|
| `VERTRIEB_MAIL` | Empfänger der Anfragen (mit PDF je Ausführung). Leer = nur Bestätigung an den Kunden und die Kopie |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORT`, `MAIL_VON` | E-Mail-Versand (z. B. Brevo). Ohne `SMTP_HOST` landen E-Mails als Datei in `daten/postausgang` |
| `DATEN` | Ordner für die Kopie jeder Anfrage (`anfragen/*.json`) und die vergebenen SCHÄFER-Codes (`codes.json`, damit „Code eingeben“ sie wiederfindet) |
| `ADRESSE`, `HINTER_PROXY`, `PORT` | öffentliche Adresse (https → HSTS), Betrieb hinter nginx/Traefik, Port |
| `ANFRAGEN_PRO_TAG`, `MAILS_PRO_TAG` | Obergrenzen gegen Spam |

## Betrieb

Ein einzelner Node-Prozess hinter einem Proxy mit HTTPS. `Dockerfile` liegt bei:

```bash
docker build -t schaefer-spind .
docker run -d -p 5200:5200 -v spind-daten:/daten -e VERTRIEB_MAIL=… -e SMTP_HOST=… -e HINTER_PROXY=1 schaefer-spind
```

Den Ordner `DATEN` dauerhaft halten, damit SCHÄFER-Codes nach einem Neustart wiedergefunden werden.

## Was gegenüber dem großen Konfigurator fehlt

Admin-Bereich (Produkte hochladen, Teileverwaltung, Anfragenliste, Team, Zwei-Faktor), Datenbank, Vercel-Blob, Entwicklerpasswort, Geschäftsbereiche, Warenkorb mit Schlüssel für andere Geräte (der Warenkorb bleibt im Browser), Beispielprodukte und das Werkzeug `npm run paket`. Der vollständige Konfigurator liegt unverändert in `../schaefer-configurator/`.

## Aufbau

```text
schaefer-spind/
├── produkt/          der Spind (siehe oben)
├── server/           Node-Server ohne Framework und ohne Datenbank
│   ├── start.js      Seiten, Dateien, Start
│   ├── api.js        /api/katalog, /api/produkt/kl26, /api/nummer, /api/anfrage
│   ├── produkt.js    liest produkt/, Kontakt, SCHÄFER-Codes
│   ├── anfragen.js   Anfrage prüfen, PDF, E-Mails, Kopie
│   └── …             E-Mail, Drosseln, Sicherheits-Kopfzeilen, Vorlagen für Mail und PDF
├── gemeinsam/        Regeln und Typenschlüssel (Browser und Server gleich)
├── app/              Oberfläche: Produktauswahl, Konfigurator, 3D-Bühne, Räume, Three.js
├── docs/PRODUKT.md   Aufbau von produkt/
└── tests/            npm test
```
