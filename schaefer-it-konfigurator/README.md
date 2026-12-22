# SCHÄFER IT-Systems Konfigurator

Alle Produkte der SCHÄFER IT-Systems in einem Konfigurator: 28 Produkte vom Serverrack bis zur Steckdosenleiste, mit neu konstruierten 3D-Modellen. Oberfläche, Anfrage und Admin-Bereich entsprechen `schaefer-configurator/`.

**Grundidee:** Die Modelle sind keine gezeichneten Bilder, sondern Konstruktionen aus Maßen. Blechteile haben Dicke, Biegeradius, Umkantungen und echte Löcher. Aus denselben Werten entstehen die 3D-Ansicht, die STEP-Datei, die DXF-Abwicklungen und die Stückliste. Beides lässt sich im Konfigurator je Ausführung herunterladen.

**Wie genau?** Jedes Hauptmaß steht mit Herkunft in [`docs/MASSREGISTER.md`](docs/MASSREGISTER.md), auch was nur aus Fotos gemessen, angenommen oder nicht veröffentlicht ist. Diese Einträge muss die Konstruktion freigeben, bevor aus den Daten gefertigt wird. Das IS-1 Rack ist zusätzlich aus den Produktfotos eingemessen und mit ihnen verglichen: [`docs/IS1-VERMESSUNG.md`](docs/IS1-VERMESSUNG.md). `npm run is1` prüft jede Kombination.

| Bereich | Produkte |
|---|---|
| Racks | IS-1 Rack (Server, Netzwerk, Schutzschrank IP54, Colocation; Türen, Wände, Dach und Sockel frei kombinierbar), OCP Rack, PX Rack, IS-1 Sockelgestell |
| Wandgehäuse | NT Box, NT Mini Rack, NT Box Slimline |
| Stromverteilung | iFlex, xFlex und EasyNet Rack PDU |
| Kühlung | SideCooler Enterprise, HPC und DX, BackCooler, Slot-InCooler, InRack DLC, Manifold, ProtectaCool, Kaltwassersatz, Einhausung, Filterlüfter |
| Edge | Micro DC, Mini DC, Filialschrank |
| Sicherheit | e-lock Zutrittskontrolle, TITANUS RACK·SENS, Monitoring RMS |
| Zubehör | 19-Zoll-Zubehör mit 39 Teilen |

## Starten

Node.js 24 oder neuer.

```bash
npm ci
```

```bash
npm start
```

Dann `http://localhost:5200`. Beim ersten Start steht in der Konsole ein Link, mit dem sich das erste Admin-Konto einrichten lässt. Alle weiteren Konten entstehen per Einladung im Admin-Bereich.

## Adressen

| Adresse | Was |
|---|---|
| `/`, `/produkte` | Produktauswahl |
| `/<adresse>`, z. B. `/is1` | Konfigurator eines Produkts (Groß-/Kleinschreibung egal) – dorthin verlinkt die Website |
| `/admin` | Produkte hochladen und veröffentlichen, Anfragen, Team |
| `/api/status` | Überwachung |

## Betrieb auf einem Server

Ein einzelner Node-Prozess hinter einem Proxy mit HTTPS (nginx, Traefik, Caddy). `Dockerfile` liegt bei:

```bash
docker build -t schaefer-configurator .
```

```bash
docker run -d -p 5200:5200 -v konfigurator-daten:/daten -e ADRESSE=https://configurator.schaefer-werke.de -e HINTER_PROXY=1 schaefer-configurator
```

- **Einstellungen:** `.env` nach Vorlage `.env.example` (Adresse, SMTP, Proxy, optional eigene PostgreSQL-Datenbank).
- **Dauerhafter Speicher ist Pflicht:** Der Ordner `DATEN` enthält Datenbank, hochgeladene Produktpakete und den Schlüssel der Zwei-Faktor-Daten. **Diesen Ordner sichern** (für die eingebaute Datenbank den Dienst kurz anhalten; mit `DATABASE_URL` die Datenbank zusätzlich per `pg_dump`).
- **Genau ein Prozess** je `DATEN`-Ordner.
- **Proxy:** Uploads bis 150 MB je Datei zulassen (nginx: `client_max_body_size 160m;`), `X-Forwarded-For` setzen, `Host` unverändert weitergeben, `HINTER_PROXY=1`. Mehr in `docs/SICHERHEIT.md`.
- **E-Mail:** Zugangsdaten eines SMTP-Dienstes (z. B. Brevo) im Admin-Bereich unter „Team & Einstellungen“ eintragen; sie gelten sofort und gehen `SMTP_…`/`MAIL_VON` aus der Umgebung vor. Ohne beides landen E-Mails als Dateien in `DATEN/postausgang`.
- **Entwicklerpasswort:** `ZUGANG_PASSWORT` schaltet die Zugangsseite ein und ist das Startpasswort; ändern im Admin-Bereich.
- **Neue Softwareversion:** Ordner ersetzen, `npm ci`, neu starten. `DATEN` bleibt, das Datenbankschema ergänzt sich selbst.

## Betrieb auf Vercel (z. B. zum Testen)

Vercel hat keinen dauerhaften Ordner. Deshalb liegen dort die Dateien in **Vercel Blob** und die Daten in einer eigenen **PostgreSQL-Datenbank** (z. B. Supabase, eigenes Schema und eigene Rolle). `vercel.json` und `api/index.js` liegen bei; Root-Verzeichnis des Projekts ist dieser Ordner.

| Variable | Wert |
|---|---|
| `BLOB_READ_WRITE_TOKEN` | entsteht beim Verbinden eines Blob-Speichers (Zugriff **public**: Modelle und Fotos lädt der Browser direkt von dort) |
| `DATABASE_URL` | Verbindungsadresse (bei Supabase: Transaction pooler, Port 6543) |
| `GEHEIMNIS` | mindestens 32 zufällige Zeichen; verschlüsselt die Zwei-Faktor-Daten, darf sich nicht ändern |
| `ADRESSE` | öffentliche Adresse |
| `SMTP_…`, `MAIL_VON`, `ZUGANG_PASSWORT` | wie oben; ohne SMTP werden keine E-Mails versendet. `SMTP_BENUTZER` und `MAIL_ABSENDER` gehen auch |

`vercel.json` leitet außerdem Adressen des früheren Konfigurators weiter (`/kleiderspind`, `/intern`, geteilte Links mit `?abteilbreite=` oder `?code=`).

## Aufbau

Jede Code-Datei beginnt mit einem Kopfkommentar: wofür sie da ist und welche Abschnitte sie hat.

```text
schaefer-it-konfigurator/
├── server/                  Node-Server, ohne Web-Framework
│   ├── start.js             Einstieg: Einstellungen, Datenbank, Routen, Port
│   ├── einstellungen.js     liest die Umgebung (.env, Vorlage .env.example)
│   ├── http.js              Router, Sicherheits-Kopfzeilen, statische Dateien
│   ├── api.js               alle Schnittstellen unter /api/…
│   ├── db.js, schema.sql    PostgreSQL oder eingebaute Datenbank; Schema ergänzt sich selbst
│   ├── ablage.js            Dateien der Produktpakete: Ordner DATEN oder Vercel Blob
│   ├── produkte.js          Pakete hochladen, prüfen, Versionen veröffentlichen
│   ├── teile.js, modell.js  Teileverwaltung: Dateien und GLB-Teile einzeln austauschen
│   ├── anfragen.js          Kundenanfragen mit E-Mail und PDF
│   ├── warenkorb.js         geteilter Warenkorb ohne Konto
│   ├── konten.js, totp.js   Admin-Konten, Einladung, Zwei-Faktor
│   ├── zugang.js            Entwicklerpasswort vor der ganzen Seite (Vorschau)
│   ├── vorfilter.js         bremst Anfragefluten vor der Datenbank
│   ├── bereiche.js          Geschäftsbereiche und ihre Kontaktadressen
│   ├── kurzspeicher.js      hält öffentliche Antworten kurz im Speicher
│   ├── ki-anleitung.js      Anleitung für KI-Werkzeuge (aus docs/ zusammengesetzt)
│   ├── mail.js, vorlagen/   E-Mail-Versand, E-Mail- und PDF-Vorlagen
│   └── …                    Schrift und Logo für PDF/E-Mail, Tabellen-Export, Zertifikat der Datenbank
├── gemeinsam/               läuft in Browser und Server gleich
│   ├── engine.js            Regeln, Auswahl, Typenschlüssel
│   ├── paket.js, regeln.js  Prüfregeln für Produktpakete und ihre Teileregeln
│   ├── farben.js            Farben und Holz (für Pakete: konfigurator/farben)
│   ├── auswahl.js           welcher Wert gerade wählbar ist
│   └── html.js              HTML maskieren
├── app/                     Oberfläche, ohne Build-Schritt
│   ├── start.html, start/   Produktauswahl (/)
│   ├── konfigurator.html    Konfigurator (/<produkt>)
│   ├── konfigurator/        Ablauf, Warenkorb, Vorschau, Räume; produkt.js ist der Vertrag mit den Paketen
│   ├── buehne/              3D-Bühne (Three.js): Licht, Kamera, Bedienung; kit.js laden Pakete als konfigurator/kit
│   ├── raeume/              vier Raum-Umgebungen als 3D-Modell (Umkleide, Werkstatt, Büro, Sichtbeton)
│   ├── admin.html, admin/   Admin-Bereich (/admin)
│   ├── zugang.html, zugang/ Seite für das Entwicklerpasswort
│   ├── bilder/              Logo, Zeichen, Bild der Produktauswahl
│   └── vendor/              Three.js und Open Sans, unverändert mit Lizenz
├── produkte/                29 Produktordner, erzeugt mit npm run produkte; nicht von Hand ändern. reihenfolge.json: Folge der Kacheln
├── werkzeug/bau/            Bauteile: Maßregister (masse.js), CAD-Kern (kern.js), STEP/DXF (cad.js), Schränke, Kühler, PDUs …
├── werkzeug/cad/            Zukaufteile als CAD-Körper (npm run cad, braucht FreeCAD), einzelne STEP-Dateien in step/
├── werkzeug/pakete/         je Produkt Merkmale, Regeln und Artikelnummern; daraus entstehen die Produktordner
├── docs/PLANUNG.md          bestückte Racks und ganze Serverräume planen
├── docs/MASSREGISTER.md     alle Maße mit Quelle, offene Maße, Widersprüche in den Katalogen (npm run register)
├── beispiele/               Vorlagen für neue Produkte (Schrank, Tisch, Rollcontainer, Serverschrank, Kleiderspind)
├── werkzeug/paket.mjs       npm run paket: Paket anlegen, prüfen, packen
├── docs/PRODUKTPAKET.md     Aufbau eines Produktordners
├── docs/KI-AUFTRAG.md       Auftrag für KI-Werkzeuge, die ein Produkt bauen
├── docs/EINSTELLUNGEN.md    Übersicht aller Stellschrauben (Licht, Kamera, Räume, Mail, Grenzen, Umgebung)
├── tests/                   npm test: gesamter Ablauf über den echten Server
├── api/index.js, vercel.json   nur für den Betrieb auf Vercel
└── Dockerfile               nur für den Betrieb im Container
```

Alle einstellbaren Werte stehen mit Datei, Zeile, Einheit und Wirkung in [`docs/EINSTELLUNGEN.md`](docs/EINSTELLUNGEN.md). Jede Code-Datei beginnt mit einem Kopfkommentar (Zweck, Abschnitte, Aufrufer).

## Ordner weitergeben

Weitergegeben wird nur, was in Git steht. Nie mitgeben: `.env` und alle `.env.*` außer `.env.example` (Zugangsdaten), `daten/` (Datenbank, Kundenanfragen), `produktordner/` (lokale Arbeitsordner), `node_modules/`. Am sichersten packt man den committeten Stand im Hauptordner des Repositories (eine Ebene über diesem Ordner):

```bash
git archive --format=zip --prefix=schaefer-configurator/ -o ~/Desktop/schaefer-configurator.zip HEAD:schaefer-configurator
```

## Sicherheit

Ausführlich für Prüfung und Betrieb: [`docs/SICHERHEIT.md`](docs/SICHERHEIT.md).

- Admin-Bereich nur mit Konto (Einladung) und Zwei-Faktor-Anmeldung; jede Admin-Schnittstelle verlangt Sitzung und Admin-Schlüssel des Tabs.
- Produktpakete enthalten JavaScript (`aufbau.js`), das unter derselben Adresse wie der Admin-Bereich läuft. Die Prüfung beim Hochladen lehnt Netz-, Speicher- und Navigationszugriffe ab, ist aber keine Sandbox. **Nur Pakete aus vertrauter Quelle hochladen.**
- Strenge Content-Security-Policy: keine fremden Skripte, Verbindungen nur zum eigenen Server.
- Passwörter mit scrypt; Sitzungen, Einladungen und Warenkorb-Schlüssel nur als Hash; Drosselung je Netz und Konto, Tagesgrenzen für Anfragen und E-Mails.
- Auswahl, Regeln und Codes rechnet der Server bei jeder Anfrage neu. Preise verlassen den Server nicht.
